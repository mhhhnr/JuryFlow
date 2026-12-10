-- =============================================================================
-- JuryFlow core schema
-- =============================================================================
-- Table order respects FK dependencies.
-- Every table gets RLS + grants in this same file.
-- Policies use (select auth.uid()) so they evaluate once per statement.
-- =============================================================================

-- ---------------------------------------------------------------------------
-- 1. organizations
-- ---------------------------------------------------------------------------
create table public.organizations (
  id          bigint generated always as identity primary key,
  name        text not null,
  slug        text not null unique,
  created_by  text not null references auth."user"(id) on delete restrict,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index organizations_created_by_idx on public.organizations (created_by);
alter table public.organizations enable row level security;

-- Policy is added after organization_members is created (see below).
-- Only service_role may insert/update/delete organizations.
grant select on public.organizations to authenticated;

-- ---------------------------------------------------------------------------
-- 2. organization_members
-- ---------------------------------------------------------------------------
create table public.organization_members (
  id          bigint generated always as identity primary key,
  org_id      bigint not null references public.organizations(id) on delete cascade,
  user_id     text not null references auth."user"(id) on delete cascade,
  role        text not null check (role in ('OWNER', 'ADMIN', 'MEMBER')),
  created_at  timestamptz not null default now(),
  unique (org_id, user_id)
);
create index org_members_org_idx  on public.organization_members (org_id);
create index org_members_user_idx on public.organization_members (user_id);
alter table public.organization_members enable row level security;

-- A user can see membership rows for orgs they belong to.
create policy "org_members_select_own" on public.organization_members
  for select to authenticated
  using (user_id = (select auth.uid()));

grant select on public.organization_members to authenticated;

-- Now that organization_members exists, add the organizations select policy.
create policy "organizations_select_member" on public.organizations
  for select to authenticated
  using (
    exists (
      select 1 from public.organization_members om
      where om.org_id = id
        and om.user_id = (select auth.uid())
    )
  );

-- ---------------------------------------------------------------------------
-- 3. competitions
-- ---------------------------------------------------------------------------
create table public.competitions (
  id              bigint generated always as identity primary key,
  org_id          bigint not null references public.organizations(id) on delete cascade,
  name            text not null,
  description     text not null default '',
  status          text not null default 'DRAFT'
                    check (status in ('DRAFT','ACTIVE','JUDGING','COMPLETED','ARCHIVED')),
  submission_open  date,
  submission_close date,
  created_by      text not null references auth."user"(id) on delete restrict,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);
create index competitions_org_idx on public.competitions (org_id);
create index competitions_status_idx on public.competitions (status);
alter table public.competitions enable row level security;

-- Organizers in the same org see all competitions in that org.
create policy "competitions_select_org_member" on public.competitions
  for select to authenticated
  using (
    exists (
      select 1 from public.organization_members om
      where om.org_id = competitions.org_id
        and om.user_id = (select auth.uid())
    )
  );

-- Organizers in the same org may insert competitions.
create policy "competitions_insert_org_member" on public.competitions
  for insert to authenticated
  with check (
    exists (
      select 1 from public.organization_members om
      where om.org_id = competitions.org_id
        and om.user_id = (select auth.uid())
    )
  );

-- Organizers in the same org may update competitions.
create policy "competitions_update_org_member" on public.competitions
  for update to authenticated
  using (
    exists (
      select 1 from public.organization_members om
      where om.org_id = competitions.org_id
        and om.user_id = (select auth.uid())
    )
  )
  with check (
    exists (
      select 1 from public.organization_members om
      where om.org_id = competitions.org_id
        and om.user_id = (select auth.uid())
    )
  );

grant select, insert, update on public.competitions to authenticated;

-- ---------------------------------------------------------------------------
-- 4. categories
-- ---------------------------------------------------------------------------
create table public.categories (
  id              bigint generated always as identity primary key,
  competition_id  bigint not null references public.competitions(id) on delete cascade,
  name            text not null,
  sort_order      int  not null default 0,
  created_at      timestamptz not null default now()
);
create index categories_competition_idx on public.categories (competition_id);
alter table public.categories enable row level security;

create policy "categories_select_org_member" on public.categories
  for select to authenticated
  using (
    exists (
      select 1 from public.competitions c
      join public.organization_members om on om.org_id = c.org_id
      where c.id = categories.competition_id
        and om.user_id = (select auth.uid())
    )
  );

create policy "categories_insert_org_member" on public.categories
  for insert to authenticated
  with check (
    exists (
      select 1 from public.competitions c
      join public.organization_members om on om.org_id = c.org_id
      where c.id = categories.competition_id
        and om.user_id = (select auth.uid())
    )
  );

create policy "categories_update_org_member" on public.categories
  for update to authenticated
  using (
    exists (
      select 1 from public.competitions c
      join public.organization_members om on om.org_id = c.org_id
      where c.id = categories.competition_id
        and om.user_id = (select auth.uid())
    )
  )
  with check (
    exists (
      select 1 from public.competitions c
      join public.organization_members om on om.org_id = c.org_id
      where c.id = categories.competition_id
        and om.user_id = (select auth.uid())
    )
  );

create policy "categories_delete_org_member" on public.categories
  for delete to authenticated
  using (
    exists (
      select 1 from public.competitions c
      join public.organization_members om on om.org_id = c.org_id
      where c.id = categories.competition_id
        and om.user_id = (select auth.uid())
    )
  );

grant select, insert, update, delete on public.categories to authenticated;

-- ---------------------------------------------------------------------------
-- 5. judging_rounds
-- ---------------------------------------------------------------------------
create table public.judging_rounds (
  id              bigint generated always as identity primary key,
  competition_id  bigint not null references public.competitions(id) on delete cascade,
  name            text not null,
  round_type      text not null
                    check (round_type in ('AI_HUMAN_SCREENING','EXPERT_JUDGING','FINAL_JUDGING')),
  sort_order      int  not null default 0,
  starts_at       date,
  ends_at         date,
  submission_deadline date,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);
create index judging_rounds_competition_idx on public.judging_rounds (competition_id);
alter table public.judging_rounds enable row level security;

create policy "judging_rounds_select_org_member" on public.judging_rounds
  for select to authenticated
  using (
    exists (
      select 1 from public.competitions c
      join public.organization_members om on om.org_id = c.org_id
      where c.id = judging_rounds.competition_id
        and om.user_id = (select auth.uid())
    )
  );

create policy "judging_rounds_insert_org_member" on public.judging_rounds
  for insert to authenticated
  with check (
    exists (
      select 1 from public.competitions c
      join public.organization_members om on om.org_id = c.org_id
      where c.id = judging_rounds.competition_id
        and om.user_id = (select auth.uid())
    )
  );

create policy "judging_rounds_update_org_member" on public.judging_rounds
  for update to authenticated
  using (
    exists (
      select 1 from public.competitions c
      join public.organization_members om on om.org_id = c.org_id
      where c.id = judging_rounds.competition_id
        and om.user_id = (select auth.uid())
    )
  )
  with check (
    exists (
      select 1 from public.competitions c
      join public.organization_members om on om.org_id = c.org_id
      where c.id = judging_rounds.competition_id
        and om.user_id = (select auth.uid())
    )
  );

create policy "judging_rounds_delete_org_member" on public.judging_rounds
  for delete to authenticated
  using (
    exists (
      select 1 from public.competitions c
      join public.organization_members om on om.org_id = c.org_id
      where c.id = judging_rounds.competition_id
        and om.user_id = (select auth.uid())
    )
  );

grant select, insert, update, delete on public.judging_rounds to authenticated;

-- ---------------------------------------------------------------------------
-- 6. rubrics  (one per competition; can be reused across rounds in future)
-- ---------------------------------------------------------------------------
create table public.rubrics (
  id              bigint generated always as identity primary key,
  competition_id  bigint not null references public.competitions(id) on delete cascade,
  name            text not null default 'Default Rubric',
  is_active       boolean not null default true,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);
create index rubrics_competition_idx on public.rubrics (competition_id);
alter table public.rubrics enable row level security;

create policy "rubrics_select_org_member" on public.rubrics
  for select to authenticated
  using (
    exists (
      select 1 from public.competitions c
      join public.organization_members om on om.org_id = c.org_id
      where c.id = rubrics.competition_id
        and om.user_id = (select auth.uid())
    )
  );

create policy "rubrics_insert_org_member" on public.rubrics
  for insert to authenticated
  with check (
    exists (
      select 1 from public.competitions c
      join public.organization_members om on om.org_id = c.org_id
      where c.id = rubrics.competition_id
        and om.user_id = (select auth.uid())
    )
  );

create policy "rubrics_update_org_member" on public.rubrics
  for update to authenticated
  using (
    exists (
      select 1 from public.competitions c
      join public.organization_members om on om.org_id = c.org_id
      where c.id = rubrics.competition_id
        and om.user_id = (select auth.uid())
    )
  )
  with check (
    exists (
      select 1 from public.competitions c
      join public.organization_members om on om.org_id = c.org_id
      where c.id = rubrics.competition_id
        and om.user_id = (select auth.uid())
    )
  );

create policy "rubrics_delete_org_member" on public.rubrics
  for delete to authenticated
  using (
    exists (
      select 1 from public.competitions c
      join public.organization_members om on om.org_id = c.org_id
      where c.id = rubrics.competition_id
        and om.user_id = (select auth.uid())
    )
  );

grant select, insert, update, delete on public.rubrics to authenticated;

-- ---------------------------------------------------------------------------
-- 7. rubric_criteria
-- ---------------------------------------------------------------------------
create table public.rubric_criteria (
  id          bigint generated always as identity primary key,
  rubric_id   bigint not null references public.rubrics(id) on delete cascade,
  name        text not null,
  weight      numeric(5,2) not null check (weight > 0 and weight <= 100),
  sort_order  int not null default 0,
  created_at  timestamptz not null default now()
);
create index rubric_criteria_rubric_idx on public.rubric_criteria (rubric_id);
alter table public.rubric_criteria enable row level security;

create policy "rubric_criteria_select_org_member" on public.rubric_criteria
  for select to authenticated
  using (
    exists (
      select 1 from public.rubrics r
      join public.competitions c on c.id = r.competition_id
      join public.organization_members om on om.org_id = c.org_id
      where r.id = rubric_criteria.rubric_id
        and om.user_id = (select auth.uid())
    )
  );

create policy "rubric_criteria_insert_org_member" on public.rubric_criteria
  for insert to authenticated
  with check (
    exists (
      select 1 from public.rubrics r
      join public.competitions c on c.id = r.competition_id
      join public.organization_members om on om.org_id = c.org_id
      where r.id = rubric_criteria.rubric_id
        and om.user_id = (select auth.uid())
    )
  );

create policy "rubric_criteria_update_org_member" on public.rubric_criteria
  for update to authenticated
  using (
    exists (
      select 1 from public.rubrics r
      join public.competitions c on c.id = r.competition_id
      join public.organization_members om on om.org_id = c.org_id
      where r.id = rubric_criteria.rubric_id
        and om.user_id = (select auth.uid())
    )
  )
  with check (
    exists (
      select 1 from public.rubrics r
      join public.competitions c on c.id = r.competition_id
      join public.organization_members om on om.org_id = c.org_id
      where r.id = rubric_criteria.rubric_id
        and om.user_id = (select auth.uid())
    )
  );

create policy "rubric_criteria_delete_org_member" on public.rubric_criteria
  for delete to authenticated
  using (
    exists (
      select 1 from public.rubrics r
      join public.competitions c on c.id = r.competition_id
      join public.organization_members om on om.org_id = c.org_id
      where r.id = rubric_criteria.rubric_id
        and om.user_id = (select auth.uid())
    )
  );

grant select, insert, update, delete on public.rubric_criteria to authenticated;

-- ---------------------------------------------------------------------------
-- 8. teams
-- ---------------------------------------------------------------------------
create table public.teams (
  id              bigint generated always as identity primary key,
  competition_id  bigint not null references public.competitions(id) on delete cascade,
  name            text not null,
  created_at      timestamptz not null default now()
);
create index teams_competition_idx on public.teams (competition_id);
alter table public.teams enable row level security;

create policy "teams_select_org_member" on public.teams
  for select to authenticated
  using (
    exists (
      select 1 from public.competitions c
      join public.organization_members om on om.org_id = c.org_id
      where c.id = teams.competition_id
        and om.user_id = (select auth.uid())
    )
  );

create policy "teams_insert_org_member" on public.teams
  for insert to authenticated
  with check (
    exists (
      select 1 from public.competitions c
      join public.organization_members om on om.org_id = c.org_id
      where c.id = teams.competition_id
        and om.user_id = (select auth.uid())
    )
  );

create policy "teams_update_org_member" on public.teams
  for update to authenticated
  using (
    exists (
      select 1 from public.competitions c
      join public.organization_members om on om.org_id = c.org_id
      where c.id = teams.competition_id
        and om.user_id = (select auth.uid())
    )
  )
  with check (
    exists (
      select 1 from public.competitions c
      join public.organization_members om on om.org_id = c.org_id
      where c.id = teams.competition_id
        and om.user_id = (select auth.uid())
    )
  );

create policy "teams_delete_org_member" on public.teams
  for delete to authenticated
  using (
    exists (
      select 1 from public.competitions c
      join public.organization_members om on om.org_id = c.org_id
      where c.id = teams.competition_id
        and om.user_id = (select auth.uid())
    )
  );

grant select, insert, update, delete on public.teams to authenticated;

-- ---------------------------------------------------------------------------
-- 9. team_members
-- ---------------------------------------------------------------------------
create table public.team_members (
  id          bigint generated always as identity primary key,
  team_id     bigint not null references public.teams(id) on delete cascade,
  name        text not null,
  email       text,
  role        text not null default 'MEMBER',
  created_at  timestamptz not null default now()
);
create index team_members_team_idx on public.team_members (team_id);
alter table public.team_members enable row level security;

create policy "team_members_select_org_member" on public.team_members
  for select to authenticated
  using (
    exists (
      select 1 from public.teams t
      join public.competitions c on c.id = t.competition_id
      join public.organization_members om on om.org_id = c.org_id
      where t.id = team_members.team_id
        and om.user_id = (select auth.uid())
    )
  );

create policy "team_members_insert_org_member" on public.team_members
  for insert to authenticated
  with check (
    exists (
      select 1 from public.teams t
      join public.competitions c on c.id = t.competition_id
      join public.organization_members om on om.org_id = c.org_id
      where t.id = team_members.team_id
        and om.user_id = (select auth.uid())
    )
  );

create policy "team_members_update_org_member" on public.team_members
  for update to authenticated
  using (
    exists (
      select 1 from public.teams t
      join public.competitions c on c.id = t.competition_id
      join public.organization_members om on om.org_id = c.org_id
      where t.id = team_members.team_id
        and om.user_id = (select auth.uid())
    )
  )
  with check (
    exists (
      select 1 from public.teams t
      join public.competitions c on c.id = t.competition_id
      join public.organization_members om on om.org_id = c.org_id
      where t.id = team_members.team_id
        and om.user_id = (select auth.uid())
    )
  );

create policy "team_members_delete_org_member" on public.team_members
  for delete to authenticated
  using (
    exists (
      select 1 from public.teams t
      join public.competitions c on c.id = t.competition_id
      join public.organization_members om on om.org_id = c.org_id
      where t.id = team_members.team_id
        and om.user_id = (select auth.uid())
    )
  );

grant select, insert, update, delete on public.team_members to authenticated;

-- ---------------------------------------------------------------------------
-- 10. submissions  (reference: JF-YYYY-NNNN)
-- ---------------------------------------------------------------------------
create table public.submissions (
  id              bigint generated always as identity primary key,
  competition_id  bigint not null references public.competitions(id) on delete cascade,
  team_id         bigint references public.teams(id) on delete set null,
  category_id     bigint references public.categories(id) on delete set null,
  reference       text not null unique,   -- e.g. JF-2027-0001
  title           text not null,
  description     text not null default '',
  status          text not null default 'SUBMITTED'
                    check (status in ('DRAFT','SUBMITTED','WITHDRAWN','DISQUALIFIED')),
  submitted_at    timestamptz,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);
create index submissions_competition_idx on public.submissions (competition_id);
create index submissions_reference_idx   on public.submissions (reference);
alter table public.submissions enable row level security;

create policy "submissions_select_org_member" on public.submissions
  for select to authenticated
  using (
    exists (
      select 1 from public.competitions c
      join public.organization_members om on om.org_id = c.org_id
      where c.id = submissions.competition_id
        and om.user_id = (select auth.uid())
    )
  );

create policy "submissions_insert_org_member" on public.submissions
  for insert to authenticated
  with check (
    exists (
      select 1 from public.competitions c
      join public.organization_members om on om.org_id = c.org_id
      where c.id = submissions.competition_id
        and om.user_id = (select auth.uid())
    )
  );

create policy "submissions_update_org_member" on public.submissions
  for update to authenticated
  using (
    exists (
      select 1 from public.competitions c
      join public.organization_members om on om.org_id = c.org_id
      where c.id = submissions.competition_id
        and om.user_id = (select auth.uid())
    )
  )
  with check (
    exists (
      select 1 from public.competitions c
      join public.organization_members om on om.org_id = c.org_id
      where c.id = submissions.competition_id
        and om.user_id = (select auth.uid())
    )
  );

grant select, insert, update on public.submissions to authenticated;

-- ---------------------------------------------------------------------------
-- 11. audit_logs  (append-only; no update/delete policies)
-- ---------------------------------------------------------------------------
create table public.audit_logs (
  id            bigint generated always as identity primary key,
  org_id        bigint references public.organizations(id) on delete set null,
  actor_id      text references auth."user"(id) on delete set null,
  action        text not null,   -- e.g. 'competition.created', 'competition.updated'
  entity_type   text not null,
  entity_id     bigint,
  payload       jsonb not null default '{}',
  created_at    timestamptz not null default now()
);
create index audit_logs_org_idx    on public.audit_logs (org_id);
create index audit_logs_actor_idx  on public.audit_logs (actor_id);
create index audit_logs_entity_idx on public.audit_logs (entity_type, entity_id);
alter table public.audit_logs enable row level security;

-- Org members can read audit logs for their org.
create policy "audit_logs_select_org_member" on public.audit_logs
  for select to authenticated
  using (
    exists (
      select 1 from public.organization_members om
      where om.org_id = audit_logs.org_id
        and om.user_id = (select auth.uid())
    )
  );

-- Org members may insert audit log entries.
create policy "audit_logs_insert_org_member" on public.audit_logs
  for insert to authenticated
  with check (
    actor_id = (select auth.uid())
  );

-- No update or delete: audit logs are append-only.
grant select, insert on public.audit_logs to authenticated;

-- ---------------------------------------------------------------------------
-- Sequence grants for all identity columns
-- ---------------------------------------------------------------------------
grant usage, select on sequence
  public.organizations_id_seq,
  public.organization_members_id_seq,
  public.competitions_id_seq,
  public.categories_id_seq,
  public.judging_rounds_id_seq,
  public.rubrics_id_seq,
  public.rubric_criteria_id_seq,
  public.teams_id_seq,
  public.team_members_id_seq,
  public.submissions_id_seq,
  public.audit_logs_id_seq
to authenticated;
