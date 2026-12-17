-- Searches the chunks of one source. A question looks at every source of a notebook on its own, so
-- each source brings its best passages and one slow or failing source does not hide the others.
-- It runs as the caller, so row level security limits it to the caller's own sources.
create function public.search_chunks_of_source(
  p_source_id uuid,
  p_query text,
  p_limit integer
)
returns table (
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
  select chunk.page_number, chunk.chunk_index, chunk.text,
         case chunk.language
           when 'german' then ts_rank(chunk.search, websearch_to_tsquery('german', p_query))
           when 'english' then ts_rank(chunk.search, websearch_to_tsquery('english', p_query))
           else ts_rank(chunk.search, websearch_to_tsquery('simple', p_query))
         end as rank
  from public.source_chunks as chunk
  join public.sources as source on source.id = chunk.source_id
  where chunk.source_id = p_source_id
    and source.status = 'ready'
    and (
      (chunk.language = 'german' and chunk.search @@ websearch_to_tsquery('german', p_query))
      or (chunk.language = 'english' and chunk.search @@ websearch_to_tsquery('english', p_query))
      or (chunk.language = 'simple' and chunk.search @@ websearch_to_tsquery('simple', p_query))
    )
  order by rank desc, chunk.chunk_index
  limit p_limit;
$$;

revoke all on function public.search_chunks_of_source(uuid, text, integer) from public, anon;
grant execute on function public.search_chunks_of_source(uuid, text, integer) to authenticated;
