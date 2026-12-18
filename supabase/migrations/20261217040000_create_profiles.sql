-- Profiles hold everything about a user that Supabase Auth does not (ADR 0005, ADR 0006).
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  username text not null unique
    constraint profiles_username_format check (username ~ '^[a-z0-9._-]{3,32}$'),
  email text
    constraint profiles_email_format check (email is null or email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  role text not null default 'user'
    constraint profiles_role_known check (role in ('user', 'admin')),
  is_protected boolean not null default false,
  created_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

-- Default deny: Supabase grants new tables to anon and authenticated, take that away first.
revoke all on public.profiles from anon, authenticated;

-- Users may read their own row and change only their e-mail address. role, is_protected and
-- username are therefore not writable through the Data API, whatever the policies say.
grant select on public.profiles to authenticated;
grant update (email) on public.profiles to authenticated;

create policy "users read their own profile"
  on public.profiles for select to authenticated
  using (id = (select auth.uid()));

create policy "users update their own profile"
  on public.profiles for update to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));
