-- The agent a user asks with (docs/features.md, F9). Null means: the first one they may use. Users
-- cannot write it through the Data API (they may only update their e-mail address, see
-- create_profiles); the server sets it after checking that the user may use the agent.
alter table public.profiles
  add column preferred_agent text
    constraint profiles_preferred_agent_known check (preferred_agent in ('claude', 'free-tier'));
