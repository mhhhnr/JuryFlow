import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  MAX_ROWS,
  parseCsv,
  validateSubmissionCsv,
} from "../src/lib/csv.ts";

const categories = [
  "Workplace efficiency",
  "Daily life enhancement",
  "Commercial potential",
  "Social good",
  "Personal expression",
];

const header = "title,team_name,category,github_url,imported_reference";

// ---- parseCsv ----

test("parseCsv handles quotes, commas and line breaks inside quotes", () => {
  const rows = parseCsv('a,"b, with comma","line1\nline2","say ""hi"""\n');
  assert.deepEqual(rows, [["a", "b, with comma", "line1\nline2", 'say "hi"']]);
});

test("parseCsv handles Windows line endings and the Excel BOM", () => {
  const rows = parseCsv("﻿x,y\r\n1,2\r\n");
  assert.deepEqual(rows, [
    ["x", "y"],
    ["1", "2"],
  ]);
});

test("parseCsv rejects a quote that is never closed", () => {
  assert.throws(() => parseCsv('a,"oops\n'));
});

// ---- file level problems ----

test("an empty file is rejected", () => {
  const result = validateSubmissionCsv("", { categories });
  assert.match(result.fileError ?? "", /empty/);
});

test("a missing required column is reported", () => {
  const result = validateSubmissionCsv("title,team_name\nA,B\n", { categories });
  assert.match(result.fileError ?? "", /category/);
});

test("a header with no submissions is rejected", () => {
  const result = validateSubmissionCsv(header + "\n", { categories });
  assert.match(result.fileError ?? "", /no submissions/);
});

test("too many rows are rejected", () => {
  let csv = header + "\n";
  for (let i = 0; i <= MAX_ROWS; i++) {
    csv += `Project ${i},Team ${i},Social good,,\n`;
  }
  const result = validateSubmissionCsv(csv, { categories });
  assert.match(result.fileError ?? "", /Too many rows/);
});

test("a quote that is never closed is reported as a file error", () => {
  const result = validateSubmissionCsv(header + '\n"Broken,Team,Social good,,\n', {
    categories,
  });
  assert.match(result.fileError ?? "", /never closed/);
});

// ---- row checks ----

test("a good row is ok, trimmed, and the category is matched ignoring case", () => {
  const csv = header + "\n  EcoTrack ,  Green Team,social GOOD,https://github.com/a/b,REF-1\n";
  const result = validateSubmissionCsv(csv, { categories });
  assert.equal(result.fileError, null);
  assert.equal(result.rows[0].status, "ok");
  assert.equal(result.rows[0].data?.title, "EcoTrack");
  assert.equal(result.rows[0].data?.category, "Social good");
  assert.deepEqual(result.counts, { ok: 1, error: 0, duplicate: 0 });
});

test("a missing title is an error on the right row number", () => {
  const csv = header + "\n,Team A,Social good,,\n";
  const result = validateSubmissionCsv(csv, { categories });
  assert.equal(result.rows[0].status, "error");
  assert.equal(result.rows[0].row, 2);
  assert.match(result.rows[0].messages[0], /title is required/);
});

test("a bad link is an error", () => {
  const csv = header + "\nApp,Team A,Social good,not a link,\n";
  const result = validateSubmissionCsv(csv, { categories });
  assert.equal(result.rows[0].status, "error");
  assert.match(result.rows[0].messages[0], /github_url/);
});

test("a link that is not http or https is an error", () => {
  const csv = header + "\nApp,Team A,Social good,javascript:alert(1),\n";
  const result = validateSubmissionCsv(csv, { categories });
  assert.equal(result.rows[0].status, "error");
});

test("an unknown category is an error", () => {
  const csv = header + "\nApp,Team A,Gaming,,\n";
  const result = validateSubmissionCsv(csv, { categories });
  assert.equal(result.rows[0].status, "error");
  assert.match(result.rows[0].messages[0], /Gaming/);
});

test("blank lines are skipped and row numbers stay correct", () => {
  const csv = header + "\n\nApp,Team A,Social good,,\n";
  const result = validateSubmissionCsv(csv, { categories });
  assert.equal(result.rows.length, 1);
  assert.equal(result.rows[0].row, 3);
});

// ---- duplicates ----

test("same title and team twice in the file is a duplicate", () => {
  const csv =
    header + "\nEco Track,Green Team,Social good,,\n  eco   TRACK ,green team,Social good,,\n";
  const result = validateSubmissionCsv(csv, { categories });
  assert.equal(result.rows[0].status, "ok");
  assert.equal(result.rows[1].status, "duplicate");
  assert.match(result.rows[1].messages[0], /row 2/);
});

test("same imported reference is a duplicate", () => {
  const csv = header + "\nApp One,Team A,Social good,,REF-9\nApp Two,Team B,Social good,,ref-9\n";
  const result = validateSubmissionCsv(csv, { categories });
  assert.equal(result.rows[1].status, "duplicate");
});

test("a submission already saved is a duplicate", () => {
  const csv = header + "\nEcoTrack,Green Team,Social good,,\n";
  const result = validateSubmissionCsv(csv, {
    categories,
    existing: [{ title: "ecotrack", teamName: "Green Team", importedReference: null }],
  });
  assert.equal(result.rows[0].status, "duplicate");
  assert.match(result.rows[0].messages[0], /already in this competition/);
});

test("same title with a different team is not a duplicate", () => {
  const csv = header + "\nEcoTrack,Team A,Social good,,\nEcoTrack,Team B,Social good,,\n";
  const result = validateSubmissionCsv(csv, { categories });
  assert.deepEqual(result.counts, { ok: 2, error: 0, duplicate: 0 });
});

// ---- the demo file ----

test("the 30-row demo file imports cleanly", () => {
  const csv = readFileSync("docs/sample-submissions.csv", "utf8");
  const result = validateSubmissionCsv(csv, { categories });
  assert.equal(result.fileError, null);
  assert.deepEqual(result.counts, { ok: 30, error: 0, duplicate: 0 });
});
