-- The choice of a user among the accesses (docs/features.md, F9): the order in which they are
-- tried and the ones the user switched off. A user who never chose has no row and gets the order
-- of the admin. What a user may use at all is decided elsewhere (settings, approval, stored key):
-- a row never gives an access that is not available.
create table public.access_preferences (
  user_id uuid primary key references auth.users (id) on delete cascade,
  -- Every access exactly once.
  access_order text[] not null
    constraint access_preferences_order_complete check (
      cardinality(access_order) = 4
      and access_order <@ array['own', 'operator', 'cloudflare', 'groq']
      and array['own', 'operator', 'cloudflare', 'groq'] <@ access_order
    ),
  inactive text[] not null default '{}'
    constraint access_preferences_inactive_known check (
      inactive <@ array['own', 'operator', 'cloudflare', 'groq']
    )
);

alter table public.access_preferences enable row level security;

revoke all on public.access_preferences from anon, authenticated;
grant select on public.access_preferences to authenticated;
grant insert (user_id, access_order, inactive) on public.access_preferences to authenticated;
-- user_id is in the grant because an upsert names it. The policy keeps it the id of the caller.
grant update (user_id, access_order, inactive) on public.access_preferences to authenticated;

create policy "users read their own choice"
  on public.access_preferences for select to authenticated
  using (user_id = (select auth.uid()));

create policy "users make their own choice"
  on public.access_preferences for insert to authenticated
  with check (user_id = (select auth.uid()));

create policy "users change their own choice"
  on public.access_preferences for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));
