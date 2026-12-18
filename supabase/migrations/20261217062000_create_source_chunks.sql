-- The search configuration chosen for a source (ADR 0010), detected after the extraction.
alter table public.sources
  add column language text
    constraint sources_language_known check (language in ('german', 'english', 'simple'));

-- Passages of at most one page each, with a full-text vector built in the language of the source.
-- The vector is generated, so it can never disagree with the text.
create table public.source_chunks (
  id uuid primary key default gen_random_uuid(),
  source_id uuid not null references public.sources (id) on delete cascade,
  chunk_index integer not null
    constraint source_chunks_index_not_negative check (chunk_index >= 0),
  page_number integer not null
    constraint source_chunks_page_positive check (page_number > 0),
  language text not null
    constraint source_chunks_language_known check (language in ('german', 'english', 'simple')),
  text text not null,
  search tsvector generated always as (
    case language
      when 'german' then to_tsvector('german', text)
      when 'english' then to_tsvector('english', text)
      else to_tsvector('simple', text)
    end
  ) stored,
  unique (source_id, chunk_index)
);

create index source_chunks_search_idx on public.source_chunks using gin (search);

alter table public.source_chunks enable row level security;

revoke all on public.source_chunks from anon, authenticated;
grant select on public.source_chunks to authenticated;

create policy "users read the chunks of their sources"
  on public.source_chunks for select to authenticated
  using (
    exists (
      select 1
      from public.sources
      join public.notebooks on notebooks.id = sources.notebook_id
      where sources.id = source_chunks.source_id and notebooks.owner_id = (select auth.uid())
    )
  );

-- Replaces the chunks of a source and records its language in one transaction.
create function public.save_source_chunks(p_source_id uuid, p_language text, p_chunks jsonb)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.sources set language = p_language where id = p_source_id;
  delete from public.source_chunks where source_id = p_source_id;
  insert into public.source_chunks (source_id, chunk_index, page_number, language, text)
  select p_source_id,
         (chunk ->> 'chunkIndex')::integer,
         (chunk ->> 'pageNumber')::integer,
         p_language,
         chunk ->> 'text'
  from jsonb_array_elements(p_chunks) as chunk;
end;
$$;

revoke all on function public.save_source_chunks(uuid, text, jsonb) from public, anon, authenticated;
grant execute on function public.save_source_chunks(uuid, text, jsonb) to service_role;

-- Searches the sources of one notebook. It runs as the caller, so row level security limits the
-- result to the caller's own sources whatever notebook id is passed. Each language is queried
-- with its own configuration and a constant query, which keeps the GIN index usable.
create function public.search_source_chunks(
  p_notebook_id uuid,
  p_query text,
  p_limit integer
)
returns table (
  source_id uuid,
  source_name text,
  page_number integer,
  chunk_index integer,
  text text,
  rank real
)
language sql
stable
security invoker
set search_path = ''
as $$
  select chunk.source_id, source.name, chunk.page_number, chunk.chunk_index, chunk.text,
         case chunk.language
           when 'german' then ts_rank(chunk.search, websearch_to_tsquery('german', p_query))
           when 'english' then ts_rank(chunk.search, websearch_to_tsquery('english', p_query))
           else ts_rank(chunk.search, websearch_to_tsquery('simple', p_query))
         end as rank
  from public.source_chunks as chunk
  join public.sources as source on source.id = chunk.source_id
  where source.notebook_id = p_notebook_id
    and source.status = 'ready'
    and (
      (chunk.language = 'german' and chunk.search @@ websearch_to_tsquery('german', p_query))
      or (chunk.language = 'english' and chunk.search @@ websearch_to_tsquery('english', p_query))
      or (chunk.language = 'simple' and chunk.search @@ websearch_to_tsquery('simple', p_query))
    )
  order by rank desc, chunk.source_id, chunk.chunk_index
  limit p_limit;
$$;

revoke all on function public.search_source_chunks(uuid, text, integer) from public, anon;
grant execute on function public.search_source_chunks(uuid, text, integer) to authenticated;
