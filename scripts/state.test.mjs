import test from "node:test";
import assert from "node:assert/strict";
import { createServer } from "vite";

test("Share URLs preserve comparison and exploration state with legacy aliases", async () => {
  const server = await createServer({
    configFile: false,
    appType: "custom",
    optimizeDeps: { noDiscovery: true },
    server: { middlewareMode: true, ws: false, watch: null },
  });
  try {
    const { initialState, reducer, writeUrl } =
      await server.ssrLoadModule("/src/state.ts");
    const { data } = await server.ssrLoadModule("/src/data/index.ts");
    let writtenUrl;
    globalThis.window = { matchMedia: () => ({ matches: false }) };
    globalThis.history = {
      pushState: (_state, _title, url) => {
        writtenUrl = url;
      },
      replaceState: (_state, _title, url) => {
        writtenUrl = url;
      },
    };
    const restore = (url) => {
      globalThis.location = new URL(url, "https://material-earth.test");
      return initialState();
    };

    const root = restore("/");
    assert.equal(root.view, "surface");
    assert.equal(root.geoLayer, "chain");
    assert.equal(root.supplyStage, "raw-extraction");
    assert.equal(root.batteryReturn, false);
    assert.equal(root.compareMode, "battery");
    assert.equal(root.batteryCapacity, 75);
    writeUrl(root);
    assert.equal(writtenUrl, undefined);
    assert.equal(restore("/?layer=routes").geoLayer, "routes");

    for (const url of ["/?view=compare", "/?capacity=75"]) {
      const study = restore(url);
      assert.equal(study.view, "compare");
      assert.equal(study.material, "nickel");
      writeUrl(study);
      assert.equal(writtenUrl ?? url, "/?view=compare");
    }
    assert.equal(restore("/?view=surface&material=graphite").geoLayer, "sites");
    assert.equal(restore("/?view=map&variant=lfp").geoLayer, "sites");
    const optical = reducer(restore("/?view=statistics"), {
      type: "variant",
      id: "fiber",
    });
    assert.equal(optical.view, "surface");
    assert.equal(optical.geoLayer, "chain");
    writeUrl(optical);
    const sharedOptical = restore(writtenUrl);
    assert.equal(sharedOptical.variant, "fiber");
    assert.equal(sharedOptical.geoLayer, "chain");
    const bridge = restore(
      "/?view=surface&variant=lfp&component=anode&material=graphite&from=battery&capacity=100",
    );
    assert.equal(bridge.batteryReturn, true);
    assert.equal(bridge.geoLayer, "sites");
    assert.equal(bridge.batteryCapacity, 100);

    const site = data.sites.find((item) => item.country === "Korea, North");
    assert.equal(
      reducer(root, { type: "site", id: site.id }).country,
      "North Korea",
    );
    const legacySite = restore(`/?site=${site.id}&country=Korea%2C+North`);
    assert.equal(legacySite.country, "North Korea");
    assert.ok(site.materials.includes(legacySite.material));
    assert.equal(restore("/?view=translucent").view, "both");

    const invalid = restore(
      "/?view=compare&compareMode=variants&compareA=__proto__&compareB=constructor",
    );
    assert.deepEqual([invalid.compareA, invalid.compareB], ["nmc", "lfp"]);
    const comparison = {
      ...invalid,
      variant: "lfp",
      component: "anode",
      material: "graphite",
      batteryCapacity: 122.5,
      batteryComponent: "anode",
      compareA: "silicon-power",
      compareB: "sic-power",
      compareMaterialB: "sic",
      country: "China",
      measure: "refining",
      tonnageOpen: true,
      tonnageTab: "knowledge",
      autoRotate: false,
    };
    writeUrl(comparison, "push");
    assert.deepEqual(restore(writtenUrl), comparison);

    const map = { ...comparison, view: "map" };
    writeUrl(map, "push");
    assert.deepEqual(restore(writtenUrl), map);

    const chainUrl = restore(
      "/?view=surface&layer=chain&stage=chemical-refining&chainChem=lfp&facility=fac-kemerton-alb",
    );
    assert.equal(chainUrl.geoLayer, "chain");
    assert.equal(chainUrl.supplyStage, "chemical-refining");
    assert.equal(chainUrl.supplyChem, "lfp");
    assert.equal(chainUrl.supplyFacility, "fac-kemerton-alb");
    writeUrl(chainUrl, "push");
    assert.deepEqual(restore(writtenUrl), chainUrl);

    const switchedLfp = reducer(chainUrl, { type: "variant", id: "nmc" });
    assert.equal(switchedLfp.geoLayer, "chain");
    assert.equal(switchedLfp.supplyChem, "nmc");
    assert.equal(switchedLfp.supplyStage, "chemical-refining");

    // Legacy ?view=atlas links normalize seamlessly onto the unified Explore 3D Earth
    const legacyShock = restore(
      "/?view=atlas&atlasShock=taiwan-logic-shock",
    );
    assert.equal(legacyShock.view, "surface");
    assert.equal(legacyShock.geoLayer, "chain");
    assert.equal(legacyShock.intelScope, "global");
    assert.equal(legacyShock.intelDeck, "stress");
    assert.equal(legacyShock.intelShock, "taiwan-logic-shock");
    assert.equal(legacyShock.intelCountry, "Taiwan");
    globalThis.location = new URL("/", "https://material-earth.test");
    writeUrl(legacyShock, "push");
    assert.equal(writtenUrl, "/?scope=global&shock=taiwan-logic-shock");
    assert.deepEqual(restore(writtenUrl), legacyShock);

    const legacyCountry = restore(
      "/?view=atlas&atlasTab=country&atlasCountry=United+States",
    );
    assert.equal(legacyCountry.view, "surface");
    assert.equal(legacyCountry.intelScope, "global");
    assert.equal(legacyCountry.intelDeck, "country");
    assert.equal(legacyCountry.intelCountry, "United States");
    globalThis.location = new URL("/", "https://material-earth.test");
    writeUrl(legacyCountry, "push");
    assert.deepEqual(restore(writtenUrl), legacyCountry);

    const legacyGlobe = restore("/?view=atlas&atlasTab=globe");
    assert.equal(legacyGlobe.view, "surface");
    assert.equal(legacyGlobe.intelScope, "global");
    assert.equal(legacyGlobe.intelDeck, "plants");

    // Composable multi-layer overlay URL round-trip
    const stacked = restore(
      "/?scope=global&deck=plants&plants=stalled&mrds=1&arcs=0&briefing=western-projects-stall&step=1",
    );
    assert.equal(stacked.intelScope, "global");
    assert.equal(stacked.intelDeck, "plants");
    assert.equal(stacked.intelPlantFilter, "stalled");
    assert.equal(stacked.showSitesOverlay, true);
    assert.equal(stacked.showArcs, false);
    assert.equal(stacked.briefingId, "western-projects-stall");
    assert.equal(stacked.briefingStep, 1);
    globalThis.location = new URL("/", "https://material-earth.test");
    writeUrl(stacked, "push");
    assert.deepEqual(restore(writtenUrl), stacked);

    // Wave B+C URL round-trip (maritime chokepoints, EU CRMA ceiling, 2030F pipeline, Economy Duel)
    const waveBc = restore(
      "/?scope=global&deck=duel&duelA=European+Union&duelB=China&maritime=1&strait=strait-of-hormuz&crma=0&horizon=2030f",
    );
    assert.equal(waveBc.intelScope, "global");
    assert.equal(waveBc.intelDeck, "duel");
    assert.equal(waveBc.duelCountryA, "European Union");
    assert.equal(waveBc.duelCountryB, "China");
    assert.equal(waveBc.showMaritime, true);
    assert.equal(waveBc.selectedChokepoint, "strait-of-hormuz");
    assert.equal(waveBc.showCrmaCeiling, false);
    assert.equal(waveBc.horizonMode, "pipeline-2030f");
    globalThis.location = new URL("/", "https://material-earth.test");
    writeUrl(waveBc, "push");
    assert.deepEqual(restore(writtenUrl), waveBc);

    // Wave D URL round-trip (Hidden Champions, Single-Company Shock, Dual-Shock, Byproduct Cascade, TTS)
    const waveD = restore(
      "/?scope=global&deck=champions&champions=1&champion=hc-ajinomoto&cshock=hc-ajinomoto&shock=china-export-controls&shockB=drc-cobalt-shock&host=host-oil-gas&hostDrop=40&tts=2",
    );
    assert.equal(waveD.intelDeck, "champions");
    assert.equal(waveD.showHiddenChampions, true);
    assert.equal(waveD.selectedChampion, "hc-ajinomoto");
    assert.equal(waveD.championShockId, "hc-ajinomoto");
    assert.equal(waveD.intelShock, "china-export-controls");
    assert.equal(waveD.dualShockB, "drc-cobalt-shock");
    assert.equal(waveD.byproductHostId, "host-oil-gas");
    assert.equal(waveD.byproductDropPct, 40);
    assert.equal(waveD.ttsPhase, 2);
    globalThis.location = new URL("/", "https://material-earth.test");
    writeUrl(waveD, "push");
    assert.deepEqual(restore(writtenUrl), waveD);
  } finally {
    await server.close();
  }
});
