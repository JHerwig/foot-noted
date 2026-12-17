-- Counters for the rate limits on login and registration. They live in Postgres so that they
-- survive restarts and hold across serverless instances.
create table public.rate_limit_hits (
  key text not null,
  hit_at timestamptz not null
);

create index rate_limit_hits_key_hit_at_idx on public.rate_limit_hits (key, hit_at);
create index rate_limit_hits_hit_at_idx on public.rate_limit_hits (hit_at);

-- Default deny: no policy, and no table privileges for the API roles. Only the function below
-- touches the table.
alter table public.rate_limit_hits enable row level security;
revoke all on public.rate_limit_hits from public, anon, authenticated;

-- Records one hit and returns every hit of the key inside the window, including the new one.
-- Hits older than a day are far outside every window and get removed on the way.
create function public.record_rate_limit_hit(
  p_key text,
  p_now timestamptz,
  p_window_seconds integer
)
returns setof timestamptz
language plpgsql
security definer
set search_path = ''
as $$
begin
  delete from public.rate_limit_hits where hit_at < p_now - interval '1 day';
  insert into public.rate_limit_hits (key, hit_at) values (p_key, p_now);

  return query
    select hit_at
    from public.rate_limit_hits
    where key = p_key and hit_at > p_now - make_interval(secs => p_window_seconds)
    order by hit_at;
end;
$$;

revoke all on function public.record_rate_limit_hit(text, timestamptz, integer)
  from public, anon, authenticated;
grant execute on function public.record_rate_limit_hit(text, timestamptz, integer)
  to service_role;
