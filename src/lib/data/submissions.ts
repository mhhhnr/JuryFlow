/**
 * Submission data helpers - server-only.
 * All queries run as the authenticated user (RLS enforced).
 */
import type { DbSubmission, DbTeam, SubmissionStatus } from "@/types";
import { getAuthDataClient } from "./client";
import { buildSearchFilter, cleanSearchTerm } from "./search";

export const PAGE_SIZE = 25;

const STATUSES: SubmissionStatus[] = ["DRAFT", "SUBMITTED", "WITHDRAWN", "DISQUALIFIED"];

export type SubmissionFilter = {
  competitionId: number;
  page?: number; // 1-based
  search?: string; // matches title, reference, imported reference or team name
  categoryId?: number | null;
  status?: SubmissionStatus | null;
};

export type SubmissionPage = {
  rows: (DbSubmission & { team_name: string | null; category_name: string | null })[];
  total: number;
  page: number;
  pageCount: number;
};

/** Returns a paginated list of submissions with team and category name. */
export async function listSubmissions(
  filter: SubmissionFilter,
): Promise<SubmissionPage> {
  const db = await getAuthDataClient();
  const page =
    Number.isInteger(filter.page) && (filter.page as number) > 0
      ? (filter.page as number)
      : 1;
  const offset = (page - 1) * PAGE_SIZE;
  const empty = { rows: [], total: 0, page, pageCount: 0 };
  if (!db) return empty;

  // Search runs in the database across ALL pages, not just the visible one.
  // Team names live in another table, so find matching teams first.
  const term = cleanSearchTerm(filter.search);
  let orFilter = "";
  if (term) {
    const { data: matchedTeams } = await db
      .from("teams")
      .select("id")
      .eq("competition_id", filter.competitionId)
      .ilike("name", `%${term}%`)
      .limit(200);
    const ids = ((matchedTeams ?? []) as { id: number }[]).map((t) => t.id);
    orFilter = buildSearchFilter(term, ids);
  }

  let query = db
    .from("submissions")
    .select("*", { count: "exact" })
    .eq("competition_id", filter.competitionId)
    .order("created_at", { ascending: false })
    .range(offset, offset + PAGE_SIZE - 1);

  if (filter.categoryId != null) query = query.eq("category_id", filter.categoryId);
  if (filter.status && STATUSES.includes(filter.status)) {
    query = query.eq("status", filter.status);
  }
  if (orFilter) query = query.or(orFilter);

  const { data, count, error } = await query;
  if (error || !data) {
    if (error) console.error("listSubmissions failed:", error);
    return empty;
  }

  const subs = data as DbSubmission[];
  const total = count ?? 0;

  // Fetch teams for the team_ids present in this page.
  const teamIds = [...new Set(subs.map((s) => s.team_id).filter(Boolean))] as number[];
  const teamsById: Map<number, string> = new Map();
  if (teamIds.length > 0) {
    const { data: teams } = await db.from("teams").select("id,name").in("id", teamIds);
    if (teams) {
      (teams as { id: number; name: string }[]).forEach((t) =>
        teamsById.set(t.id, t.name),
      );
    }
  }

  // Fetch categories for the category_ids present in this page.
  const catIds = [...new Set(subs.map((s) => s.category_id).filter(Boolean))] as number[];
  const catsById: Map<number, string> = new Map();
  if (catIds.length > 0) {
    const { data: cats } = await db.from("categories").select("id,name").in("id", catIds);
    if (cats) {
      (cats as { id: number; name: string }[]).forEach((c) =>
        catsById.set(c.id, c.name),
      );
    }
  }

  const rows = subs.map((s) => ({
    ...s,
    // Older or hand-made rows can have empty text columns; never leave them null.
    title: s.title ?? "",
    imported_reference: s.imported_reference ?? "",
    team_name: s.team_id ? (teamsById.get(s.team_id) ?? null) : null,
    category_name: s.category_id ? (catsById.get(s.category_id) ?? null) : null,
  }));

  return {
    rows,
    total,
    page,
    pageCount: Math.ceil(total / PAGE_SIZE),
  };
}

/** Returns one submission by id, or null. */
export async function getSubmission(id: number): Promise<DbSubmission | null> {
  const db = await getAuthDataClient();
  if (!db) return null;
  const { data } = await db
    .from("submissions")
    .select("*")
    .eq("id", id)
    .single();
  return (data as DbSubmission | null) ?? null;
}

/** Returns all teams for a competition. */
export async function getTeamsForCompetition(
  competitionId: number,
): Promise<DbTeam[]> {
  const db = await getAuthDataClient();
  if (!db) return [];
  const { data } = await db
    .from("teams")
    .select("*")
    .eq("competition_id", competitionId)
    .order("name");
  return (data as DbTeam[]) ?? [];
}

/**
 * Returns the set of imported_reference values already in a competition
 * (non-empty only), used for CSV duplicate detection.
 */
export async function getExistingImportedRefs(
  competitionId: number,
): Promise<Set<string>> {
  const db = await getAuthDataClient();
  if (!db) return new Set();
  const { data } = await db
    .from("submissions")
    .select("imported_reference")
    .eq("competition_id", competitionId)
    .neq("imported_reference", "");
  if (!data) return new Set();
  return new Set(
    (data as { imported_reference: string | null }[])
      .map((r) => r.imported_reference ?? "")
      .filter((r) => r !== ""),
  );
}

/**
 * Generates the next submission reference for a competition.
 * Format: JF-YYYY-NNNN (zero-padded to 4 digits, based on current year).
 */
export async function nextSubmissionReference(
  competitionId: number,
): Promise<string> {
  const db = await getAuthDataClient();
  const year = new Date().getFullYear();
  const prefix = `JF-${year}-`;

  if (!db) return `${prefix}0001`;

  const { data } = await db
    .from("submissions")
    .select("reference")
    .eq("competition_id", competitionId)
    .like("reference", `${prefix}%`)
    .order("reference", { ascending: false })
    .limit(1);

  if (!data || (data as { reference: string }[]).length === 0) {
    return `${prefix}0001`;
  }

  const last = (data as { reference: string }[])[0].reference;
  const lastNum = parseInt(last.slice(prefix.length), 10);
  const next = isNaN(lastNum) ? 1 : lastNum + 1;
  return `${prefix}${String(next).padStart(4, "0")}`;
}
