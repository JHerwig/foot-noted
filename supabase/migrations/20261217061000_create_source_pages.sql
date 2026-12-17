-- The extracted text, one row per page, so that chunking and citations can point to a page.
create table public.source_pages (
  source_id uuid not null references public.sources (id) on delete cascade,
  page_number integer not null
    constraint source_pages_number_positive check (page_number > 0),
  text text not null,
  primary key (source_id, page_number)
);

alter table public.source_pages enable row level security;

revoke all on public.source_pages from anon, authenticated;
grant select on public.source_pages to authenticated;

create policy "users read the pages of their sources"
  on public.source_pages for select to authenticated
  using (
    exists (
      select 1
      from public.sources
      join public.notebooks on notebooks.id = sources.notebook_id
      where sources.id = source_pages.source_id and notebooks.owner_id = (select auth.uid())
    )
  );

-- Stores the result of a successful extraction and marks the source ready in one transaction, so
-- a source is never "ready" without its pages. Only a source that is still being processed
-- changes, which makes a repeated call harmless.
create function public.save_extracted_source(
  p_source_id uuid,
  p_page_count integer,
  p_pages jsonb,
  p_original_date timestamptz,
  p_original_date_origin text
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_updated integer;
begin
  update public.sources
  set status = 'ready',
      failure_reason = null,
      page_count = p_page_count,
      original_date = p_original_date,
      original_date_origin = p_original_date_origin
  where id = p_source_id and status = 'processing';
  get diagnostics v_updated = row_count;
  if v_updated = 0 then
    return false;
  end if;

  insert into public.source_pages (source_id, page_number, text)
  select p_source_id, (page ->> 'pageNumber')::integer, page ->> 'text'
  from jsonb_array_elements(p_pages) as page;
  return true;
end;
$$;

revoke all on function public.save_extracted_source(uuid, integer, jsonb, timestamptz, text)
  from public, anon, authenticated;
grant execute on function public.save_extracted_source(uuid, integer, jsonb, timestamptz, text)
  to service_role;
