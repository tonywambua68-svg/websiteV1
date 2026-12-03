-- Reliable customer unsubscribe that works regardless of the anon UPDATE policy.
-- Security definer so it can update the row; anon/authenticated may only call it
-- with an email address. Idempotent.
create or replace function public.newsletter_unsubscribe(p_email text)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_count integer;
begin
  update public.newsletter_subscriptions
  set status = 'unsubscribed',
      unsubscribed_at = now()
  where lower(email) = lower(trim(p_email))
    and status <> 'unsubscribed';
  get diagnostics v_count = row_count;
  return v_count;
end;
$$;

revoke all on function public.newsletter_unsubscribe(text) from public;
grant execute on function public.newsletter_unsubscribe(text) to anon, authenticated;