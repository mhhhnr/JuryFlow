"use server";

/**
 * Server Actions for submission management.
 * Row level security is enforced by the database, so organizers can only
 * touch their own organization's submissions. Everything coming from the
 * browser is checked again here.
 */
import { revalidatePath } from "next/cache";
import { z } from "zod/v4";
import type { DbSubmission, DbTeam, SubmissionStatus } from "@/types";
import { getAuthDataClient } from "@/lib/data/client";
import { getServerSession } from "@/lib/auth/server";
import { getMyOrganization } from "@/lib/data/organizations";
import {
  nextSubmissionReference,
  getExistingImportedRefs,
} from "@/lib/data/submissions";
import {
  checkCsvFile,
  isHttpUrl,
  parseCsv,
  titleTeamKey,
  validateSubmissionCsv,
  type CsvRow,
  type ValidatedRow,
} from "@/lib/csv";

// ---------------------------------------------------------------------------
// Zod schemas
// ---------------------------------------------------------------------------

// Optional text with a maximum length.
function text(label: string, max: number) {
  return z
    .string()
    .trim()
    .max(max, `${label} must be at most ${max} characters`)
    .default("");
}

// Optional link: empty, or a full http(s) link.
function link(label: string) {
  return z
    .string()
    .trim()
    .max(500, `${label} must be at most 500 characters`)
    .refine(
      (value) => value === "" || isHttpUrl(value),
      `${label} must be a full link starting with http:// or https://`,
    )
    .default("");
}

const SubmissionFormSchema = z.object({
  competition_id: z.number().int().positive(),
  team_name: z
    .string()
    .trim()
    .min(1, "Team name is required")
    .max(200, "Team name must be at most 200 characters"),
  category_id: z.number().int().positive().nullable().optional(),
  title: z
    .string()
    .trim()
    .min(1, "Title is required")
    .max(200, "Title must be at most 200 characters"),
  description: text("Description", 5000),
  status: z.enum(["DRAFT", "SUBMITTED", "WITHDRAWN", "DISQUALIFIED"]).default("SUBMITTED"),
  problem_statement: text("Problem statement", 5000),
  solution_description: text("Solution description", 5000),
  github_url: link("GitHub link"),
  live_demo_url: link("Live demo link"),
  demo_video_url: link("Demo video link"),
  article_url: link("Article link"),
  imported_reference: text("Imported reference", 100),
});

export type SubmissionFormData = z.infer<typeof SubmissionFormSchema>;

export type SubmissionActionResult =
  | { ok: true; submissionId: number }
  | { ok: false; error: string };

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/** Finds or creates a team by name within a competition. Returns team id. */
async function ensureTeam(
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  db: any,
  competitionId: number,
  teamName: string,
): Promise<number | null> {
  const { data: existing } = await db
    .from("teams")
    .select("id")
    .eq("competition_id", competitionId)
    .eq("name", teamName)
    .single();

  if (existing) return (existing as DbTeam).id;

  const { data: created, error } = await db
    .from("teams")
    .insert({ competition_id: competitionId, name: teamName })
    .select("id")
    .single();

  if (error || !created) return null;
  return (created as { id: number }).id;
}

/** Title + team keys of every submission already saved in this competition. */
async function getExistingRowKeys(
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  db: any,
  competitionId: number,
): Promise<Set<string>> {
  const { data: subs } = await db
    .from("submissions")
    .select("title,team_id")
    .eq("competition_id", competitionId);
  const { data: teams } = await db
    .from("teams")
    .select("id,name")
    .eq("competition_id", competitionId);

  const teamName = new Map(
    ((teams as { id: number; name: string }[] | null) ?? []).map((t) => [t.id, t.name]),
  );

  const keys = new Set<string>();
  for (const sub of (subs as { title: string; team_id: number | null }[] | null) ?? []) {
    keys.add(titleTeamKey(sub.title, teamName.get(sub.team_id ?? -1) ?? ""));
  }
  return keys;
}

// ---------------------------------------------------------------------------
// createSubmission
// ---------------------------------------------------------------------------

