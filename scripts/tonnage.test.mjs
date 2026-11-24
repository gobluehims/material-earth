import test from "node:test";
import assert from "node:assert/strict";
import { data } from "./validate-data.mjs";
import {
  tonnageModel,
  compactTonnes,
  concentrationProfile,
} from "../src/data/tonnage.mjs";

test("Lithium resources remain separate from annual output and unknown deposits", () => {
  const m = tonnageModel(data, "lithium", "production", null);
  assert.equal(m.hero.tonnes, 290000);
  assert.deepEqual(
    m.stocks.map((r) => r.tonnes),
    [37000000, 150000000, null],
  );
  assert.equal(m.stocks[1].fact.qualifier, "measured and indicated");
  assert.equal(m.stocks[2].fact, undefined);
  assert.equal(m.stockMax, 150000000);
});

test("Country resources never inherit world assessments or missing reserves", () => {
  const aus = tonnageModel(data, "lithium", "reserves", "Australia");
  assert.equal(aus.hero.tonnes, 8400000);
  assert.deepEqual(
    aus.stocks.map((r) => r.tonnes),
    [8400000, 10000000, null],
  );
  const bolivia = tonnageModel(data, "lithium", "production", "Bolivia");
  assert.deepEqual(
    bolivia.stocks.map((r) => r.tonnes),
    [null, 23000000, null],
  );
  assert.equal(bolivia.hero, undefined);
  const china = tonnageModel(data, "copper", "refining", "China");
  assert.equal(china.hero.tonnes, 14000000);
  assert.deepEqual(
    china.stocks.map((r) => r.tonnes),
    [41000000, null, null],
  );
});

test("Copper resource estimates retain the assessment year and unextracted basis", () => {
  const m = tonnageModel(data, "copper", "production", null);
  assert.deepEqual(
    m.stocks.map((r) => r.tonnes),
    [980000000, 1500000000, 3500000000],
  );
  assert.deepEqual(
    m.stocks.map((r) => r.fact.year),
    [2026, 2015, 2015],
  );
  assert.match(m.stocks[1].fact.basis, /[Uu]nextracted/);
  assert.equal(m.stockMax, 3500000000);
  assert.ok(m.sourceIds.includes("resource-definitions"));
});

test("Selected countries outside six leaders remain accessible without coercing withheld values to zero", () => {
  const m = tonnageModel(data, "lithium", "production", "United States");
  assert.equal(m.bars.length, 6);
  assert.equal(m.bars[5].country, "United States");
  assert.equal(m.hero.tonnes, null);
  assert.equal(m.hero.qualifier, "withheld");
  assert.equal(m.hasSelectedOutsideTop, true);
  assert.equal(m.max, 92000);
  assert.ok(
    m.bars.every(
      (r) => !["World total", "Other countries"].includes(r.country),
    ),
  );
});

test("Missing series stay empty and zero remains a real numeric observation", () => {
  const empty = tonnageModel(data, "gallium", "refining", null);
  assert.equal(empty.bars.length, 0);
  assert.equal(empty.hero, undefined);
  assert.deepEqual(
    empty.stocks.map((r) => r.tonnes),
    [null, null, null],
  );
  assert.equal(compactTonnes(null), "Unavailable");
  assert.equal(compactTonnes(0), "0");
  assert.equal(compactTonnes(1500000000), "1.5B");
});

test("Concentration uses three compatible quantified rows and the published world denominator", () => {
  const nickel = concentrationProfile(data, "nickel", "production");
  assert.deepEqual(
    nickel.leaders.map((row) => row.country),
    ["Indonesia", "Philippines", "Russia"],
  );
  assert.equal(
    nickel.share,
    (nickel.leaders.reduce((sum, row) => sum + row.value, 0) /
      nickel.world.value) *
      100,
  );
  const lithium = concentrationProfile(data, "lithium", "production");
  assert.equal(lithium.hasUnquantifiedRows, true);
  assert.equal(concentrationProfile(data, "nickel", "refining"), null);
  const incompatible = {
    ...data,
    statistics: data.statistics.map((row) =>
      row.material === "nickel" && row.country === "World total"
        ? { ...row, unit: "kg" }
        : row,
    ),
  };
  assert.equal(
    concentrationProfile(incompatible, "nickel", "production"),
    null,
  );
});

test("Reserve concentration uses reported stock and excludes lower-bound and missing world totals", () => {
  for (const [material, leaders, total, world] of [
    ["lithium", ["Chile", "Australia", "China"], 22200000, 37000000],
    ["copper", ["Chile", "Australia", "Peru"], 365000, 980000],
    [
      "cobalt",
      ["Democratic Republic of the Congo", "Australia", "Russia"],
      8500000,
      12000000,
    ],
  ]) {
    const profile = concentrationProfile(data, material, "reserves");
    assert.equal(profile.world.qualifier, "as reported");
    assert.equal(profile.world.value, world);
    assert.deepEqual(
      profile.leaders.map((row) => row.country),
      leaders,
    );
    assert.equal(profile.share, (total / world) * 100);
  }
  for (const material of ["nickel", "niobium", "rhenium"])
    assert.equal(concentrationProfile(data, material, "reserves"), null);
});
