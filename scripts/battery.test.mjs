import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  batteryModel,
  batteryRows,
  normalizeCapacity,
  supplyProfile,
  comparisonExport,
  comparisonCsv,
} from "../src/data/battery.mjs";
const snapshot = JSON.parse(
  readFileSync(new URL("../src/data/snapshot.json", import.meta.url)),
);

test("Argonne Table 12 transcription preserves both columns, source dashes and unquantified inputs", () => {
  const rows = batteryRows(1);
  for (const [material, nmc, lfp] of [
    ["lithium", 0.1, 0.1],
    ["nickel", 0.7, 0],
    ["cobalt", 0.09, 0],
    ["manganese", 0.08, 0],
    ["graphite", 0.98, 1.09],
  ]) {
    const r = rows.find((r) => r.material === material);
    assert.equal(r.nmc811.kg, nmc);
    assert.equal(r.lfp.kg, lfp);
  }
  assert.equal(rows.find((r) => r.material === "nickel").lfp.literal, "-");
  assert.equal(rows.find((r) => r.material === "nickel").lfp.status, "absent");
  for (const id of ["iron", "phosphorus", "copper", "aluminum"])
    assert.equal(rows.find((r) => r.material === id).lfp.kg, null);
  const materialIds = new Set(snapshot.materials.map((m) => m.id));
  const sourceIds = new Set([
    ...snapshot.sources.map((s) => s.id),
    batteryModel.source.id,
  ]);
  for (const r of rows) {
    assert.ok(materialIds.has(r.material));
    for (const id of r.lineageSources) assert.ok(sourceIds.has(id));
  }
});

test("Capacity scaling changes mass, keeps intensities fixed, and never supplies a missing quantity", () => {
  const at75 = batteryRows(75),
    at100 = batteryRows(100);
  const ni = at75.find((r) => r.material === "nickel");
  assert.equal(ni.nmc811.kg, 52.5);
  assert.equal(ni.deltaKg, -52.5);
  assert.ok(
    Math.abs(at75.find((r) => r.material === "graphite").deltaKg - 8.25) <
      1e-10,
  );
  for (const [i, r] of at100.entries()) {
    assert.equal(r.nmc811.value, at75[i].nmc811.value);
    if (r.nmc811.kg !== null)
      assert.ok(Math.abs(r.nmc811.kg * 0.75 - at75[i].nmc811.kg) < 1e-9);
  }
  assert.equal(at100.find((r) => r.material === "iron").deltaKg, null);
  for (const value of ["", null, 0, -1, Infinity, NaN, 201, "bogus"])
    assert.equal(normalizeCapacity(value), 75);
  assert.equal(normalizeCapacity("60.5"), 60.5);
});

test("Concentration uses the compatible published world total and preserves missing/withheld values", () => {
  const profile = supplyProfile(snapshot.statistics, "nickel", "production");
  assert.equal(profile.leader.country, "Indonesia");
  assert.equal(
    profile.leader.share,
    (profile.leader.value / profile.world.value) * 100,
  );
  const lithium = supplyProfile(snapshot.statistics, "lithium", "production");
  assert.equal(
    lithium.countries.find((r) => r.country === "United States").share,
    null,
  );
  assert.match(lithium.world.note, /excludes U.S./);
  assert.equal(
    supplyProfile(snapshot.statistics, "nickel", "refining").leader,
    null,
  );
  for (const patch of [
    { unit: "kg" },
    { basis: "Ore" },
    { year: 1999 },
    { qualifier: "greater than" },
    { value: null },
    { value: 0 },
  ]) {
    const stats = snapshot.statistics.map((r) =>
      r.id === profile.world.id ? { ...r, ...patch } : r,
    );
    assert.equal(
      supplyProfile(stats, "nickel", "production").leader.share,
      null,
    );
  }
  const withoutWorld = snapshot.statistics.filter(
    (r) => r.id !== profile.world.id,
  );
  assert.equal(
    supplyProfile(withoutWorld, "nickel", "production").leader.share,
    null,
  );
});

test("Exports retain model lineage, scope, statuses and original country observations", () => {
  const out = comparisonExport(75, snapshot.statistics, snapshot.sources, {
    material: "nickel",
  });
  assert.equal(out.capacityKWh, 75);
  assert.equal(
    out.comparison.find((r) => r.material === "nickel").nmc811.kg,
    52.5,
  );
  assert.match(out.scope, /No total cell or pack mass/);
  assert.match(out.uncertainty, /Not quantified/);
  assert.ok(out.sources.some((s) => s.id === batteryModel.source.id));
  const ids = new Set(out.sources.map((s) => s.id));
  for (const r of out.supplyContext.observations) {
    assert.ok(ids.has(r.source));
    assert.deepEqual(
      r,
      snapshot.statistics.find((s) => s.id === r.id),
    );
  }
  for (const r of out.comparison)
    for (const id of r.lineageSources) assert.ok(ids.has(id));
  const csv = comparisonCsv(75);
  assert.match(csv, /"52.5","0","-52.5"/);
  assert.match(csv, /"unquantified"/);
  assert.match(csv, /printed p\. 83/);
  assert.doesNotMatch(csv, /NaN|undefined/);
  assert.equal(csv.split("\r\n").length, batteryRows(75).length + 1);
});

test("Relative LFP change uses the original modeled NMC811 baseline, independent of capacity and display rounding", async () => {
  const { relativeBatteryChange } = await import("../src/data/battery.mjs");
  for (const capacity of [1, 60.5, 75, 200]) {
    const graphite = batteryRows(capacity).find(
      (r) => r.material === "graphite",
    );
    assert.ok(
      Math.abs(relativeBatteryChange(graphite) - 11.224489795918379) < 1e-10,
    );
    assert.equal(Math.round(relativeBatteryChange(graphite)), 11);
  }
  assert.equal(
    relativeBatteryChange(
      batteryRows(75).find((r) => r.material === "lithium"),
    ),
    0,
  );
  for (const material of ["nickel", "iron", "phosphorus", "copper", "aluminum"])
    assert.equal(
      relativeBatteryChange(
        batteryRows(75).find((r) => r.material === material),
      ),
      null,
    );
  const graphite = batteryRows(75).find((r) => r.material === "graphite");
  for (const value of [0, null, undefined, NaN, Infinity, -1])
    assert.equal(
      relativeBatteryChange({
        ...graphite,
        nmc811: { ...graphite.nmc811, value },
      }),
      null,
    );
  assert.equal(
    relativeBatteryChange({
      ...graphite,
      nmc811: { ...graphite.nmc811, status: "absent" },
    }),
    null,
  );
  assert.equal(
    relativeBatteryChange({
      ...graphite,
      lfp: { ...graphite.lfp, value: null },
    }),
    null,
  );
  assert.equal(
    relativeBatteryChange({ ...graphite, lfp: { ...graphite.lfp, value: 0 } }),
    -100,
  );
});

test("Graphite exports keep calculated mass behind the 81.8 kg display and preserve source literals", () => {
  const out = comparisonExport(75, snapshot.statistics, snapshot.sources, {
    material: "graphite",
  });
  const graphite = out.comparison.find((r) => r.material === "graphite");
  assert.equal(graphite.lfp.kg, 81.75);
  assert.equal(graphite.lfp.literal, "1.09");
  assert.match(comparisonCsv(75), /"73.5","81.75","8.25"/);
  assert.equal(out.comparison.find((r) => r.material === "iron").lfp.kg, null);
  assert.equal(
    out.comparison.find((r) => r.material === "nickel").lfp.literal,
    "-",
  );
});
