-- Phase 4: Returns, Refunds, Replacements, Warranty.
-- Reuses public.returns / public.refunds; adds child tables, functions, RLS.
-- No duplicate return/refund tables. Additive and idempotent.

-- ---------------------------------------------------------------------------
-- Reference sequence
-- ---------------------------------------------------------------------------
create sequence if not exists public.return_ref_seq start 1;

-- ---------------------------------------------------------------------------
-- returns: extend (keep existing columns)
-- ---------------------------------------------------------------------------
alter table public.returns add column if not exists reference text;
alter table public.returns add column if not exists customer_id uuid references public.customers(id) on delete cascade;
alter table public.returns add column if not exists quantity int not null default 1 check (quantity > 0);
alter table public.returns add column if not exists reason_category text;
alter table public.returns add column if not exists details text;
alter table public.returns add column if not exists preferred_resolution text check (preferred_resolution in ('refund','replacement','repair'));
alter table public.returns add column if not exists resolution text;
alter table public.returns add column if not exists restock boolean not null default false;
alter table public.returns add column if not exists received_at timestamptz;
alter table public.returns add column if not exists inspection_completed_at timestamptz;
alter table public.returns add column if not exists completed_at timestamptz;
alter table public.returns add column if not exists replacement_order_id uuid references public.orders(id);
alter table public.returns add column if not exists updated_at timestamptz not null default now();

do $$ begin
  alter table public.returns drop constraint if exists returns_status_check;
  alter table public.returns add constraint returns_status_check check (status in (
    'requested','under_review','awaiting_info','approved','rejected','awaiting_shipment',
    'received','inspecting','resolution_approved','refund_processing','replacement_preparing',
    'completed','cancelled'
  ));
exception when others then null; end $$;

update public.returns r set customer_id = o.customer_id from public.orders o where o.id = r.order_id and r.customer_id is null;
create unique index if not exists returns_reference_uidx on public.returns (reference) where reference is not null;
create index if not exists returns_customer_idx on public.returns (customer_id);
create index if not exists returns_status_idx on public.returns (status);

-- ---------------------------------------------------------------------------
-- Child tables
-- ---------------------------------------------------------------------------
create table if not exists public.return_items (
  id uuid primary key default gen_random_uuid(),
  return_id uuid not null references public.returns(id) on delete cascade,
  order_item_id uuid references public.order_items(id) on delete set null,
  product_id uuid references public.products(id) on delete set null,
  product_name text not null default '',
  quantity int not null check (quantity > 0),
  unit_price numeric(12,2) not null default 0 check (unit_price >= 0),
  line_total numeric(12,2) not null default 0 check (line_total >= 0),
  reason text
);
create index if not exists return_items_return_idx on public.return_items (return_id);

create table if not exists public.return_evidence (
  id uuid primary key default gen_random_uuid(),
  return_id uuid not null references public.returns(id) on delete cascade,
  url text not null,
  media_type text not null default 'image' check (media_type in ('image','video')),
  uploaded_by uuid references public.profiles(id),
  created_at timestamptz not null default now()
);
create index if not exists return_evidence_return_idx on public.return_evidence (return_id);

create table if not exists public.return_inspections (
  id uuid primary key default gen_random_uuid(),
  return_id uuid not null references public.returns(id) on delete cascade,
  inspector_id uuid references public.profiles(id),
  serial_number text,
  checklist jsonb not null default '{}'::jsonb,
  accessories_received text,
  physical_damage text,
  missing_components text,
  notes text,
  decision text check (decision in ('accept','reject','repair','replace','refund')),
  created_at timestamptz not null default now()
);
create index if not exists return_inspections_return_idx on public.return_inspections (return_id);

create table if not exists public.return_events (
  id uuid primary key default gen_random_uuid(),
  return_id uuid not null references public.returns(id) on delete cascade,
  status text not null,
  note text,
  actor_id uuid references public.profiles(id),
  created_at timestamptz not null default now()
);
create index if not exists return_events_return_idx on public.return_events (return_id, created_at);

