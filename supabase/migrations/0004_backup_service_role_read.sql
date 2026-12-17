-- 0004: allow the server-side backup key to read the application tables.
-- service_role bypasses RLS; these grants provide table-level SELECT access.
-- The browser uses the publishable key and cannot assume this role.

grant select on table public.cards, public.review_log to service_role;
