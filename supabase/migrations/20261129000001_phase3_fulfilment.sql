-- Phase 3: customer tracking, bulk status, automated notifications.
-- Additive, idempotent, preserves existing RLS and server-authoritative rules.
-- No delivery_batch tables are created in this phase (documented only).

-- ---------------------------------------------------------------------------
-- 1. Notification event key (dedupe) + order linkage
-- ---------------------------------------------------------------------------
alter table public.notifications add column if not exists order_id uuid references public.orders(id) on delete cascade;
alter table public.notifications add column if not exists event_key text;

-- One notification per (order, status event). Existing rows keep null keys.
create unique index if not exists notifications_order_event_uidx
  on public.notifications (order_id, event_key)
  where event_key is not null;

-- ---------------------------------------------------------------------------
-- 2. Emit a customer notification whenever a status event is recorded.
--    Covers every path that writes order_status_history (single, bulk, payment).
--    Service-role email/SMS ledgers are untouched.
-- ---------------------------------------------------------------------------
create or replace function public.tg_notify_order_status()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user uuid;
  v_number text;
  v_key text;
begin
  select user_id, order_number into v_user, v_number
  from public.orders where id = new.order_id;

  if v_user is null then
    return new; -- guest order: no account to notify
  end if;

  v_key := new.order_id::text || ':' || new.status;

  insert into public.notifications (user_id, title, body, href, order_id, event_key)
  values (
    v_user,
    'Order ' || v_number || ' update',
    'Your order ' || v_number || ' is now ' || replace(new.status, '_', ' '),
    '/order-tracking?id=' || new.order_id,
    new.order_id,
    v_key
  )
  on conflict (order_id, event_key) where event_key is not null do nothing;

  return new;
end;
$$;

drop trigger if exists order_status_notify on public.order_status_history;
create trigger order_status_notify
  after insert on public.order_status_history
  for each row execute function public.tg_notify_order_status();

-- ---------------------------------------------------------------------------
-- 3. Authenticated customer order lookup with server-side ownership check.
-- ---------------------------------------------------------------------------
create or replace function public.get_my_order(p_order_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_order public.orders%rowtype;
  v_items jsonb;
  v_history jsonb;
  v_shipment jsonb;
  v_payments jsonb;
begin
  select * into v_order from public.orders where id = p_order_id;
  if not found then
    return jsonb_build_object('found', false, 'reason', 'not_found');
  end if;

  if not (
    v_order.user_id = auth.uid()
    or exists (
      select 1 from public.customers c
      where c.id = v_order.customer_id and c.user_id = auth.uid()
    )
  ) then
    return jsonb_build_object('found', false, 'reason', 'forbidden');
  end if;

  select coalesce(jsonb_agg(jsonb_build_object(
    'product_id', oi.product_id,
    'name', oi.product_name,
    'quantity', oi.quantity,
    'unit_price', oi.unit_price,
    'line_total', oi.line_total,
    'fulfilment', oi.fulfilment,
    'image_url', (
      select im.url from public.product_images im
      where im.product_id = oi.product_id
      order by im.is_primary desc, im.sort_order, im.created_at
      limit 1
    )
  ) order by oi.id), '[]'::jsonb)
  into v_items
  from public.order_items oi
  where oi.order_id = v_order.id;

  select coalesce(jsonb_agg(jsonb_build_object(
    'status', h.status,
    'note', h.note,
    'created_at', h.created_at
  ) order by h.created_at), '[]'::jsonb)
  into v_history
  from public.order_status_history h
  where h.order_id = v_order.id;

  select to_jsonb(s) into v_shipment
  from (
    select status, provider, rider_name, rider_phone, waybill, destination,
           expected_delivery_at, delivered_at, delivery_confirmed_at,
           proof_of_delivery_ref, delivery_attempts
    from public.shipments
    where order_id = v_order.id
    order by created_at desc
    limit 1
  ) s;

  select coalesce(jsonb_agg(jsonb_build_object(
    'status', pr.status,
    'provider', pr.provider,
    'amount', pr.amount,
    'reference', pr.reference,
    'created_at', pr.created_at
  ) order by pr.created_at), '[]'::jsonb)
  into v_payments
  from public.payment_records pr
  where pr.order_id = v_order.id;

  return jsonb_build_object(
    'found', true,
    'order_id', v_order.id,
    'order_number', v_order.order_number,
    'status', v_order.status,
    'created_at', v_order.created_at,
    'subtotal', v_order.subtotal,
    'discount', v_order.discount,
    'delivery_fee', v_order.delivery_fee,
    'total', v_order.total,
    'currency', v_order.currency,
    'coupon_code', v_order.coupon_code,
    'payment_method', v_order.payment_method,
    'delivery_location', v_order.delivery_location,
    'delivery_instructions', v_order.delivery_instructions,
    'delivery_method', v_order.delivery_method,
    'delivery_zone_name', v_order.delivery_zone_name,
    'requires_supplier_confirmation', v_order.requires_supplier_confirmation,
    'items', v_items,
    'history', v_history,
    'shipment', v_shipment,
    'payments', v_payments
  );
end;
$$;

revoke all on function public.get_my_order(uuid) from public;
grant execute on function public.get_my_order(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- 4. Bulk status update. Reuses update_order_status per order (validation,
--    inventory, cancellation, stock commitment, shipment, history). Each order
--    is isolated in its own sub-transaction so partial failure is reported,
--    never silently swallowed. Duplicate submissions fail the transition check.
-- ---------------------------------------------------------------------------
create or replace function public.bulk_update_order_status(
  p_order_ids uuid[],
  p_status text,
  p_note text
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_id uuid;
  v_results jsonb := '[]'::jsonb;
  v_updated int := 0;
  v_failed int := 0;
begin
  if public.current_profile_role() not in ('owner', 'manager', 'sales_assistant') then
    raise exception 'You cannot update orders';
  end if;

  if p_order_ids is null or array_length(p_order_ids, 1) is null then
    return jsonb_build_object('total', 0, 'updated', 0, 'failed', 0, 'results', '[]'::jsonb);
  end if;

  foreach v_id in array p_order_ids loop
    begin
      perform public.update_order_status(v_id, p_status, p_note);
      v_updated := v_updated + 1;
      v_results := v_results || jsonb_build_object(
        'order_id', v_id, 'success', true, 'message', 'updated'
      );
    exception when others then
      v_failed := v_failed + 1;
      v_results := v_results || jsonb_build_object(
        'order_id', v_id, 'success', false, 'message', sqlerrm
      );
    end;
  end loop;

  perform public.log_activity(
    'order.bulk_updated', 'order', null,
    jsonb_build_object('status', p_status, 'updated', v_updated, 'failed', v_failed, 'results', v_results)
  );

  return jsonb_build_object(
    'total', v_updated + v_failed,
    'updated', v_updated,
    'failed', v_failed,
    'results', v_results
  );
end;
$$;

revoke all on function public.bulk_update_order_status(uuid[], text, text) from public;
grant execute on function public.bulk_update_order_status(uuid[], text, text) to authenticated;