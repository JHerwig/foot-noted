-- The access a user picked by hand in the chat (docs/features.md, F9). Null is "Auto": the active
-- accesses in the order of the list. Like the rest of the row it never gives an access that is
-- not available.
alter table public.access_preferences
  add column preferred text
    constraint access_preferences_preferred_known check (
      preferred in ('own', 'operator', 'cloudflare', 'groq')
    );

grant insert (preferred) on public.access_preferences to authenticated;
grant update (preferred) on public.access_preferences to authenticated;
