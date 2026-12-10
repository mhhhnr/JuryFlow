import { test } from "node:test";
import assert from "node:assert/strict";
import {
  DEFAULT_RUBRIC,
  weightedScore,
  weightsAreValid,
} from "../src/lib/scoring.ts";

test("blueprint example: scores 9, 8, 7, 9 give 8.25", () => {
  assert.equal(weightedScore(DEFAULT_RUBRIC, [9, 8, 7, 9]), 8.25);
});

test("all tens give 10 and all ones give 1", () => {
  assert.equal(weightedScore(DEFAULT_RUBRIC, [10, 10, 10, 10]), 10);
  assert.equal(weightedScore(DEFAULT_RUBRIC, [1, 1, 1, 1]), 1);
});

test("default rubric weights add up to 100", () => {
  assert.equal(weightsAreValid(DEFAULT_RUBRIC), true);
});

test("weights that do not add up to 100 are rejected", () => {
  const bad = [
    { name: "A", weight: 50 },
    { name: "B", weight: 30 },
  ];
  assert.equal(weightsAreValid(bad), false);
  assert.throws(() => weightedScore(bad, [5, 5]));
});

test("scores outside 1 to 10 are rejected", () => {
  assert.throws(() => weightedScore(DEFAULT_RUBRIC, [0, 5, 5, 5]));
  assert.throws(() => weightedScore(DEFAULT_RUBRIC, [11, 5, 5, 5]));
});

test("missing scores are rejected", () => {
  assert.throws(() => weightedScore(DEFAULT_RUBRIC, [5, 5, 5]));
});
