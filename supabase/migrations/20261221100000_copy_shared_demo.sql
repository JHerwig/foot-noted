-- Copies the shared demo into a notebook of an ordinary user: the ready sources with their pages and
-- chunks (no new extraction) and the whole history, whose citations are rewritten to the new
-- sources. The copy gets demo_kind 'copy' and belongs to the user alone. The files are copied by
-- the server afterwards: the result names them as pairs of the old and the new path.
--
-- Only the server calls it, with the secret key, because it takes the user as argument and the
-- quota as limit. Raises 42501 for an admin, P0002 without a shared demo, 23505 when the user has a
-- copy already and P0001 when the files would not fit into p_max_bytes.
create function public.copy_shared_demo(p_user_id uuid, p_max_bytes bigint)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_demo public.notebooks%rowtype;
  v_notebook uuid := gen_random_uuid();
  v_source public.sources%rowtype;
  v_new uuid;
  v_new_path text;
  v_files jsonb := '[]'::jsonb;
begin
  if exists (select 1 from public.profiles p where p.id = p_user_id and p.role = 'admin') then
    raise exception 'Admins do not copy the demo' using errcode = '42501';
  end if;

  select * into v_demo from public.notebooks n where n.demo_kind = 'shared';
  if not found then
    raise exception 'There is no shared demo' using errcode = 'P0002';
  end if;

  perform pg_advisory_xact_lock(hashtext('sources-quota:' || p_user_id::text));

  if exists (
    select 1 from public.notebooks n where n.owner_id = p_user_id and n.demo_kind = 'copy'
  ) then
    raise exception 'The user has a copy already' using errcode = '23505';
  end if;

  if public.storage_used_bytes(p_user_id) + (
    select coalesce(sum(s.size_bytes), 0)
    from public.sources s
    where s.notebook_id = v_demo.id and s.status = 'ready'
  ) > p_max_bytes then
    raise exception 'The storage quota would be exceeded' using errcode = 'P0001';
  end if;

  insert into public.notebooks (id, name, owner_id, demo_kind)
  values (v_notebook, v_demo.name, p_user_id, 'copy');

  insert into public.chat_exchanges (notebook_id, question, result, created_at)
  select v_notebook, e.question, e.result, e.created_at
  from public.chat_exchanges e
  where e.notebook_id = v_demo.id;

  for v_source in
    select * from public.sources s
    where s.notebook_id = v_demo.id and s.status = 'ready'
    order by s.created_at, s.id
  loop
    v_new := gen_random_uuid();
    v_new_path := p_user_id::text || '/' || v_notebook::text || '/' || v_new::text || '.pdf';

    insert into public.sources (
      id, notebook_id, name, storage_path, size_bytes, status, page_count, original_date,
      original_date_origin, language, unreadable_pages, created_at
    )
    values (
      v_new, v_notebook, v_source.name, v_new_path, v_source.size_bytes, 'ready',
      v_source.page_count, v_source.original_date, v_source.original_date_origin,
      v_source.language, v_source.unreadable_pages, v_source.created_at
    );

    insert into public.source_pages (source_id, page_number, text)
    select v_new, sp.page_number, sp.text
    from public.source_pages sp
    where sp.source_id = v_source.id;

    insert into public.source_chunks (source_id, chunk_index, page_number, language, text)
    select v_new, sc.chunk_index, sc.page_number, sc.language, sc.text
    from public.source_chunks sc
    where sc.source_id = v_source.id;

    -- The ids are random, so one old id never appears as part of another text.
    update public.chat_exchanges e
    set result = replace(e.result::text, v_source.id::text, v_new::text)::jsonb
    where e.notebook_id = v_notebook;

    v_files := v_files || jsonb_build_object('from', v_source.storage_path, 'to', v_new_path);
  end loop;

  return jsonb_build_object('notebookId', v_notebook, 'files', v_files);
end;
$$;

revoke all on function public.copy_shared_demo(uuid, bigint) from public, anon, authenticated;
grant execute on function public.copy_shared_demo(uuid, bigint) to service_role;