export async function createSubmission(
  raw: SubmissionFormData,
): Promise<SubmissionActionResult> {
  const parsed = SubmissionFormSchema.safeParse(raw);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid input" };
  }
  const form = parsed.data;

  const session = await getServerSession();
  if (!session) return { ok: false, error: "Not signed in." };

  const db = await getAuthDataClient();
  if (!db) return { ok: false, error: "Could not connect to database." };

  const teamId = await ensureTeam(db, form.competition_id, form.team_name);
  if (!teamId) return { ok: false, error: "Could not create or find team." };

  const reference = await nextSubmissionReference(form.competition_id);

  const { data: sub, error } = await db
    .from("submissions")
    .insert({
      competition_id: form.competition_id,
      team_id: teamId,
      category_id: form.category_id ?? null,
      reference,
      title: form.title,
      description: form.description,
      status: form.status,
      submitted_at: form.status === "SUBMITTED" ? new Date().toISOString() : null,
      problem_statement: form.problem_statement,
      solution_description: form.solution_description,
      github_url: form.github_url,
      live_demo_url: form.live_demo_url,
      demo_video_url: form.demo_video_url,
      article_url: form.article_url,
      imported_reference: form.imported_reference,
    })
    .select()
    .single();

  if (error || !sub) {
    return { ok: false, error: error?.message ?? "Failed to create submission." };
  }

  revalidatePath("/organizer/submissions");
  revalidatePath("/organizer/dashboard");

  return { ok: true, submissionId: (sub as DbSubmission).id };
}

// ---------------------------------------------------------------------------
// updateSubmission
// ---------------------------------------------------------------------------

export async function updateSubmission(
  submissionId: number,
  raw: SubmissionFormData,
): Promise<SubmissionActionResult> {
  const parsed = SubmissionFormSchema.safeParse(raw);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid input" };
  }
  const form = parsed.data;

  const session = await getServerSession();
  if (!session) return { ok: false, error: "Not signed in." };

  const db = await getAuthDataClient();
  if (!db) return { ok: false, error: "Could not connect to database." };

  const teamId = await ensureTeam(db, form.competition_id, form.team_name);
  if (!teamId) return { ok: false, error: "Could not create or find team." };

  const { error } = await db
    .from("submissions")
    .update({
      team_id: teamId,
      category_id: form.category_id ?? null,
      title: form.title,
      description: form.description,
      status: form.status,
      submitted_at: form.status === "SUBMITTED" ? new Date().toISOString() : null,
      problem_statement: form.problem_statement,
      solution_description: form.solution_description,
      github_url: form.github_url,
      live_demo_url: form.live_demo_url,
      demo_video_url: form.demo_video_url,
      article_url: form.article_url,
      imported_reference: form.imported_reference,
      updated_at: new Date().toISOString(),
    })
    .eq("id", submissionId);

  if (error) return { ok: false, error: error.message };

  revalidatePath("/organizer/submissions");

  return { ok: true, submissionId };
}

// ---------------------------------------------------------------------------
// CSV: checking the text (used by both the preview and the import)
// ---------------------------------------------------------------------------

type CsvValidation =
  | { ok: true; rows: ValidatedRow[]; categories: { id: number; name: string }[] }
  | { ok: false; error: string };

async function validateCsvText(
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  db: any,
  competitionId: number,
  csvText: string,
): Promise<CsvValidation> {
  const fileProblem = checkCsvFile(csvText);
  if (fileProblem) return { ok: false, error: fileProblem };

  const { data: cats } = await db
    .from("categories")
    .select("id,name")
    .eq("competition_id", competitionId);
  const categories = (cats as { id: number; name: string }[] | null) ?? [];
  if (categories.length === 0) {
    return { ok: false, error: "This competition has no categories yet. Add categories first." };
  }

  const existingRefs = await getExistingImportedRefs(competitionId);
  const existingRowKeys = await getExistingRowKeys(db, competitionId);

  const rows = validateSubmissionCsv(
    parseCsv(csvText),
    categories.map((c) => c.name),
    existingRefs,
    existingRowKeys,
  );
  return { ok: true, rows, categories };
}

