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
    assert.equal(root.compareMode, "battery");
    assert.equal(root.batteryCapacity, 75);
    writeUrl(root);
    assert.equal(writtenUrl, undefined);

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
  } finally {
    await server.close();
  }
});
