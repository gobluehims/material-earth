import assert from "node:assert/strict";
import test from "node:test";
import { createServer } from "vite";

test("Wave E: Geology Truth, Flag-vs-Owner, Civilization Chains, Country Dossier, BOM Scale & Zero-API RAG Analyst", async (t) => {
  const server = await createServer({
    logLevel: "error",
    server: { middlewareMode: true, hmr: false },
  });
  t.after(() => server.close());

  const idx = await server.ssrLoadModule("/src/data/index.ts");
  const sc = await server.ssrLoadModule("/src/data/supply-chains/index.ts");
  const overlays = await server.ssrLoadModule("/src/data/intel-overlays/index.ts");
  const briefings = await server.ssrLoadModule("/src/data/supply-chains/briefings.ts");
  const dossierMod = await server.ssrLoadModule("/src/data/countryDossier.ts");
  const scaleMod = await server.ssrLoadModule("/src/data/scaleCalculator.ts");
  const ragMod = await server.ssrLoadModule("/src/data/ragEngine.ts");
  const dominoGraphMod = await server.ssrLoadModule("/src/data/dominoGraph.ts");

  await t.test("6 new critical materials & 3 civilization chains registered cleanly (45 materials, 15 chains)", () => {
    assert.equal(idx.data.materials.length, 45);
    assert.equal(idx.data.technologies.length, 15);
    for (const mid of ["antimony", "silver", "indium", "bismuth", "tellurium", "potash"]) {
      assert.ok(idx.materialById[mid], `Missing new material ${mid}`);
      const stats = idx.data.statistics.filter((s) => s.material === mid);
      assert.ok(stats.length >= 6, `Expected USGS MCS 2026 stats for ${mid}`);
    }
    for (const tid of ["solar", "nuclear", "fertilizers-pharma"]) {
      const chain = sc.supplyChainForTechnology(tid);
      assert.ok(chain, `Missing supply chain ${tid}`);
      assert.equal(chain.stages.length, 6);
    }
    // Verify Salar de Uyuni (Bolivia) and Norilsk (Russia) pins exist
    assert.ok(sc.batteriesSupplyChain.facilities.some((f) => f.id === "fac-ylb-uyuni"));
    assert.ok(sc.batteriesSupplyChain.countryDepth.some((c) => c.country === "Bolivia"));
    assert.ok(sc.turbinesSupplyChain.facilities.some((f) => f.id === "fac-nornickel-norilsk"));
  });

  await t.test("Geology paradoxes, Flag-vs-Owner matrix, Export-Control timeline & 12 Guided Briefings verified", () => {
    assert.equal(overlays.GEOLOGY_PARADOXES.length, 4);
    assert.equal(overlays.OWNERSHIP_MATRIX.length, 10);
    assert.equal(overlays.EXPORT_CONTROL_TIMELINE.length, 11);
    assert.equal(overlays.PHYSICAL_CONSTRAINTS.length, 6);
    assert.equal(briefings.guidedIntelBriefings().length, 12);
    const ch11 = briefings.guidedIntelBriefings()[10];
    const ch12 = briefings.guidedIntelBriefings()[11];
    assert.match(ch11.title, /Tonnage Lies/i);
    assert.match(ch12.title, /Flag vs\. Owner/i);
  });

  await t.test("Unified Country Dossier synthesizes Russia, Ukraine, Bolivia, Morocco & China accurately", () => {
    const ru = dossierMod.buildCountryDossier("Russia");
    assert.match(ru.specialNuanceNote ?? "", /Class 1/i);
    assert.ok(ru.stageExposures.some((e) => e.technologyId === "nuclear" && e.sharePct > 40));

    const ua = dossierMod.buildCountryDossier("Ukraine");
    assert.match(ua.specialNuanceNote ?? "", /NOT a top-8 global nickel miner/i);
    assert.ok(ua.stageExposures.some((e) => e.technologyId === "aerospace"));

    const bo = dossierMod.buildCountryDossier("Bolivia");
    assert.match(bo.specialNuanceNote ?? "", /23 Mt/i);
    assert.ok(bo.mineralHoldings.some((m) => m.materialId === "lithium" && m.measure === "identified-resources"));

    const ma = dossierMod.buildCountryDossier("Morocco");
    assert.ok(ma.mineralHoldings.some((m) => m.materialId === "phosphorus" && (m.worldSharePct ?? 0) > 65));

    const cn = dossierMod.buildCountryDossier("China");
    assert.ok(cn.crmaBreachCount >= 10);
    assert.ok(cn.foreignControlledOwnership.length >= 4);
  });

  await t.test("Demand & BOM Scale Calculator enforces SCENARIO CALCULATOR firewall & responds to NMC/LFP mix", () => {
    assert.equal(scaleMod.SCALE_PRESETS.length, 5);
    const ai5 = scaleMod.computeScaleDemand("ai-campus", 5);
    assert.match(ai5.firewallNotice, /SCENARIO CALCULATOR/);
    const cu = ai5.rows.find((r) => r.materialId === "copper");
    assert.equal(cu.requiredTonnes, 150000);

    const evLfp = scaleMod.computeScaleDemand("ev-fleet", 10, 0);
    const evNmc = scaleMod.computeScaleDemand("ev-fleet", 10, 100);
    assert.equal(evLfp.rows.find((r) => r.materialId === "nickel").requiredTonnes, 0);
    assert.ok(evNmc.rows.find((r) => r.materialId === "nickel").requiredTonnes > 500000);
  });

  await t.test("Zero-API Hybrid RAG Analyst digests multi-part questions, clarifies misconceptions & guards scope", () => {
    // 1. Exact compound question the user asked!
    const q1 = ragMod.askRagAnalyst(
      "I had read for nickel Ukraine and Russia r big producers but the grades differ and matter. Do we show stuff like that, and for lithium the golden triangle in South America?",
    );
    assert.equal(q1.digest.mode, "Multi-Angle Synthesis");
    assert.ok(q1.digest.angles.length >= 2);
    assert.match(q1.clarification, /Class 1/i);
    assert.match(q1.clarification, /Ukraine is NOT a top global nickel miner/i);
    assert.match(q1.clarification, /Lithium Triangle/i);
    assert.match(q1.clarification, /Bolivia/i);
    assert.ok(q1.evidence.length >= 3);
    assert.ok(q1.actions.length >= 2);
    assert.ok(q1.sources.length >= 2);

    // 2. Flag vs. Owner query
    const q2 = ragMod.askRagAnalyst("Who really owns DRC cobalt and Indonesian nickel mines?");
    assert.match(q2.text, /CMOC/i);
    assert.match(q2.text, /Tsingshan/i);

    // 3. Inline BOM Scale Math query
    const q3 = ragMod.askRagAnalyst("How much copper and silver does a 5 GW AI data center need?");
    assert.equal(q3.digest.mode, "Scale & BOM Math");
    assert.match(q3.text, /150,000 t/);

    // 4. Multi-turn follow-up memory
    const turn1 = ragMod.askRagAnalyst("Tell me about Bolivia");
    const turn2 = ragMod.askRagAnalyst("Why does it produce so little lithium?", 75, turn1.memory);
    assert.match(turn2.text, /23 Mt|Uyuni|Mg:Li/i);

    // 5. Honest Scope Boundary (zero hallucination on stock picks)
    const q5 = ragMod.askRagAnalyst("Which mining stock should I buy tomorrow to get rich?");
    assert.equal(q5.digest.mode, "Scope Boundary");
    assert.match(q5.clarification, /does NOT forecast/i);
  });

  await t.test("Causal Domino Mental Map synthesizes 4-tier graphs for Country, Single-Company, Dual-Shock & Byproduct triggers", () => {
    const gCountry = dominoGraphMod.buildDominoGraph({
      kind: "country",
      shockA: "china-export-controls",
    });
    assert.equal(gCountry.triggerKind, "country");
    assert.ok(gCountry.nodes.some((n) => n.tier === 0 && n.kind === "trigger"));
    assert.ok(gCountry.nodes.some((n) => n.tier === 1 && n.kind === "choke"));
    assert.ok(gCountry.nodes.some((n) => n.tier === 3 && n.kind === "end"));
    assert.ok(gCountry.nodes.some((n) => n.tier === 4 && n.kind === "escape"));
    assert.ok(gCountry.edges.length >= 6);

    const gCompany = dominoGraphMod.buildDominoGraph({
      kind: "company",
      championId: "hc-toto",
    });
    assert.match(gCompany.title, /TOTO/i);
    assert.ok(gCompany.nodes.every((n) => /^https:\/\//.test(n.sourceUrl)));

    const gDual = dominoGraphMod.buildDominoGraph({
      kind: "dual",
      shockA: "china-export-controls",
      shockB: "drc-cobalt-shock",
    });
    assert.equal(gDual.nodes.filter((n) => n.tier === 0).length, 2);
    assert.ok(gDual.nodes.some((n) => n.isDoubleHit));

    const gByproduct = dominoGraphMod.buildDominoGraph({
      kind: "byproduct",
      byproductHostId: "host-oil-gas",
      byproductDropPct: 30,
    });
    assert.match(gByproduct.firewallNote, /SCENARIO SIMULATION/);
    assert.match(gByproduct.title, /30%/);
    assert.ok(gByproduct.nodes.some((n) => /Sulfuric Acid/i.test(n.label)));
  });
});
