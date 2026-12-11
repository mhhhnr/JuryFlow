import { test } from "node:test";
import assert from "node:assert/strict";
import { parseCsv, validateSubmissionCsv, MAX_FILE_BYTES } from "../src/lib/csv.ts";

// ---------------------------------------------------------------------------
// parseCsv
// ---------------------------------------------------------------------------

test("parseCsv: returns empty array for blank input", () => {
  assert.deepEqual(parseCsv(""), []);
  assert.deepEqual(parseCsv("  \n  "), []);
});

test("parseCsv: returns empty array for header-only input", () => {
  assert.deepEqual(parseCsv("title,team_name,category"), []);
});

test("parseCsv: parses a simple two-row file", () => {
  const csv = "title,team_name,category\nMy App,Team A,Social good";
  const rows = parseCsv(csv);
  assert.equal(rows.length, 1);
  assert.equal(rows[0].title, "My App");
  assert.equal(rows[0].team_name, "Team A");
  assert.equal(rows[0].category, "Social good");
});

test("parseCsv: defaults optional columns to empty string", () => {
  const csv = "title,team_name,category\nX,Y,Z";
  const rows = parseCsv(csv);
  assert.equal(rows[0].description, "");
  assert.equal(rows[0].github_url, "");
  assert.equal(rows[0].imported_reference, "");
});

test("parseCsv: handles quoted fields with commas", () => {
  const csv = `title,team_name,category\n"Title, with comma",Team B,Social good`;
  const rows = parseCsv(csv);
  assert.equal(rows[0].title, "Title, with comma");
});

test("parseCsv: handles escaped double-quotes inside fields", () => {
  const csv = `title,team_name,category\n"He said ""hello""",Team C,Social good`;
  const rows = parseCsv(csv);
  assert.equal(rows[0].title, 'He said "hello"');
});

test("parseCsv: trims header and value whitespace", () => {
  const csv = " title , team_name , category \n App , Crew , Social good ";
  const rows = parseCsv(csv);
  assert.equal(rows[0].title, "App");
  assert.equal(rows[0].team_name, "Crew");
});

test("parseCsv: ignores unknown columns", () => {
  const csv = "title,team_name,category,mystery_col\nT,Team,Social good,ignored";
  const rows = parseCsv(csv);
  assert.equal(rows.length, 1);
});

test("parseCsv: fills all optional URL fields when present", () => {
  const csv =
    "title,team_name,category,github_url,live_demo_url,demo_video_url,article_url,imported_reference\n" +
    "App,Team,Social good,https://gh,https://live,https://vid,https://art,EXT-001";
  const rows = parseCsv(csv);
  assert.equal(rows[0].github_url, "https://gh");
  assert.equal(rows[0].imported_reference, "EXT-001");
});

test("MAX_FILE_BYTES is 5 MB", () => {
  assert.equal(MAX_FILE_BYTES, 5 * 1024 * 1024);
});

// ---------------------------------------------------------------------------
// validateSubmissionCsv
// ---------------------------------------------------------------------------

const CATEGORIES = ["Social good", "Commercial potential", "Workplace efficiency"];

function makeRow(overrides: Partial<import("../src/lib/csv.ts").CsvRow> = {}) {
  return {
    title: "My App",
    team_name: "Team Alpha",
    category: "Social good",
    description: "",
    problem_statement: "",
    solution_description: "",
    github_url: "",
    live_demo_url: "",
    demo_video_url: "",
    article_url: "",
    imported_reference: "",
    ...overrides,
  };
}

test("validateSubmissionCsv: valid row returns status ok", () => {
  const rows = [makeRow()];
  const result = validateSubmissionCsv(rows, CATEGORIES, new Set());
  assert.equal(result[0].status, "ok");
  assert.equal(result[0].message, "");
});

test("validateSubmissionCsv: missing title → missing_fields", () => {
  const rows = [makeRow({ title: "" })];
  const result = validateSubmissionCsv(rows, CATEGORIES, new Set());
  assert.equal(result[0].status, "missing_fields");
});

test("validateSubmissionCsv: missing team_name → missing_fields", () => {
  const rows = [makeRow({ team_name: "  " })];
  const result = validateSubmissionCsv(rows, CATEGORIES, new Set());
  assert.equal(result[0].status, "missing_fields");
});

test("validateSubmissionCsv: unknown category → unknown_category", () => {
  const rows = [makeRow({ category: "Unknown" })];
  const result = validateSubmissionCsv(rows, CATEGORIES, new Set());
  assert.equal(result[0].status, "unknown_category");
});

test("validateSubmissionCsv: category match is case-insensitive", () => {
  const rows = [makeRow({ category: "SOCIAL GOOD" })];
  const result = validateSubmissionCsv(rows, CATEGORIES, new Set());
  assert.equal(result[0].status, "ok");
});

test("validateSubmissionCsv: existing imported_reference → duplicate_ref", () => {
  const rows = [makeRow({ imported_reference: "EXT-001" })];
  const result = validateSubmissionCsv(rows, CATEGORIES, new Set(["EXT-001"]));
  assert.equal(result[0].status, "duplicate_ref");
});

test("validateSubmissionCsv: same imported_reference twice in file → second is duplicate_ref", () => {
  const rows = [makeRow({ imported_reference: "EXT-002" }), makeRow({ imported_reference: "EXT-002" })];
  const result = validateSubmissionCsv(rows, CATEGORIES, new Set());
  assert.equal(result[0].status, "ok");
  assert.equal(result[1].status, "duplicate_ref");
});

test("validateSubmissionCsv: empty imported_reference is never a duplicate", () => {
  const rows = [makeRow({ imported_reference: "" }), makeRow({ imported_reference: "" })];
  const result = validateSubmissionCsv(rows, CATEGORIES, new Set());
  assert.equal(result[0].status, "ok");
  assert.equal(result[1].status, "ok");
});

test("validateSubmissionCsv: rowIndex is 1-based", () => {
  const rows = [makeRow(), makeRow({ title: "" })];
  const result = validateSubmissionCsv(rows, CATEGORIES, new Set());
  assert.equal(result[0].rowIndex, 1);
  assert.equal(result[1].rowIndex, 2);
});
