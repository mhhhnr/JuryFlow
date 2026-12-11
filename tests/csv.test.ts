import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  MAX_FILE_BYTES,
  MAX_ROWS,
  checkCsvFile,
  isHttpUrl,
  parseCsv,
  titleTeamKey,
  validateSubmissionCsv,
  type CsvRow,
} from "../src/lib/csv.ts";

const categories = [
  "Workplace efficiency",
  "Daily life enhancement",
  "Commercial potential",
  "Social good",
  "Personal expression",
];

// A good row, with any fields changed that a test needs.
function makeRow(changes: Partial<CsvRow> = {}): CsvRow {
  return {
    title: "EcoTrack",
    team_name: "Green Team",
    category: "Social good",
    description: "",
    problem_statement: "",
    solution_description: "",
    github_url: "",
    live_demo_url: "",
    demo_video_url: "",
    article_url: "",
    imported_reference: "",
    ...changes,
  };
}

const none = new Set<string>();

// ---- parseCsv ----

test("parseCsv: blank input gives no rows", () => {
  assert.deepEqual(parseCsv(""), []);
  assert.deepEqual(parseCsv("  \n \n"), []);
});

test("parseCsv: a header with no data gives no rows", () => {
  assert.deepEqual(parseCsv("title,team_name,category\n"), []);
});

test("parseCsv: reads a simple two row file", () => {
  const rows = parseCsv("title,team_name,category\nA,Team 1,Social good\nB,Team 2,Social good\n");
  assert.equal(rows.length, 2);
  assert.equal(rows[0].title, "A");
  assert.equal(rows[1].team_name, "Team 2");
});

test("parseCsv: missing optional columns become empty text", () => {
  const rows = parseCsv("title,team_name,category\nA,T,Social good\n");
  assert.equal(rows[0].github_url, "");
  assert.equal(rows[0].imported_reference, "");
});

test("parseCsv: handles commas and quotes inside quoted cells", () => {
  const rows = parseCsv('title,team_name,category\n"A, B","say ""hi""",Social good\n');
  assert.equal(rows[0].title, "A, B");
  assert.equal(rows[0].team_name, 'say "hi"');
});

test("parseCsv: keeps a cell with line breaks as one row", () => {
  const csv = 'title,team_name,category,description\nA,T,Social good,"line one\nline two"\n';
  const rows = parseCsv(csv);
  assert.equal(rows.length, 1);
  assert.equal(rows[0].description, "line one\nline two");
});

test("parseCsv: handles Windows line endings and the Excel BOM", () => {
  const rows = parseCsv("﻿title,team_name,category\r\nA,T,Social good\r\n");
  assert.equal(rows.length, 1);
  assert.equal(rows[0].title, "A");
});

test("parseCsv: trims spaces and understands headers like 'Team Name'", () => {
  const rows = parseCsv("Title, Team Name ,CATEGORY\n  A  , T , Social good \n");
  assert.equal(rows[0].title, "A");
  assert.equal(rows[0].team_name, "T");
  assert.equal(rows[0].category, "Social good");
});

test("parseCsv: ignores unknown columns", () => {
  const rows = parseCsv("title,team_name,category,color\nA,T,Social good,red\n");
  assert.equal(rows[0].title, "A");
});

// ---- checkCsvFile ----

test("checkCsvFile: limits are 1 MB and 100 rows", () => {
  assert.equal(MAX_FILE_BYTES, 1024 * 1024);
  assert.equal(MAX_ROWS, 100);
});

test("checkCsvFile: a good file has no problem", () => {
  assert.equal(checkCsvFile("title,team_name,category\nA,T,Social good\n"), null);
});

test("checkCsvFile: an empty file is rejected", () => {
  assert.match(checkCsvFile("") ?? "", /empty/);
});

test("checkCsvFile: a missing required column is named", () => {
  assert.match(checkCsvFile("title,team_name\nA,T\n") ?? "", /category/);
});

