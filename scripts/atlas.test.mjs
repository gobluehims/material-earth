import test from "node:test";
import assert from "node:assert/strict";
import { createServer } from "vite";

test("World Atlas analytics, Stress-Test Simulator, Circularity & Executive Briefings", async (t) => {
  const server = await createServer({
    configFile: false,
    appType: "custom",
    optimizeDeps: { noDiscovery: true },
    server: { middlewareMode: true, ws: false, watch: null },
  });
  t.after(() => server.close());

  const { supplyChains } = await server.ssrLoadModule(
    "/src/data/supply-chains/index.ts",
  );
  const {
    allAtlasArcs,
    allAtlasFacilities,
    concentrationLeaderboard,
    countryPowerSilhouette,
    facilityStateCounts,
    generateCountryBriefingMd,
    generateStressTestBriefingMd,
    generateTechnologyBriefingMd,
    isStalledFacility,
    profiledAtlasCountries,
    runStressTest,
    STRESS_TEST_PRESETS,
    technologyCircularitySummary,
  } = await server.ssrLoadModule("/src/data/supply-chains/atlas.ts");

  await t.test("flattens all 188 facilities, 82 arcs and exact operational reality counts", () => {
    const facs = allAtlasFacilities();
    const arcs = allAtlasArcs();
    assert.equal(facs.length, 188);
    assert.equal(arcs.length, 82);
    const counts = facilityStateCounts(facs);
    assert.equal(counts.total, 188);
    assert.equal(counts.operating, 160);
    assert.equal(counts.pipeline, 24);
    assert.equal(counts.stalled, 4);
    const stalledNames = facs
      .filter((f) => isStalledFacility(f.facilityState))
      .map((f) => f.company);
    assert.ok(stalledNames.some((n) => /Albemarle/i.test(n)));
    assert.ok(stalledNames.some((n) => /Li-Cycle/i.test(n)));
    assert.ok(stalledNames.some((n) => /Cummins/i.test(n)));
    assert.ok(stalledNames.some((n) => /Nyrstar/i.test(n)));
  });

  await t.test("72-stage concentration leaderboard ranks verified global shares cleanly without scrap false positives", () => {
    const lb = concentrationLeaderboard();
    assert.equal(lb.length, 72);
    const globalEntries = lb.filter((e) => e.basis === "global-share");
    assert.ok(globalEntries.length >= 40, `expected >=40 global shares, got ${globalEntries.length}`);
    for (let i = 1; i < globalEntries.length; i++) {
      assert.ok(
        globalEntries[i - 1].sharePct >= globalEntries[i].sharePct,
        "global-share leaderboard must be sorted descending",
      );
    }
    assert.equal(globalEntries[0].sharePct, 99);
    assert.ok(
      globalEntries.some(
        (e) =>
          e.technologyId === "batteries" &&
          e.stageId === "precursor-cam-aam" &&
          e.sharePct === 98 &&
          e.topCountry === "China",
      ),
    );
    assert.ok(
      globalEntries.some(
        (e) =>
          e.technologyId === "magnets" &&
          e.stageId === "raw-extraction" &&
          e.sharePct === 92.9 &&
          e.topCountry === "Brazil",
      ),
    );
    // Ensure aircraft recyclability weight (92%) is NOT misrepresented as a global concentration share
    const turbineRecycle = lb.find(
      (e) => e.technologyId === "turbines" && e.stageId === "recycling",
    );
    assert.equal(turbineRecycle.basis, "qualitative");
    assert.equal(turbineRecycle.sharePct, null);
    for (const entry of lb) {
      assert.match(entry.provenance.url, /^https:\/\//);
      assert.ok(entry.provenance.date.length >= 4);
    }
  });

  await t.test("stress-test simulator computes deterministic multi-technology exposure for all 8 presets", () => {
    assert.equal(STRESS_TEST_PRESETS.length, 8);
    const china = runStressTest("china-export-controls");
    assert.equal(china.country, "China");
    assert.equal(china.affectedTechIds.length, 12);
    assert.ok(china.affectedStages.length >= 42);
    assert.equal(china.peakStage.sharePct, 99);
    assert.equal(china.inCountryFacilities.length, 6);
    assert.ok(china.exCountryAlternatives.operating.length >= 50);
    assert.equal(china.exCountryAlternatives.stalled.length, 4);

    const taiwan = runStressTest("taiwan-logic-shock");
    assert.equal(taiwan.country, "Taiwan");
    assert.ok(
      taiwan.affectedStages.some(
        (s) => s.technologyId === "semiconductors" && s.sharePct === 69,
      ),
    );

    const sa = runStressTest("south-africa-pgm-shock");
    assert.equal(sa.country, "South Africa");
    assert.ok(sa.affectedTechIds.includes("hydrogen"));
    assert.ok(
      sa.affectedStages.some(
        (s) => s.technologyId === "hydrogen" && s.sharePct >= 70,
      ),
    );

    const brazil = runStressTest("brazil-niobium-shock");
    assert.equal(brazil.country, "Brazil");
    assert.equal(brazil.peakStage.sharePct, 92.9);
    assert.ok(brazil.affectedTechIds.includes("magnets"));
    assert.ok(brazil.affectedTechIds.includes("turbines"));

    const nl = runStressTest("netherlands-euv-shock");
    assert.equal(nl.country, "Netherlands");
    assert.match(nl.preset.alternativesNote, /No drop-in ex-Netherlands/i);

    const qatar = runStressTest("qatar-helium-shock");
    assert.equal(qatar.country, "Qatar");
    assert.ok(qatar.affectedTechIds.includes("magnets"));
    assert.ok(qatar.affectedTechIds.includes("semiconductors"));
    assert.ok(qatar.affectedStages.some((s) => s.sharePct === 33.2));
    assert.ok(qatar.affectedStages.some((s) => s.sharePct === 35));
  });

  await t.test("country power silhouettes cover all 12 technologies and profiled economies", () => {
    const economies = profiledAtlasCountries();
    assert.ok(economies.length >= 31);
    assert.ok(economies.some((e) => e.country === "Qatar"));
    const us = countryPowerSilhouette("United States");
    assert.equal(us.rows.length, 12);
    assert.equal(us.technologiesActive, 12);
    assert.ok(us.totalFacilities >= 30);
    const cn = countryPowerSilhouette("China");
    assert.equal(cn.rows.length, 12);
    assert.ok(cn.dominantStageCount >= 20);
  });

  await t.test("circularity summaries and executive Markdown briefings carry verified provenance URLs", () => {
    for (const chain of supplyChains) {
      const circ = technologyCircularitySummary(chain);
      assert.ok(["strong", "moderate", "nascent", "zero"].includes(circ.tone));
      assert.match(circ.provenance.url, /^https:\/\//);

      const md = generateTechnologyBriefingMd(chain, chain.stages[0].id);
      assert.match(md, /supply-chain-2026-12-2[23]\.1/);
      assert.match(md, /https:\/\//);
      assert.match(md, /## 6\. Primary Sources/);
    }
    const stressMd = generateStressTestBriefingMd(
      runStressTest("brazil-niobium-shock"),
    );
    assert.match(stressMd, /92\.9%/);
    assert.match(stressMd, /https:\/\//);

    const countryMd = generateCountryBriefingMd(
      countryPowerSilhouette("United States"),
    );
    assert.match(countryMd, /United States/);
    assert.match(countryMd, /## 1\. 12-Technology × Six-Stage Footprint/);
  });
});
