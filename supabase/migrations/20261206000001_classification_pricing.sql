-- Automatic classification and verifiable reference pricing (additive).
alter table public.products add column if not exists reference_price_basis text;
alter table public.products add column if not exists collections text[];

comment on column public.products.reference_price_basis is 'Documented basis for comparison_price: previous_oremitech_price, manufacturer_rrp, or other_verified_reference. Null means no valid discount basis.';
comment on column public.products.collections is 'Manual override of automatic collections. Null = use automatic classification; empty array = excluded from all collections.';

create index if not exists products_collections_idx on public.products using gin (collections);

-- Bestsellers from actual paid/delivered order lines only.
create or replace function public.bestseller_product_ids(p_limit int default 12)
returns table (product_id uuid, units bigint)
language sql stable security definer set search_path = public
as $$
  select oi.product_id, sum(oi.quantity)::bigint as units
  from public.order_items oi
  join public.orders o on o.id = oi.order_id
  where o.status in ('paid','delivered') and oi.product_id is not null
  group by oi.product_id
  order by units desc
  limit greatest(1, least(coalesce(p_limit,12),50));
$$;