-- Invoice immutability (SHARED DB — requires approval; NOT applied automatically).
-- Issued invoices must not be freely editable. Remove the client UPDATE policy so
-- only the service role (server) can write invoices, and protect the financial
-- snapshot of PAID invoices while still allowing an audited VOID transition.
-- Corrections to a paid invoice are performed by voiding it and issuing a new
-- invoice, so the original financial history is never mutated.

drop policy if exists invoices_staff_update on public.invoices;

create or replace function public.invoice_immutable_guard()
returns trigger
language plpgsql
as $fn$
declare
  financial_changed boolean;
begin
  financial_changed := (
       new.subtotal is distinct from old.subtotal
    or new.discount is distinct from old.discount
    or new.delivery_fee is distinct from old.delivery_fee
    or new.tax is distinct from old.tax
    or new.total is distinct from old.total
    or new.amount_paid is distinct from old.amount_paid
    or new.balance is distinct from old.balance
    or new.payment_reference is distinct from old.payment_reference
    or new.snapshot is distinct from old.snapshot
  );

  if old.payment_status = 'paid' then
    if financial_changed then
      raise exception 'Paid invoice % financial snapshot is immutable', old.invoice_number;
    end if;
    if new.status is distinct from old.status
       and not (old.status is distinct from 'void' and new.status = 'void') then
      raise exception 'Paid invoice % may only be voided (status -> void), not set to %', old.invoice_number, new.status;
    end if;
  end if;

  return new;
end;
$fn$;

drop trigger if exists trg_invoice_immutable on public.invoices;
create trigger trg_invoice_immutable
  before update on public.invoices
  for each row execute function public.invoice_immutable_guard();