import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const root = path.resolve(import.meta.dirname, "..");
const snapshot = JSON.parse(
  fs.readFileSync(path.join(root, "src/data/snapshot.json"), "utf8"),
);
const supplyDir = path.join(root, "src/data/supply-chains");

const VALID_STATUSES = new Set([
  "reported",
  "estimated",
  "announced",
  "not-disclosed",
]);
const VALID_DEPTH_LEVELS = new Set([
  "dominant",
  "major",
  "active",
  "emerging",
  "minimal",
  "absent",
]);
const VALID_FACILITY_STATES = new Set([
  "operating",
  "ramping",
  "under-construction",
  "announced",
  "care-and-maintenance",
  "paused",
]);

const techIds = new Set(snapshot.technologies.map((t) => t.id));
const baseSourceIds = new Set(snapshot.sources.map((s) => s.id));

const files = fs
  .readdirSync(supplyDir)
  .filter((name) => name.endsWith(".json"))
  .sort();

assert.ok(files.length > 0, "Expected at least one supply-chain JSON dataset");

let totalStages = 0;
let totalPathways = 0;
let totalFacilities = 0;
let totalArcs = 0;
let totalCountries = 0;
let totalProvenances = 0;
const allSupplySourceIds = new Set(baseSourceIds);
const allSupplyArcIds = new Set();
const pathwaysByTech = new Map();
const stageIdsByTech = new Map();

