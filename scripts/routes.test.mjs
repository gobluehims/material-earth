import test from "node:test";
import assert from "node:assert/strict";
import { createServer } from "vite";

test("Product routes cover each variant and draw directional, motion-optional globe geometry", async (t) => {
  const server = await createServer({
    configFile: false,
    appType: "custom",
    optimizeDeps: { noDiscovery: true },
    server: { middlewareMode: true, ws: false, watch: null },
  });
  t.after(() => server.close());
  const { isRegionalRoute, productRoutes, routeLegs, routesRevision } =
    await server.ssrLoadModule("/src/data/routes.ts");
  const { data } = await server.ssrLoadModule("/src/data/index.ts");
  const { createGlobeRoute } = await server.ssrLoadModule(
    "/src/components/GlobeRoutes.ts",
  );

  const variants = data.technologies
    .flatMap(({ variants }) => variants.map(({ id }) => id))
    .sort();
  assert.deepEqual(Object.keys(productRoutes).sort(), variants);
  assert.match(routesRevision, /^routes-\d{4}-\d{2}-\d{2}\.\d+$/);
  for (const [id, route] of Object.entries(productRoutes)) {
    assert.ok(
      route.title && route.stops.length >= 2 && route.sources.length,
      id,
    );
    assert.ok(
      ["announced", "documented", "illustrative"].includes(route.kind),
      id,
    );
    assert.ok(
      route.sources.every(
        ({ label, url }) => label && new URL(url).protocol === "https:",
      ),
      id,
    );
    assert.ok(
      route.stops.every(
        ({ city, stage, lat, lon }) =>
          city && stage && Math.abs(lat) <= 90 && Math.abs(lon) <= 180,
      ),
      id,
    );
    routeLegs(route).forEach(({ interpolate, distance }, index) => {
      assert.ok(distance > 0 && distance < Math.PI, id);
      for (const [t, stop] of [
        [0, route.stops[index]],
        [1, route.stops[index + 1]],
      ]) {
        const [lon, lat] = interpolate(t);
        assert.ok(
          Math.abs(lat - stop.lat) < 1e-7 && Math.abs(lon - stop.lon) < 1e-7,
          id,
        );
      }
    });
  }

  assert.equal(productRoutes.nmc.kind, "documented");
  assert.match(productRoutes.nmc.stops.at(-1).city, /Gwangyang/);
  assert.equal(isRegionalRoute(productRoutes.nmc), false);
  assert.equal(isRegionalRoute(productRoutes.lfp), true);
  assert.equal(isRegionalRoute(productRoutes.cmsx4), true);
  assert.ok(routeLegs(productRoutes.nmc)[0].distance < 0.026);
  const layer = createGlobeRoute(productRoutes.nmc);
  try {
    assert.ok(Math.abs(layer.center.length() - 4) < 1e-7);
    const pulse = layer.object.children.at(-1);
    layer.update(0.2, true);
    const initial = pulse.position.clone();
    layer.update(0.5, true);
    assert.ok(pulse.visible && pulse.position.distanceTo(initial) > 0.001);
    layer.update(3, false);
    assert.equal(pulse.visible, false);
    assert.ok(layer.object.children.slice(0, -1).every((node) => node.visible));
  } finally {
    layer.dispose();
  }
});
