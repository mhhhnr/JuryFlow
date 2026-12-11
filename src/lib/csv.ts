/**
 * CSV parsing and validation for submission imports.
 *
 * Required columns (case-insensitive header match):
 *   title, team_name, category
 *
 * Optional columns:
 *   description, problem_statement, solution_description,
 *   github_url, live_demo_url, demo_video_url, article_url,
 *   imported_reference
 *
 * The submission reference (JF-YYYY-NNNN) is always generated server-side;
 * imported_reference is the source-system id preserved for traceability.
 */

export const MAX_FILE_BYTES = 5 * 1024 * 1024; // 5 MB

export type CsvRow = {
  title: string;
  team_name: string;
  category: string;
  description: string;
  problem_statement: string;
  solution_description: string;
  github_url: string;
  live_demo_url: string;
  demo_video_url: string;
  article_url: string;
  imported_reference: string;
};

export type RowStatus = "ok" | "duplicate_ref" | "unknown_category" | "missing_fields";

export type ValidatedRow = {
  row: CsvRow;
  rowIndex: number; // 1-based data row number (not counting header)
  status: RowStatus;
  message: string;
};

// ---------------------------------------------------------------------------
// parseCsv
// ---------------------------------------------------------------------------

/**
 * Parses CSV text (with a header row) into an array of CsvRow objects.
 * Unknown columns are ignored; missing optional columns default to ''.
 * Returns an empty array for empty or whitespace-only input.
 */
export function parseCsv(text: string): CsvRow[] {
  const lines = text.split(/\r?\n/).filter((l) => l.trim().length > 0);
  if (lines.length < 2) return [];

  const headers = splitCsvLine(lines[0]).map((h) => h.toLowerCase().trim());

  const results: CsvRow[] = [];
  for (let i = 1; i < lines.length; i++) {
    const values = splitCsvLine(lines[i]);
    const raw: Record<string, string> = {};
    headers.forEach((h, idx) => {
      raw[h] = (values[idx] ?? "").trim();
    });

    results.push({
      title: raw["title"] ?? "",
      team_name: raw["team_name"] ?? "",
      category: raw["category"] ?? "",
      description: raw["description"] ?? "",
      problem_statement: raw["problem_statement"] ?? "",
      solution_description: raw["solution_description"] ?? "",
      github_url: raw["github_url"] ?? "",
      live_demo_url: raw["live_demo_url"] ?? "",
      demo_video_url: raw["demo_video_url"] ?? "",
      article_url: raw["article_url"] ?? "",
      imported_reference: raw["imported_reference"] ?? "",
    });
  }
  return results;
}

/**
 * Splits one CSV line respecting double-quoted fields.
 * A field enclosed in "" may contain commas and escaped quotes ("").
 */
function splitCsvLine(line: string): string[] {
  const fields: string[] = [];
  let current = "";
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === "," && !inQuotes) {
      fields.push(current);
      current = "";
    } else {
      current += ch;
    }
  }
  fields.push(current);
  return fields;
}

// ---------------------------------------------------------------------------
// validateSubmissionCsv
// ---------------------------------------------------------------------------

/**
 * Validates parsed CSV rows against the competition's category list and
 * the set of imported_reference values already in the competition.
 *
 * Rules:
 *  - title and team_name must be non-empty → "missing_fields"
 *  - category must match one of validCategories (case-insensitive) → "unknown_category"
 *  - imported_reference, if non-empty, must not already exist in existingRefs → "duplicate_ref"
 *    It also must not appear more than once in the same file.
 *
 * @param rows           Parsed rows from parseCsv.
 * @param validCategories Category names from the competition (case-insensitive match).
 * @param existingRefs   Set of imported_reference values already in the DB for this competition.
 */
export function validateSubmissionCsv(
  rows: CsvRow[],
  validCategories: string[],
  existingRefs: Set<string>,
): ValidatedRow[] {
  const lowerCategories = validCategories.map((c) => c.toLowerCase());
  const seenRefs = new Set<string>();

  return rows.map((row, idx) => {
    const rowIndex = idx + 1;

    if (!row.title.trim() || !row.team_name.trim()) {
      return {
        row,
        rowIndex,
        status: "missing_fields",
        message: "title and team_name are required.",
      };
    }

    if (!lowerCategories.includes(row.category.toLowerCase())) {
      return {
        row,
        rowIndex,
        status: "unknown_category",
        message: `Category "${row.category}" is not in this competition.`,
      };
    }

    const ref = row.imported_reference.trim();
    if (ref) {
      if (existingRefs.has(ref)) {
        return {
          row,
          rowIndex,
          status: "duplicate_ref",
          message: `imported_reference "${ref}" already exists in this competition.`,
        };
      }
      if (seenRefs.has(ref)) {
        return {
          row,
          rowIndex,
          status: "duplicate_ref",
          message: `imported_reference "${ref}" appears more than once in this file.`,
        };
      }
      seenRefs.add(ref);
    }

    return { row, rowIndex, status: "ok", message: "" };
  });
}
