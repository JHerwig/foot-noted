-- The personal API key of a user for a provider (docs/features.md, F9). The key is stored
-- encrypted by the server; the column holds only the ciphertext. `hint` is the end of the key,
-- shown so that a user can tell which key is stored.
create table public.user_api_keys (
  user_id uuid not null references auth.users (id) on delete cascade,
  provider text not null constraint user_api_keys_provider check (provider in ('claude')),
  ciphertext text not null,
  hint text not null constraint user_api_keys_hint_length check (char_length(hint) <= 8),
  updated_at timestamptz not null default now(),
  primary key (user_id, provider)
);

alter table public.user_api_keys enable row level security;

-- Default deny, and no policy at all: the keys never go through the Data API, not even to their
-- owner. Only the server with the secret key reads and writes them.
revoke all on public.user_api_keys from anon, authenticated;
