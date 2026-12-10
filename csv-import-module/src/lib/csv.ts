import { z } from "zod";

// CSV import for submissions: read the file, check every row, flag duplicates.
// These are plain functions with no database access, so they are easy to test.
// The import page shows the result as a preview, and only imports "ok" rows
// after the organizer confirms.

export const MAX_ROWS = 500;
export const MAX_FILE_BYTES = 1_000_000; // about 1 MB

// CSV column name -> field name used in the app
const COLUMN_TO_FIELD = {
  title: "title",
  team_name: "teamName",
  category: "category",
  description: "description",
  problem_statement: "problemStatement",
  solution_description: "solutionDescription",
  github_url: "githubUrl",
  live_demo_url: "liveDemoUrl",
  demo_video_url: "demoVideoUrl",
  article_url: "articleUrl",
  imported_reference: "importedReference",
} as const;

export const REQUIRED_COLUMNS = ["title", "team_name", "category"];

export type SubmissionInput = {
  title: string;
  teamName: string;
  category: string;
  description: string;
  problemStatement: string;
  solutionDescription: string;
  githubUrl: string;
  liveDemoUrl: string;
  demoVideoUrl: string;
  articleUrl: string;
  importedReference: string;
};

// A submission that is already saved, used to find duplicates.
export type ExistingSubmission = {
  title: string;
  teamName: string;
  importedReference?: string | null;
};

export type PreviewRow = {
  row: number; // spreadsheet row number (the header is row 1)
  status: "ok" | "error" | "duplicate";
  messages: string[];
  data: SubmissionInput | null;
};

export type ImportPreview = {
  fileError: string | null; // problem with the whole file
  rows: PreviewRow[];
  counts: { ok: number; error: number; duplicate: number };
};

// ---------------------------------------------------------------------------
// Step 1: turn CSV text into rows of text
// ---------------------------------------------------------------------------

// Handles quoted fields, commas and line breaks inside quotes, "" for a
// quote character, Windows (CRLF) line endings and the Excel BOM.
export function parseCsv(text: string): string[][] {
  if (text.charCodeAt(0) === 0xfeff) {
    text = text.slice(1);
  }

  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let inQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const char = text[i];

    if (inQuotes) {
      if (char === '"') {
        if (text[i + 1] === '"') {
          field += '"'; // two quotes in a row mean one quote character
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        field += char;
      }
    } else if (char === '"') {
      inQuotes = true;
    } else if (char === ",") {
      row.push(field);
      field = "";
    } else if (char === "\n" || char === "\r") {
      if (char === "\r" && text[i + 1] === "\n") {
        i++; // treat CRLF as one line break
      }
      row.push(field);
      field = "";
      rows.push(row);
      row = [];
    } else {
      field += char;
    }
  }

  if (inQuotes) {
    throw new Error("The file has a quote (\") that is never closed.");
  }

  // Add the last row when the file does not end with a line break.
  if (field !== "" || row.length > 0) {
    row.push(field);
    rows.push(row);
  }

  return rows;
}

// ---------------------------------------------------------------------------
// Step 2: check each row
// ---------------------------------------------------------------------------

function isHttpUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return url.protocol === "http:" || url.protocol === "https:";
  } catch {
    return false;
  }
}

const text = (max: number) =>
  z.string().trim().max(max, `must be at most ${max} characters`);

// Links are optional, but when present they must be real http(s) links.
const link = text(500).refine(
  (value) => value === "" || isHttpUrl(value),
  "must be a full link starting with http:// or https://"
);

const rowSchema = z.object({
  title: text(200).min(1, "is required"),
  teamName: text(200).min(1, "is required"),
  category: text(100).min(1, "is required"),
  description: text(5000),
  problemStatement: text(5000),
  solutionDescription: text(5000),
  githubUrl: link,
  liveDemoUrl: link,
  demoVideoUrl: link,
  articleUrl: link,
  importedReference: text(100),
});

function columnNameForField(field: string): string {
  for (const [column, name] of Object.entries(COLUMN_TO_FIELD)) {
    if (name === field) return column;
  }
  return field;
}

// "Team Name " and "team_name" both become "team_name"
function normalizeHeader(header: string): string {
  return header.trim().toLowerCase().replace(/\s+/g, "_");
}

// ---------------------------------------------------------------------------
// Step 3: duplicates
// ---------------------------------------------------------------------------

