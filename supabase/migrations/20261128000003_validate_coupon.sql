-- Server-side coupon preview for checkout. Mirrors the validation in place_order
-- (active, within dates, usage limit, min order) and returns the computed discount.
-- The browser never supplies the discount; place_order re-validates at order time.
create or replace function public.validate_coupon(p_code text, p_subtotal numeric)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_code text := upper(trim(coalesce(p_code, '')));
  v_row public.coupons%rowtype;
  v_discount numeric(12,2) := 0;
begin
  if v_code = '' then
    return jsonb_build_object('valid', false, 'message', 'Enter a coupon code.');
  end if;
  if p_subtotal is null or p_subtotal <= 0 then
    return jsonb_build_object('valid', false, 'message', 'Add items before applying a coupon.');
  end if;

  select * into v_row
  from public.coupons
  where code = v_code
    and is_active
    and (starts_at is null or starts_at <= now())
    and (ends_at is null or ends_at >= now())
    and (usage_limit is null or used_count < usage_limit)
  for update;

  if not found then
    return jsonb_build_object('valid', false, 'message', 'That coupon is invalid, expired, or fully used.');
  end if;

  if v_row.min_order is not null and p_subtotal < v_row.min_order then
    return jsonb_build_object('valid', false, 'message', 'This coupon requires a minimum spend of ' || to_char(v_row.min_order, 'FM999,999,999.00') || '.');
  end if;

  if v_row.discount_type = 'percent' then
    v_discount := round(p_subtotal * (v_row.amount / 100.0), 2);
  else
    v_discount := least(v_row.amount, p_subtotal);
  end if;
  v_discount := least(v_discount, p_subtotal);

  return jsonb_build_object(
    'valid', true,
    'code', v_row.code,
    'discount_type', v_row.discount_type,
    'amount', v_row.amount,
    'discount', v_discount
  );
end;
$$;

grant execute on function public.validate_coupon(text, numeric) to anon, authenticated;