-- The shared demo notebook: one notebook of an admin that all admins share with everything in it.
-- Admins read it, rename it and delete it. Every other notebook of an admin stays private, and so
-- does the copy of the demo that a user makes.

-- shared: the demo of the admins. copy: the copy of the demo that belongs to a user.
create type public.demo_kind as enum ('shared', 'copy');

-- The kind is not in the insert and update grants of notebooks. It is only set by functions that
-- judge the role of the caller, so nobody marks a notebook as demo through the public API.
alter table public.notebooks add column demo_kind public.demo_kind;

-- At most one shared demo. The constant makes every shared row the same key. Copies are not
-- limited.
create unique index notebooks_single_shared_demo
  on public.notebooks ((true))
  where demo_kind = 'shared';

-- Whether the signed-in user is an admin. profiles is only readable by its owner, so this reads it
-- with the rights of the function.
create function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.profiles
    where profiles.id = (select auth.uid()) and profiles.role = 'admin'
  );
$$;

revoke all on function public.is_admin() from public, anon;
grant execute on function public.is_admin() to authenticated;

create policy "admins read the shared demo"
  on public.notebooks for select to authenticated
  using ((select public.is_admin()) and demo_kind = 'shared');

-- Only the name is writable (column grant), so another admin cannot change anything else.
create policy "admins rename the shared demo"
  on public.notebooks for update to authenticated
  using ((select public.is_admin()) and demo_kind = 'shared')
  with check ((select public.is_admin()));

create policy "admins delete the shared demo"
  on public.notebooks for delete to authenticated
  using ((select public.is_admin()) and demo_kind = 'shared');

-- Everything in the shared demo is read only. It is written with the secret key, as for any other
-- notebook.
create policy "admins read the sources of the shared demo"
  on public.sources for select to authenticated
  using (
    (select public.is_admin())
    and exists (
      select 1 from public.notebooks
      where notebooks.id = sources.notebook_id and notebooks.demo_kind = 'shared'
    )
  );

create policy "admins read the pages of the shared demo"
  on public.source_pages for select to authenticated
  using (
    (select public.is_admin())
    and exists (
      select 1
      from public.sources
      join public.notebooks on notebooks.id = sources.notebook_id
      where sources.id = source_pages.source_id and notebooks.demo_kind = 'shared'
    )
  );

create policy "admins read the chunks of the shared demo"
  on public.source_chunks for select to authenticated
  using (
    (select public.is_admin())
    and exists (
      select 1
      from public.sources
      join public.notebooks on notebooks.id = sources.notebook_id
      where sources.id = source_chunks.source_id and notebooks.demo_kind = 'shared'
    )
  );

create policy "admins read the history of the shared demo"
  on public.chat_exchanges for select to authenticated
  using (
    (select public.is_admin())
    and exists (
      select 1 from public.notebooks
      where notebooks.id = chat_exchanges.notebook_id and notebooks.demo_kind = 'shared'
    )
  );
