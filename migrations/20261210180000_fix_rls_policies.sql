drop policy "organizations_select_member" on public.organizations;
create policy "organizations_select_member" on public.organizations
  for select to authenticated
  using (
    exists (
      select 1 from public.organization_members om
      where om.org_id = organizations.id
        and om.user_id = (select auth.uid())
    )
  );

drop policy "audit_logs_insert_org_member" on public.audit_logs;
create policy "audit_logs_insert_org_member" on public.audit_logs
  for insert to authenticated
  with check (
    actor_id = (select auth.uid())
    and exists (
      select 1 from public.organization_members om
      where om.org_id = audit_logs.org_id
        and om.user_id = (select auth.uid())
    )
  );

drop policy "competitions_insert_org_member" on public.competitions;
create policy "competitions_insert_org_member" on public.competitions
  for insert to authenticated
  with check (
    created_by = (select auth.uid())
    and exists (
      select 1 from public.organization_members om
      where om.org_id = competitions.org_id
        and om.user_id = (select auth.uid())
    )
  );