import test from "node:test";
import assert from "node:assert/strict";
import { createServer } from "vite";

test("Wave B+C intelligence overlays: Maritime, Policy/2030F, Economy Duel & Escape Hatches", async (t) => {
  const server = await createServer({
    configFile: false,
    appType: "custom",
    optimizeDeps: { noDiscovery: true },
    server: { middlewareMode: true, ws: false, watch: null },
  });
  t.after(() => server.close());

  const overlays = await server.ssrLoadModule(
    "/src/data/intel-overlays/index.ts",
  );
  const atlas = await server.ssrLoadModule(
    "/src/data/supply-chains/atlas.ts",
  );

  await t.test(
    "maritime chokepoints and physical/hazmat profiles resolve cleanly against the 82 arcs",
    () => {
      assert.equal(overlays.MARITIME_CHOKEPOINTS.length, 6);
      assert.equal(overlays.PHYSICAL_HANDLING_PROFILES.length, 13);

      const arcIds = new Set(atlas.allAtlasArcs().map((a) => a.id));
      for (const cp of overlays.MARITIME_CHOKEPOINTS) {
        assert.ok(cp.linkedArcIds.length > 0, `${cp.id} has linked arcs`);
        for (const arcId of cp.linkedArcIds) {
          assert.ok(arcIds.has(arcId), `${cp.id} arc ${arcId} exists`);
        }
        assert.match(cp.provenance.url, /^https:\/\//);
      }

      const hormuz = overlays.MARITIME_CHOKEPOINTS.find(
        (c) => c.id === "strait-of-hormuz",
      );
      assert.ok(hormuz);
      assert.match(hormuz.metricDisplay, /50%|33\.2%|35%/);

      const lioh = overlays.handlingForPathway(
        "batteries",
        "li-spodumene-brine",
      );
      assert.ok(lioh);
      assert.match(lioh.unNumber, /UN 2680/);

      const he = overlays.PHYSICAL_HANDLING_PROFILES.find(
        (h) => h.id === "haz-liquid-helium",
      );
      assert.ok(he);
      assert.match(he.unNumber, /UN 1963/);
    },
  );

  await t.test(
    "EU CRMA 65% ceiling analytics and 2025 Actual vs. 2030F Pipeline enforce null for not-disclosed",
    () => {
      const crma = atlas.crmaBreachSummary(overlays.EU_CRMA_CEILING_PCT);
      assert.equal(crma.ceilingPct, 65);
      assert.ok(
        crma.breachingGlobalStages.length >= 15,
        `expected >=15 breaches, got ${crma.breachingGlobalStages.length}`,
      );
      assert.ok(crma.compliantGlobalStages.length >= 10);
      assert.equal(
        crma.breachingGlobalStages.length +
          crma.compliantGlobalStages.length +
          crma.qualitativeOrTradeStages.length,
        90,
      );
      for (const b of crma.breachingGlobalStages) {
        assert.equal(b.basis, "global-share");
        assert.ok(b.sharePct > 65);
      }

      assert.equal(overlays.POLICY_BENCHMARKS.length, 4);
      assert.equal(overlays.PIPELINE_HORIZON_ENTRIES.length, 20);

      const ndEntries = overlays.PIPELINE_HORIZON_ENTRIES.filter(
        (e) => e.projectedStatus === "not-disclosed",
      );
      assert.ok(ndEntries.length >= 5);
      for (const nd of ndEntries) {
        assert.equal(nd.projectedPct, null);
        assert.match(nd.projectedDisplay, /Not disclosed/i);
      }

      const coveredTechs = new Set(
        overlays.PIPELINE_HORIZON_ENTRIES.map((e) => e.technologyId),
      );
      assert.equal(coveredTechs.size, 12);
    },
  );

  await t.test(
    "Economy Duel compares any 2 economies across all 15 technologies × 6 stages including Japan & South Korea bloc",
    () => {
      assert.equal(atlas.ECONOMY_DUEL_PRESETS.length, 4);

      for (const preset of atlas.ECONOMY_DUEL_PRESETS) {
        const duel = atlas.compareTwoEconomies(
          preset.countryA,
          preset.countryB,
        );
        assert.equal(duel.rows.length, 15);
        assert.equal(
          duel.totalStagesALeads +
            duel.totalStagesBLeads +
            duel.totalTiedStages,
          90,
          `${preset.id} tallies sum to 90`,
        );
        assert.ok(duel.duelCountryRoles.size >= 2);
        const md = atlas.generateEconomyDuelBriefingMd(duel);
        assert.match(md, new RegExp(preset.countryA.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));
        assert.match(md, new RegExp(preset.countryB.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));
      }

      const jpKr = atlas.compareTwoEconomies("Japan & South Korea", "China");
      assert.equal(jpKr.duelCountryRoles.get("Japan")?.side, "A");
      assert.equal(jpKr.duelCountryRoles.get("South Korea")?.side, "A");
      assert.equal(jpKr.duelCountryRoles.get("China")?.side, "B");
      assert.ok(jpKr.countsA.total >= 10);
    },
  );

  await t.test(
    "Engineering substitution escape hatches cover all 15 technologies with primary provenance",
    () => {
      assert.equal(overlays.ENGINEERING_SUBSTITUTIONS.length, 21);
      const techs = new Set(
        overlays.ENGINEERING_SUBSTITUTIONS.map((s) => s.technologyId),
      );
      assert.equal(techs.size, 15);
      for (const sub of overlays.ENGINEERING_SUBSTITUTIONS) {
        assert.ok(overlays.MATURITY_LABELS[sub.maturity]);
        assert.match(sub.provenance.url, /^https:\/\//);
        assert.ok(sub.materialTradeOff.length > 20);
        assert.ok(sub.performanceTradeOff.length > 20);
      }
    },
  );
});
