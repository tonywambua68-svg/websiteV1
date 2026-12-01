-- Invoice numbering fix (SHARED DB — requires approval; NOT applied automatically).
-- Root cause: allocate_invoice_number() runs as SECURITY INVOKER and the caller
-- (service_role) has no USAGE on invoice_number_seq, so nextval() fails.
-- Least privilege: make the function SECURITY DEFINER (owned by postgres) so it
-- can read the sequence, and allow EXECUTE only for service_role. No sequence
-- privileges are granted to anon/authenticated/service_role.

create or replace function public.allocate_invoice_number()
returns text
language plpgsql
security definer
set search_path = public
as $fn$
declare
  v_year text := to_char(now(), 'YYYY');
  v_seq bigint;
begin
  v_seq := nextval('public.invoice_number_seq');
  return 'INV-' || v_year || '-' || lpad(v_seq::text, 6, '0');
end;
$fn$;

revoke all on function public.allocate_invoice_number() from public;
revoke execute on function public.allocate_invoice_number() from anon, authenticated;
grant execute on function public.allocate_invoice_number() to service_role;

-- Make the already-applied function visible to PostgREST without a restart.
notify pgrst, 'reload schema';