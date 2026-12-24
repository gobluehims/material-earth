import test from "node:test";
import assert from "node:assert/strict";
import { createServer } from "vite";

test("Guided Intel Briefings carry verified primary provenance and valid Earth targets", async (t) => {
  const server = await createServer({
    configFile: false,
    appType: "custom",
    optimizeDeps: { noDiscovery: true },
    server: { middlewareMode: true, ws: false, watch: null },
  });
  t.after(() => server.close());

  const { guidedIntelBriefings } = await server.ssrLoadModule(
    "/src/data/supply-chains/briefings.ts",
  );
  const { facilityByAtlasKey, resolveStressTestInput } =
    await server.ssrLoadModule("/src/data/supply-chains/atlas.ts");

  const briefings = guidedIntelBriefings();
  assert.equal(briefings.length, 10);

  let stepCount = 0;
  for (const briefing of briefings) {
    assert.ok(briefing.steps.length === 3, `${briefing.id} should have 3 steps`);
    for (const step of briefing.steps) {
      stepCount++;
      assert.ok(step.title.length > 5);
      assert.ok(step.takeaway.length > 40);
      assert.ok(step.metricDisplay.length > 3);
      assert.match(step.provenance.url, /^https:\/\//);
      assert.ok(step.provenance.date.length >= 4);
      assert.ok(
        Number.isFinite(step.focus.lat) &&
          step.focus.lat >= -90 &&
          step.focus.lat <= 90,
      );
      assert.ok(
        Number.isFinite(step.focus.lon) &&
          step.focus.lon >= -180 &&
          step.focus.lon <= 180,
      );
      if (step.statePatch.intelShock) {
        const res = resolveStressTestInput(step.statePatch.intelShock);
        assert.ok(res && res.affectedStages.length >= 1, step.id);
      }
      if (step.statePatch.dualShockB) {
        const resB = resolveStressTestInput(step.statePatch.dualShockB);
        assert.ok(resB && resB.affectedStages.length >= 1, `${step.id} dualShockB`);
      }
      if (step.statePatch.supplyFacility) {
        const fac = facilityByAtlasKey(step.statePatch.supplyFacility);
        assert.ok(fac, `Missing briefing facility ${step.statePatch.supplyFacility}`);
      }
    }
  }
  assert.equal(stepCount, 30);
});
