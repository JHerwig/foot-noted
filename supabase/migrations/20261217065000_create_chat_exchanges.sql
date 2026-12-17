-- One row per question and its outcome, so that the history of a notebook survives a reload. The
-- outcome is stored as it was shown, including the name of every source, so that a citation of a
-- source that was deleted later still says where it came from.
create table public.chat_exchanges (
  id uuid primary key default gen_random_uuid(),
  notebook_id uuid not null references public.notebooks (id) on delete cascade,
  question text not null
    constraint chat_exchanges_question_length check (char_length(question) between 1 and 1000),
  result jsonb not null,
  created_at timestamptz not null default now()
);

create index chat_exchanges_notebook_id_created_at_idx
  on public.chat_exchanges (notebook_id, created_at);

alter table public.chat_exchanges enable row level security;

-- Default deny. Users only read their own history; writing and clearing happen through the server
-- with the secret key, so nobody can put words into a history through the Data API.
revoke all on public.chat_exchanges from anon, authenticated;
grant select on public.chat_exchanges to authenticated;

create policy "users read the history of their notebooks"
  on public.chat_exchanges for select to authenticated
  using (
    exists (
      select 1 from public.notebooks
      where notebooks.id = chat_exchanges.notebook_id and notebooks.owner_id = (select auth.uid())
    )
  );
