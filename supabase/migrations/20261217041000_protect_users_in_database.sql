-- Protected users and admins must stay intact even when the Supabase APIs are called directly
-- (ADR 0006). The functions run as their owner because the Auth service has no access to profiles.

create function public.guard_protected_auth_user_update()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if (new.encrypted_password is distinct from old.encrypted_password
      or new.email is distinct from old.email)
     and exists (select 1 from public.profiles where id = old.id and is_protected) then
    raise exception 'This account is protected and its credentials cannot be changed.'
      using errcode = '42501';
  end if;
  return new;
end;
$$;

create function public.guard_protected_auth_user_delete()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if exists (
    select 1 from public.profiles
    where id = old.id and (is_protected or role = 'admin')
  ) then
    raise exception 'This account is protected and cannot be deleted.' using errcode = '42501';
  end if;
  return old;
end;
$$;

create function public.guard_protected_profile_update()
returns trigger
language plpgsql
as $$
begin
  if new.email is distinct from old.email and old.is_protected then
    raise exception 'This account is protected and its e-mail address cannot be changed.'
      using errcode = '42501';
  end if;
  return new;
end;
$$;

revoke all on function public.guard_protected_auth_user_update() from public, anon, authenticated;
revoke all on function public.guard_protected_auth_user_delete() from public, anon, authenticated;
revoke all on function public.guard_protected_profile_update() from public, anon, authenticated;

create trigger guard_protected_auth_user_update
  before update on auth.users
  for each row execute function public.guard_protected_auth_user_update();

create trigger guard_protected_auth_user_delete
  before delete on auth.users
  for each row execute function public.guard_protected_auth_user_delete();

create trigger guard_protected_profile_update
  before update on public.profiles
  for each row execute function public.guard_protected_profile_update();
