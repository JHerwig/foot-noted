-- The column came from a migration that never landed in main and exists only in the cloud
-- database. The choice of an access lives in access_preferences.preferred. "if exists" keeps the
-- migration working where the column never existed, as in every database built from this repo.
alter table public.profiles
  drop constraint if exists profiles_preferred_agent_known;

alter table public.profiles
  drop column if exists preferred_agent;
