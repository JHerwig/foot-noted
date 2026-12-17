-- Pages of a ready source that have no text, e.g. scanned pages in an otherwise digital PDF. They
-- cannot be searched or cited, so the list names them (docs/features.md, F3).
alter table public.sources
  add column unreadable_pages integer[] not null default '{}';

-- Same function as before, now also recording which pages had no text.
create or replace function public.save_extracted_source(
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
      original_date_origin = p_original_date_origin,
      unreadable_pages = coalesce(
        (
          select array_agg((page ->> 'pageNumber')::integer order by (page ->> 'pageNumber')::integer)
          from jsonb_array_elements(p_pages) as page
          where btrim(page ->> 'text') = ''
        ),
        '{}'
      )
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
