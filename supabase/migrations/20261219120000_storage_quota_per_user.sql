-- The number of sources per notebook is replaced by a storage quota per user (issue #157): the sum
-- of the announced sizes of all sources of all notebooks of a user, uploads in progress included.
drop function public.create_source_within_limit(uuid, uuid, text, bigint, integer);

-- Creates a source only for the owner's notebook and only while the owner's sources plus the new
-- file stay within p_max_bytes. The advisory lock is per user, so parallel uploads, also into
-- different notebooks, cannot both take the last free space. Uploads that were never completed for
-- an hour give their space back first. The storage path is built here from ids, never from the file
-- name. Raises P0001 when the quota would be exceeded and P0002 for a foreign notebook.
create function public.create_source_within_quota(
  p_owner_id uuid,
  p_notebook_id uuid,
  p_name text,
  p_size_bytes bigint,
  p_max_bytes bigint
)
returns table (source_id uuid, source_path text)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid := gen_random_uuid();
  v_path text;
begin
  if not exists (
    select 1 from public.notebooks n where n.id = p_notebook_id and n.owner_id = p_owner_id
  ) then
    raise exception 'notebook not found' using errcode = 'P0002';
  end if;

  perform pg_advisory_xact_lock(hashtext('sources-quota:' || p_owner_id::text));

  delete from public.sources s
  using public.notebooks n
  where s.notebook_id = n.id
    and n.owner_id = p_owner_id
    and s.status = 'uploading'
    and s.created_at < now() - interval '1 hour';

  if public.storage_used_bytes(p_owner_id) + p_size_bytes > p_max_bytes then
    raise exception 'storage quota exceeded' using errcode = 'P0001';
  end if;

  v_path := p_owner_id::text || '/' || p_notebook_id::text || '/' || v_id::text || '.pdf';
  insert into public.sources (id, notebook_id, name, size_bytes, storage_path)
  values (v_id, p_notebook_id, p_name, p_size_bytes, v_path);

  return query select v_id, v_path;
end;
$$;

-- Bytes the sources of all notebooks of a user occupy.
create function public.storage_used_bytes(p_owner_id uuid)
returns bigint
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(sum(s.size_bytes), 0)::bigint
  from public.sources s
  join public.notebooks n on n.id = s.notebook_id
  where n.owner_id = p_owner_id;
$$;

revoke all on function public.create_source_within_quota(uuid, uuid, text, bigint, bigint)
  from public, anon, authenticated;
grant execute on function public.create_source_within_quota(uuid, uuid, text, bigint, bigint)
  to service_role;

revoke all on function public.storage_used_bytes(uuid) from public, anon, authenticated;
grant execute on function public.storage_used_bytes(uuid) to service_role;
