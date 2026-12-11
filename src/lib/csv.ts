/**
 * CSV parsing and validation for submission imports.
 *
 * Required columns (header names are not case sensitive, spaces become "_"):
 *   title, team_name, category
 *
 * Optional columns:
 *   description, problem_statement, solution_description,
 *   github_url, live_demo_url, demo_video_url, article_url,
 *   imported_reference
 *
 * The submission reference (JF-YYYY-NNNN) is always generated on the server;
 * imported_reference is the id from the source system, kept for traceability.
 *
 * Everything here is plain functions with no database access, so it is easy
 * to test. The server action runs these checks again at import time, so the
 * browser can never skip them.
 */

// 1 MB is also the default size limit for requests to Server Actions.
export const MAX_FILE_BYTES = 1024 * 1024;
// Each row costs a few database calls, so keep imports small for now.
export const MAX_ROWS = 100;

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

export type RowStatus =
  | "ok"
  | "duplicate_ref"
  | "duplicate_row"
  | "unknown_category"
  | "missing_fields"
  | "invalid_field";

export type ValidatedRow = {
  row: CsvRow;
  rowIndex: number; // 1-based data row number (the header is not counted)
  status: RowStatus;
  message: string;
};

const REQUIRED_COLUMNS = ["title", "team_name", "category"];

// Longest allowed text for each column.
const MAX_LENGTH: Record<keyof CsvRow, number> = {
  title: 200,
  team_name: 200,
  category: 100,
  description: 5000,
  problem_statement: 5000,
  solution_description: 5000,
  github_url: 500,
  live_demo_url: 500,
  demo_video_url: 500,
  article_url: 500,
  imported_reference: 100,
};

const LINK_COLUMNS: (keyof CsvRow)[] = [
  "github_url",
  "live_demo_url",
  "demo_video_url",
  "article_url",
];

// ---------------------------------------------------------------------------
// Small helpers (also used by the server actions)
// ---------------------------------------------------------------------------

// Only full http and https links are allowed. This rejects javascript: links,
// file: links and text that is not a link at all.
export function isHttpUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return url.protocol === "http:" || url.protocol === "https:";
  } catch {
    return false;
  }
}

// Lower case, trim and collapse spaces, so "Eco  Track" matches "eco track".
function normalizeText(value: string): string {
  return value.trim().toLowerCase().replace(/\s+/g, " ");
}

// Two submissions with the same key are treated as the same project.
export function titleTeamKey(title: string, teamName: string): string {
  return `${normalizeText(title)}|${normalizeText(teamName)}`;
}

function normalizeHeader(header: string): string {
  return header.trim().toLowerCase().replace(/\s+/g, "_");
}

// ---------------------------------------------------------------------------
// Reading the file
// ---------------------------------------------------------------------------

type Table = { rows: string[][]; unclosedQuote: boolean };

// Turns CSV text into rows of cells. Handles quoted cells that contain commas,
// line breaks or "" (a quote), Windows line endings and the Excel BOM.
function readTable(text: string): Table {
  if (text.charCodeAt(0) === 0xfeff) {
    text = text.slice(1);
  }

  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let inQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];

    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          field += '"'; // two quotes in a row mean one quote character
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        field += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ",") {
      row.push(field);
      field = "";
    } else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && text[i + 1] === "\n") {
        i++; // treat CRLF as one line break
      }
      row.push(field);
      field = "";
      rows.push(row);
      row = [];
    } else {
      field += ch;
    }
  }

  // The last row, when the file does not end with a line break.
  if (field !== "" || row.length > 0) {
    row.push(field);
    rows.push(row);
  }

  return { rows, unclosedQuote: inQuotes };
}

// Rows that are completely empty are ignored.
function nonEmptyRows(rows: string[][]): string[][] {
  return rows.filter((cells) => cells.some((cell) => cell.trim() !== ""));
}

/**
 * Checks the file as a whole, before looking at single rows.
 * Returns a message to show the user, or null when the file is fine.
 */
export function checkCsvFile(text: string): string | null {
  if (new TextEncoder().encode(text).length > MAX_FILE_BYTES) {
    return `The file is too large. The limit is ${MAX_FILE_BYTES / 1024 / 1024} MB.`;
  }

  const { rows, unclosedQuote } = readTable(text);
  if (unclosedQuote) {
    return 'The file has a quote (") that is never closed.';
  }

  const lines = nonEmptyRows(rows);
  if (lines.length === 0) {
    return "The file is empty.";
  }

  const headers = lines[0].map(normalizeHeader);
  const missing = REQUIRED_COLUMNS.filter((column) => !headers.includes(column));
  if (missing.length > 0) {
    return `Missing required column(s): ${missing.join(", ")}.`;
  }

  if (lines.length === 1) {
    return "The file has a header row but no submissions.";
  }
  if (lines.length - 1 > MAX_ROWS) {
    return `Too many rows. The limit is ${MAX_ROWS} submissions per file.`;
  }

  return null;
}