test("checkCsvFile: a header with no submissions is rejected", () => {
  assert.match(checkCsvFile("title,team_name,category\n") ?? "", /no submissions/);
});

test("checkCsvFile: too many rows are rejected", () => {
  let csv = "title,team_name,category\n";
  for (let i = 0; i <= MAX_ROWS; i++) csv += `P${i},T${i},Social good\n`;
  assert.match(checkCsvFile(csv) ?? "", /Too many rows/);
});

test("checkCsvFile: exactly the maximum number of rows is allowed", () => {
  let csv = "title,team_name,category\n";
  for (let i = 0; i < MAX_ROWS; i++) csv += `P${i},T${i},Social good\n`;
  assert.equal(checkCsvFile(csv), null);
});

test("checkCsvFile: a quote that is never closed is reported", () => {
  assert.match(checkCsvFile('title,team_name,category\n"A,T,Social good\n') ?? "", /never closed/);
});

test("checkCsvFile: a file over 1 MB is rejected", () => {
  assert.match(checkCsvFile("x".repeat(MAX_FILE_BYTES + 1)) ?? "", /too large/);
});

// ---- isHttpUrl ----

test("isHttpUrl: only full http and https links pass", () => {
  assert.equal(isHttpUrl("https://github.com/a/b"), true);
  assert.equal(isHttpUrl("http://example.com"), true);
  assert.equal(isHttpUrl("javascript:alert(1)"), false);
  assert.equal(isHttpUrl("file:///etc/passwd"), false);
  assert.equal(isHttpUrl("github.com/a/b"), false);
  assert.equal(isHttpUrl("not a link"), false);
});

// ---- validateSubmissionCsv: single rows ----

test("validate: a good row is ok", () => {
  const [result] = validateSubmissionCsv([makeRow()], categories, none);
  assert.equal(result.status, "ok");
});

test("validate: missing title or team is reported", () => {
  const [a, b] = validateSubmissionCsv(
    [makeRow({ title: "" }), makeRow({ team_name: "  " })],
    categories,
    none,
  );
  assert.equal(a.status, "missing_fields");
  assert.equal(b.status, "missing_fields");
});

test("validate: an unknown category is reported", () => {
  const [result] = validateSubmissionCsv([makeRow({ category: "Gaming" })], categories, none);
  assert.equal(result.status, "unknown_category");
  assert.match(result.message, /Gaming/);
});

test("validate: category matching ignores upper and lower case", () => {
  const [result] = validateSubmissionCsv([makeRow({ category: "SOCIAL good" })], categories, none);
  assert.equal(result.status, "ok");
});

test("validate: row numbers start at 1", () => {
  const results = validateSubmissionCsv(
    [makeRow(), makeRow({ title: "Other" })],
    categories,
    none,
  );
  assert.deepEqual(
    results.map((r) => r.rowIndex),
    [1, 2],
  );
});

// ---- validateSubmissionCsv: links and lengths ----

test("validate: a javascript: link is rejected", () => {
  const [result] = validateSubmissionCsv(
    [makeRow({ github_url: "javascript:alert(1)" })],
    categories,
    none,
  );
  assert.equal(result.status, "invalid_field");
  assert.match(result.message, /github_url/);
});

test("validate: text that is not a link is rejected in every link column", () => {
  for (const column of ["github_url", "live_demo_url", "demo_video_url", "article_url"] as const) {
    const [result] = validateSubmissionCsv([makeRow({ [column]: "soon" })], categories, none);
    assert.equal(result.status, "invalid_field", column);
  }
});

test("validate: empty links and https links are fine", () => {
  const [result] = validateSubmissionCsv(
    [makeRow({ github_url: "https://github.com/a/b", live_demo_url: "" })],
    categories,
    none,
  );
  assert.equal(result.status, "ok");
});

test("validate: a too long title is rejected", () => {
  const [result] = validateSubmissionCsv([makeRow({ title: "x".repeat(201) })], categories, none);
  assert.equal(result.status, "invalid_field");
  assert.match(result.message, /title is too long/);
});

