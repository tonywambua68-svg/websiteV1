-- The categories RLS policy (categories_write) already restricts writes to
-- owner/manager, but the `authenticated` role was missing table-level write
-- privileges, causing "permission denied for table categories" on image upload
-- and other category edits. Grant the privileges; RLS still governs access.
grant insert, update, delete on public.categories to authenticated;