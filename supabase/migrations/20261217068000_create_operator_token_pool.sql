-- One pool of tokens for everyone who uses the key of the operator (docs/features.md, F9). The
-- admin sets the limit and the window. When the window is over, the pool is free again.
create table public.operator_token_pool (
  id boolean primary key default true constraint operator_token_pool_single_row check (id),
  token_limit bigint not null constraint operator_token_pool_limit check (token_limit > 0),
  window_seconds integer not null
    constraint operator_token_pool_window check (window_seconds between 60 and 2592000),
  window_started_at timestamptz not null default now(),
  used_tokens bigint not null default 0 constraint operator_token_pool_used check (used_tokens >= 0)
);

insert into public.operator_token_pool (token_limit, window_seconds) values (200000, 86400);

alter table public.operator_token_pool enable row level security;
revoke all on public.operator_token_pool from anon, authenticated;

-- Starts a new window once the old one is over, and returns the pool. Only the server calls it.
create function public.pool_status()
returns public.operator_token_pool
language plpgsql
security definer
set search_path = ''
as $$
declare
  pool public.operator_token_pool;
begin
  update public.operator_token_pool
    set used_tokens = 0, window_started_at = now()
    where now() >= window_started_at + make_interval(secs => window_seconds)
    returning * into pool;
  if not found then
    select * into pool from public.operator_token_pool;
  end if;
  return pool;
end;
$$;

-- Counts tokens in one statement, so that parallel questions do not lose each other's usage.
create function public.pool_add_tokens(tokens bigint)
returns public.operator_token_pool
language plpgsql
security definer
set search_path = ''
as $$
declare
  pool public.operator_token_pool;
begin
  perform public.pool_status();
  update public.operator_token_pool
    set used_tokens = used_tokens + greatest(tokens, 0)
    where id
    returning * into pool;
  return pool;
end;
$$;

revoke all on function public.pool_status() from public, anon, authenticated;
revoke all on function public.pool_add_tokens(bigint) from public, anon, authenticated;
grant execute on function public.pool_status() to service_role;
grant execute on function public.pool_add_tokens(bigint) to service_role;
