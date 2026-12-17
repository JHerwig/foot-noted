-- Owners may rename their notebooks. Only the name is writable, so neither the owner nor the
-- timestamps can be changed through the Data API.
grant update (name) on public.notebooks to authenticated;

create policy "users rename their own notebooks"
  on public.notebooks for update to authenticated
  using (owner_id = (select auth.uid()))
  with check (owner_id = (select auth.uid()));

create function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger notebooks_set_updated_at
  before update on public.notebooks
  for each row execute function public.set_updated_at();
