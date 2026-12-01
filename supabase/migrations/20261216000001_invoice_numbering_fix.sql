-- Invoice numbering fix (SHARED DB — requires approval; NOT applied automatically).
-- Root cause: service_role lacks USAGE on invoice_number_seq, so nextval() fails
-- and allocate_invoice_number() errors (previously masked by an epoch fallback).
grant usage, select on sequence public.invoice_number_seq to service_role, authenticated, anon;

-- Make the (already-applied) function visible to PostgREST without a restart.
notify pgrst, 'reload schema';