/**
 * Competition data helpers — server-only.
 *
 * All queries run as the authenticated user (RLS enforced).
 * Organizers only see competitions in their own organization.
 */
import type {
  DbCompetition,
  DbCategory,
  DbJudgingRound,
  DbRubric,
  DbRubricCriterion,
} from "@/types";
import { getAuthDataClient } from "./client";
import { getMyOrganization } from "./organizations";

// ---------------------------------------------------------------------------
// Read helpers
// ---------------------------------------------------------------------------

export async function listCompetitions(): Promise<DbCompetition[]> {
  const db = await getAuthDataClient();
  if (!db) return [];

  const org = await getMyOrganization();
  if (!org) return [];

  const { data } = await db
    .from("competitions")
    .select("*")
    .eq("org_id", org.id)
    .order("created_at", { ascending: false });

  return (data as DbCompetition[]) ?? [];
}

export async function getCompetition(
  id: number,
): Promise<DbCompetition | null> {
  const db = await getAuthDataClient();
  if (!db) return null;

  const { data } = await db
    .from("competitions")
    .select("*")
    .eq("id", id)
    .single();

  return (data as DbCompetition | null) ?? null;
}

export async function getCompetitionCategories(
  competitionId: number,
): Promise<DbCategory[]> {
  const db = await getAuthDataClient();
  if (!db) return [];

  const { data } = await db
    .from("categories")
    .select("*")
    .eq("competition_id", competitionId)
    .order("sort_order", { ascending: true });

  return (data as DbCategory[]) ?? [];
}

export async function getCompetitionRounds(
  competitionId: number,
): Promise<DbJudgingRound[]> {
  const db = await getAuthDataClient();
  if (!db) return [];

  const { data } = await db
    .from("judging_rounds")
    .select("*")
    .eq("competition_id", competitionId)
    .order("sort_order", { ascending: true });

  return (data as DbJudgingRound[]) ?? [];
}

export async function getActiveRubricWithCriteria(
  competitionId: number,
): Promise<{ rubric: DbRubric; criteria: DbRubricCriterion[] } | null> {
  const db = await getAuthDataClient();
  if (!db) return null;

  const { data: rubric } = await db
    .from("rubrics")
    .select("*")
    .eq("competition_id", competitionId)
    .eq("is_active", true)
    .single();

  if (!rubric) return null;

  const { data: criteria } = await db
    .from("rubric_criteria")
    .select("*")
    .eq("rubric_id", rubric.id)
    .order("sort_order", { ascending: true });

  return {
    rubric: rubric as DbRubric,
    criteria: (criteria as DbRubricCriterion[]) ?? [],
  };
}

// ---------------------------------------------------------------------------
// Dashboard counts
// ---------------------------------------------------------------------------

export async function getDashboardCounts(orgId: number): Promise<{
  activeCompetitions: number;
  totalSubmissions: number;
  totalJudges: number;
}> {
  const db = await getAuthDataClient();
  if (!db) return { activeCompetitions: 0, totalSubmissions: 0, totalJudges: 0 };

  const [compResult, subResult, judgeResult] = await Promise.all([
    db
      .from("competitions")
      .select("*", { count: "exact", head: true })
      .eq("org_id", orgId)
      .in("status", ["ACTIVE", "JUDGING"]),
    db
      .from("submissions")
      .select("competition_id", { count: "exact", head: true })
      .in(
        "competition_id",
        // subquery via filter on org's competitions
        // We use a known org_id filter via a join-free approach:
        // fetch all competition ids for org first, then count submissions.
        // See note below.
        await getOrgCompetitionIds(db, orgId),
      ),
    db
      .from("user_roles")
      .select("*", { count: "exact", head: true })
      .eq("role", "JUDGE"),
  ]);

  return {
    activeCompetitions: compResult.count ?? 0,
    totalSubmissions: subResult.count ?? 0,
    totalJudges: judgeResult.count ?? 0,
  };
}

/** Returns an array of competition ids belonging to the given org. */
async function getOrgCompetitionIds(
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  db: any,
  orgId: number,
): Promise<number[]> {
  const { data } = await db
    .from("competitions")
    .select("id")
    .eq("org_id", orgId);

  if (!data) return [-1]; // -1 ensures the IN clause matches nothing
  return (data as { id: number }[]).map((r) => r.id);
}