/**
 * Parses CSV text (with a header row) into CsvRow objects.
 * Unknown columns are ignored; missing optional columns become ''.
 * Returns an empty array for empty input or a header with no rows.
 * Call checkCsvFile first to get a clear message for file-level problems.
 */
export function parseCsv(text: string): CsvRow[] {
  const lines = nonEmptyRows(readTable(text).rows);
  if (lines.length < 2) return [];

  const headers = lines[0].map(normalizeHeader);

  return lines.slice(1).map((cells) => {
    const raw: Record<string, string> = {};
    headers.forEach((header, index) => {
      raw[header] = (cells[index] ?? "").trim();
    });

    return {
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
    };
  });
}

// ---------------------------------------------------------------------------
// Checking rows
// ---------------------------------------------------------------------------

// Returns a message for the first too-long text or bad link, or null.
function fieldProblem(row: CsvRow): string | null {
  for (const field of Object.keys(MAX_LENGTH) as (keyof CsvRow)[]) {
    if (row[field].length > MAX_LENGTH[field]) {
      return `${field} is too long (maximum ${MAX_LENGTH[field]} characters).`;
    }
  }
  for (const field of LINK_COLUMNS) {
    if (row[field] !== "" && !isHttpUrl(row[field])) {
      return `${field} must be a full link starting with http:// or https://`;
    }
  }
  return null;
}

/**
 * Validates parsed rows against the competition's categories and what is
 * already saved.
 *
 * Checks, in this order (the first problem found is reported):
 *  1. title and team_name are required            -> "missing_fields"
 *  2. category must be one of the competition's    -> "unknown_category"
 *     categories (ignoring upper/lower case)
 *  3. texts not too long, links are http(s) links  -> "invalid_field"
 *  4. imported_reference not used before           -> "duplicate_ref"
 *  5. same title and team not used before          -> "duplicate_row"
 * "Before" means already saved, or earlier in the same file.
 *
 * @param rows             Rows from parseCsv.
 * @param validCategories  Category names of the competition.
 * @param existingRefs     imported_reference values already saved here.
 * @param existingRowKeys  titleTeamKey(...) of submissions already saved here.
 */
export function validateSubmissionCsv(
  rows: CsvRow[],
  validCategories: string[],
  existingRefs: Set<string>,
  existingRowKeys: Set<string> = new Set(),
): ValidatedRow[] {
  const lowerCategories = validCategories.map((c) => c.toLowerCase());
  const savedRefs = new Set([...existingRefs].map((r) => r.trim().toLowerCase()));
  const seenRefs = new Set<string>();
  const seenRowKeys = new Set<string>();

  return rows.map((row, index) => {
    const rowIndex = index + 1;
    const fail = (status: RowStatus, message: string): ValidatedRow => ({
      row,
      rowIndex,
      status,
      message,
    });

    if (!row.title.trim() || !row.team_name.trim()) {
      return fail("missing_fields", "title and team_name are required.");
    }

    if (!lowerCategories.includes(row.category.toLowerCase())) {
      return fail(
        "unknown_category",
        `Category "${row.category}" is not in this competition.`,
      );
    }

    const problem = fieldProblem(row);
    if (problem) {
      return fail("invalid_field", problem);
    }

    const ref = row.imported_reference.trim().toLowerCase();
    if (ref) {
      if (savedRefs.has(ref)) {
        return fail(
          "duplicate_ref",
          `imported_reference "${row.imported_reference}" already exists in this competition.`,
        );
      }
      if (seenRefs.has(ref)) {
        return fail(
          "duplicate_ref",
          `imported_reference "${row.imported_reference}" appears more than once in this file.`,
        );
      }
    }

    const key = titleTeamKey(row.title, row.team_name);
    if (existingRowKeys.has(key)) {
      return fail(
        "duplicate_row",
        "A submission with this title and team already exists in this competition.",
      );
    }
    if (seenRowKeys.has(key)) {
      return fail("duplicate_row", "Same title and team as an earlier row in this file.");
    }

    // Only good rows are remembered, so a later copy is compared with a row
    // that will really be imported.
    if (ref) seenRefs.add(ref);
    seenRowKeys.add(key);

    return { row, rowIndex, status: "ok", message: "" };
  });
}
