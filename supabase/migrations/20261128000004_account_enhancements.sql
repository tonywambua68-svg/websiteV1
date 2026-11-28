-- Phase 2 account enhancements (additive, idempotent, RLS-preserving).
-- Structured address fields (keep existing location for backward compatibility).
alter table public.customer_addresses add column if not exists county text;
alter table public.customer_addresses add column if not exists town text;
alter table public.customer_addresses add column if not exists estate text;
alter table public.customer_addresses add column if not exists street text;
alter table public.customer_addresses add column if not exists house text;

-- Returns may reference a specific purchased product.
alter table public.returns add column if not exists product_id uuid references public.products(id) on delete set null;

-- Customers may update/delete their own reviews (status forced back to pending).
drop policy if exists reviews_update_own on public.product_reviews;
create policy reviews_update_own on public.product_reviews
  for update using (user_id = auth.uid()) with check (user_id = auth.uid());
drop policy if exists reviews_delete_own on public.product_reviews;
create policy reviews_delete_own on public.product_reviews
  for delete using (user_id = auth.uid());

create or replace function public.reviews_force_pending_update()
returns trigger language plpgsql as $$
begin
  new.status := 'pending';
  return new;
end;
$$;
drop trigger if exists reviews_force_pending_update on public.product_reviews;
create trigger reviews_force_pending_update before update on public.product_reviews
  for each row execute function public.reviews_force_pending_update();

-- Customers may submit return requests for their own orders.
drop policy if exists returns_insert_own on public.returns;
create policy returns_insert_own on public.returns
  for insert with check (
    exists (
      select 1 from public.orders o
      join public.customers c on c.id = o.customer_id
      where o.id = returns.order_id and c.user_id = auth.uid()
    )
  );

-- Customers may view refunds attached to their own orders.
drop policy if exists refunds_select_own on public.refunds;
create policy refunds_select_own on public.refunds
  for select using (
    exists (
      select 1 from public.orders o
      join public.customers c on c.id = o.customer_id
      where o.id = refunds.order_id and c.user_id = auth.uid()
    )
  );

grant select, insert, update, delete on public.customer_addresses to authenticated;
grant select, insert on public.returns to authenticated;
grant select on public.refunds to authenticated;