// ---- validateSubmissionCsv: duplicates ----

test("validate: an imported_reference that is already saved is a duplicate", () => {
  const [result] = validateSubmissionCsv(
    [makeRow({ imported_reference: "REF-1" })],
    categories,
    new Set(["REF-1"]),
  );
  assert.equal(result.status, "duplicate_ref");
});

test("validate: references are compared ignoring upper and lower case", () => {
  const [result] = validateSubmissionCsv(
    [makeRow({ imported_reference: "ref-1" })],
    categories,
    new Set(["REF-1"]),
  );
  assert.equal(result.status, "duplicate_ref");
});

test("validate: the same reference twice in a file makes the second a duplicate", () => {
  const results = validateSubmissionCsv(
    [
      makeRow({ title: "One", imported_reference: "R1" }),
      makeRow({ title: "Two", imported_reference: "R1" }),
    ],
    categories,
    none,
  );
  assert.equal(results[0].status, "ok");
  assert.equal(results[1].status, "duplicate_ref");
});

test("validate: an empty reference is never a duplicate by itself", () => {
  const results = validateSubmissionCsv(
    [makeRow({ title: "One" }), makeRow({ title: "Two" })],
    categories,
    none,
  );
  assert.deepEqual(
    results.map((r) => r.status),
    ["ok", "ok"],
  );
});

test("validate: same title and team twice in a file makes the second a duplicate", () => {
  const results = validateSubmissionCsv(
    [
      makeRow({ title: "Eco  Track", team_name: "Green Team" }),
      makeRow({ title: "eco track", team_name: "green   TEAM" }),
    ],
    categories,
    none,
  );
  assert.equal(results[0].status, "ok");
  assert.equal(results[1].status, "duplicate_row");
  assert.match(results[1].message, /earlier row/);
});

test("validate: same title and team that is already saved is a duplicate", () => {
  const saved = new Set([titleTeamKey("EcoTrack", "Green Team")]);
  const [result] = validateSubmissionCsv([makeRow()], categories, none, saved);
  assert.equal(result.status, "duplicate_row");
  assert.match(result.message, /already exists/);
});

test("validate: same title with a different team is not a duplicate", () => {
  const results = validateSubmissionCsv(
    [makeRow({ team_name: "Team A" }), makeRow({ team_name: "Team B" })],
    categories,
    none,
  );
  assert.deepEqual(
    results.map((r) => r.status),
    ["ok", "ok"],
  );
});

// ---- the demo file ----

test("the 30 row demo file passes every check", () => {
  const csv = readFileSync("docs/sample-submissions.csv", "utf8");
  assert.equal(checkCsvFile(csv), null);
  const rows = parseCsv(csv);
  assert.equal(rows.length, 30);
  const results = validateSubmissionCsv(rows, categories, none);
  assert.equal(results.filter((r) => r.status === "ok").length, 30);
});

test("importing the demo file a second time finds 30 duplicates", () => {
  const rows = parseCsv(readFileSync("docs/sample-submissions.csv", "utf8"));
  const savedRefs = new Set(rows.map((r) => r.imported_reference));
  const savedKeys = new Set(rows.map((r) => titleTeamKey(r.title, r.team_name)));
  const results = validateSubmissionCsv(rows, categories, savedRefs, savedKeys);
  assert.equal(results.filter((r) => r.status === "duplicate_ref").length, 30);
});

test("a copy of the demo file without references is still caught by title and team", () => {
  const rows = parseCsv(readFileSync("docs/sample-submissions.csv", "utf8")).map((r) => ({
    ...r,
    imported_reference: "",
  }));
  const savedKeys = new Set(rows.map((r) => titleTeamKey(r.title, r.team_name)));
  const results = validateSubmissionCsv(rows, categories, none, savedKeys);
  assert.equal(results.filter((r) => r.status === "duplicate_row").length, 30);
});
