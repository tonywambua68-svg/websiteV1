-- Fix track_order to return all fields needed by the tracking UI
-- Matches get_my_order projection where possible for guest lookups

create or replace function public.track_order(p_number text, p_phone text)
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
  v_payment_status text;
begin
  select * into v_order
  from public.orders
  where order_number = upper(trim(p_number))
    and guest_phone = public.normalize_phone(p_phone);

  if not found then
    return jsonb_build_object('found', false);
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

  -- Latest shipment (if any)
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

  -- All payment records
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

  -- Most recent payment status for badge
  v_payment_status := coalesce((
    select pr.status from public.payment_records pr
    where pr.order_id = v_order.id
    order by case pr.status when 'confirmed' then 0 when 'pending' then 1 else 2 end, pr.created_at desc
    limit 1
  ), 'unpaid');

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
    'payments', v_payments,
    'payment_status', v_payment_status
  );
end;
$$;

grant execute on function public.track_order(text, text) to anon, authenticated;