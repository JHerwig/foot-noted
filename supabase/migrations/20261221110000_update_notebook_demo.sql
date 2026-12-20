-- Renames a notebook and sets whether it is the shared demo, in one transaction, so that a failing
-- step leaves name and demo status as they were. Only admins call it. The notebook has to be one of
-- the admin or the shared demo, which every admin may rename and switch off. Nobody sets demo_kind
-- through the API (ADR 0016), so the function is the way.
--
-- Raises 42501 for a user who is no admin, P0002 for a notebook the admin cannot see, P0003 for a
-- copy that is to become the demo and P0004 when another shared demo exists and p_replace is false.
-- With p_replace the other demo loses its mark and is private to its owner again.
create function public.update_notebook_demo(
  p_notebook_id uuid,
  p_name text,
  p_shared boolean,
  p_replace boolean
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := (select auth.uid());
  v_notebook public.notebooks%rowtype;
  v_other uuid;
begin
  if not (select public.is_admin()) then
    raise exception 'Only admins change the demo' using errcode = '42501';
  end if;

  -- One shared demo at a time: concurrent changes wait for each other.
  perform pg_advisory_xact_lock(hashtext('shared-demo'));

  select * into v_notebook
  from public.notebooks n
  where n.id = p_notebook_id and (n.owner_id = v_user or n.demo_kind = 'shared');
  if not found then
    raise exception 'Notebook not found' using errcode = 'P0002';
  end if;

  if p_shared and v_notebook.demo_kind is distinct from 'shared' then
    if v_notebook.demo_kind = 'copy' then
      raise exception 'A copy cannot become the demo' using errcode = 'P0003';
    end if;

    select n.id into v_other from public.notebooks n where n.demo_kind = 'shared';
    if v_other is not null then
      if not p_replace then
        raise exception 'There is a shared demo already' using errcode = 'P0004';
      end if;
      update public.notebooks set demo_kind = null where id = v_other;
    end if;
    update public.notebooks set demo_kind = 'shared' where id = p_notebook_id;
  elsif not p_shared and v_notebook.demo_kind = 'shared' then
    update public.notebooks set demo_kind = null where id = p_notebook_id;
  end if;

  update public.notebooks set name = p_name where id = p_notebook_id;
end;
$$;

revoke all on function public.update_notebook_demo(uuid, text, boolean, boolean) from public, anon;
grant execute on function public.update_notebook_demo(uuid, text, boolean, boolean)
  to authenticated;