create table if not exists public.warranty_claims (
  id uuid primary key default gen_random_uuid(),
  reference text,
  order_id uuid references public.orders(id) on delete cascade,
  customer_id uuid references public.customers(id) on delete cascade,
  product_id uuid references public.products(id) on delete set null,
  serial_number text,
  warranty_type text,
  provider text,
  start_date date,
  end_date date,
  description text not null default '',
  status text not null default 'submitted' check (status in (
    'submitted','under_review','awaiting_info','approved','rejected','in_progress','resolved','completed','cancelled'
  )),
  resolution text,
  created_by uuid references public.profiles(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index if not exists warranty_reference_uidx on public.warranty_claims (reference) where reference is not null;
create index if not exists warranty_customer_idx on public.warranty_claims (customer_id);

-- ---------------------------------------------------------------------------
-- refunds: extend status + audit
-- ---------------------------------------------------------------------------
alter table public.refunds add column if not exists return_id uuid references public.returns(id) on delete set null;
alter table public.refunds add column if not exists payment_method text;
alter table public.refunds add column if not exists reference text;
alter table public.refunds add column if not exists authorised_by uuid references public.profiles(id);
alter table public.refunds add column if not exists completed_at timestamptz;
alter table public.refunds add column if not exists notes text;

do $$ begin
  alter table public.refunds drop constraint if exists refunds_status_check;
  alter table public.refunds add constraint refunds_status_check check (status in (
    'pending_review','approved','awaiting_payment','processing','completed','failed','cancelled','recorded'
  ));
exception when others then null; end $$;

create table if not exists public.refund_events (
  id uuid primary key default gen_random_uuid(),
  refund_id uuid not null references public.refunds(id) on delete cascade,
  status text not null,
  note text,
  actor_id uuid references public.profiles(id),
  created_at timestamptz not null default now()
);
create index if not exists refund_events_refund_idx on public.refund_events (refund_id, created_at);

-- replacement linkage on orders
alter table public.orders add column if not exists replacement_of_order_id uuid references public.orders(id);

-- ---------------------------------------------------------------------------
-- Private evidence storage
-- ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public)
values ('return-evidence','return-evidence', false)
on conflict (id) do nothing;

drop policy if exists return_evidence_insert on storage.objects;
create policy return_evidence_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'return-evidence' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists return_evidence_select on storage.objects;
create policy return_evidence_select on storage.objects for select to authenticated
  using (
    bucket_id = 'return-evidence' and (
      (storage.foldername(name))[1] = auth.uid()::text
      or public.current_profile_role() in ('owner','manager','sales_assistant')
    )
  );

-- ---------------------------------------------------------------------------
-- Helper: has this customer purchased / owns order
-- ---------------------------------------------------------------------------
create or replace function public.owns_order(p_order_id uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.orders o
    where o.id = p_order_id
      and (o.user_id = auth.uid() or exists (
        select 1 from public.customers c where c.id = o.customer_id and c.user_id = auth.uid()
      ))
  );
$$;

-- ---------------------------------------------------------------------------
-- Helper: owns a return (customer_id is customers.id; auth.uid is profiles.id)
-- ---------------------------------------------------------------------------
create or replace function public.owns_return(p_return_id uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.returns r
    join public.customers c on c.id = r.customer_id
    where r.id = p_return_id and c.user_id = auth.uid()
  ) or exists (
    select 1 from public.returns r join public.orders o on o.id = r.order_id
    where r.id = p_return_id and o.user_id = auth.uid()
  );
$$;

-- ---------------------------------------------------------------------------
-- Submit return (customer)
-- ---------------------------------------------------------------------------
create or replace function public.submit_return(
  p_order_id uuid,
  p_items jsonb,
  p_reason text,
  p_details text,
  p_resolution text
) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_order public.orders%rowtype;
  v_return_id uuid;
  v_ref text;
  v_item jsonb;
  v_oi public.order_items%rowtype;
  v_qty int;
  v_already int;
  v_line_total numeric(12,2);
  v_total numeric(12,2) := 0;
  v_count int := 0;
begin
  select * into v_order from public.orders where id = p_order_id;
  if not found then raise exception 'Order not found'; end if;
  if not public.owns_order(p_order_id) then raise exception 'You cannot return this order'; end if;
  if v_order.status not in ('delivered') then raise exception 'Only delivered orders can be returned'; end if;
  if p_resolution not in ('refund','replacement','repair') then raise exception 'Invalid resolution'; end if;
  if p_items is null or jsonb_array_length(p_items) = 0 then raise exception 'Select at least one item'; end if;

  if p_reason = 'change_of_mind' then
    if not exists (
      select 1 from public.shipments s
      where s.order_id = p_order_id and s.delivered_at is not null and s.delivered_at > now() - interval '7 days'
    ) then
      raise exception 'Change-of-mind returns must be requested within 7 days of delivery';
    end if;
  end if;

  v_ref := 'RET-' || to_char(now(),'YYYY') || '-' || lpad(nextval('public.return_ref_seq')::text, 5, '0');

  insert into public.returns (reference, order_id, customer_id, reason, reason_category, details, preferred_resolution, status, created_by, quantity)
  values (v_ref, p_order_id, v_order.customer_id, coalesce(p_reason,'Other'), coalesce(p_reason,'other'), nullif(p_details,''), p_resolution, 'requested', auth.uid(), 1)
  returning id into v_return_id;

  for v_item in select * from jsonb_array_elements(p_items) loop
    v_qty := coalesce((v_item->>'quantity')::int, 0);
    if v_qty <= 0 then raise exception 'Invalid quantity'; end if;
    select * into v_oi from public.order_items where id = (v_item->>'order_item_id')::uuid and order_id = p_order_id;
    if not found then raise exception 'Item does not belong to order'; end if;
    select coalesce(sum(ri.quantity),0) into v_already
      from public.return_items ri
      join public.returns r on r.id = ri.return_id
      where ri.order_item_id = v_oi.id and r.status not in ('cancelled','rejected');
    if v_already > 0 then raise exception 'A return already exists for this item'; end if;
    if v_qty + v_already > v_oi.quantity then raise exception 'Return quantity exceeds purchased quantity'; end if;
    v_line_total := v_oi.unit_price * v_qty;
    v_total := v_total + v_line_total;
    insert into public.return_items (return_id, order_item_id, product_id, product_name, quantity, unit_price, line_total, reason)
    values (v_return_id, v_oi.id, v_oi.product_id, v_oi.product_name, v_qty, v_oi.unit_price, v_line_total, p_reason);
    v_count := v_count + 1;
  end loop;

  update public.returns set quantity = v_count, updated_at = now() where id = v_return_id;
  insert into public.return_events (return_id, status, note, actor_id) values (v_return_id, 'requested', 'Request submitted', auth.uid());

  return jsonb_build_object('id', v_return_id, 'reference', v_ref, 'items', v_count, 'amount', v_total);
end;
$$;

-- ---------------------------------------------------------------------------
-- Staff: set return status (validated transitions)
-- ---------------------------------------------------------------------------
create or replace function public.staff_set_return_status(p_return_id uuid, p_status text, p_note text)
returns void language plpgsql security definer set search_path = public as $$
declare v_status text;
begin
  if public.current_profile_role() not in ('owner','manager','sales_assistant') then
    raise exception 'You cannot change returns';
  end if;
  select status into v_status from public.returns where id = p_return_id for update;
  if not found then raise exception 'Return not found'; end if;
  if v_status = p_status then return; end if;
  if not (
    (v_status = 'requested' and p_status in ('under_review','awaiting_info','approved','rejected','cancelled')) or
    (v_status = 'under_review' and p_status in ('awaiting_info','approved','rejected','cancelled')) or
    (v_status = 'awaiting_info' and p_status in ('under_review','approved','rejected','cancelled')) or
    (v_status = 'approved' and p_status in ('awaiting_shipment','rejected','cancelled')) or
    (v_status = 'awaiting_shipment' and p_status in ('received','cancelled')) or
    (v_status = 'received' and p_status in ('inspecting','awaiting_info','cancelled')) or
    (v_status = 'inspecting' and p_status in ('resolution_approved','awaiting_info','rejected','cancelled')) or
    (v_status = 'resolution_approved' and p_status in ('refund_processing','replacement_preparing','completed','cancelled')) or
    (v_status = 'refund_processing' and p_status in ('completed','cancelled')) or
    (v_status = 'replacement_preparing' and p_status in ('completed','cancelled'))
  ) then
    raise exception 'That return status change is not allowed';
  end if;

  update public.returns set status = p_status, updated_at = now(),
    received_at = case when p_status = 'received' then now() else received_at end,
    inspection_completed_at = case when p_status = 'resolution_approved' then now() else inspection_completed_at end,
    completed_at = case when p_status = 'completed' then now() else completed_at end
  where id = p_return_id;

  insert into public.return_events (return_id, status, note, actor_id) values (p_return_id, p_status, p_note, auth.uid());
end;
$$;

-- ---------------------------------------------------------------------------
-- Staff: record inspection
-- ---------------------------------------------------------------------------
create or replace function public.record_return_inspection(p_return_id uuid, p_payload jsonb)
returns void language plpgsql security definer set search_path = public as $$
begin
  if public.current_profile_role() not in ('owner','manager','sales_assistant') then
    raise exception 'You cannot record inspections';
  end if;
  if not exists (select 1 from public.returns where id = p_return_id) then raise exception 'Return not found'; end if;
  insert into public.return_inspections (return_id, inspector_id, serial_number, checklist, accessories_received, physical_damage, missing_components, notes, decision)
  values (
    p_return_id, auth.uid(),
    p_payload->>'serial_number', coalesce(p_payload->'checklist','{}'::jsonb),
    p_payload->>'accessories_received', p_payload->>'physical_damage',
    p_payload->>'missing_components', p_payload->>'notes', p_payload->>'decision'
  );
  insert into public.return_events (return_id, status, note, actor_id)
  values (p_return_id, 'inspecting', 'Inspection recorded: ' || coalesce(p_payload->>'decision','recorded'), auth.uid());
end;
$$;

-- ---------------------------------------------------------------------------
-- Refund: authorise (owner/manager) — never completes payment
-- ---------------------------------------------------------------------------
create or replace function public.authorise_refund(p_return_id uuid, p_amount numeric, p_method text, p_note text)
returns uuid language plpgsql security definer set search_path = public as $$
declare v_order public.orders%rowtype; v_refund_id uuid; v_refunded numeric;
begin
  if public.current_profile_role() not in ('owner','manager') then
    raise exception 'Only the owner or manager can authorise refunds';
  end if;
  select o.* into v_order from public.returns r join public.orders o on o.id = r.order_id where r.id = p_return_id;
  if not found then raise exception 'Return not found'; end if;
  if p_amount is null or p_amount <= 0 then raise exception 'Refund amount must be positive'; end if;
  select coalesce(sum(amount),0) into v_refunded from public.refunds
    where order_id = v_order.id and status in ('approved','awaiting_payment','processing','completed','recorded');
  if v_refunded + p_amount > v_order.total then
    raise exception 'Refund exceeds amount paid (% refunded of %)', v_refunded, v_order.total;
  end if;

  insert into public.refunds (order_id, return_id, amount, reason, status, payment_method, authorised_by, notes)
  values (v_order.id, p_return_id, p_amount, 'Return ' || p_return_id::text, 'approved', coalesce(p_method,'original'), auth.uid(), p_note)
  returning id into v_refund_id;

  insert into public.refund_events (refund_id, status, note, actor_id) values (v_refund_id, 'approved', 'Refund authorised', auth.uid());
  update public.returns set status = 'refund_processing', resolution = 'refund', updated_at = now() where id = p_return_id;
  insert into public.return_events (return_id, status, note, actor_id) values (p_return_id, 'refund_processing', 'Refund authorised', auth.uid());

  return v_refund_id;
end;
$$;

-- ---------------------------------------------------------------------------
-- Refund: confirm manual payment (owner/manager) — requires reference
-- ---------------------------------------------------------------------------
create or replace function public.confirm_refund(p_refund_id uuid, p_reference text)
returns void language plpgsql security definer set search_path = public as $$
declare v_status text; v_return uuid;
begin
  if public.current_profile_role() not in ('owner','manager') then
    raise exception 'Only the owner or manager can confirm refunds';
  end if;
  if p_reference is null or char_length(trim(p_reference)) < 3 then
    raise exception 'A transaction reference is required to confirm payment';
  end if;
  select status, return_id into v_status, v_return from public.refunds where id = p_refund_id for update;
  if not found then raise exception 'Refund not found'; end if;
  if v_status = 'completed' then raise exception 'Refund already completed'; end if;
  if v_status not in ('approved','awaiting_payment','processing') then
    raise exception 'Refund cannot be confirmed from status %', v_status;
  end if;

  update public.refunds set status = 'completed', reference = trim(p_reference), completed_at = now() where id = p_refund_id;
  insert into public.refund_events (refund_id, status, note, actor_id) values (p_refund_id, 'completed', 'Payment confirmed: ' || p_reference, auth.uid());
  if v_return is not null then
    insert into public.return_events (return_id, status, note, actor_id) values (v_return, 'completed', 'Refund completed', auth.uid());
    update public.returns set status = 'completed', completed_at = now(), updated_at = now() where id = v_return;
  end if;
end;
$$;

-- ---------------------------------------------------------------------------
-- Replacement order (owner/manager) with stock check
-- ---------------------------------------------------------------------------
create or replace function public.create_replacement_order(p_return_id uuid)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  v_return public.returns%rowtype; v_order public.orders%rowtype;
  v_new_id uuid; v_number text; v_line record; v_avail int; v_total numeric(12,2) := 0;
begin
  if public.current_profile_role() not in ('owner','manager') then
    raise exception 'Only the owner or manager can create replacements';
  end if;
  select * into v_return from public.returns where id = p_return_id;
  if not found then raise exception 'Return not found'; end if;
  if v_return.status not in ('resolution_approved','approved') then raise exception 'Return is not approved for replacement'; end if;
  if v_return.replacement_order_id is not null then raise exception 'Replacement already created'; end if;
  select * into v_order from public.orders where id = v_return.order_id;

  for v_line in select * from public.return_items where return_id = p_return_id loop
    select greatest(owned_qty - reserved_qty,0) + greatest(supplier_qty - supplier_reserved_qty,0) into v_avail
      from public.inventory_balances where product_id = v_line.product_id;
    if coalesce(v_avail,0) < v_line.quantity then
      raise exception 'Insufficient stock for %', v_line.product_name;
    end if;
    v_total := v_total + v_line.unit_price * v_line.quantity;
  end loop;

  v_number := 'REP-' || to_char(now(),'YYYY') || '-' || lpad(nextval('public.return_ref_seq')::text,5,'0');
  insert into public.orders (order_number, user_id, customer_id, guest_name, guest_phone, guest_email, delivery_location,
    status, subtotal, discount, delivery_fee, total, replacement_of_order_id)
  values (v_number, v_order.user_id, v_order.customer_id, v_order.guest_name, v_order.guest_phone, v_order.guest_email,
    v_order.delivery_location, 'confirmed', 0, 0, 0, 0, v_order.id)
  returning id into v_new_id;

  for v_line in select * from public.return_items where return_id = p_return_id loop
    insert into public.order_items (order_id, product_id, product_name, quantity, unit_price, line_total, fulfilment)
    values (v_new_id, v_line.product_id, v_line.product_name, v_line.quantity, 0, 0,
      case when exists (select 1 from public.inventory_balances where product_id=v_line.product_id and owned_qty-reserved_qty >= v_line.quantity) then 'owned' else 'supplier' end);
  end loop;

  update public.returns set replacement_order_id = v_new_id, status = 'replacement_preparing', updated_at = now() where id = p_return_id;
  insert into public.return_events (return_id, status, note, actor_id) values (p_return_id, 'replacement_preparing', 'Replacement order ' || v_number, auth.uid());
  insert into public.order_status_history (order_id, status, note, actor_id) values (v_new_id, 'confirmed', 'Replacement for return ' || v_return.reference, auth.uid());

  return v_new_id;
end;
$$;

-- ---------------------------------------------------------------------------
-- Warranty claim (customer) + staff status
-- ---------------------------------------------------------------------------
create or replace function public.submit_warranty_claim(p_order_id uuid, p_payload jsonb)
returns uuid language plpgsql security definer set search_path = public as $$
declare v_id uuid; v_ref text; v_cust uuid;
begin
  if not public.owns_order(p_order_id) then raise exception 'You cannot claim warranty for this order'; end if;
  select customer_id into v_cust from public.orders where id = p_order_id;
  v_ref := 'WAR-' || to_char(now(),'YYYY') || '-' || lpad(nextval('public.return_ref_seq')::text,5,'0');
  insert into public.warranty_claims (reference, order_id, customer_id, product_id, serial_number, warranty_type, provider, start_date, end_date, description, created_by)
  values (v_ref, p_order_id, v_cust, nullif(p_payload->>'product_id','')::uuid, p_payload->>'serial_number',
    p_payload->>'warranty_type', p_payload->>'provider', nullif(p_payload->>'start_date','')::date,
    nullif(p_payload->>'end_date','')::date, coalesce(p_payload->>'description',''), auth.uid())
  returning id into v_id;
  return v_id;
end;
$$;

create or replace function public.staff_set_warranty_status(p_claim_id uuid, p_status text, p_note text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if public.current_profile_role() not in ('owner','manager','sales_assistant') then
    raise exception 'You cannot change warranty claims';
  end if;
  update public.warranty_claims set status = p_status, resolution = coalesce(p_note, resolution), updated_at = now() where id = p_claim_id;
  if not found then raise exception 'Claim not found'; end if;
end;
$$;

-- ---------------------------------------------------------------------------
-- Notifications: return events + refund status
-- ---------------------------------------------------------------------------
create or replace function public.tg_notify_return_event()
returns trigger language plpgsql security definer set search_path = public as $$
declare v_return public.returns%rowtype; v_user uuid;
begin
  select * into v_return from public.returns where id = new.return_id;
  select user_id into v_user from public.customers where id = v_return.customer_id;
  if v_user is null then return new; end if;
  insert into public.notifications (user_id, title, body, href, order_id, event_key)
  values (v_user, 'Return ' || coalesce(v_return.reference, new.return_id::text) || ' update',
    'Your return request is now ' || replace(new.status,'_',' '),
    '/account?tab=returns', v_return.order_id, 'ret:' || new.return_id::text || ':' || new.status)
  on conflict (order_id, event_key) where event_key is not null do nothing;
  return new;
end;
$$;
drop trigger if exists return_event_notify on public.return_events;
create trigger return_event_notify after insert on public.return_events for each row execute function public.tg_notify_return_event();

create or replace function public.tg_notify_refund_event()
returns trigger language plpgsql security definer set search_path = public as $$
declare v_return public.returns%rowtype; v_user uuid;
begin
  select * into v_return from public.returns where id = new.return_id;
  select user_id into v_user from public.customers where id = v_return.customer_id;
  if v_user is null then return new; end if;
  insert into public.notifications (user_id, title, body, href, order_id, event_key)
  values (v_user, 'Refund update',
    'A refund is now ' || replace(new.status,'_',' '),
    '/account?tab=returns', v_return.order_id, 'ref:' || new.id::text || ':' || new.status)
  on conflict (order_id, event_key) where event_key is not null do nothing;
  return new;
end;
$$;
drop trigger if exists refund_event_notify on public.refunds;
create trigger refund_event_notify after insert or update of status on public.refunds for each row execute function public.tg_notify_refund_event();

-- ---------------------------------------------------------------------------
-- RLS for new tables (deny-by-default; ownership or staff)
-- ---------------------------------------------------------------------------
alter table public.return_items enable row level security;
alter table public.return_evidence enable row level security;
alter table public.return_inspections enable row level security;
alter table public.return_events enable row level security;
alter table public.warranty_claims enable row level security;
alter table public.refund_events enable row level security;

drop policy if exists return_items_select on public.return_items;
create policy return_items_select on public.return_items for select using (
  public.owns_return(return_id) or public.current_profile_role() in ('owner','manager','sales_assistant')
);

drop policy if exists return_evidence_select on public.return_evidence;
create policy return_evidence_select on public.return_evidence for select using (
  public.owns_return(return_id) or public.current_profile_role() in ('owner','manager','sales_assistant')
);

drop policy if exists return_inspections_select on public.return_inspections;
create policy return_inspections_select on public.return_inspections for select using (
  public.owns_return(return_id) or public.current_profile_role() in ('owner','manager','sales_assistant')
);

drop policy if exists return_events_select on public.return_events;
create policy return_events_select on public.return_events for select using (
  public.owns_return(return_id) or public.current_profile_role() in ('owner','manager','sales_assistant')
);

drop policy if exists return_evidence_insert_own on public.return_evidence;
create policy return_evidence_insert_own on public.return_evidence for insert with check (public.owns_return(return_id));

drop policy if exists warranty_select on public.warranty_claims;
create policy warranty_select on public.warranty_claims for select using (
  customer_id in (select id from public.customers where user_id = auth.uid())
  or public.current_profile_role() in ('owner','manager','sales_assistant')
);

drop policy if exists refund_events_select on public.refund_events;
create policy refund_events_select on public.refund_events for select using (
  exists (select 1 from public.refunds f where f.id = refund_id and public.owns_return(f.return_id))
  or public.current_profile_role() in ('owner','manager')
);

drop policy if exists returns_select_customer on public.returns;
create policy returns_select_customer on public.returns for select using (
  customer_id in (select id from public.customers where user_id = auth.uid())
);

-- ---------------------------------------------------------------------------
-- Grants
-- ---------------------------------------------------------------------------
grant usage on sequence public.return_ref_seq to authenticated;
grant select on public.return_items, public.return_evidence, public.return_inspections, public.return_events,
  public.warranty_claims, public.refund_events to authenticated;
grant select, insert on public.return_evidence to authenticated;
grant select, insert on public.returns to authenticated;
grant select on public.refunds to authenticated;

revoke all on function public.submit_return(uuid,jsonb,text,text,text) from public;
revoke all on function public.staff_set_return_status(uuid,text,text) from public;
revoke all on function public.record_return_inspection(uuid,jsonb) from public;
revoke all on function public.authorise_refund(uuid,numeric,text,text) from public;
revoke all on function public.confirm_refund(uuid,text) from public;
revoke all on function public.create_replacement_order(uuid) from public;
revoke all on function public.submit_warranty_claim(uuid,jsonb) from public;
revoke all on function public.staff_set_warranty_status(uuid,text,text) from public;

grant execute on function public.submit_return(uuid,jsonb,text,text,text) to authenticated;
grant execute on function public.staff_set_return_status(uuid,text,text) to authenticated;
grant execute on function public.record_return_inspection(uuid,jsonb) to authenticated;
grant execute on function public.authorise_refund(uuid,numeric,text,text) to authenticated;
grant execute on function public.confirm_refund(uuid,text) to authenticated;
grant execute on function public.create_replacement_order(uuid) to authenticated;
grant execute on function public.submit_warranty_claim(uuid,jsonb) to authenticated;
grant execute on function public.staff_set_warranty_status(uuid,text,text) to authenticated;