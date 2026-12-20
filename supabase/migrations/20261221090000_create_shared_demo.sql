-- Creates the shared demo for the signed-in admin: an empty notebook called Demo. A function does
-- it, because nobody may set demo_kind through the API. The unique index of the shared demo
-- rejects a second one with a duplicate key error.
create function public.create_shared_demo()
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid;
begin
  if not (select public.is_admin()) then
    raise exception 'Only admins create the shared demo' using errcode = '42501';
  end if;

  insert into public.notebooks (name, owner_id, demo_kind)
  values ('Demo', (select auth.uid()), 'shared')
  returning id into v_id;
  return v_id;
end;
$$;

-- Whether there is a shared demo. Users cannot read it, but they need to know whether they can copy
-- it, and a boolean reveals nothing else.
create function public.shared_demo_exists()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.notebooks where demo_kind = 'shared');
$$;

revoke all on function public.create_shared_demo() from public, anon;
revoke all on function public.shared_demo_exists() from public, anon;
grant execute on function public.create_shared_demo() to authenticated;
grant execute on function public.shared_demo_exists() to authenticated;
