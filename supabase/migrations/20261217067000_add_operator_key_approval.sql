-- Whether the admin allowed a user to use the key of the operator (docs/features.md, F9). The
-- admin has access anyway. Users cannot change it: they may only update their e-mail address
-- (see create_profiles), so the flag is set by the server with the secret key.
alter table public.profiles
  add column operator_key_approved boolean not null default false;
