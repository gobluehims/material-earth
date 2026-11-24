import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
export const data = JSON.parse(
  readFileSync(new URL("../src/data/snapshot.json", import.meta.url), "utf8"),
);
export function validateData(d = data) {
  assert.match(d.meta.snapshotDate, /^\d{4}-\d{2}-\d{2}$/);
  assert.match(d.meta.revision, /^\d{4}-\d{2}-\d{2}\.\d+$/);
  const unique = (list, label) =>
    assert.equal(
      new Set(list.map((x) => x.id)).size,
      list.length,
      `${label}: duplicate ID`,
    );
  for (const key of [
    "materials",
    "technologies",
    "sites",
    "statistics",
    "resourceAssessments",
    "sources",
  ])
    unique(d[key], key);
  const mids = new Set(d.materials.map((m) => m.id)),
    sids = new Set(d.sources.map((s) => s.id));
  const sources = (ids) => {
    assert.ok(ids.length);
    for (const id of ids) assert.ok(sids.has(id), `Unknown source ${id}`);
  };
  for (const s of d.sources) {
    assert.match(s.url, /^https:\/\//);
    for (const k of [
      "publisher",
      "date",
      "period",
      "scope",
      "license",
      "notes",
    ])
      assert.ok(s[k], `${s.id}: missing ${k}`);
  }
  for (const m of d.materials) {
    sources(m.sources);
    assert.ok(m.summary);
    assert.ok(m.geology);
    for (const f of m.feedstocks ?? []) assert.ok(mids.has(f));
  }
  const variants = d.technologies.flatMap((t) => t.variants);
  unique(variants, "variants");
  for (const v of variants) {
    sources(v.sources);
    unique(v.components, v.id);
    assert.ok(v.components.length);
    for (const c of v.components) {
      assert.ok(c.materials.length);
      for (const r of c.materials) {
        assert.ok(mids.has(r.material));
        sources(r.sources);
        assert.ok(
          ["required", "optional", "manufacturing input"].includes(r.status),
        );
        assert.ok(r.role);
      }
    }
  }
  const coordinates = new Set();
  for (const s of d.sites) {
    assert.ok(Number.isFinite(s.lat) && Math.abs(s.lat) <= 90);
    assert.ok(Number.isFinite(s.lon) && Math.abs(s.lon) <= 180);
    assert.ok(s.lat !== 0 || s.lon !== 0);
    const key = `${s.name.toLowerCase()}|${s.lat}|${s.lon}`;
    assert.ok(!coordinates.has(key), `Duplicate geographic entity ${key}`);
    coordinates.add(key);
    assert.ok(sids.has(s.source));
    assert.equal(s.source, "mrds");
    assert.ok(s.historicalStatus);
    assert.match(s.notes, /Historical MRDS/);
    assert.ok(!["World total", "Other countries"].includes(s.country));
    for (const m of s.materials) assert.ok(mids.has(m));
    assert.ok(!("production" in s) && !("reserves" in s));
  }
  for (const s of d.statistics) {
    assert.ok(mids.has(s.material));
    assert.ok(sids.has(s.source));
    assert.ok(["production", "refining", "reserves"].includes(s.measure));
    assert.ok(["t", "kt", "kg"].includes(s.unit));
    assert.ok(s.value === null || (Number.isFinite(s.value) && s.value >= 0));
    assert.ok(s.basis);
    assert.equal(s.year, s.measure === "reserves" ? 2026 : 2025);
    if (["withheld", "not available", "not quantified"].includes(s.qualifier))
      assert.equal(s.value, null);
  }
  const assessmentKeys = new Set();
  for (const r of d.resourceAssessments) {
    assert.ok(mids.has(r.material));
    sources([r.source]);
    assert.ok(["identified", "undiscovered"].includes(r.category));
    assert.ok(["t", "kt", "kg"].includes(r.unit));
    assert.ok(r.value === null || (Number.isFinite(r.value) && r.value >= 0));
    assert.ok(Number.isInteger(r.year));
    for (const key of [
      "country",
      "period",
      "yearBasis",
      "qualifier",
      "basis",
      "note",
    ])
      assert.ok(r[key], `${r.id}: missing ${key}`);
    const key = `${r.material}|${r.country}|${r.category}`;
    assert.ok(
      !assessmentKeys.has(key),
      `Ambiguous resource observation ${key}`,
    );
    assessmentKeys.add(key);
    assert.ok(
      !("measure" in r),
      "Resource assessments must remain separate from annual output",
    );
  }
  const browser = JSON.parse(
    readFileSync(
      new URL("../public/data/snapshot.json", import.meta.url),
      "utf8",
    ),
  );
  assert.deepEqual(browser, d, "Browser download must match application data");
  return {
    materials: d.materials.length,
    variants: variants.length,
    sites: d.sites.length,
    statistics: d.statistics.length,
    resourceAssessments: d.resourceAssessments.length,
    sources: d.sources.length,
  };
}
if (process.argv[1] === fileURLToPath(import.meta.url))
  console.log("Data contracts passed:", validateData());