for (const file of files) {
  const chain = JSON.parse(fs.readFileSync(path.join(supplyDir, file), "utf8"));
  assert.equal(chain.schemaVersion, "supply-chain-v1", `${file}: schemaVersion`);
  assert.ok(
    typeof chain.datasetRevision === "string" && chain.datasetRevision.length > 0,
    `${file}: datasetRevision`,
  );
  assert.ok(
    techIds.has(chain.technologyId),
    `${file}: unknown technologyId ${chain.technologyId}`,
  );
  assert.match(chain.reviewedAt, /^\d{4}-\d{2}-\d{2}$/, `${file}: reviewedAt`);

  const sourceIds = new Set(baseSourceIds);
  const localSourceIds = new Set();
  for (const src of chain.sources) {
    assert.ok(src.id && !localSourceIds.has(src.id), `${file}: duplicate source ${src.id}`);
    localSourceIds.add(src.id);
    sourceIds.add(src.id);
    allSupplySourceIds.add(src.id);
    assert.match(src.url, /^https:\/\//, `${file}: source ${src.id} url must be https`);
    assert.ok(
      !src.url.includes("vertexaisearch.cloud.google.com"),
      `${file}: source ${src.id} uses redirect wrapper URL`,
    );
    assert.ok(src.title && src.publisher && src.date && src.scope, `${file}: incomplete source ${src.id}`);
  }

  const checkProv = (prov, where) => {
    totalProvenances += 1;
    assert.ok(prov && typeof prov === "object", `${where}: missing provenance`);
    assert.ok(
      sourceIds.has(prov.sourceId),
      `${where}: unknown sourceId ${prov.sourceId}`,
    );
    assert.match(prov.url, /^https:\/\//, `${where}: provenance url must be https`);
    assert.ok(
      !prov.url.includes("vertexaisearch.cloud.google.com"),
      `${where}: redirect URL forbidden`,
    );
    assert.ok(typeof prov.date === "string" && prov.date.trim().length > 0, `${where}: missing date`);
    assert.ok(typeof prov.scope === "string" && prov.scope.trim().length > 0, `${where}: missing scope`);
    assert.ok(typeof prov.locator === "string" && prov.locator.trim().length > 0, `${where}: missing locator`);
    assert.ok(VALID_STATUSES.has(prov.status), `${where}: invalid status ${prov.status}`);
  };

  const checkMetric = (metric, where) => {
    assert.ok(metric && typeof metric === "object", `${where}: missing metric`);
    assert.ok(typeof metric.display === "string" && metric.display.length > 0, `${where}: missing display`);
    assert.ok(typeof metric.unit === "string", `${where}: missing unit`);
    checkProv(metric.provenance, where);
    if (metric.provenance.status === "not-disclosed") {
      assert.equal(metric.value, null, `${where}: not-disclosed metric must have null value`);
    } else if (metric.value !== null) {
      assert.ok(Number.isFinite(metric.value), `${where}: non-finite metric value`);
    }
  };

  const checkShare = (share, where) => {
    assert.ok(typeof share.country === "string" && share.country.length > 0, `${where}: missing country`);
    checkProv(share.provenance, where);
    if (share.provenance.status === "not-disclosed") {
      assert.equal(share.sharePct, null, `${where}: not-disclosed share must be null`);
    } else {
      assert.ok(
        typeof share.sharePct === "number" &&
          share.sharePct >= 0 &&
          share.sharePct <= 100,
        `${where}: invalid sharePct ${share.sharePct}`,
      );
    }
    if (share.volume) {
      assert.ok(Number.isFinite(share.volume.value) && share.volume.value >= 0, `${where}: invalid volume`);
      assert.ok(typeof share.volume.unit === "string" && share.volume.unit.length > 0, `${where}: missing volume unit`);
    }
  };

  const variantIds = new Set();
  for (const v of chain.variants) {
    assert.ok(v.id && !variantIds.has(v.id), `${file}: duplicate variant ${v.id}`);
    variantIds.add(v.id);
    checkMetric(v.marketShare, `${file}.variants.${v.id}.marketShare`);
    checkMetric(v.concentrationMetric, `${file}.variants.${v.id}.concentrationMetric`);
  }

  assert.equal(chain.stages.length, 6, `${file}: expected 6 stages`);
  const stageIds = new Set();
  stageIdsByTech.set(chain.technologyId, stageIds);
  chain.stages.forEach((stage, index) => {
    totalStages += 1;
    assert.equal(stage.order, index + 1, `${file}: stage ${stage.id} out of order`);
    assert.ok(!stageIds.has(stage.id), `${file}: duplicate stage ${stage.id}`);
    stageIds.add(stage.id);
    checkMetric(stage.bottleneckMetric, `${file}.stages.${stage.id}.bottleneckMetric`);
    for (const [vid, vm] of Object.entries(stage.variantMetrics ?? {})) {
      assert.ok(variantIds.has(vid), `${file}: unknown variantMetric key ${vid}`);
      checkMetric(vm, `${file}.stages.${stage.id}.variantMetrics.${vid}`);
    }
    assert.ok(stage.subsegments.length > 0, `${file}: stage ${stage.id} has no subsegments`);
    const subIds = new Set();
    for (const sub of stage.subsegments) {
      assert.ok(!subIds.has(sub.id), `${file}: duplicate subsegment ${sub.id}`);
      subIds.add(sub.id);
      if (sub.globalTotal) {
        checkMetric(sub.globalTotal, `${file}.${stage.id}.${sub.id}.globalTotal`);
      }
      assert.ok(sub.countryShares.length > 0, `${file}.${stage.id}.${sub.id}: empty countryShares`);
      sub.countryShares.forEach((share, i) =>
        checkShare(share, `${file}.${stage.id}.${sub.id}.share[${i}]`),
      );
    }
    const pwIds = new Set();
    if (!pathwaysByTech.has(chain.technologyId)) {
      pathwaysByTech.set(chain.technologyId, new Set());
    }
    for (const pw of stage.chemicalPathways ?? []) {
      totalPathways += 1;
      assert.ok(!pwIds.has(pw.id), `${file}: duplicate pathway ${pw.id}`);
      pwIds.add(pw.id);
      pathwaysByTech.get(chain.technologyId).add(pw.id);
      assert.ok(pw.feedstock && pw.refinedForm && pw.formula, `${file}: incomplete pathway ${pw.id}`);
      checkMetric(pw.leaderMetric, `${file}.${stage.id}.pathway.${pw.id}.leaderMetric`);
      pw.countryShares.forEach((share, i) =>
        checkShare(share, `${file}.${stage.id}.pathway.${pw.id}.share[${i}]`),
      );
    }
    for (const sid of stage.sourceIds) {
      assert.ok(sourceIds.has(sid), `${file}: unknown stage sourceId ${sid}`);
    }
  });

  const facIds = new Set();
  for (const fac of chain.facilities) {
    totalFacilities += 1;
    assert.ok(fac.id && !facIds.has(fac.id), `${file}: duplicate facility ${fac.id}`);
    facIds.add(fac.id);
    assert.ok(stageIds.has(fac.stageId), `${file}: facility ${fac.id} unknown stageId ${fac.stageId}`);
    for (const sec of fac.secondaryStageIds ?? []) {
      assert.ok(stageIds.has(sec), `${file}: facility ${fac.id} unknown secondaryStageId ${sec}`);
    }
    assert.ok(
      Number.isFinite(fac.lat) && fac.lat >= -90 && fac.lat <= 90,
      `${file}: facility ${fac.id} invalid lat ${fac.lat}`,
    );
    assert.ok(
      Number.isFinite(fac.lon) && fac.lon >= -180 && fac.lon <= 180,
      `${file}: facility ${fac.id} invalid lon ${fac.lon}`,
    );
    assert.ok(
      VALID_FACILITY_STATES.has(fac.facilityState),
      `${file}: facility ${fac.id} invalid state ${fac.facilityState}`,
    );
    checkMetric(fac.capacity, `${file}.facilities.${fac.id}.capacity`);
  }

  const arcIds = new Set();
  for (const arc of chain.arcs) {
    totalArcs += 1;
    assert.ok(arc.id && !arcIds.has(arc.id), `${file}: duplicate arc ${arc.id}`);
    arcIds.add(arc.id);
    allSupplyArcIds.add(arc.id);
    assert.ok(stageIds.has(arc.fromStageId), `${file}: arc ${arc.id} unknown fromStageId`);
    assert.ok(stageIds.has(arc.toStageId), `${file}: arc ${arc.id} unknown toStageId`);
    assert.ok(
      Number.isFinite(arc.fromLat) &&
        Number.isFinite(arc.fromLon) &&
        Number.isFinite(arc.toLat) &&
        Number.isFinite(arc.toLon),
      `${file}: arc ${arc.id} missing numeric coordinates`,
    );
    assert.ok(["documented", "corridor"].includes(arc.kind), `${file}: arc ${arc.id} invalid kind`);
    checkProv(arc.provenance, `${file}.arcs.${arc.id}`);
  }

  const depthCountries = new Set();
  for (const profile of chain.countryDepth) {
    totalCountries += 1;
    assert.ok(!depthCountries.has(profile.country), `${file}: duplicate countryDepth ${profile.country}`);
    depthCountries.add(profile.country);
    assert.equal(profile.stages.length, chain.stages.length, `${file}: countryDepth ${profile.country} missing stages`);
    profile.stages.forEach((cell, i) => {
      assert.equal(cell.stageId, chain.stages[i].id, `${file}: countryDepth ${profile.country} stage order mismatch`);
      assert.ok(VALID_DEPTH_LEVELS.has(cell.level), `${file}: countryDepth ${profile.country} invalid level ${cell.level}`);
      checkMetric(cell.metric, `${file}.countryDepth.${profile.country}.${cell.stageId}`);
    });
  }
}

console.log(
  `Validated ${files.length} supply-chain dataset(s): ${totalStages} stages, ${totalPathways} chemical pathways, ${totalFacilities} named facilities, ${totalArcs} transfer arcs, ${totalCountries} country depth profiles, and ${totalProvenances} provenance-verified figures.`,
);

/* ============ VALIDATE WAVE B+C INTEL OVERLAYS (intel-overlay-v1) ============ */
const overlayDir = path.join(root, "src/data/intel-overlays");
const batteryModel = JSON.parse(
  fs.readFileSync(path.join(root, "src/data/battery-model.json"), "utf8"),
);
const overlaySourceIds = new Set([
  ...allSupplySourceIds,
  batteryModel.source.id,
]);
const overlayFiles = [
  "maritime.json",
  "policy-horizon.json",
  "substitutions.json",
  "hidden-champions.json",
  "domino-engine.json",
  "geology-grades.json",
  "ownership-controls.json",
];
const parsedOverlays = {};
for (const fname of overlayFiles) {
  const doc = JSON.parse(fs.readFileSync(path.join(overlayDir, fname), "utf8"));
  assert.equal(doc.schemaVersion, "intel-overlay-v1", `${fname}: schemaVersion`);
  assert.match(doc.reviewedAt, /^\d{4}-\d{2}-\d{2}$/, `${fname}: reviewedAt`);
  assert.ok(doc.datasetRevision && doc.datasetRevision.length > 0, `${fname}: datasetRevision`);
  for (const src of doc.sources) {
    assert.ok(src.id && src.title && src.publisher && src.date && src.scope, `${fname}: incomplete source ${src.id}`);
    assert.match(src.url, /^https:\/\//, `${fname}: source ${src.id} url must be https`);
    assert.ok(!src.url.includes("vertexaisearch.cloud.google.com"), `${fname}: redirect URL forbidden`);
    overlaySourceIds.add(src.id);
  }
  parsedOverlays[fname] = doc;
}

let overlayProvenances = 0;
const checkOverlayProv = (prov, where) => {
  overlayProvenances += 1;
  assert.ok(prov && typeof prov === "object", `${where}: missing provenance`);
  assert.ok(overlaySourceIds.has(prov.sourceId), `${where}: unknown sourceId ${prov.sourceId}`);
  assert.match(prov.url, /^https:\/\//, `${where}: url must be https`);
  assert.ok(!prov.url.includes("vertexaisearch.cloud.google.com"), `${where}: redirect URL forbidden`);
  assert.ok(typeof prov.date === "string" && prov.date.trim().length > 0, `${where}: missing date`);
  assert.ok(typeof prov.scope === "string" && prov.scope.trim().length > 0, `${where}: missing scope`);
  assert.ok(typeof prov.locator === "string" && prov.locator.trim().length > 0, `${where}: missing locator`);
  assert.ok(VALID_STATUSES.has(prov.status), `${where}: invalid status ${prov.status}`);
};

const maritime = parsedOverlays["maritime.json"];
assert.equal(maritime.chokepoints.length, 6, "maritime.json: expected 6 chokepoints");
const cpIds = new Set();
for (const cp of maritime.chokepoints) {
  assert.ok(cp.id && !cpIds.has(cp.id), `maritime.json: duplicate chokepoint ${cp.id}`);
  cpIds.add(cp.id);
  assert.ok(Number.isFinite(cp.lat) && cp.lat >= -90 && cp.lat <= 90, `maritime.json: invalid lat ${cp.id}`);
  assert.ok(Number.isFinite(cp.lon) && cp.lon >= -180 && cp.lon <= 180, `maritime.json: invalid lon ${cp.id}`);
  assert.ok(Array.isArray(cp.linkedArcIds) && cp.linkedArcIds.length > 0, `maritime.json: ${cp.id} linkedArcIds`);
  for (const arcId of cp.linkedArcIds) {
    assert.ok(allSupplyArcIds.has(arcId), `maritime.json: ${cp.id} unknown arcId ${arcId}`);
  }
  checkOverlayProv(cp.provenance, `maritime.chokepoints.${cp.id}`);
}
for (const hp of maritime.handlingProfiles) {
  assert.ok(techIds.has(hp.technologyId), `maritime.json: handling ${hp.id} unknown tech ${hp.technologyId}`);
  assert.ok(
    pathwaysByTech.get(hp.technologyId)?.has(hp.pathwayId),
    `maritime.json: handling ${hp.id} unknown pathwayId ${hp.pathwayId} in ${hp.technologyId}`,
  );
  assert.ok(hp.unNumber && hp.hazardClass && hp.handlingReality, `maritime.json: incomplete handling ${hp.id}`);
  checkOverlayProv(hp.provenance, `maritime.handlingProfiles.${hp.id}`);
}

const policyHorizon = parsedOverlays["policy-horizon.json"];
assert.ok(policyHorizon.policyBenchmarks.length >= 4, "policy-horizon.json: expected >=4 policyBenchmarks");
for (const bm of policyHorizon.policyBenchmarks) {
  assert.ok(bm.id && bm.title && Number.isFinite(bm.thresholdPct), `policy-horizon.json: invalid benchmark ${bm.id}`);
  checkOverlayProv(bm.provenance, `policy-horizon.policyBenchmarks.${bm.id}`);
}
for (const entry of policyHorizon.pipelineHorizon) {
  assert.ok(techIds.has(entry.technologyId), `policy-horizon.json: ${entry.id} unknown tech ${entry.technologyId}`);
  assert.ok(VALID_STATUSES.has(entry.actualStatus), `policy-horizon.json: ${entry.id} invalid actualStatus`);
  assert.ok(VALID_STATUSES.has(entry.projectedStatus), `policy-horizon.json: ${entry.id} invalid projectedStatus`);
  if (entry.projectedStatus === "not-disclosed") {
    assert.equal(entry.projectedPct, null, `policy-horizon.json: ${entry.id} not-disclosed must have null projectedPct`);
  } else {
    assert.ok(
      typeof entry.projectedPct === "number" && entry.projectedPct >= 0 && entry.projectedPct <= 100,
      `policy-horizon.json: ${entry.id} invalid projectedPct ${entry.projectedPct}`,
    );
  }
  checkOverlayProv(entry.provenance, `policy-horizon.pipelineHorizon.${entry.id}`);
}

const subs = parsedOverlays["substitutions.json"];
const VALID_MATURITY = new Set(["commercial-scale", "early-commercial", "pilot-demonstration"]);
const subTechs = new Set();
for (const s of subs.substitutions) {
  assert.ok(techIds.has(s.technologyId), `substitutions.json: ${s.id} unknown tech ${s.technologyId}`);
  subTechs.add(s.technologyId);
  assert.ok(VALID_MATURITY.has(s.maturity), `substitutions.json: ${s.id} invalid maturity ${s.maturity}`);
  assert.ok(s.baseline && s.alternative && s.materialTradeOff && s.performanceTradeOff, `substitutions.json: incomplete ${s.id}`);
  checkOverlayProv(s.provenance, `substitutions.${s.id}`);
}
assert.equal(subTechs.size, 15, "substitutions.json: must cover all 15 technologies");

const VALID_CHAMPION_CATS = new Set([
  "accidental-monopolist",
  "single-asset-singularity",
  "micro-monopoly",
  "ex-china-challenger",
]);
const VALID_BADGE_IDS = new Set([
  "pfas-exposed",
  "process-ip-restricted",
  "isotope-locked",
  "byproduct-trapped",
  "single-asset-machine",
  "biological-vulnerability",
]);

const hiddenChampions = parsedOverlays["hidden-champions.json"];
assert.ok(
  Array.isArray(hiddenChampions.champions) && hiddenChampions.champions.length >= 25,
  "hidden-champions.json: expected >=25 verified Hidden Champions",
);
const champIds = new Set();
for (const hc of hiddenChampions.champions) {
  assert.ok(hc.id && !champIds.has(hc.id), `hidden-champions.json: duplicate ${hc.id}`);
  champIds.add(hc.id);
  assert.ok(hc.company && hc.hqCity && hc.country, `hidden-champions.json: missing identity ${hc.id}`);
  assert.ok(hc.publicIdentity && hc.secretChokepoint && hc.whyIrreplaceable && hc.shareDisplay, `hidden-champions.json: incomplete flip fields ${hc.id}`);
  assert.ok(VALID_CHAMPION_CATS.has(hc.category), `hidden-champions.json: invalid category ${hc.category} on ${hc.id}`);
  assert.ok(Number.isFinite(hc.lat) && hc.lat >= -90 && hc.lat <= 90, `hidden-champions.json: invalid lat ${hc.id}`);
  assert.ok(Number.isFinite(hc.lon) && hc.lon >= -180 && hc.lon <= 180, `hidden-champions.json: invalid lon ${hc.id}`);
  assert.ok(Array.isArray(hc.affectedTechIds) && hc.affectedTechIds.length > 0, `hidden-champions.json: empty affectedTechIds ${hc.id}`);
  for (const tid of hc.affectedTechIds) {
    assert.ok(techIds.has(tid), `hidden-champions.json: ${hc.id} unknown tech ${tid}`);
  }
  assert.ok(Array.isArray(hc.affectedStageIds) && hc.affectedStageIds.length > 0, `hidden-champions.json: empty affectedStageIds ${hc.id}`);
  for (const bId of hc.vulnerabilityBadges ?? []) {
    assert.ok(VALID_BADGE_IDS.has(bId), `hidden-champions.json: ${hc.id} invalid badge ${bId}`);
  }
  checkOverlayProv(hc.provenance, `hidden-champions.${hc.id}`);
}

const dominoEngine = parsedOverlays["domino-engine.json"];
assert.equal(dominoEngine.invisibleBadges.length, 6, "domino-engine.json: expected 6 invisibleBadges");
const seenBadges = new Set();
for (const b of dominoEngine.invisibleBadges) {
  assert.ok(VALID_BADGE_IDS.has(b.id) && !seenBadges.has(b.id), `domino-engine.json: invalid/duplicate badge ${b.id}`);
  seenBadges.add(b.id);
  assert.ok(b.label && b.shortLabel && b.headline && b.summary, `domino-engine.json: incomplete badge ${b.id}`);
  assert.ok(Array.isArray(b.targets) && b.targets.length > 0, `domino-engine.json: empty targets on ${b.id}`);
  for (const t of b.targets) {
    assert.ok(techIds.has(t.technologyId), `domino-engine.json: badge ${b.id} unknown tech ${t.technologyId}`);
    for (const sid of t.stageIds) {
      assert.ok(
        stageIdsByTech.get(t.technologyId)?.has(sid),
        `domino-engine.json: badge ${b.id} unknown stageId ${sid} in ${t.technologyId}`,
      );
    }
  }
  checkOverlayProv(b.provenance, `domino-engine.invisibleBadges.${b.id}`);
}

assert.equal(dominoEngine.byproductCascades.length, 5, "domino-engine.json: expected 5 byproductCascades");
for (const bc of dominoEngine.byproductCascades) {
  assert.ok(bc.id && bc.hostIndustry && bc.hostShareSummary && bc.methodologyNote, `domino-engine.json: incomplete cascade ${bc.id}`);
  assert.ok(Array.isArray(bc.ripples) && bc.ripples.length > 0, `domino-engine.json: empty ripples ${bc.id}`);
  for (const r of bc.ripples) {
    assert.ok(r.companionMaterial && r.companionalityDisplay && r.mechanism, `domino-engine.json: incomplete ripple in ${bc.id}`);
    for (const tid of r.affectedTechIds) {
      assert.ok(techIds.has(tid), `domino-engine.json: cascade ${bc.id} unknown tech ${tid}`);
    }
  }
  checkOverlayProv(bc.provenance, `domino-engine.byproductCascades.${bc.id}`);
}

assert.ok(dominoEngine.dualShockPresets.length >= 4, "domino-engine.json: expected >=4 dualShockPresets");
for (const dp of dominoEngine.dualShockPresets) {
  assert.ok(dp.id && dp.label && dp.shockA && dp.shockB, `domino-engine.json: incomplete dualShockPreset ${dp.id}`);
}

assert.ok(dominoEngine.crossTechCollisions.length >= 4, "domino-engine.json: expected >=4 crossTechCollisions");
for (const col of dominoEngine.crossTechCollisions) {
  assert.ok(techIds.has(col.sourceTechId), `domino-engine.json: collision ${col.id} unknown sourceTechId`);
  assert.ok(techIds.has(col.targetTechId), `domino-engine.json: collision ${col.id} unknown targetTechId`);
  checkOverlayProv(col.provenance, `domino-engine.crossTechCollisions.${col.id}`);
}

assert.ok(dominoEngine.ttsFramework.firewallBanner.includes("SCENARIO SIMULATION"), "domino-engine.json: TTS firewallBanner must explicitly declare SCENARIO SIMULATION");
assert.equal(dominoEngine.ttsFramework.phases.length, 4, "domino-engine.json: expected 4 TTS phases");
for (const ph of dominoEngine.ttsFramework.phases) {
  assert.ok(ph.id && ph.label && ph.title && ph.mechanism && ph.academicBasis, `domino-engine.json: incomplete TTS phase ${ph.id}`);
  checkOverlayProv(ph.provenance, `domino-engine.ttsFramework.phases.${ph.id}`);
}

const geoGrades = parsedOverlays["geology-grades.json"];
assert.ok(Array.isArray(geoGrades.paradoxes) && geoGrades.paradoxes.length >= 4, "geology-grades.json: expected >=4 paradoxes");
for (const px of geoGrades.paradoxes) {
  assert.ok(px.id && px.title && px.headline && px.whyTonnageLies && px.misconceptionClarification, `geology-grades.json: incomplete ${px.id}`);
  assert.ok(Array.isArray(px.grades) && px.grades.length >= 2, `geology-grades.json: ${px.id} needs >=2 grades`);
  for (const tid of px.affectedTechIds) {
    assert.ok(techIds.has(tid), `geology-grades.json: ${px.id} unknown tech ${tid}`);
  }
  checkOverlayProv(px.provenance, `geology-grades.paradoxes.${px.id}`);
}

const ownCtrl = parsedOverlays["ownership-controls.json"];
assert.ok(Array.isArray(ownCtrl.ownershipMatrix) && ownCtrl.ownershipMatrix.length >= 10, "ownership-controls.json: expected >=10 ownershipMatrix entries");
for (const ow of ownCtrl.ownershipMatrix) {
  assert.ok(ow.id && ow.asset && ow.hostCountry && ow.controllingEntity && ow.flagVsOwnerGap, `ownership-controls.json: incomplete ${ow.id}`);
  checkOverlayProv(ow.provenance, `ownership-controls.ownershipMatrix.${ow.id}`);
}
assert.ok(Array.isArray(ownCtrl.controlTimeline) && ownCtrl.controlTimeline.length >= 10, "ownership-controls.json: expected >=10 controlTimeline entries");
for (const ev of ownCtrl.controlTimeline) {
  assert.ok(ev.id && ev.date && ev.actor && ev.title && ev.impact, `ownership-controls.json: incomplete ${ev.id}`);
  checkOverlayProv(ev.provenance, `ownership-controls.controlTimeline.${ev.id}`);
}
assert.ok(Array.isArray(ownCtrl.physicalConstraints) && ownCtrl.physicalConstraints.length >= 6, "ownership-controls.json: expected >=6 physicalConstraints");
for (const pc of ownCtrl.physicalConstraints) {
  assert.ok(pc.id && pc.title && pc.metricDisplay && pc.summary, `ownership-controls.json: incomplete ${pc.id}`);
  checkOverlayProv(pc.provenance, `ownership-controls.physicalConstraints.${pc.id}`);
}

console.log(
  `Validated 7 intel-overlay-v1 dataset(s) (${geoGrades.datasetRevision}): ${maritime.chokepoints.length} maritime chokepoints, ${maritime.handlingProfiles.length} physical/hazmat profiles, ${policyHorizon.policyBenchmarks.length} policy benchmarks, ${policyHorizon.pipelineHorizon.length} 2025-vs-2030F horizon records, ${subs.substitutions.length} engineering escape hatches across all 15 technologies, ${hiddenChampions.champions.length} Hidden Champions, ${dominoEngine.invisibleBadges.length} invisible badges, ${dominoEngine.byproductCascades.length} byproduct cascades, ${dominoEngine.crossTechCollisions.length} cross-tech collisions, ${geoGrades.paradoxes.length} geology/grade paradoxes, ${ownCtrl.ownershipMatrix.length} flag-vs-owner assets, ${ownCtrl.controlTimeline.length} export-control events, ${ownCtrl.physicalConstraints.length} physical constraints, and ${overlayProvenances} provenance-verified overlay entries.`,
);
