-- Creates a profile only while fewer than p_max_accounts exist. The advisory lock serializes
-- concurrent registrations, so two requests for the last slot cannot both succeed.
create function public.create_profile_within_limit(
  p_id uuid,
  p_username text,
  p_max_accounts integer
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform pg_advisory_xact_lock(hashtext('registration-limit'));

  if (select count(*) from public.profiles) >= p_max_accounts then
    raise exception 'account limit reached' using errcode = 'P0001';
  end if;

  insert into public.profiles (id, username) values (p_id, p_username);
end;
$$;

-- Only our server, using the secret key, may call it.
revoke all on function public.create_profile_within_limit(uuid, text, integer)
  from public, anon, authenticated;
grant execute on function public.create_profile_within_limit(uuid, text, integer)
  to service_role;
