-- Invoice immutability (SHARED DB — requires approval; NOT applied automatically).
-- Issued invoices must not be freely editable. Remove the client UPDATE policy so
-- only the service role (server) can write invoices, and block any post-payment
-- change to the financial snapshot even from the server.

drop policy if exists invoices_staff_update on public.invoices;

-- Prevent silent mutation of a paid invoice's financial snapshot.
create or replace function public.invoice_immutable_guard()
returns trigger
language plpgsql
as $$
begin
  if old.payment_status = 'paid'
     and (new.status is distinct from old.status
          or new.payment_status is distinct from old.payment_status
          or new.subtotal is distinct from old.subtotal
          or new.discount is distinct from old.discount
          or new.delivery_fee is distinct from old.delivery_fee
          or new.tax is distinct from old.tax
          or new.total is distinct from old.total
          or new.amount_paid is distinct from old.amount_paid
          or new.balance is distinct from old.balance
          or new.payment_reference is distinct from old.payment_reference
          or new.snapshot is distinct from old.snapshot)
  then
    raise exception 'Paid invoice % is immutable', old.invoice_number;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_invoice_immutable on public.invoices;
create trigger trg_invoice_immutable
  before update on public.invoices
  for each row execute function public.invoice_immutable_guard();