// ---------------------------------------------------------------------------
// validateCsvForImport  (called from the browser to get the preview)
// ---------------------------------------------------------------------------

export type CsvPreviewResult =
  | { ok: true; rows: ValidatedRow[]; categoryNames: string[] }
  | { ok: false; error: string };

export async function validateCsvForImport(
  competitionId: number,
  csvText: string,
): Promise<CsvPreviewResult> {
  const session = await getServerSession();
  if (!session) return { ok: false, error: "Not signed in." };

  const db = await getAuthDataClient();
  if (!db) return { ok: false, error: "Could not connect to database." };

  const result = await validateCsvText(db, competitionId, csvText);
  if (!result.ok) return result;

  return { ok: true, rows: result.rows, categoryNames: result.categories.map((c) => c.name) };
}

// ---------------------------------------------------------------------------
// importSubmissions
// ---------------------------------------------------------------------------

export type ImportResult =
  | { ok: true; imported: number; skipped: number; failed: number }
  | { ok: false; error: string };

// Saves one row. Tries a new reference if another import took the same one.
async function insertImportedRow(
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  db: any,
  competitionId: number,
  teamId: number,
  categoryId: number | null,
  row: CsvRow,
): Promise<boolean> {
  for (let attempt = 0; attempt < 3; attempt++) {
    const reference = await nextSubmissionReference(competitionId);

    const { error } = await db.from("submissions").insert({
      competition_id: competitionId,
      team_id: teamId,
      category_id: categoryId,
      reference,
      title: row.title,
      description: row.description,
      status: "SUBMITTED" as SubmissionStatus,
      submitted_at: new Date().toISOString(),
      problem_statement: row.problem_statement,
      solution_description: row.solution_description,
      github_url: row.github_url,
      live_demo_url: row.live_demo_url,
      demo_video_url: row.demo_video_url,
      article_url: row.article_url,
      imported_reference: row.imported_reference,
    });

    if (!error) return true;
    // 23505 = unique violation: that reference was just taken, so try the next.
    if ((error as { code?: string }).code !== "23505") return false;
  }
  return false;
}

/**
 * Imports a CSV file. The browser sends the file text, not the checked rows,
 * and the checks run again here, so they cannot be skipped. Sending the same
 * file twice (for example a double click) imports it only once.
 */
export async function importSubmissions(
  competitionId: number,
  csvText: string,
): Promise<ImportResult> {
  const session = await getServerSession();
  if (!session) return { ok: false, error: "Not signed in." };

  const org = await getMyOrganization();
  if (!org) return { ok: false, error: "No organization found." };

  const db = await getAuthDataClient();
  if (!db) return { ok: false, error: "Could not connect to database." };

  const result = await validateCsvText(db, competitionId, csvText);
  if (!result.ok) return result;

  const categoryIdByName = new Map(
    result.categories.map((c) => [c.name.toLowerCase(), c.id]),
  );
  const okRows = result.rows.filter((r) => r.status === "ok");
  const skipped = result.rows.length - okRows.length;
  if (okRows.length === 0) {
    return { ok: false, error: "There are no valid rows to import." };
  }

  const teamIds = new Map<string, number>();
  let imported = 0;
  let failed = 0;

  for (const { row } of okRows) {
    let teamId = teamIds.get(row.team_name);
    if (teamId === undefined) {
      const found = await ensureTeam(db, competitionId, row.team_name);
      if (found === null) {
        failed++;
        continue;
      }
      teamId = found;
      teamIds.set(row.team_name, teamId);
    }

    const categoryId = categoryIdByName.get(row.category.toLowerCase()) ?? null;
    const saved = await insertImportedRow(db, competitionId, teamId, categoryId, row);
    if (saved) imported++;
    else failed++;
  }

  // One audit log entry for the whole import.
  await db.from("audit_logs").insert({
    org_id: org.id,
    actor_id: session.userId,
    action: "submission.csv_import",
    entity_type: "competition",
    entity_id: competitionId,
    payload: { imported, skipped, failed, total: result.rows.length },
  });

  revalidatePath("/organizer/submissions");
  revalidatePath("/organizer/dashboard");

  return { ok: true, imported, skipped, failed };
}
