-- User roles table: maps a user id to a single role (SUPER_ADMIN, ORGANIZER, JUDGE).
-- Roles are stored here, not in JWT claims, so the backend always decides access.
-- Sign-up is disabled; only server admin code (seed / invite flows) creates users.

create table public.user_roles (
  user_id  text primary key references auth."user"(id) on delete cascade,
  role     text not null check (role in ('SUPER_ADMIN', 'ORGANIZER', 'JUDGE')),
  created_at timestamptz not null default now()
);

alter table public.user_roles enable row level security;

-- A user can read their own role (needed by the app to decide where to redirect).
create policy "user_roles_select_own" on public.user_roles
  for select to authenticated
  using ((select auth.uid()) = user_id);

-- Only service_role (server admin code) may insert, update, or delete rows.
-- No insert/update/delete policies for authenticated means those are blocked.

grant select on public.user_roles to authenticated;
