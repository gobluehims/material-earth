import test from "node:test";
import assert from "node:assert/strict";
import { data, validateData } from "./validate-data.mjs";
import { toMetricTons } from "../src/data/units.mjs";
const variant = (id) =>
  data.technologies.flatMap((t) => t.variants).find((v) => v.id === id);
const materials = (id, component) =>
  variant(id)
    .components.find((c) => c.id === component)
    .materials.map((r) => r.material);
const fact = (m, c, measure) =>
  data.statistics.find(
    (s) => s.material === m && s.country === c && s.measure === measure,
  );
test("Snapshot relationships, coordinates, units, dates, duplicate entities and provenance are valid", () =>
  validateData());
test("Battery alternatives change cathode constituents without leaking NMC metals into LFP", () => {
  assert.deepEqual(
    new Set(materials("lfp", "cathode")),
    new Set(["lithium", "iron", "phosphorus", "oxygen"]),
  );
  assert.ok(materials("nmc", "cathode").includes("cobalt"));
  assert.ok(materials("lfp", "anode").includes("graphite"));
});
test("Published alloy alternatives preserve Re, Hf and Nb distinctions", () => {
  assert.ok(materials("cmsx4", "airfoil").includes("rhenium"));
  assert.ok(materials("cmsx4", "root").includes("rhenium"));
  assert.ok(materials("rene-n4", "airfoil").includes("niobium"));
  assert.ok(!materials("rene-n4", "airfoil").includes("rhenium"));
  assert.ok(!materials("rene-n4", "airfoil").includes("hafnium"));
});
test("Manufactured GaN and SiC have distinct feedstocks and substrate", () => {
  assert.equal(
    data.materials.find((m) => m.id === "gan").kind,
    "manufactured compound",
  );
  assert.ok(materials("gan-power", "layer").includes("gallium"));
  assert.deepEqual(materials("gan-power", "substrate"), ["silicon"]);
  assert.ok(materials("sic-power", "die").includes("sic"));
});
test("USGS transcription spot checks preserve units, withholding and footnote-separated reserves", () => {
  assert.equal(fact("lithium", "Australia", "reserves").value, 8400000);
  assert.equal(fact("lithium", "United States", "production").value, null);
  assert.equal(
    fact("lithium", "United States", "production").qualifier,
    "withheld",
  );
  assert.equal(fact("copper", "China", "refining").value, 14000);
  assert.equal(fact("copper", "China", "refining").unit, "kt");
  assert.equal(fact("rhenium", "Chile", "production").value, 30000);
  assert.equal(fact("rhenium", "Chile", "production").unit, "kg");
  assert.equal(
    fact("nickel", "World total", "reserves").qualifier,
    "greater than",
  );
  assert.equal(fact("graphite", "China", "production").value, 1400000);
  assert.equal(fact("gallium", "China", "production"), undefined);
});
test("Shared chart conversion preserves missing values and refuses unsupported units", () => {
  assert.equal(toMetricTons(14000, "kt"), 14000000);
  assert.equal(toMetricTons(9800, "kg"), 9.8);
  assert.equal(toMetricTons(5600, "t"), 5600);
  assert.equal(toMetricTons(null, "kg"), null);
  assert.throws(() => toMetricTons(1, "ore tons"));
});
test("Known MRDS locations retain source coordinates and merged duplicate IDs", () => {
  const bernic = data.sites.find((s) => s.id === "mrds-10106784");
  assert.equal(bernic.name, "Bernic Lake");
  assert.equal(bernic.lat, 50.43333);
  assert.equal(bernic.lon, -95.45033);
  assert.ok(bernic.materials.includes("rubidium"));
  assert.ok(bernic.materials.includes("niobium"));
  const duplicate = data.sites.find((s) => s.duplicateSourceIds?.length);
  assert.ok(duplicate);
  assert.equal(duplicate.name, "Farallon Negro");
  assert.ok(data.sites.some((s) => s.type === "processing facility"));
});

test("Source caveats are attached to the measure they describe", () => {
  assert.match(
    fact("lithium", "World total", "production").note,
    /excludes U.S./,
  );
  assert.doesNotMatch(
    fact("lithium", "World total", "reserves").note,
    /production/,
  );
  assert.match(fact("lithium", "Australia", "reserves").note, /JORC/);
  assert.equal(fact("lithium", "Australia", "production").note, "");
  assert.match(fact("rhenium", "Chile", "production").note, /roaster residues/);
  assert.match(
    fact("rhenium", "Chile", "production").basis,
    /secondary output excluded/,
  );
  assert.equal(fact("rhenium", "Chile", "reserves").note, "");
  assert.equal(
    fact("rhenium", "Chile", "reserves").basis,
    "Rhenium reserve stock as reported by USGS; kg of rhenium",
  );
  for (const country of ["United States", "Austria", "Germany", "Ukraine"]) {
    const reserves = fact("graphite", country, "reserves");
    assert.equal(reserves.value, null);
    assert.equal(reserves.note, "Reserve figure included in world total.");
    assert.equal(fact("graphite", country, "production").note, "");
  }
});
