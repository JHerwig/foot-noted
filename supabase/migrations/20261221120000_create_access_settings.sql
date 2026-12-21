-- Who may use the accesses that the operator shares (docs/features.md, F9). Per access the admin
-- decides: "all" lets every user use it, "approved" only users the admin approved
-- (profiles.operator_key_approved) and the admin.
create table public.access_settings (
  access text primary key
    constraint access_settings_access_known check (access in ('operator', 'cloudflare', 'groq')),
  scope text not null
    constraint access_settings_scope_known check (scope in ('all', 'approved'))
);

-- What applies until the admin changes it. The rows are never inserted or deleted through the API,
-- so every access has exactly one setting.
insert into public.access_settings (access, scope)
values ('operator', 'approved'), ('cloudflare', 'all'), ('groq', 'all');

alter table public.access_settings enable row level security;

revoke all on public.access_settings from anon, authenticated;
grant select on public.access_settings to authenticated;
-- Only the scope can change. The grant alone does not decide who: the policy below does.
grant update (scope) on public.access_settings to authenticated;

create policy "signed-in users read the settings"
  on public.access_settings for select to authenticated
  using (true);

create policy "admins change the scope"
  on public.access_settings for update to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));
