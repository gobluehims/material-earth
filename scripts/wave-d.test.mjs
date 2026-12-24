import test from "node:test";
import assert from "node:assert/strict";
import { createServer } from "vite";

test("Wave D: 12 Technologies, 32 Hidden Champions, Invisible Badges & Domino Engine", async (t) => {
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
  const domino = await server.ssrLoadModule(
    "/src/data/intel-overlays/domino.ts",
  );
  const sc = await server.ssrLoadModule("/src/data/supply-chains/index.ts");

  await t.test("all 32 Hidden Champions carry Public Identity -> Secret Chokepoint flip summaries & valid single-company shocks", () => {
    assert.ok(overlays.HIDDEN_CHAMPIONS.length >= 25);
    assert.equal(overlays.HIDDEN_CHAMPIONS.length, 32);

    const requiredCompanies = [
      /CoorsTek/i,
      /TOTO/i,
      /Ajinomoto/i,
      /Gore/i,
      /Bekaert/i,
      /Nippon Kayaku/i,
      /Kureha/i,
      /Kao/i,
      /Hoya/i,
      /DNP|Toppan/i,
      /Epson/i,
      /Corning/i,
      /Fujifilm/i,
      /Nittobo/i,
      /Nitto Denko/i,
      /Toray/i,
      /Asahi Kasei/i,
      /Zeiss|TRUMPF/i,
      /Lasertec/i,
      /VAT/i,
      /Disco/i,
      /JX/i,
      /Stella Chemifa/i,
      /Tokuyama/i,
      /Phillips 66|Humber/i,
      /Interforge|VSMPO/i,
      /SubCom|NEC|ASN/i,
      /Prysmian|NKT|Nexans/i,
      /Gujarat Fluorochemicals|GFL/i,
      /HEG|Graphite India/i,
      /Bluefors/i,
      /Spruce Pine|Sibelco|Quartz Corp/i,
    ];
    for (const pat of requiredCompanies) {
      assert.ok(
        overlays.HIDDEN_CHAMPIONS.some(
          (hc) =>
            pat.test(hc.company) ||
            pat.test(hc.hqCity) ||
            pat.test(hc.secretChokepoint),
        ),
        `Missing required Hidden Champion matching ${pat}`,
      );
    }

    for (const hc of overlays.HIDDEN_CHAMPIONS) {
      assert.ok(hc.publicIdentity.length >= 8, hc.id);
      assert.ok(hc.secretChokepoint.length >= 8, hc.id);
      assert.ok(hc.whyIrreplaceable.length >= 20, hc.id);
      assert.match(hc.provenance.url, /^https:\/\//, hc.id);
      const shock = domino.runSingleCompanyShock(hc.id);
      assert.ok(shock, `Single-company shock failed for ${hc.id}`);
      assert.equal(shock.champion.id, hc.id);
      assert.ok(shock.countryRoles.get(hc.country)?.role === "disrupted");
      assert.ok(shock.affectedTechLabels.length >= 1);
    }

    const stats = domino.hiddenChampionStats();
    assert.equal(stats.total, 32);
    assert.ok(stats.byCategory["accidental-monopolist"] >= 10);
  });

  await t.test("Compound Dual-Shock wargaming detects overlapping exposed stages & vanishing backups", () => {
    assert.equal(overlays.DUAL_SHOCK_PRESETS.length, 4);

    for (const preset of overlays.DUAL_SHOCK_PRESETS) {
      const res = domino.runCompoundDualShock(preset.shockA, preset.shockB);
      assert.ok(res, `Dual-shock failed for ${preset.id}`);
      assert.ok(res.combinedAffectedTechIds.length >= 2, preset.id);
      assert.ok(res.combinedAffectedStages.length >= 5, preset.id);
      assert.ok(res.countryRoles.size >= 2, preset.id);
    }

    const cnQatar = domino.runCompoundDualShock(
      "china-export-controls",
      "qatar-helium-shock",
    );
    assert.ok(cnQatar.overlappingStages.length >= 2);
    assert.equal(cnQatar.combinedAffectedTechIds.length, 12);

    const cnDrc = domino.runCompoundDualShock(
      "china-export-controls",
      "drc-cobalt-shock",
    );
    assert.ok(cnDrc.overlappingStages.some((s) => s.technologyId === "batteries"));

    const jpCn = domino.runCompoundDualShock(
      "japan-chokepoint-shock",
      "china-export-controls",
    );
    assert.ok(jpCn.overlappingStages.length >= 4);
    assert.ok(
      jpCn.vanishedBackups.length >= 5,
      `Expected >=5 ex-China Japanese backup plants to vanish under Japan + China dual shock, got ${jpCn.vanishedBackups.length}`,
    );
  });

  await t.test("Host-Industry Byproduct Cascade traces all 5 hosts with explicit SCENARIO SIMULATION firewall", () => {
    assert.equal(overlays.BYPRODUCT_CASCADES.length, 5);
    for (const host of overlays.BYPRODUCT_CASCADES) {
      const trace = domino.traceByproductCascade(host.id, 30);
      assert.ok(trace, host.id);
      assert.equal(trace.isSimulation, true);
      assert.equal(trace.hostDropPct, 30);
      assert.match(trace.simulatedCompanionShortfallNote, /^SCENARIO SIMULATION:/);
      assert.ok(trace.affectedTechIds.length >= 1);
      assert.ok(trace.affectedFacilities.length >= 1);
    }
    // Clamp bounds check
    assert.equal(domino.traceByproductCascade("host-oil-gas", 1).hostDropPct, 5);
    assert.equal(domino.traceByproductCascade("host-oil-gas", 99).hostDropPct, 80);
  });

  await t.test("6 Invisible Chokepoint Badges and AI Cross-Tech Collisions resolve cleanly onto real stages", () => {
    assert.equal(overlays.INVISIBLE_BADGES.length, 6);
    const aeroS1Badges = overlays.badgesForStage("aerospace", "raw-extraction");
    assert.ok(aeroS1Badges.some((b) => b.id === "biological-vulnerability"));
    const h2S3Badges = overlays.badgesForStage("hydrogen", "ccm-bipolar-plates");
    assert.ok(h2S3Badges.some((b) => b.id === "pfas-exposed"));
    const quantumS1Badges = overlays.badgesForStage("quantum", "raw-extraction");
    assert.ok(quantumS1Badges.some((b) => b.id === "isotope-locked"));
    const batS2Badges = overlays.badgesForStage("batteries", "chemical-refining");
    assert.ok(batS2Badges.some((b) => b.id === "process-ip-restricted"));

    const aiCollisions = overlays.collisionsForTechnology("ai-datacenters");
    assert.equal(aiCollisions.length, 4);
    const targets = new Set(aiCollisions.map((c) => c.targetTechId));
    assert.ok(targets.has("batteries"));
    assert.ok(targets.has("semiconductors"));
    assert.ok(targets.has("turbines"));
    assert.ok(targets.has("optics"));
  });

  await t.test("Time-to-Survive (TTS) scrubber enforces SCENARIO SIMULATION firewall & parameter sensitivity", () => {
    assert.equal(overlays.TTS_FRAMEWORK.phases.length, 4);
    assert.match(overlays.TTS_FRAMEWORK.firewallBanner, /SCENARIO SIMULATION/);

    const base = domino.simulateTimeToSurvive(
      { peakSharePct: 90, exOperatingCount: 8, exPipelineCount: 5, stalledCount: 4 },
      1,
      overlays.TTS_FRAMEWORK.defaultParams,
    );
    assert.equal(base.isSimulation, true);
    assert.equal(base.phaseCurve.length, 4);
    assert.equal(base.simulatedLineStopRiskLabel, "Line-Stop Cliff");

    // Increasing substitution effectiveness improves Year 1 fulfillment monotonically
    const lowSub = domino.simulateTimeToSurvive(
      { peakSharePct: 90, exOperatingCount: 8, exPipelineCount: 5, stalledCount: 4 },
      2,
      { ...overlays.TTS_FRAMEWORK.defaultParams, substitutionEffectivenessPct: 0 },
    );
    const highSub = domino.simulateTimeToSurvive(
      { peakSharePct: 90, exOperatingCount: 8, exPipelineCount: 5, stalledCount: 4 },
      2,
      { ...overlays.TTS_FRAMEWORK.defaultParams, substitutionEffectivenessPct: 50 },
    );
    assert.ok(highSub.simulatedSupplyFulfillmentPct > lowSub.simulatedSupplyFulfillmentPct);

    // Higher hoarding multiplier shrinks effective safety stock weeks
    const calm = domino.simulateTimeToSurvive(
      { peakSharePct: 80, exOperatingCount: 5, exPipelineCount: 5, stalledCount: 1 },
      0,
      { ...overlays.TTS_FRAMEWORK.defaultParams, hoardingMultiplier: 1.0 },
    );
    const panic = domino.simulateTimeToSurvive(
      { peakSharePct: 80, exOperatingCount: 5, exPipelineCount: 5, stalledCount: 1 },
      0,
      { ...overlays.TTS_FRAMEWORK.defaultParams, hoardingMultiplier: 1.8 },
    );
    assert.ok(panic.effectiveInventoryWeeks < calm.effectiveInventoryWeeks);
  });

  await t.test("new Frontier Technologies #10, #11, #12 expose complete 6-stage schema & primary sources", () => {
    for (const id of ["ai-datacenters", "robotics", "quantum"]) {
      const chain = sc.supplyChainForTechnology(id);
      assert.ok(chain, `Missing ${id}`);
      assert.equal(chain.stages.length, 6);
      assert.ok(chain.facilities.length >= 12, `${id} should have >=12 facilities`);
      assert.ok(chain.arcs.length >= 6, `${id} should have >=6 arcs`);
      assert.ok(chain.countryDepth.length >= 8, `${id} should have >=8 country depth profiles`);
    }
  });
});
