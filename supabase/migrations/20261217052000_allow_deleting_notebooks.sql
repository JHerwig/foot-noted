-- Owners may delete their notebooks. Everything that belongs to a notebook later (sources, chunks,
-- chats) references it with on delete cascade and goes with it.
grant delete on public.notebooks to authenticated;

create policy "users delete their own notebooks"
  on public.notebooks for delete to authenticated
  using (owner_id = (select auth.uid()));
