import assert from "node:assert/strict";
import test from "node:test";
import { groupProjectedSites, siteKind } from "../src/data/geography.mjs";

const site = (id) => ({ id });

test("projected grouping retains every record and reports real membership", () => {
  const groups = groupProjectedSites(
    [
      { site: site("a"), x: 100, y: 100, viewport: "near" },
      { site: site("b"), x: 106, y: 103, viewport: "near" },
      { site: site("c"), x: 200, y: 200, viewport: "near" },
    ],
    10,
  );
  assert.deepEqual(
    groups.map((group) => group.members.map(({ id }) => id)),
    [["a", "b"], ["c"]],
  );
  assert.equal(groups.flatMap((group) => group.members).length, 3);
});

test("groups never combine opposite viewports and prioritize the selection", () => {
  const groups = groupProjectedSites(
    [
      { site: site("a"), x: 100, y: 100, viewport: "near" },
      { site: site("b"), x: 101, y: 101, viewport: "near" },
      { site: site("c"), x: 101, y: 101, viewport: "opposite" },
    ],
    10,
    "b",
  );
  assert.equal(groups.length, 2);
  assert.equal(groups[0].members[0].id, "b");
  assert.deepEqual(
    groups[1].members.map(({ id }) => id),
    ["c"],
  );
});

test("transitive overlaps cannot leave colliding group roots after selection", () => {
  const groups = groupProjectedSites(
    [
      { site: site("a"), x: 0, y: 0, viewport: "near" },
      { site: site("c"), x: 21, y: 0, viewport: "near" },
      { site: site("b"), x: 11, y: 0, viewport: "near" },
    ],
    12,
    "b",
  );
  assert.equal(groups.length, 1);
  assert.deepEqual(
    groups[0].members.map(({ id }) => id),
    ["b", "a", "c"],
  );
});

test("site type symbols use supported metadata without guessing", () => {
  assert.equal(siteKind("mine"), "mine");
  assert.equal(siteKind("processing facility"), "processing");
  assert.equal(siteKind("unexpected legacy value"), "record");
});
