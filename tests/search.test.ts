import { test } from "node:test";
import assert from "node:assert/strict";
import { cleanSearchTerm, buildSearchFilter, toPositiveInt } from "../src/lib/data/search.ts";

test("cleanSearchTerm strips filter-breaking characters", () => {
  assert.equal(cleanSearchTerm("a,b)c(d*e%f"), "a b c d e f");
  assert.equal(cleanSearchTerm("  Team   Rocket "), "Team Rocket");
  assert.equal(cleanSearchTerm(undefined), "");
  assert.equal(cleanSearchTerm("x".repeat(500)).length, 80);
});
test("buildSearchFilter handles no teams and some teams", () => {
  assert.equal(buildSearchFilter("", [1]), "");
  assert.ok(!buildSearchFilter("zzzz", []).includes("team_id"));
  assert.ok(buildSearchFilter("zzzz", [3, 3, 4]).endsWith("team_id.in.(3,4)"));
});
test("toPositiveInt", () => {
  assert.equal(toPositiveInt("5"), 5);
  assert.equal(toPositiveInt("abc"), null);
  assert.equal(toPositiveInt("-2"), null);
  assert.equal(toPositiveInt("1.5"), null);
  assert.equal(toPositiveInt(undefined), null);
});
