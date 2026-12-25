import test from "node:test";
import assert from "node:assert/strict";
import { createServer } from "vite";

test("6-stage battery supply-chain schema, helpers, math consistency, and exports", async (t) => {
  const server = await createServer({
    configFile: false,
    appType: "custom",
    optimizeDeps: { noDiscovery: true },
    server: { middlewareMode: true, ws: false, watch: null },
  });
  t.after(() => server.close());

  const sc = await server.ssrLoadModule("/src/data/supply-chains/index.ts");
  const idx = await server.ssrLoadModule("/src/data/index.ts");
  const chain = sc.batteriesSupplyChain;

  await t.test("reusable registry resolves all 15 Material Earth technologies with 6 ordered stages each", () => {
    const coreTechs = [
      "batteries",
      "motors",
      "semiconductors",
      "turbines",
      "aerospace",
      "optics",
      "hydrogen",
      "magnets",
      "clocks",
      "ai-datacenters",
      "robotics",
      "quantum",
    ];
    const waveETechs = ["solar", "nuclear", "fertilizers-pharma"];
    assert.equal(sc.supplyChains.length, 15);
    for (const techId of [...coreTechs, ...waveETechs]) {
      const c = sc.supplyChainForTechnology(techId);
      assert.ok(c, `Missing registered supply chain for ${techId}`);
      assert.equal(c.schemaVersion, "supply-chain-v1");
      assert.equal(c.stages.length, 6, `${techId} must have 6 stages`);
      if (coreTechs.includes(techId)) {
        assert.ok(
          (c.stages[1].chemicalPathways?.length ?? 0) >= 3,
          `${techId} Stage 2 must include at least 3 refining pathways`,
        );
        assert.ok(c.facilities.length >= 10, `${techId} facilities count`);
        assert.ok(c.countryDepth.length >= 8, `${techId} countryDepth count`);
        assert.ok(c.arcs.length >= 5, `${techId} arcs count`);
      } else {
        assert.ok(c.facilities.length >= 5, `${techId} facilities count`);
        assert.ok(c.countryDepth.length >= 4, `${techId} countryDepth count`);
        assert.ok(c.arcs.length >= 3, `${techId} arcs count`);
      }
      for (const src of c.sources) {
        assert.ok(idx.sourceById[src.id], `Missing source ${src.id} (${techId}) in sourceById`);
      }
    }
    assert.deepEqual(
      chain.stages.map((s) => s.id),
      [
        "raw-extraction",
        "chemical-refining",
        "precursor-cam-aam",
        "separators-electrolytes",
        "cell-gigafactories",
        "recycling",
      ],
    );
  });

  await t.test("Stage 2 covers exact required chemical refining forms for LFP and NMC", () => {
    const stage2 = sc.stageById(chain, "chemical-refining");
    const formulas = stage2.chemicalPathways.map((p) => `${p.formula} ${p.refinedForm}`).join(" ");
    assert.match(formulas, /Li₂CO₃/);
    assert.match(formulas, /LiOH/);
    assert.match(formulas, /NiSO₄/);
    assert.match(formulas, /CoSO₄/);
    assert.match(formulas, /FePO₄/);
    assert.match(formulas, /MnSO₄/);
    assert.match(formulas, /spherical.*graphite/i);

    const lfpPathways = sc.pathwaysForStage(stage2, "lfp").map((p) => p.id);
    assert.ok(lfpPathways.includes("li-spodumene-brine"));
    assert.ok(lfpPathways.includes("fe-p-fepo4"));
    assert.ok(lfpPathways.includes("gr-spherical"));
    assert.ok(!lfpPathways.includes("ni-niso4"));
    assert.ok(!lfpPathways.includes("co-coso4"));

    const nmcPathways = sc.pathwaysForStage(stage2, "nmc").map((p) => p.id);
    assert.ok(nmcPathways.includes("ni-niso4"));
    assert.ok(nmcPathways.includes("co-coso4"));
    assert.ok(nmcPathways.includes("mn-mnso4"));
    assert.ok(!nmcPathways.includes("fe-p-fepo4"));
  });

  await t.test("country shares match official denominators and DOE regional totals", () => {
    const stage1 = sc.stageById(chain, "raw-extraction");
    const li = stage1.subsegments.find((s) => s.id === "li-mining");
    const ausLi = li.countryShares.find((c) => c.country === "Australia");
    assert.equal(ausLi.volume.value, 92000);
    assert.equal(ausLi.sharePct, 31.7);

    const stage4 = sc.stageById(chain, "separators-electrolytes");
    const sep = stage4.subsegments.find((s) => s.id === "separators");
    const elec = stage4.subsegments.find((s) => s.id === "electrolytes");
    const sum = (sub) =>
      Math.round(
        sub.countryShares.reduce((acc, s) => acc + (s.sharePct ?? 0), 0) * 10,
      ) / 10;
    assert.equal(sum(sep), 100);
    assert.equal(sum(elec), 100);
  });

  await t.test("country value-chain depth distinguishes upstream-only vs full-chain economies", () => {
    const china = sc.countryDepthProfile(chain, "China");
    const australia = sc.countryDepthProfile(chain, "Australia");
    const drc = sc.countryDepthProfile(chain, "Democratic Republic of the Congo");
    const korea = sc.countryDepthProfile(chain, "South Korea");
    assert.equal(china.furthestStageOrder, 6);
    assert.equal(korea.furthestStageOrder, 6);
    assert.equal(australia.furthestStageOrder, 2);
    assert.equal(drc.furthestStageOrder, 1);
  });

  await t.test("globe country scores expand European Union to EU-27 without guessing Rest of Asia", () => {
    const sepScores = sc.stageCountryScores(
      chain,
      "separators-electrolytes",
      "all",
      "separators",
    );
    assert.equal(sepScores.get("China")?.sharePct, 82.5);
    assert.equal(sepScores.get("United States")?.sharePct, 0.6);
    assert.equal(sepScores.get("Germany")?.isBloc, true);
    assert.equal(sepScores.get("Germany")?.sharePct, 2.8);
    assert.equal(sepScores.get("Rest of Asia"), undefined);
  });

  await t.test("named facilities filter by stage and chemistry and exports retain full provenance", () => {
    const stage5All = sc.facilitiesForStage(chain, "cell-gigafactories", "all");
    const stage5Lfp = sc.facilitiesForStage(chain, "cell-gigafactories", "lfp");
    assert.ok(stage5All.length >= 4);
    assert.ok(stage5Lfp.some((f) => f.company.includes("CATL")));

    const csv = sc.supplyChainExportCsv(chain);
    assert.match(csv, /^record_type,stage_id,/);
    assert.match(csv, /https:\/\/www\.sec\.gov\/Archives\/edgar\/data\//);
    assert.match(csv, /not-disclosed|reported|estimated|announced/);

    const exported = JSON.parse(sc.supplyChainExportJson(chain));
    assert.equal(exported.schemaVersion, "supply-chain-v1");
    assert.equal(exported.stages.length, 6);
    assert.equal(exported.facilities.length, chain.facilities.length);
  });
});
