-- Notebooks belong to one user. The owner is set by the database, never by the client, and RLS
-- limits every access to the owner's rows (ADR 0006).
create table public.notebooks (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null
    constraint notebooks_name_valid
    check (name = btrim(name) and char_length(name) between 1 and 80),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index notebooks_owner_id_created_at_idx on public.notebooks (owner_id, created_at desc);

alter table public.notebooks enable row level security;

-- Default deny, then grant only what the app needs. owner_id is not in the insert grant, so a
-- request that names an owner is refused.
revoke all on public.notebooks from anon, authenticated;
grant select on public.notebooks to authenticated;
grant insert (name) on public.notebooks to authenticated;

create policy "users read their own notebooks"
  on public.notebooks for select to authenticated
  using (owner_id = (select auth.uid()));

create policy "users create their own notebooks"
  on public.notebooks for insert to authenticated
  with check (owner_id = (select auth.uid()));