// Lower case, trim and collapse spaces so "Eco  Track" matches "eco track".
export function normalize(value: string): string {
  return value.trim().toLowerCase().replace(/\s+/g, " ");
}

// A submission is a duplicate if the same title is used by the same team,
// or if it has the same imported reference as another submission.
function duplicateKeys(
  title: string,
  teamName: string,
  importedReference?: string | null
): string[] {
  const keys = [`title:${normalize(title)}|team:${normalize(teamName)}`];
  if (importedReference && importedReference.trim() !== "") {
    keys.push(`ref:${normalize(importedReference)}`);
  }
  return keys;
}

// ---------------------------------------------------------------------------
// Main function: build the preview shown before anything is imported
// ---------------------------------------------------------------------------

export function validateSubmissionCsv(
  csvText: string,
  options: { categories: string[]; existing?: ExistingSubmission[] }
): ImportPreview {
  const fail = (message: string): ImportPreview => ({
    fileError: message,
    rows: [],
    counts: { ok: 0, error: 0, duplicate: 0 },
  });

  if (new TextEncoder().encode(csvText).length > MAX_FILE_BYTES) {
    return fail("The file is too large. The limit is about 1 MB.");
  }

  let table: string[][];
  try {
    table = parseCsv(csvText);
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Could not read the file.");
  }

  // Ignore completely empty lines, but remember each row's real number.
  const lines = table
    .map((cells, index) => ({ cells, rowNumber: index + 1 }))
    .filter(({ cells }) => cells.some((cell) => cell.trim() !== ""));

  if (lines.length === 0) {
    return fail("The file is empty.");
  }

  // Header row
  const headers = lines[0].cells.map(normalizeHeader);
  const missing = REQUIRED_COLUMNS.filter((column) => !headers.includes(column));
  if (missing.length > 0) {
    return fail(`Missing required column(s): ${missing.join(", ")}.`);
  }

  const dataLines = lines.slice(1);
  if (dataLines.length === 0) {
    return fail("The file has a header row but no submissions.");
  }
  if (dataLines.length > MAX_ROWS) {
    return fail(`Too many rows. The limit is ${MAX_ROWS} submissions per file.`);
  }

  // Lookup tables
  const categoryByName = new Map<string, string>();
  for (const name of options.categories) {
    categoryByName.set(normalize(name), name);
  }

  const seen = new Map<string, string>(); // duplicate key -> where it was first seen
  for (const item of options.existing ?? []) {
    for (const key of duplicateKeys(item.title, item.teamName, item.importedReference)) {
      seen.set(key, "already in this competition");
    }
  }

  const rows: PreviewRow[] = [];

  for (const { cells, rowNumber } of dataLines) {
    // Build an object from the header names and this row's cells.
    const raw: Record<string, string> = {};
    for (const [column, field] of Object.entries(COLUMN_TO_FIELD)) {
      const position = headers.indexOf(column);
      raw[field] = position >= 0 ? (cells[position] ?? "") : "";
    }

    const result = rowSchema.safeParse(raw);
    const messages: string[] = [];

    if (!result.success) {
      for (const issue of result.error.issues) {
        messages.push(`${columnNameForField(String(issue.path[0]))} ${issue.message}`);
      }
      rows.push({ row: rowNumber, status: "error", messages, data: null });
      continue;
    }

    const data: SubmissionInput = result.data;

    // The category must be one of this competition's categories.
    const officialCategory = categoryByName.get(normalize(data.category));
    if (!officialCategory) {
      rows.push({
        row: rowNumber,
        status: "error",
        messages: [`category "${data.category}" is not one of this competition's categories`],
        data: null,
      });
      continue;
    }
    data.category = officialCategory;

    // Duplicate check, against saved submissions and earlier rows in this file.
    const keys = duplicateKeys(data.title, data.teamName, data.importedReference);
    const match = keys.map((key) => seen.get(key)).find((where) => where !== undefined);
    if (match) {
      rows.push({
        row: rowNumber,
        status: "duplicate",
        messages: [`Duplicate: ${match}`],
        data,
      });
      continue;
    }

    for (const key of keys) {
      seen.set(key, `same as row ${rowNumber} in this file`);
    }
    rows.push({ row: rowNumber, status: "ok", messages: [], data });
  }

  const counts = {
    ok: rows.filter((r) => r.status === "ok").length,
    error: rows.filter((r) => r.status === "error").length,
    duplicate: rows.filter((r) => r.status === "duplicate").length,
  };

  return { fileError: null, rows, counts };
}
