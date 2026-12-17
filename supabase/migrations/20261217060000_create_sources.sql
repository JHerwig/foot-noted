-- Private bucket for the uploaded PDFs. The size ceiling matches the default MAX_FILE_MB; only
-- PDFs are accepted by declared type, and the server checks the content after the upload.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('sources', 'sources', false, 20971520, array['application/pdf'])
on conflict (id) do nothing;

-- storage.objects has RLS on and no policy for anon or authenticated: only the server, with the
-- secret key, creates signed upload URLs and reads or removes objects.

create table public.sources (
  id uuid primary key default gen_random_uuid(),
  notebook_id uuid not null references public.notebooks (id) on delete cascade,
  name text not null
    constraint sources_name_length check (char_length(name) between 1 and 120),
  storage_path text not null unique,
  size_bytes bigint not null
    constraint sources_size_positive check (size_bytes > 0),
  status text not null default 'uploading'
    constraint sources_status_known check (status in ('uploading', 'processing', 'ready', 'failed')),
  failure_reason text,
  page_count integer
    constraint sources_page_count_positive check (page_count is null or page_count > 0),
  original_date timestamptz,
  original_date_origin text
    constraint sources_date_origin_known check (original_date_origin in ('xmp', 'info')),
  created_at timestamptz not null default now()
);

create index sources_notebook_id_created_at_idx on public.sources (notebook_id, created_at);

alter table public.sources enable row level security;

-- Default deny. Users only read; creating and changing sources happens through the server with the
-- secret key, so status, page count and dates cannot be set from the Data API.
revoke all on public.sources from anon, authenticated;
grant select on public.sources to authenticated;

create policy "users read the sources of their notebooks"
  on public.sources for select to authenticated
  using (
    exists (
      select 1 from public.notebooks
      where notebooks.id = sources.notebook_id and notebooks.owner_id = (select auth.uid())
    )
  );

-- Creates a source only for the owner's notebook and only while it holds fewer than p_max_sources.
-- The advisory lock serializes concurrent uploads, so two requests for the last slot cannot both
-- succeed. Uploads that were never completed for an hour give their slot back first. The storage
-- path is built here from ids, never from the file name.
create function public.create_source_within_limit(
  p_owner_id uuid,
  p_notebook_id uuid,
  p_name text,
  p_size_bytes bigint,
  p_max_sources integer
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

  perform pg_advisory_xact_lock(hashtext('sources:' || p_notebook_id::text));

  delete from public.sources s
  where s.notebook_id = p_notebook_id
    and s.status = 'uploading'
    and s.created_at < now() - interval '1 hour';

  if (select count(*) from public.sources s where s.notebook_id = p_notebook_id) >= p_max_sources then
    raise exception 'source limit reached' using errcode = 'P0001';
  end if;

  v_path := p_owner_id::text || '/' || p_notebook_id::text || '/' || v_id::text || '.pdf';
  insert into public.sources (id, notebook_id, name, size_bytes, storage_path)
  values (v_id, p_notebook_id, p_name, p_size_bytes, v_path);

  return query select v_id, v_path;
end;
$$;

revoke all on function public.create_source_within_limit(uuid, uuid, text, bigint, integer)
  from public, anon, authenticated;
grant execute on function public.create_source_within_limit(uuid, uuid, text, bigint, integer)
  to service_role;
