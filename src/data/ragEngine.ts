import {
  canonicalCountry,
  data,
  sourceById,
} from "./index";
import { answerQuestion as legacyAnswerQuestion } from "./ask";
import { supplyChains } from "./supply-chains";
import {
  allAtlasFacilities,
  compareTwoEconomies,
  runStressTest,
  TECHNOLOGY_META_BY_ID,
} from "./supply-chains/atlas";
import {
  BYPRODUCT_CASCADES,
  CROSS_TECH_COLLISIONS,
  DUAL_SHOCK_PRESETS,
  ENGINEERING_SUBSTITUTIONS,
  EXPORT_CONTROL_TIMELINE,
  GEOLOGY_PARADOXES,
  HIDDEN_CHAMPIONS,
  INVISIBLE_BADGES,
  MARITIME_CHOKEPOINTS,
  OWNERSHIP_MATRIX,
  PHYSICAL_CONSTRAINTS,
  PIPELINE_HORIZON_ENTRIES,
  POLICY_BENCHMARKS,
} from "./intel-overlays";
import {
  runCompoundDualShock,
  traceByproductCascade,
} from "./intel-overlays/domino";
import {
  allDossierCountries,
  buildCountryDossier,
} from "./countryDossier";
import { computeScaleDemand, SCALE_PRESETS } from "./scaleCalculator";

export type RagCitation = { title: string; url: string };

export type RagAction = {
  label: string;
  kind:
    | "country"
    | "tech"
    | "paradox"
    | "champion"
    | "shock"
    | "scale"
    | "ownership"
    | "controls";
  target: string;
};

export type RagEvidenceItem = {
  id: string;
  category: string;
  title: string;
  snippet: string;
  score: number;
  sourceLabel: string;
  url: string;
};

export type RagSection = {
  heading: string;
  bullets: string[];
  takeaway?: string;
};

export type RagMemory = {
  materials: string[];
  countries: string[];
  techs: string[];
  lastMode: string;
  legacyContext?: { material: string; measure: "production" | "reserves" | "refining" };
};

export type RagAnswer = {
  /** Backward-compatible plain text synthesis */
  text: string;
  /** Structured digest showing how the bot interpreted the question */
  digest: {
    summary: string;
    mode:
      | "Rational Clarification"
      | "Multi-Angle Synthesis"
      | "Country Intelligence"
      | "Scale & BOM Math"
      | "Shock & Domino Simulation"
      | "Direct Evidence Lookup"
      | "Scope Boundary";
    angles: string[];
    entities: string[];
  };
  /** Concise analyst-grade opening clarification */
  clarification: string;
  /** Structured body sections */
  sections: RagSection[];
  /** Top grounded RAG chunks retrieved from the local corpus */
  evidence: RagEvidenceItem[];
  /** 1-click 3D Earth navigation actions */
  actions: RagAction[];
  /** Verified primary sources */
  sources: RagCitation[];
  /** Multi-turn memory */
  memory: RagMemory;
};

export type RagExchange = {
  id: number;
  question: string;
  answer: RagAnswer;
};

interface RagChunk {
  id: string;
  category: string;
  title: string;
  body: string;
  snippet: string;
  entities: string[];
  keywords: string[];
  sourceLabel: string;
  url: string;
  action?: RagAction;
  tokens?: Map<string, number>;
  length?: number;
}

const STOP_WORDS = new Set(
  "a an and are as at be been being but by can could did do does doing for from get got had has have having he her here him his how i if in into is it its just like me might more most much must my no nor not now of off on only or other our out over really said say see she should so some such than that the their them then there these they this those through to too under up very was we were what when where which while who whom why will with would you your about stuff things thing kind sort actually read heard tell show know think".split(
    " ",
  ),
);

function normalize(text: string): string {
  return text
    .normalize("NFKD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/['’]s\b/g, "")
    .replace(/[^a-z0-9.+/-]+/g, " ")
    .trim();
}

function tokenize(text: string): string[] {
  const clean = normalize(text).replace(/[./+-]/g, " ");
  const raw = clean.split(/\s+/).filter(Boolean);
  const out: string[] = [];
  for (let tok of raw) {
    if (tok.length <= 1 && !["k", "n", "p", "u"].includes(tok)) continue;
    if (STOP_WORDS.has(tok)) continue;
    // Light stemmer for plurals / verb forms without mangling chemical names
    if (tok.length > 4 && tok.endsWith("ies")) tok = tok.slice(0, -3) + "y";
    else if (
      tok.length > 4 &&
      tok.endsWith("s") &&
      !tok.endsWith("ss") &&
      !tok.endsWith("us") &&
      !tok.endsWith("is")
    ) {
      tok = tok.slice(0, -1);
    }
    out.push(tok);
  }
  return out;
}

/** Semantic synonym & colloquialism expansion so messy natural-language queries hit exact concepts */
const CONCEPT_EXPANSIONS: ReadonlyArray<{
  pattern: RegExp;
  label: string;
  boostTokens: string[];
  entities: string[];
}> = [
  {
    pattern: /\b(golden triangle|lithium triangle|salar de uyuni|uyuni|atacama|brine|spodumene|dle)\b/i,
    label: "Andean Lithium Triangle & brine vs. spodumene",
    boostTokens: ["lithium", "triangle", "bolivia", "argentina", "chile", "uyuni", "brine", "spodumene", "magnesium", "resource"],
    entities: ["lithium", "Bolivia", "Argentina", "Chile", "Australia"],
  },
  {
    pattern: /\b(class\s*1|class\s*2|sulfide|laterite|nornickel|norilsk|ferronickel|pobuzhsky|hpal|npi|mhp)\b/i,
    label: "Nickel grades (Class 1 sulfide vs. Class 2 laterite)",
    boostTokens: ["nickel", "class", "sulfide", "laterite", "russia", "norilsk", "indonesia", "ukraine", "ferronickel", "grade", "superalloy"],
    entities: ["nickel", "Russia", "Indonesia", "Ukraine", "Canada"],
  },
  {
    pattern: /\b(heavy rare earth|light rare earth|ionic clay|bastnaesite|mountain pass|myanmar|burma|dy|tb|dysprosium|terbium)\b/i,
    label: "Light vs. heavy rare earths (Nd/Pr vs. Dy/Tb)",
    boostTokens: ["rare", "earth", "heavy", "light", "dysprosium", "terbium", "ionic", "clay", "myanmar", "burma", "china", "magnet"],
    entities: ["dysprosium", "neodymium", "China", "Burma", "United States"],
  },
  {
    pattern: /\b(synthetic graphite|natural graphite|flake graphite|needle coke|humber|anode)\b/i,
    label: "Natural flake vs. synthetic graphite anodes",
    boostTokens: ["graphite", "natural", "flake", "synthetic", "needle", "coke", "humber", "anode", "china"],
    entities: ["graphite", "China", "United Kingdom", "Mozambique"],
  },
  {
    pattern: /\b(who owns|flag vs owner|ownership|offtake|cmoc|tsingshan|glencore|tenke|morowali|weda bay|greenbushes|ocp)\b/i,
    label: "Host country flag vs. corporate ownership & offtake",
    boostTokens: ["ownership", "owner", "flag", "offtake", "cmoc", "tsingshan", "glencore", "equity", "china", "drc", "indonesia"],
    entities: ["Democratic Republic of the Congo", "Indonesia", "China", "Australia"],
  },
  {
    pattern: /\b(export control|export ban|mofcom|sanction|tariff|timeline|critical mineral list|quota|ban)\b/i,
    label: "2023–2026 export controls, bans & sanctions timeline",
    boostTokens: ["export", "control", "ban", "mofcom", "licensing", "sanction", "quota", "timeline", "2024", "2025", "critical"],
    entities: ["China", "United States", "Russia", "Democratic Republic of the Congo"],
  },
  {
    pattern: /\b(toilet|toto|msg|ajinomoto|beer|coors|coorstek|gore|nittobo|t-glass|abf|fujifilm|hoya|zeiss|trumpf|lasertec|bluefors|vat|disco)\b/i,
    label: "Hidden Champions & accidental monopolists",
    boostTokens: ["hidden", "champion", "monopoly", "chokepoint", "toto", "ajinomoto", "coorstek", "nittobo", "zeiss", "bluefors"],
    entities: ["Japan", "United States", "Germany", "Finland", "Switzerland"],
  },
  {
    pattern: /\b(rosatom|uranium|enrichment|swu|haleu|nuclear|kazatomprom|urenco|orano|centrifuge|candu)\b/i,
    label: "Nuclear fuel cycle & Rosatom SWU enrichment",
    boostTokens: ["nuclear", "uranium", "enrichment", "swu", "rosatom", "kazakhstan", "haleu", "urenco", "orano", "russia"],
    entities: ["uranium", "Russia", "Kazakhstan", "France", "Canada", "United States"],
  },
  {
    pattern: /\b(solar|photovoltaic|pv|polysilicon|wafer|silver paste|cdte|first solar|antimony glass|tellurium)\b/i,
    label: "Solar PV, silver paste, antimony glass & CdTe tellurium",
    boostTokens: ["solar", "polysilicon", "wafer", "silver", "antimony", "tellurium", "cdte", "china", "mexico"],
    entities: ["silicon", "silver", "antimony", "tellurium", "China", "Mexico", "United States"],
  },
  {
    pattern: /\b(fertilizer|food|crop|potash|phosphate|ammonia|morocco|pharma|medicine|drug|api|ksm|antibiotic|generic|bismuth)\b/i,
    label: "Food security (NPK fertilizers) & pharmaceutical APIs/KSMs",
    boostTokens: ["fertilizer", "phosphate", "potash", "ammonia", "morocco", "canada", "pharma", "api", "ksm", "india", "china", "bismuth"],
    entities: ["phosphorus", "potash", "nitrogen", "bismuth", "Morocco", "Canada", "India", "China"],
  },
  {
    pattern: /\b(price crash|bhp|nickel west|lead time|16 year|18 year|water|electricity|power cost|copper smelter)\b/i,
    label: "Lead times, price-crash paradox, water & power constraints",
    boostTokens: ["lead", "time", "price", "crash", "bhp", "water", "power", "smelter", "copper", "australia"],
    entities: ["Australia", "Indonesia", "Chile", "China", "copper"],
  },
  {
    pattern: /\b(helium|he-3|tritium|quantum|silicon-28|si-28|cryostat|dilution)\b/i,
    label: "Quantum computing, tritium-decay He-3 & centrifuge Si-28",
    boostTokens: ["quantum", "helium", "tritium", "nuclear", "isotope", "silicon", "bluefors", "dilution", "qatar"],
    entities: ["helium", "silicon", "Finland", "Qatar", "United States", "Netherlands"],
  },
  {
    pattern: /\b(rubber|fungus|blight|tire|press|65k|75k|interforge|vsmpo|jetliner|airplane|aircraft)\b/i,
    label: "Aerospace natural-rubber blight & mega-forging presses",
    boostTokens: ["rubber", "fungus", "aerospace", "tire", "press", "forging", "titanium", "vsmpo", "interforge"],
    entities: ["titanium", "France", "Russia", "Japan"],
  },
  {
    pattern: /\b(sulfuric acid|byproduct|companion|oil|gas|refining|alumina|zinc|gallium|germanium|indium)\b/i,
    label: "Host-industry & byproduct cascades",
    boostTokens: ["byproduct", "companion", "sulfuric", "acid", "oil", "gallium", "germanium", "indium", "tellurium", "rhenium"],
    entities: ["gallium", "germanium", "indium", "tellurium", "rhenium"],
  },
];

let cachedCorpus: { chunks: RagChunk[]; idf: Map<string, number>; avgLen: number } | null = null;

function buildRagCorpus() {
  if (cachedCorpus) return cachedCorpus;
  const chunks: RagChunk[] = [];
  const push = (chunk: RagChunk) => {
    const toks = tokenize(`${chunk.title} ${chunk.title} ${chunk.body} ${chunk.entities.join(" ")} ${chunk.keywords.join(" ")}`);
    const tf = new Map<string, number>();
    for (const t of toks) tf.set(t, (tf.get(t) ?? 0) + 1);
    chunk.tokens = tf;
    chunk.length = toks.length;
    chunks.push(chunk);
  };

  // 1. Geology & Grade Paradoxes (highest conceptual priority)
  for (const px of GEOLOGY_PARADOXES) {
    const gradeText = px.grades
      .map((g) => `${g.gradeLabel} (${g.geologyType}): ${g.keyCountries.join(", ")}. Uses: ${g.endUses}. Bottleneck: ${g.bottleneckNote}`)
      .join(" | ");
    push({
      id: `rag-paradox-${px.id}`,
      category: "Geology & Grade Paradox",
      title: px.title,
      body: `${px.headline}. ${px.whyTonnageLies} ${px.misconceptionClarification} ${px.priceCrashNote} ${gradeText}`,
      snippet: `${px.headline}. ${px.misconceptionClarification}`,
      entities: [px.materialId, ...px.affectedTechIds, ...px.grades.flatMap((g) => g.keyCountries)],
      keywords: ["grade", "geology", "paradox", "tonnage", px.materialId],
      sourceLabel: px.provenance.locator,
      url: px.provenance.url,
      action: { label: `Inspect ${px.title.split(":")[0]}`, kind: "paradox", target: px.id },
    });
  }

  // 2. Flag vs Corporate Ownership
  for (const ow of OWNERSHIP_MATRIX) {
    push({
      id: `rag-own-${ow.id}`,
      category: "Flag vs. Corporate Owner",
      title: `${ow.asset} (${ow.hostCountry} → ${ow.controllingEntity})`,
      body: `Host country: ${ow.hostCountry}. Material: ${ow.material}. Controlling owner: ${ow.controllingEntity} (${ow.ownerHomeCountry}). Primary offtake: ${ow.primaryOfftakeCountry}. ${ow.flagVsOwnerGap}`,
      snippet: `Host: ${ow.hostCountry} · Controlled by ${ow.controllingEntity} (${ow.ownerHomeCountry}) · Offtake: ${ow.primaryOfftakeCountry}. ${ow.flagVsOwnerGap}`,
      entities: [ow.hostCountry, ow.ownerHomeCountry, ow.primaryOfftakeCountry, ow.material],
      keywords: ["owner", "ownership", "flag", "offtake", "equity", "control"],
      sourceLabel: ow.provenance.locator,
      url: ow.provenance.url,
      action: { label: `Open ${ow.hostCountry} Dossier`, kind: "country", target: ow.hostCountry },
    });
  }

  // 3. Export Controls & Sanctions Timeline
  for (const ev of EXPORT_CONTROL_TIMELINE) {
    push({
      id: `rag-ctrl-${ev.id}`,
      category: "Export Controls & Policy",
      title: `${ev.yearLabel}: ${ev.title} (${ev.actor})`,
      body: `Date: ${ev.date}. Actor: ${ev.actor}. Materials: ${ev.materials.join(", ")}. Status: ${ev.status}. Impact: ${ev.impact}`,
      snippet: `${ev.yearLabel} (${ev.actor}): ${ev.impact} [Status: ${ev.status}]`,
      entities: [ev.actor, ...ev.materials],
      keywords: ["export", "control", "ban", "sanction", "timeline", "policy", ev.yearLabel],
      sourceLabel: ev.provenance.locator,
      url: ev.provenance.url,
      action: { label: "View Export-Control Timeline", kind: "controls", target: ev.id },
    });
  }

  // 4. Physical & Economic Constraints
  for (const pc of PHYSICAL_CONSTRAINTS) {
    push({
      id: `rag-const-${pc.id}`,
      category: "Physical & Economic Reality",
      title: `${pc.title} (${pc.metricDisplay})`,
      body: `${pc.title}. Metric: ${pc.metricDisplay}. ${pc.summary}`,
      snippet: `${pc.metricDisplay} — ${pc.summary}`,
      entities: [pc.category],
      keywords: ["constraint", "lead", "time", "water", "power", "price", "crash", "smelter"],
      sourceLabel: pc.provenance.locator,
      url: pc.provenance.url,
      action: { label: "Open Ownership & Controls Deck", kind: "ownership", target: pc.id },
    });
  }

  // 5. All 32 Hidden Champions
  for (const hc of HIDDEN_CHAMPIONS) {
    push({
      id: `rag-hc-${hc.id}`,
      category: "Hidden Champion",
      title: `${hc.company} (${hc.country}) — ${hc.publicIdentity} → ${hc.secretChokepoint}`,
      body: `${hc.company} headquartered in ${hc.hqCity}, ${hc.country}. Public identity: ${hc.publicIdentity}. Secret chokepoint: ${hc.secretChokepoint}. Share: ${hc.shareDisplay}. Why irreplaceable: ${hc.whyIrreplaceable}. Shock impact: ${hc.shockSummary}`,
      snippet: `${hc.publicIdentity} → ${hc.secretChokepoint} (${hc.shareDisplay}). ${hc.whyIrreplaceable}`,
      entities: [hc.company, hc.country, ...hc.affectedTechIds],
      keywords: ["hidden", "champion", "monopoly", "single-company", hc.hqCity],
      sourceLabel: hc.provenance.locator,
      url: hc.provenance.url,
      action: { label: `Focus ${hc.company} on 3D Earth`, kind: "champion", target: hc.id },
    });
  }

  // 6. All 15 Supply-Chain Technologies & 90 Stages
  for (const chain of supplyChains) {
    const meta = TECHNOLOGY_META_BY_ID[chain.technologyId];
    push({
      id: `rag-tech-${chain.technologyId}`,
      category: "Supply Chain Atlas",
      title: chain.title,
      body: `${chain.title}. ${chain.subtitle}. Variants: ${chain.variants.map((v) => `${v.name}: ${v.summary}`).join(" ")}`,
      snippet: chain.subtitle,
      entities: [chain.technologyId, meta?.shortLabel ?? chain.title, ...chain.variants.map((v) => v.label)],
      keywords: ["supply", "chain", "technology", "stages"],
      sourceLabel: chain.sources[0]?.title ?? chain.title,
      url: chain.sources[0]?.url ?? "https://pubs.usgs.gov/periodicals/mcs2026/mcs2026.pdf",
      action: { label: `Explore ${meta?.shortLabel ?? chain.title}`, kind: "tech", target: chain.technologyId },
    });

    for (const st of chain.stages) {
      const sharesSummary = st.subsegments
        .map((sub) => {
          const top = sub.countryShares
            .filter((s) => s.sharePct !== null)
            .slice(0, 4)
            .map((s) => `${s.country} ${s.sharePct}%`)
            .join(", ");
          return `${sub.label}: ${top}`;
        })
        .join("; ");
      const pwSummary = (st.chemicalPathways ?? [])
        .map((pw) => `${pw.name} (${pw.formula}): ${pw.summary}`)
        .join(" ");
      push({
        id: `rag-stage-${chain.technologyId}-${st.id}`,
        category: `${meta?.shortLabel ?? chain.technologyId} · Stage ${st.order}`,
        title: `${meta?.shortLabel ?? chain.technologyId}: ${st.name}`,
        body: `${st.tagline}. ${st.summary} Bottleneck: ${st.bottleneckMetric.display}. Shares: ${sharesSummary}. ${pwSummary}`,
        snippet: `${st.bottleneckMetric.display}. ${sharesSummary || st.tagline}`,
        entities: [
          chain.technologyId,
          ...st.subsegments.flatMap((sub) => [
            ...(sub.materialId ? [sub.materialId] : []),
            ...sub.countryShares.map((s) => s.country),
          ]),
        ],
        keywords: ["stage", "chokepoint", "share", "refining", "mining"],
        sourceLabel: st.bottleneckMetric.provenance.locator,
        url: st.bottleneckMetric.provenance.url,
        action: { label: `Open ${meta?.shortLabel ?? chain.technologyId} S${st.order}`, kind: "tech", target: `${chain.technologyId}:${st.id}` },
      });
    }
  }

  // 7. All 208 Named Facilities (key physical assets)
  for (const fac of allAtlasFacilities()) {
    push({
      id: `rag-fac-${fac.atlasKey}`,
      category: "Named Facility",
      title: `${fac.name} (${fac.company} · ${fac.country})`,
      body: `${fac.name} in ${fac.city}, ${fac.country}. Company: ${fac.company}. Tech: ${fac.techLabel}. Product: ${fac.productForm}. Capacity: ${fac.capacity.display}. State: ${fac.facilityState}. ${fac.notes}`,
      snippet: `${fac.city}, ${fac.country} (${fac.company}) — ${fac.productForm}. ${fac.capacity.display}.`,
      entities: [fac.company, fac.country, fac.technologyId, fac.city],
      keywords: ["facility", "plant", "mine", "refinery", "fab"],
      sourceLabel: fac.capacity.provenance.locator,
      url: fac.capacity.provenance.url,
      action: { label: `Open ${fac.country} Dossier`, kind: "country", target: fac.country },
    });
  }

  // 8. All 45 Snapshot Materials + USGS MCS 2026 stats & resource assessments
  for (const mat of data.materials) {
    const prodRows = data.statistics
      .filter((s) => s.material === mat.id && (s.measure === "production" || s.measure === "refining") && s.country !== "World total" && s.value !== null)
      .sort((a, b) => (b.value ?? 0) - (a.value ?? 0))
      .slice(0, 6);
    const worldProd = data.statistics.find(
      (s) => s.material === mat.id && s.country === "World total" && (s.measure === "production" || s.measure === "refining") && s.value !== null,
    );
    const resRows = data.statistics
      .filter((s) => s.material === mat.id && s.measure === "reserves" && s.country !== "World total" && s.value !== null)
      .sort((a, b) => (b.value ?? 0) - (a.value ?? 0))
      .slice(0, 5);
    const idResRows = data.resourceAssessments
      .filter((r) => r.material === mat.id && r.category === "identified" && r.country !== "World total" && r.value !== null)
      .sort((a, b) => (b.value ?? 0) - (a.value ?? 0))
      .slice(0, 5);

    const fmtQty = (v: number, u: string) => `${v.toLocaleString("en-US")} ${u}`;
    const prodText = prodRows.length
      ? `2025e top output${worldProd ? ` (world ${fmtQty(worldProd.value!, worldProd.unit)})` : ""}: ${prodRows.map((r) => `${r.country} ${fmtQty(r.value!, r.unit)}`).join(", ")}.`
      : "";
    const resText = resRows.length
      ? `2026 top reserves: ${resRows.map((r) => `${r.country} ${fmtQty(r.value!, r.unit)}`).join(", ")}.`
      : "";
    const idResText = idResRows.length
      ? `Measured & indicated resources: ${idResRows.map((r) => `${r.country} ${fmtQty(r.value!, r.unit)}`).join(", ")}.`
      : "";
    const src = sourceById[mat.sources[0]];

    push({
      id: `rag-mat-${mat.id}`,
      category: "Material & USGS MCS 2026",
      title: `${mat.name} (${mat.symbol}) — Geology, Output & Reserves`,
      body: `${mat.name} (${mat.symbol}). ${mat.summary} Geology: ${mat.geology} ${prodText} ${resText} ${idResText}`,
      snippet: `${mat.summary} ${prodText || mat.geology} ${idResText}`.trim(),
      entities: [mat.id, mat.name, mat.symbol, ...prodRows.map((r) => r.country), ...idResRows.map((r) => r.country)],
      keywords: ["material", "mineral", "usgs", "production", "reserves", "resources"],
      sourceLabel: src?.title ?? "USGS Mineral Commodity Summaries 2026",
      url: src?.url ?? "https://pubs.usgs.gov/periodicals/mcs2026/mcs2026.pdf",
    });
  }

  // 9. Maritime Straits, Byproduct Cascades, Invisible Badges, Substitutions, Collisions, Policy
  for (const cp of MARITIME_CHOKEPOINTS) {
    push({
      id: `rag-strait-${cp.id}`,
      category: "Maritime Chokepoint",
      title: `${cp.name} (${cp.region})`,
      body: `${cp.name} in ${cp.region}. Role: ${cp.corridorRole}. Metric: ${cp.metricDisplay}. Commodities: ${cp.keyCommodities.join(", ")}.`,
      snippet: `${cp.metricDisplay} — ${cp.corridorRole}`,
      entities: [cp.name, cp.region, ...cp.keyCommodities],
      keywords: ["strait", "maritime", "canal", "shipping", "sea", "corridor"],
      sourceLabel: cp.provenance.locator,
      url: cp.provenance.url,
    });
  }
  for (const bc of BYPRODUCT_CASCADES) {
    const rip = bc.ripples
      .map((r) => `${r.companionMaterial} (${r.companionalityDisplay}): ${r.mechanism}`)
      .join(" | ");
    push({
      id: `rag-byp-${bc.id}`,
      category: "Byproduct Cascade",
      title: `Host Industry Cascade: ${bc.hostIndustry}`,
      body: `${bc.hostIndustry}. ${bc.hostShareSummary}. ${bc.methodologyNote}. Companion ripples: ${rip}`,
      snippet: `${bc.hostShareSummary}. Ripples into ${bc.ripples.map((r) => r.companionMaterial).join(", ")}.`,
      entities: [bc.hostIndustry, ...bc.ripples.map((r) => r.companionMaterial)],
      keywords: ["byproduct", "companion", "cascade", "host", "ripple"],
      sourceLabel: bc.provenance.locator,
      url: bc.provenance.url,
    });
  }
  for (const badge of INVISIBLE_BADGES) {
    push({
      id: `rag-badge-${badge.id}`,
      category: "Invisible Vulnerability",
      title: `${badge.label}: ${badge.headline}`,
      body: `${badge.label}. ${badge.headline}. ${badge.summary}`,
      snippet: `${badge.headline} — ${badge.summary}`,
      entities: [badge.id, badge.label, ...badge.targets.map((t) => t.technologyId)],
      keywords: ["invisible", "badge", "vulnerability", "pfas", "isotope", "fungus", "recipe"],
      sourceLabel: badge.provenance.locator,
      url: badge.provenance.url,
    });
  }
  for (const sub of ENGINEERING_SUBSTITUTIONS) {
    push({
      id: `rag-sub-${sub.id}`,
      category: "Engineering Escape Hatch",
      title: `Escape Hatch (${sub.technologyId}): ${sub.baseline} → ${sub.alternative}`,
      body: `Bypasses: ${sub.chokepointBypassed}. Baseline: ${sub.baseline}. Alternative: ${sub.alternative} (${sub.maturity}). Material trade-off: ${sub.materialTradeOff}. Performance: ${sub.performanceTradeOff}. Metric: ${sub.keyMetricDisplay}.`,
      snippet: `Bypasses ${sub.chokepointBypassed}: ${sub.alternative} (${sub.keyMetricDisplay}).`,
      entities: [sub.technologyId, sub.alternative, sub.baseline],
      keywords: ["substitute", "substitution", "alternative", "escape", "hatch", "bypass"],
      sourceLabel: sub.provenance.locator,
      url: sub.provenance.url,
      action: { label: `Explore ${TECHNOLOGY_META_BY_ID[sub.technologyId]?.shortLabel ?? sub.technologyId}`, kind: "tech", target: sub.technologyId },
    });
  }
  for (const col of CROSS_TECH_COLLISIONS) {
    push({
      id: `rag-col-${col.id}`,
      category: "Cross-Tech Collision",
      title: `Resource Collision: ${col.sharedResource} (${col.sourceTechId} × ${col.targetTechId})`,
      body: `${col.sharedResource} collides between ${col.sourceTechId} and ${col.targetTechId}. ${col.summary}`,
      snippet: col.summary,
      entities: [col.sourceTechId, col.targetTechId, col.sharedResource],
      keywords: ["collision", "compete", "bottleneck", "shared", "ai"],
      sourceLabel: col.provenance.locator,
      url: col.provenance.url,
    });
  }
  for (const bm of POLICY_BENCHMARKS) {
    push({
      id: `rag-pol-${bm.id}`,
      category: "Policy Benchmark",
      title: `${bm.jurisdiction}: ${bm.title}`,
      body: `${bm.title} (${bm.jurisdiction}, horizon ${bm.horizonYear}, threshold ${bm.thresholdPct}%). ${bm.summary}`,
      snippet: bm.summary,
      entities: [bm.jurisdiction, bm.shortLabel],
      keywords: ["policy", "crma", "ira", "feoc", "benchmark", "ceiling"],
      sourceLabel: bm.provenance.locator,
      url: bm.provenance.url,
    });
  }
  for (const ph of PIPELINE_HORIZON_ENTRIES.slice(0, 14)) {
    push({
      id: `rag-hor-${ph.id}`,
      category: "2025 vs. 2030F Horizon",
      title: `${ph.segmentLabel}: ${ph.leaderCountry} (${ph.actual2025Display} → ${ph.projectedDisplay})`,
      body: `${ph.segmentLabel}. Leader ${ph.leaderCountry}: 2025 actual ${ph.actual2025Display}, projected ${ph.horizonLabel} ${ph.projectedDisplay}. ${ph.deltaNote}`,
      snippet: `${ph.leaderCountry}: ${ph.actual2025Display} → ${ph.projectedDisplay}. ${ph.deltaNote}`,
      entities: [ph.leaderCountry, ph.technologyId, ph.segmentLabel],
      keywords: ["2030", "horizon", "pipeline", "forecast", "future"],
      sourceLabel: ph.provenance.locator,
      url: ph.provenance.url,
    });
  }

  // Compute IDF for BM25
  const df = new Map<string, number>();
  let totalLen = 0;
  for (const c of chunks) {
    totalLen += c.length ?? 0;
    for (const term of (c.tokens ?? new Map()).keys()) {
      df.set(term, (df.get(term) ?? 0) + 1);
    }
  }
  const N = chunks.length;
  const idf = new Map<string, number>();
  for (const [term, count] of df.entries()) {
    idf.set(term, Math.log(1 + (N - count + 0.5) / (count + 0.5)));
  }

  cachedCorpus = { chunks, idf, avgLen: totalLen / Math.max(1, N) };
  return cachedCorpus;
}

const KNOWN_COUNTRIES = allDossierCountries().sort((a, b) => b.length - a.length);
const COUNTRY_SYNONYMS: ReadonlyArray<[RegExp, string]> = [
  [/\b(usa|u\.s\.a\.|u\.s\.|united states|america|american)\b/i, "United States"],
  [/\b(uk|u\.k\.|britain|british|united kingdom)\b/i, "United Kingdom"],
  [/\b(drc|congo|kinshasa)\b/i, "Democratic Republic of the Congo"],
  [/\b(myanmar|burma)\b/i, "Burma"],
  [/\b(south korea|korea|korean)\b/i, "South Korea"],
  [/\b(russian|russia|norilsk|rosatom|nornickel)\b/i, "Russia"],
  [/\b(ukrainian|ukraine)\b/i, "Ukraine"],
  [/\b(chinese|china|beijing|mofcom)\b/i, "China"],
  [/\b(indonesian|indonesia|morowali|weda bay)\b/i, "Indonesia"],
  [/\b(bolivian|bolivia|uyuni)\b/i, "Bolivia"],
  [/\b(chilean|chile|atacama)\b/i, "Chile"],
  [/\b(argentinian|argentine|argentina|olaroz)\b/i, "Argentina"],
  [/\b(australian|australia|greenbushes)\b/i, "Australia"],
  [/\b(canadian|canada|saskatchewan|athabasca)\b/i, "Canada"],
  [/\b(japanese|japan)\b/i, "Japan"],
  [/\b(moroccan|morocco|khouribga|ocp)\b/i, "Morocco"],
  [/\b(kazakh|kazakhstan|kazatomprom)\b/i, "Kazakhstan"],
  [/\b(indian|india|hyderabad)\b/i, "India"],
  [/\b(french|france|orano|tricastin)\b/i, "France"],
  [/\b(german|germany|wacker)\b/i, "Germany"],
  [/\b(norwegian|norway|nikkelverk)\b/i, "Norway"],
  [/\b(finnish|finland|bluefors)\b/i, "Finland"],
  [/\b(swiss|switzerland|glencore)\b/i, "Switzerland"],
  [/\b(taiwanese|taiwan|tsmc)\b/i, "Taiwan"],
  [/\b(mexican|mexico)\b/i, "Mexico"],
  [/\b(peruvian|peru)\b/i, "Peru"],
  [/\b(belarusian|belarus)\b/i, "Belarus"],
  [/\b(namibian|namibia)\b/i, "Namibia"],
  [/\b(qatari|qatar)\b/i, "Qatar"],
  [/\b(dutch|netherlands|almelo)\b/i, "Netherlands"],
];

function extractCountries(text: string): string[] {
  const found = new Set<string>();
  const norm = ` ${normalize(text)} `;
  for (const [re, canonical] of COUNTRY_SYNONYMS) {
    if (re.test(text)) found.add(canonical);
  }
  for (const c of KNOWN_COUNTRIES) {
    const cn = normalize(c);
    if (cn.length >= 4 && norm.includes(` ${cn} `)) {
      found.add(canonicalCountry(c));
    }
  }
  return Array.from(found);
}

function extractMaterials(text: string): string[] {
  const found = new Set<string>();
  const norm = ` ${normalize(text)} `;
  for (const m of data.materials) {
    const mn = normalize(m.name);
    if (norm.includes(` ${mn} `) || norm.includes(` ${m.id} `)) {
      found.add(m.id);
    }
  }
  if (/\b(phosphate|phosphoric|dap|map)\b/i.test(text)) found.add("phosphorus");
  if (/\b(ammonia|urea|nh3|fertilizer)\b/i.test(text)) found.add("nitrogen");
  if (/\b(potassium|k2o|mop|kcl)\b/i.test(text)) found.add("potash");
  if (/\b(rare earth|ree|ndfeb|magnet)\b/i.test(text)) {
    found.add("neodymium");
    found.add("dysprosium");
  }
  if (/\b(polysilicon|wafer)\b/i.test(text)) found.add("silicon");
  return Array.from(found);
}

function extractTechs(text: string): string[] {
  const found = new Set<string>();
  const rules: Array<[RegExp, string]> = [
    [/\b(battery|batteries|ev|lfp|nmc|gigafactory|cathode|anode)\b/i, "batteries"],
    [/\b(motor|traction|ndfeb|wind turbine|magnet)\b/i, "motors"],
    [/\b(chip|semiconductor|tsmc|euv|fab|asml|sic|gan)\b/i, "semiconductors"],
    [/\b(jet engine|turbine|superalloy|cmsx|rhenium|blade)\b/i, "turbines"],
    [/\b(aerospace|airframe|aircraft|jetliner|rubber|press|titanium)\b/i, "aerospace"],
    [/\b(optic|fiber|infrared|subsea|cable)\b/i, "optics"],
    [/\b(hydrogen|electrolyser|electrolyzer|pem|iridium|platinum)\b/i, "hydrogen"],
    [/\b(superconduct|mri|iter|niobium)\b/i, "magnets"],
    [/\b(atomic clock|rubidium|gps)\b/i, "clocks"],
    [/\b(ai data center|data center|hyperscale|grid|transformer|goes|gpu)\b/i, "ai-datacenters"],
    [/\b(robot|humanoid|actuator|reducer|peek)\b/i, "robotics"],
    [/\b(quantum|qubit|cryostat|dilution|helium-3|he-3|si-28)\b/i, "quantum"],
    [/\b(solar|pv|photovoltaic|polysilicon|cdte|first solar)\b/i, "solar"],
    [/\b(nuclear|uranium|enrichment|swu|rosatom|haleu|reactor|smr)\b/i, "nuclear"],
    [/\b(fertilizer|food|crop|potash|phosphate|ammonia|pharma|drug|medicine|api|ksm)\b/i, "fertilizers-pharma"],
  ];
  for (const [re, tid] of rules) {
    if (re.test(text)) found.add(tid);
  }
  return Array.from(found);
}

function splitClauses(raw: string): string[] {
  const trimmed = raw.trim();
  // Split compound multi-part questions cleanly when user asks about 2+ distinct things
  const parts = trimmed
    .split(/(?:\?\s+|;\s+|\.\.\.+\s*|\s+and\s+(?:for|what about|how about|also)\s+|\s+also\s+(?:what|how|why)\s+)/i)
    .map((p) => p.trim())
    .filter((p) => p.length >= 6);
  return parts.length > 1 ? parts.slice(0, 3) : [trimmed];
}

function retrieveChunks(
  query: string,
  detectedEntities: string[],
  boostTokens: string[],
  limit = 6,
): RagEvidenceItem[] {
  const { chunks, idf, avgLen } = buildRagCorpus();
  const qTokens = [...tokenize(query), ...boostTokens];
  const entityLower = new Set(detectedEntities.map((e) => e.toLowerCase()));
  const normQuery = normalize(query);

  const k1 = 1.4;
  const b = 0.75;
  const scored: Array<{ chunk: RagChunk; score: number }> = [];

  for (const chunk of chunks) {
    const tfMap = chunk.tokens!;
    const dl = chunk.length ?? 1;
    let score = 0;

    // BM25 lexical relevance
    for (const qt of qTokens) {
      const tf = tfMap.get(qt) ?? 0;
      if (tf === 0) continue;
      const w = idf.get(qt) ?? 1.0;
      score += (w * (tf * (k1 + 1))) / (tf + k1 * (1 - b + b * (dl / avgLen)));
    }

    // Entity-graph alignment boost
    let entityHits = 0;
    for (const ent of chunk.entities) {
      if (entityLower.has(ent.toLowerCase())) entityHits += 1;
    }
    if (entityHits > 0) score += entityHits * 4.2;

    // Exact phrase bonus in title
    const titleNorm = normalize(chunk.title);
    for (const ent of entityLower) {
      if (ent.length >= 4 && titleNorm.includes(ent)) score += 3.0;
    }
    if (normQuery.length >= 8 && titleNorm.includes(normQuery)) score += 6.0;

    // High-signal conceptual categories get modest clarity boost when matched
    if (
      score > 3 &&
      (chunk.category === "Geology & Grade Paradox" ||
        chunk.category === "Flag vs. Corporate Owner" ||
        chunk.category === "Export Controls & Policy" ||
        chunk.category === "Hidden Champion")
    ) {
      score *= 1.25;
    }

    if (score > 1.5) scored.push({ chunk, score });
  }

  scored.sort((a, b) => b.score - a.score);

  // Diverse top-k selection (avoid returning 4 near-identical chunks from same stage/material)
  const picked: RagEvidenceItem[] = [];
  const seenTitles = new Set<string>();
  const categoryCounts = new Map<string, number>();

  for (const { chunk, score } of scored) {
    if (picked.length >= limit) break;
    if (seenTitles.has(chunk.title)) continue;
    const catCount = categoryCounts.get(chunk.category) ?? 0;
    if (catCount >= 2 && picked.length >= 2) continue;
    seenTitles.add(chunk.title);
    categoryCounts.set(chunk.category, catCount + 1);
    picked.push({
      id: chunk.id,
      category: chunk.category,
      title: chunk.title,
      snippet: chunk.snippet,
      score: Math.round(score * 10) / 10,
      sourceLabel: chunk.sourceLabel,
      url: chunk.url,
    });
  }
  return picked;
}

function dedupeCitations(list: RagCitation[]): RagCitation[] {
  const map = new Map<string, RagCitation>();
  for (const c of list) {
    if (!c.url) continue;
    if (!map.has(c.url)) map.set(c.url, c);
  }
  return Array.from(map.values()).slice(0, 6);
}

function dedupeActions(list: RagAction[]): RagAction[] {
  const seen = new Set<string>();
  const out: RagAction[] = [];
  for (const a of list) {
    const key = `${a.kind}:${a.target}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(a);
    if (out.length >= 4) break;
  }
  return out;
}

function detectScaleQuery(text: string): { presetId: string; value: number; mixPct?: number } | null {
  const lower = text.toLowerCase();
  const gwMatch = lower.match(/(\d+(?:\.\d+)?)\s*gw\b/);
  const evMatch = lower.match(/(\d+(?:\.\d+)?)\s*(?:m|million)\s*(?:ev|evs|electric vehicle)/);
  const jetMatch = lower.match(/(\d[\d,]*)\s*(?:jet|turbofan|aircraft)\s*engine/);

  if (/\b(how much|tonnes|tons|demand|require|takes|need|calculator|bom)\b/i.test(text) || gwMatch || evMatch || jetMatch) {
    if (/\b(ai|data center|hyperscale)\b/i.test(text) && (gwMatch || /\b(how much|copper|lithium|need|require)\b/i.test(text))) {
      return { presetId: "ai-campus", value: gwMatch ? Number(gwMatch[1]) : 5 };
    }
    if (evMatch || (/\b(million ev|ev fleet)\b/i.test(text))) {
      const mix = /\blfp\b/i.test(text) && !/\bnmc\b/i.test(text) ? 0 : /\bnmc\b/i.test(text) && !/\blfp\b/i.test(text) ? 100 : 45;
      return { presetId: "ev-fleet", value: evMatch ? Number(evMatch[1]) : 10, mixPct: mix };
    }
    if (/\b(solar|pv)\b/i.test(text) && gwMatch) {
      return { presetId: "solar-bess", value: Number(gwMatch[1]) };
    }
    if (jetMatch || (/\b(jet engine|turbofan)\b/i.test(text) && /\b(how much|rhenium|nickel|titanium|need|require)\b/i.test(text))) {
      return { presetId: "jet-engines", value: jetMatch ? Number(jetMatch[1].replace(/,/g, "")) : 1000 };
    }
    if (/\b(nuclear|reactor|lwr)\b/i.test(text) && (gwMatch || /\b(how much|uranium|swu|need|require)\b/i.test(text))) {
      return { presetId: "nuclear-fleet", value: gwMatch ? Number(gwMatch[1]) : 10 };
    }
  }
  return null;
}

/**
 * Zero-API Client-Side Hybrid RAG Analyst Bot.
 * Digests complex, multi-part, colloquial, or partially mistaken questions,
 * retrieves grounded chunks across all 15 technologies, 45 materials, 32 Hidden Champions,
 * Geology Paradoxes, Flag-vs-Owner records, Export Controls, and Country Dossiers,
 * and synthesizes a structured Rational Clarification with 1-click 3D Earth actions.
 */
export function askRagAnalyst(
  rawQuestion: string,
  capacity = 75,
  prevMemory?: RagMemory,
): RagAnswer {
  const question = rawQuestion.trim();
  const clauses = splitClauses(question);

  // Extract entities & semantic concepts across full question
  let countries = extractCountries(question);
  let materials = extractMaterials(question);
  let techs = extractTechs(question);

  // Guard speculative / advisory queries early so BM25 never misleads on investment/medical/forecast asks
  const isOutOfScopeAdvice =
    /\b(stock|stocks|ticker|buy\b|sell\b|invest|investment|get rich|price tomorrow|price prediction|forecast.*price|medical advice|cure|recipe|write a poem|tell a joke)\b/i.test(
      question,
    ) && !/\b(stockpile|government stockpile|price crash|price-crash|historical price)\b/i.test(question);

  if (isOutOfScopeAdvice) {
    const boundary =
      "Material Earth is a strictly provenance-verified physical supply-chain observatory (USGS MCS 2026, IEA, WNA, USP, SEC filings) — it intentionally does NOT forecast live market prices, recommend stocks/investments, or speculate beyond primary engineering records.";
    return {
      text: boundary,
      digest: {
        summary:
          "Question requests financial advice, speculation, or non-supply-chain guidance — returning an honest Scope Boundary.",
        mode: "Scope Boundary",
        angles: ["Out-of-scope / non-advisory guard"],
        entities: Array.from(new Set([...countries, ...materials, ...techs])),
      },
      clarification: boundary,
      sections: [
        {
          heading: "What Material Earth Can Verify Instead",
          bullets: [
            "Historical documented price shocks (e.g., 2024–2025 nickel/lithium price crash, China antimony $25/lb & bismuth $34.22/lb export-control spikes).",
            "Physical chokepoints, corporate ownership (Flag vs. Owner), export-control timelines, and engineering BOM demand math.",
          ],
        },
      ],
      evidence: [],
      actions: [
        { label: "Inspect Export Controls & Price-Crash Paradox", kind: "controls", target: "ctrl-2024-07-nickel-crash" },
        { label: "Open AI & EV BOM Scale Calculator", kind: "scale", target: "ai-campus" },
      ],
      sources: [],
      memory: prevMemory ?? { materials: [], countries: [], techs: [], lastMode: "scope" },
    };
  }

  const matchedConcepts = CONCEPT_EXPANSIONS.filter((c) => c.pattern.test(question));
  const boostTokens: string[] = [];
  for (const c of matchedConcepts) {
    boostTokens.push(...c.boostTokens);
  }

  // Follow-up pronoun / short-turn memory carry-over
  const isFollowUp =
    Boolean(prevMemory) &&
    question.length < 95 &&
    /\b(it|its|them|they|that|those|what about|how about|and what|who owns|compare|their)\b/i.test(
      question,
    );
  if (isFollowUp && prevMemory) {
    if (!materials.length) materials = [...prevMemory.materials];
    if (!countries.length) countries = [...prevMemory.countries];
    if (!techs.length) techs = [...prevMemory.techs];
  }

  const allEntities = Array.from(new Set([...countries, ...materials, ...techs]));
  const nextMemory: RagMemory = {
    materials: materials.slice(0, 4),
    countries: countries.slice(0, 4),
    techs: techs.slice(0, 4),
    lastMode: "rag",
    legacyContext: prevMemory?.legacyContext,
  };

  const sources: RagCitation[] = [];
  const actions: RagAction[] = [];
  const sections: RagSection[] = [];
  const angles: string[] = [];

  // 1. Check exact Argonne BatPaC battery kWh query first (preserves precision kWh math)
  const isExactBatteryKwh =
    /\b\d+(?:\.\d+)?\s*kwh\b/i.test(question) ||
    (/\b(nmc811|lfp)\b/i.test(question) && /\b(how much|kg|kilogram|battery|pack|compare)\b/i.test(question) && !/\b(million ev|gw)\b/i.test(question));
  if (isExactBatteryKwh) {
    const legacy = legacyAnswerQuestion(question, capacity, prevMemory?.legacyContext);
    const ev = retrieveChunks(question, allEntities, boostTokens, 4);
    for (const s of legacy.sources) sources.push(s);
    nextMemory.legacyContext = legacy.context;
    return {
      text: legacy.text,
      digest: {
        summary: `Digested Argonne BatPaC pack-level battery chemistry calculation (${capacity} kWh reference or specified kWh).`,
        mode: "Scale & BOM Math",
        angles: ["Argonne BatPaC cell chemistry mass balance"],
        entities: allEntities.length ? allEntities : ["batteries", "lithium"],
      },
      clarification: legacy.text,
      sections: [
        {
          heading: "Chemistry Trade-Off Context",
          bullets: [
            "NMC811 pulls heavily on Class 1 nickel (~53 kg/75 kWh) and DRC/China-refined cobalt, using hard-rock spodumene LiOH·H₂O.",
            "LFP eliminates nickel and cobalt completely, shifting demand to Andean brine Li₂CO₃ and phosphate rock (China 44% mining, Morocco 68.5% reserves).",
          ],
        },
      ],
      evidence: ev,
      actions: [
        { label: "Explore EV Batteries Chain", kind: "tech", target: "batteries" },
        { label: "Open EV Fleet Scale Calculator", kind: "scale", target: "ev-fleet" },
      ],
      sources: dedupeCitations(sources),
      memory: nextMemory,
    };
  }

  // 2. Check Industrial Buildout Scale / BOM Calculator queries
  const scaleReq = detectScaleQuery(question);
  if (scaleReq) {
    const calc = computeScaleDemand(scaleReq.presetId, scaleReq.value, scaleReq.mixPct);
    const ev = retrieveChunks(question, allEntities, boostTokens, 4);
    for (const r of calc.rows) {
      sources.push({ title: r.sourceTitle, url: r.sourceUrl });
    }
    const bullets = calc.rows.map((r) => {
      const pct = r.pctOfWorldAnnual !== null ? ` (${r.pctOfWorldAnnual}% of 2025 world annual supply)` : "";
      const qty = r.requiredTonnes >= 1000
        ? `${Math.round(r.requiredTonnes).toLocaleString("en-US")} t`
        : `${r.requiredTonnes.toLocaleString("en-US", { maximumFractionDigits: 2 })} t`;
      return `${r.materialLabel}: ${qty}${pct} — Chokepoint: ${r.dominantChokepoint}.`;
    });
    const pinchNote = calc.highestPinch
      ? `Sharpest supply pinch: ${calc.highestPinch.materialLabel} at ${calc.highestPinch.pctOfWorldAnnual}% of annual world output (${calc.highestPinch.dominantChokepoint}).`
      : calc.preset.headline;
    const clarification = `Running Material Earth’s transparent ${calc.preset.label} calculator for ${calc.scaleValue} ${calc.preset.unitLabel}: ${pinchNote} (${calc.firewallNotice})`;

    return {
      text: `${clarification} ${bullets.join(" ")}`,
      digest: {
        summary: `Digested buildout scale math for ${calc.scaleValue} ${calc.preset.unitLabel} (${calc.preset.label}).`,
        mode: "Scale & BOM Math",
        angles: [`${calc.scaleValue} ${calc.preset.unitLabel} BOM requirements vs. USGS MCS 2026 global supply`],
        entities: [calc.preset.shortLabel, ...calc.rows.map((r) => r.materialId)],
      },
      clarification,
      sections: [
        {
          heading: `Required Materials · ${calc.scaleValue} ${calc.preset.unitLabel}`,
          bullets,
          takeaway: calc.firewallNotice,
        },
      ],
      evidence: ev,
      actions: [
        { label: `Open ${calc.preset.shortLabel} Calculator`, kind: "scale", target: calc.preset.id },
      ],
      sources: dedupeCitations(sources),
      memory: nextMemory,
    };
  }

  // 3. Check Compound / Shock / Byproduct Cascade Simulations
  const isShockIntent = /\b(what if|shock|cut off|cutoff|disrupt|halt|stop|embargo|blockade|dual shock|cascade)\b/i.test(question);
  if (isShockIntent) {
    // Check dual shock preset match
    const dualPreset = DUAL_SHOCK_PRESETS.find((dp) => {
      const qL = question.toLowerCase();
      return (
        (dp.id.includes("drc") && qL.includes("drc") && qL.includes("china")) ||
        (dp.id.includes("qatar") && qL.includes("qatar") && qL.includes("china")) ||
        (dp.id.includes("taiwan") && qL.includes("taiwan")) ||
        (dp.id.includes("russia") && qL.includes("russia") && (qL.includes("china") || qL.includes("nickel")))
      );
    });
    if (dualPreset) {
      const res = runCompoundDualShock(dualPreset.shockA, dualPreset.shockB);
      if (res) {
        const ev = retrieveChunks(question, allEntities, boostTokens, 5);
        for (const e of ev) sources.push({ title: e.sourceLabel, url: e.url });
        const topImpacts = res.overlappingStages.length
          ? res.overlappingStages.slice(0, 5).map(
              (st) => `${st.techShortLabel} S${st.stageOrder} (${st.stageShortName}): ${st.combinedSharePct !== null ? `${st.combinedSharePct.toFixed(1)}% combined` : "dual overlap"} — OVERLAPPING DUAL HIT`,
            )
          : res.combinedAffectedStages.slice(0, 5).map(
              (st) => `${st.techShortLabel} S${st.stageOrder} (${st.subsegmentLabel}): ${st.shareDisplay}`,
            );
        const peakPct = Math.max(
          res.resultA.peakStage?.sharePct ?? 0,
          res.resultB.peakStage?.sharePct ?? 0,
        );
        const clarification = `Deterministic Dual-Shock Replay (${dualPreset.label}): simultaneously removing both corridors exposes ${res.combinedAffectedStages.length} stages across ${res.combinedAffectedTechIds.length} technologies, with ${res.overlappingStages.length} overlapping double-hit bottlenecks, ${res.vanishedBackups.length} vanished ex-country backup facilities, and peak ${peakPct.toFixed(1)}% single-stage share loss.`;
        return {
          text: `${clarification} ${topImpacts.join(" ")}`,
          digest: {
            summary: `Simulated compound dual-shock (${dualPreset.label}) across all 15 supply chains.`,
            mode: "Shock & Domino Simulation",
            angles: [dualPreset.label],
            entities: allEntities,
          },
          clarification,
          sections: [{ heading: "Highest Exposed Supply-Chain Stages", bullets: topImpacts }],
          evidence: ev,
          actions: [
            { label: `Run ${dualPreset.shortLabel} on 3D Earth`, kind: "shock", target: dualPreset.shockA },
          ],
          sources: dedupeCitations(sources),
          memory: nextMemory,
        };
      }
    }

    // Check byproduct cascade
    const hostMatch = BYPRODUCT_CASCADES.find((bc) =>
      question.toLowerCase().includes(bc.id) ||
      question.toLowerCase().includes(bc.hostIndustry.toLowerCase().split(" ")[0]) ||
      (bc.id === "host-oil-gas" && /\b(sulfuric acid|oil|gas|refining)\b/i.test(question)),
    );
    if (hostMatch && /\b(byproduct|sulfuric|companion|cascade|ripple|drop|cut)\b/i.test(question)) {
      const pctMatch = question.match(/(\d{1,2})\s*%/);
      const dropPct = pctMatch ? Number(pctMatch[1]) : 25;
      const traced = traceByproductCascade(hostMatch.id, dropPct);
      if (traced) {
        sources.push({ title: hostMatch.provenance.locator, url: hostMatch.provenance.url });
        const bullets = traced.model.ripples.map(
          (r) => `${r.companionMaterial} (${r.companionalityDisplay} companion · ${r.impactSeverity}): ${r.mechanism}`,
        );
        const clarification = `${traced.simulatedCompanionShortfallNote} (${hostMatch.hostShareSummary})`;
        return {
          text: `${clarification} ${bullets.join(" ")}`,
          digest: {
            summary: `Traced deterministic byproduct cascade for a -${dropPct}% drop in ${hostMatch.hostIndustry}.`,
            mode: "Shock & Domino Simulation",
            angles: [`${hostMatch.hostIndustry} → companion metal & reagent ripples`],
            entities: [hostMatch.hostIndustry, ...hostMatch.ripples.map((r) => r.companionMaterial)],
          },
          clarification,
          sections: [{ heading: "Deterministic Companion Ripples", bullets }],
          evidence: retrieveChunks(question, allEntities, boostTokens, 4),
          actions: [{ label: "Open Domino Engine on Globe", kind: "shock", target: "china-export-controls" }],
          sources: dedupeCitations(sources),
          memory: nextMemory,
        };
      }
    }

    // Single country removal stress test
    if (countries.length === 1) {
      const c = countries[0];
      const stress = runStressTest(c);
      const dossier = buildCountryDossier(c);
      const ev = retrieveChunks(question, allEntities, boostTokens, 5);
      for (const e of ev) sources.push({ title: e.sourceLabel, url: e.url });
      const bullets = stress.affectedStages.slice(0, 5).map(
        (i) => `${i.techShortLabel} S${i.stageOrder} (${i.subsegmentLabel}): ${i.shareDisplay}`,
      );
      const peakPct = stress.peakStage?.sharePct ?? 0;
      const clarification =
        stress.affectedStages.length > 0
          ? `Single-Country Disruption Simulation (${c}): removing ${c} from Material Earth’s 15 supply chains hits ${stress.affectedStages.length} documented stages across ${stress.affectedTechIds.length} technologies (peak exposure ${peakPct.toFixed(1)}%). ${dossier.specialNuanceNote ?? ""}`.trim()
          : `${c} has limited direct share in top-producer stage tables, though regional/niche dependencies apply. ${dossier.specialNuanceNote ?? dossier.executiveSummary}`;
      return {
        text: `${clarification} ${bullets.join(" ")}`,
        digest: {
          summary: `Simulated removing ${c} from global supply across all 15 technologies.`,
          mode: "Shock & Domino Simulation",
          angles: [`${c} global supply removal stress test`],
          entities: [c, ...materials],
        },
        clarification,
        sections: bullets.length ? [{ heading: `Top Exposed Stages If ${c} Halts`, bullets }] : [],
        evidence: ev,
        actions: [
          { label: `Simulate ${c} Shock on 3D Earth`, kind: "shock", target: `country:${c}` },
          { label: `Open ${c} Country Dossier`, kind: "country", target: c },
        ],
        sources: dedupeCitations(sources),
        memory: nextMemory,
      };
    }
  }

  // 4. Multi-Angle & Rational Clarification RAG Synthesis (Handles ANY question, including compound questions!)
  const hasOwnershipAngle =
    /\b(who\s+(?:\w+\s+){0,2}own[a-z]*|flag vs\.? owner|ownership|offtake|cmoc|tsingshan|glencore|equity|owned by|controls?\s+(?:the\s+)?mines?)\b/i.test(question);
  const hasNickelAngle =
    !hasOwnershipAngle &&
    (/\b(class\s*1|class\s*2|laterite|sulfide|nornickel|norilsk|ferronickel)\b/i.test(question) ||
      (/\bnickel\b/i.test(question) &&
        (/\b(grade|grades|differ|matter|russia|ukraine|superalloy|turbine|bhp|crash)\b/i.test(question))));
  const hasLithiumTriangleAngle =
    /\b(golden triangle|lithium triangle|bolivia|uyuni|atacama|brine|spodumene)\b/i.test(question) ||
    (materials.includes("lithium") && (countries.includes("Bolivia") || countries.includes("Argentina") || countries.includes("Chile") || /\bsouth america\b/i.test(question)));
  const hasHeavyReeAngle =
    /\b(heavy rare earth|light rare earth|ionic clay|dysprosium|terbium|mountain pass|myanmar|burma)\b/i.test(question);
  const hasGraphiteAngle =
    /\b(synthetic graphite|natural graphite|flake graphite|needle coke|humber)\b/i.test(question);
  const hasControlsAngle =
    /\b(export control|export ban|mofcom|sanction|timeline|quota|critical mineral list)\b/i.test(question);
  const hasCompareCountries =
    countries.length === 2 && /\b(compare|versus|vs|difference between)\b/i.test(question) && !hasNickelAngle && !hasLithiumTriangleAngle;

  // Retrieve grounded RAG evidence across every clause (Reciprocal Rank Fusion style merge)
  const clauseEvidenceMap = new Map<string, RagEvidenceItem>();
  for (const clause of clauses) {
    const cEntities = Array.from(
      new Set([
        ...extractCountries(clause),
        ...extractMaterials(clause),
        ...extractTechs(clause),
      ]),
    );
    const cBoosts = CONCEPT_EXPANSIONS.filter((c) => c.pattern.test(clause)).flatMap((c) => c.boostTokens);
    const found = retrieveChunks(
      clause,
      cEntities.length ? cEntities : allEntities,
      cBoosts.length ? cBoosts : boostTokens,
      clauses.length > 1 ? 4 : 6,
    );
    for (const item of found) {
      const existing = clauseEvidenceMap.get(item.id);
      if (!existing || item.score > existing.score) {
        clauseEvidenceMap.set(item.id, item);
      }
    }
  }
  const evidence = Array.from(clauseEvidenceMap.values())
    .sort((a, b) => b.score - a.score)
    .slice(0, 6);

  // Build rational clarification sections tailored to the detected angles!
  const clarificationNotes: string[] = [];

  if (hasNickelAngle) {
    const px = GEOLOGY_PARADOXES.find((p) => p.id === "nickel-class1-vs-class2")!;
    angles.push("Nickel grades (Class 1 sulfide vs. Class 2 laterite · Russia/Ukraine/Indonesia)");
    clarificationNotes.push(
      "Grade beats raw tonnage in nickel: Russia (Norilsk) mines only 5.1% of global nickel (200 kt) yet is a major high-purity Class 1 sulfide supplier for jet turbines & batteries—whereas Ukraine is NOT a top global nickel miner (historically a Class 2 ferronickel smelter for stainless steel; Ukraine’s real global footprints are titanium ~2.1–2.2%, graphite & noble gases).",
    );
    sections.push({
      heading: "Nickel Grade Paradox · Class 1 Sulfide vs. Class 2 Laterite",
      bullets: [
        "Indonesia mines 66.7% of world nickel (2.6 Mt of 3.9 Mt, USGS MCS 2026), yet produces mostly Class 2 stainless NPI/MHP and only ~10% of global battery-grade NiSO₄ (shipping MHP to China’s 75% NiSO₄ hub).",
        "Russia (200 kt, 5.1%), Canada (140 kt; 44% of U.S. primary Ni imports), and Norway (Nikkelverk; 11% of U.S. imports) anchor Class 1 magmatic sulfide nickel (≥99.8%–99.95% Ni) needed for jet-engine single-crystal superalloys.",
        "Ukraine factual clarification: not in USGS MCS 2026 top nickel miners; historically smelted imported laterite ore into Class 2 ferronickel (Pobuzhsky) rather than Class 1 battery/aerospace nickel.",
        px.priceCrashNote,
      ],
    });
    sources.push({ title: px.provenance.locator, url: px.provenance.url });
    actions.push({ label: "Inspect Nickel Grade Paradox", kind: "paradox", target: px.id });
    actions.push({ label: "Open Russia Country Dossier", kind: "country", target: "Russia" });
  }

  if (hasLithiumTriangleAngle) {
    const px = GEOLOGY_PARADOXES.find((p) => p.id === "lithium-triangle-vs-spodumene")!;
    angles.push("South America’s Andean Lithium Triangle (Argentina, Bolivia, Chile) vs. Australia");
    clarificationNotes.push(
      "South America’s Lithium Triangle (Argentina 28 Mt, Bolivia 23 Mt, Chile 13 Mt) holds 64 Mt (~43%) of Earth’s 150 Mt measured & indicated lithium resources—yet Australia still leads annual output (92 kt / 31.7%) and Bolivia produces near zero commercially because Salar de Uyuni’s high Mg:Li ratio (~20:1) & rain break cheap solar evaporation.",
    );
    sections.push({
      heading: "Andean Lithium Triangle · Resources vs. Chemistry & Bolivia’s 23 Mt Trap",
      bullets: [
        "Measured & Indicated Resources (USGS MCS 2026): United States 30 Mt (#1), Argentina 28 Mt (#2), Bolivia 23 Mt (#3), Chile 13 Mt (#4) out of 150 Mt world total.",
        "Annual Output & Reserves: Australia leads 2025e mine output at 92 kt (31.7%, hard-rock spodumene → China LiOH for NMC811), followed by China (62 kt), Chile (56 kt; #1 reserves at 9.2 Mt), and Argentina (23 kt).",
        "Chemistry split: Chilean & Argentine brines convert in situ to Li₂CO₃ (preferred for LFP) and supply 97% of U.S. lithium imports (Chile 54%, Argentina 43%), while Bolivia’s Salar de Uyuni awaits commercial DLE scaling.",
      ],
    });
    sources.push({ title: px.provenance.locator, url: px.provenance.url });
    actions.push({ label: "Inspect Lithium Triangle Paradox", kind: "paradox", target: px.id });
    actions.push({ label: "Open Bolivia Country Dossier", kind: "country", target: "Bolivia" });
  }

  if (hasHeavyReeAngle) {
    const px = GEOLOGY_PARADOXES.find((p) => p.id === "ree-light-vs-heavy")!;
    angles.push("Light (Nd/Pr) vs. Heavy (Dy/Tb) Rare Earths");
    clarificationNotes.push(px.headline + ".");
    sections.push({
      heading: "Rare Earth Split · Light Bastnäsite vs. Heavy Ionic Clays",
      bullets: [
        px.misconceptionClarification,
        px.priceCrashNote,
      ],
    });
    sources.push({ title: px.provenance.locator, url: px.provenance.url });
    actions.push({ label: "Inspect Rare Earth Grade Split", kind: "paradox", target: px.id });
  }

  if (hasGraphiteAngle) {
    const px = GEOLOGY_PARADOXES.find((p) => p.id === "graphite-natural-vs-synthetic")!;
    angles.push("Natural flake vs. petroleum synthetic graphite");
    clarificationNotes.push(px.headline + ".");
    sections.push({
      heading: "Graphite Split · Natural Flake vs. Synthetic Anodes",
      bullets: [px.whyTonnageLies, px.misconceptionClarification],
    });
    sources.push({ title: px.provenance.locator, url: px.provenance.url });
    actions.push({ label: "Inspect Graphite Split", kind: "paradox", target: px.id });
  }

  if (hasOwnershipAngle) {
    angles.push("Host country flag vs. corporate ownership & offtake");
    const matchingOw = OWNERSHIP_MATRIX.filter(
      (o) =>
        !countries.length ||
        countries.some(
          (c) =>
            o.hostCountry.toLowerCase() === c.toLowerCase() ||
            o.ownerHomeCountry.toLowerCase().includes(c.toLowerCase()) ||
            o.primaryOfftakeCountry.toLowerCase().includes(c.toLowerCase()),
        ),
    ).slice(0, 5);
    const list = matchingOw.length ? matchingOw : OWNERSHIP_MATRIX.slice(0, 5);
    clarificationNotes.push(
      "Geographic mine flags routinely hide corporate control: Chinese, Swiss, Australian, and U.S. firms own equity and lock up offtake across DRC, Indonesia, Australia, Namibia, and Myanmar.",
    );
    sections.push({
      heading: "Flag vs. Corporate Owner & Offtake",
      bullets: list.map(
        (o) => `${o.asset} (${o.hostCountry} flag): Controlled by ${o.controllingEntity} (${o.ownerHomeCountry}) → Offtake: ${o.primaryOfftakeCountry}. ${o.flagVsOwnerGap}`,
      ),
    });
    for (const o of list.slice(0, 3)) {
      sources.push({ title: o.provenance.locator, url: o.provenance.url });
    }
    actions.push({ label: "Open Flag-vs-Owner Matrix", kind: "ownership", target: list[0].id });
  }

  if (hasControlsAngle) {
    angles.push("2023–2026 export controls, bans & sanctions timeline");
    const relevantEvs = EXPORT_CONTROL_TIMELINE.filter(
      (ev) =>
        (!materials.length && !countries.length) ||
        materials.some((m) => ev.materials.includes(m)) ||
        countries.some((c) => `${ev.actor} ${ev.title} ${ev.impact}`.toLowerCase().includes(c.toLowerCase())),
    );
    const evList = (relevantEvs.length ? relevantEvs : EXPORT_CONTROL_TIMELINE).slice(0, 6);
    clarificationNotes.push(
      `Material Earth tracks ${EXPORT_CONTROL_TIMELINE.length} dated geopolitical control events (2023–2026) spanning China MOFCOM dual-use mineral/IP controls, U.S. Public Law 118-62 (Russian uranium ban), the Nov 2025 U.S. Critical Minerals expansion, and DRC cobalt quotas.`,
    );
    sections.push({
      heading: "Export-Control & Policy Timeline",
      bullets: evList.map((e) => `${e.yearLabel} (${e.actor}): ${e.title} — ${e.impact} [${e.status}]`),
    });
    for (const e of evList.slice(0, 3)) {
      sources.push({ title: e.provenance.locator, url: e.provenance.url });
    }
    actions.push({ label: "Open Export-Control Timeline", kind: "controls", target: evList[0].id });
  }

  if (hasCompareCountries) {
    const [cA, cB] = countries;
    const duel = compareTwoEconomies(cA, cB);
    const dA = buildCountryDossier(cA);
    const dB = buildCountryDossier(cB);
    angles.push(`Head-to-head comparison: ${cA} vs. ${cB}`);
    clarificationNotes.push(
      `Comparing ${cA} vs. ${cB} across Material Earth’s 15 supply chains: ${cA} leads ${duel.totalStagesALeads} stages (${dA.crmaBreachCount} >65% chokepoints, ${dA.hiddenChampions.length} Hidden Champions), while ${cB} leads ${duel.totalStagesBLeads} (${dB.crmaBreachCount} >65% chokepoints, ${dB.hiddenChampions.length} Hidden Champions).`,
    );
    sections.push({
      heading: `${cA} vs. ${cB} · Strategic Footprint`,
      bullets: [
        `${cA}: ${dA.executiveSummary}`,
        `${cB}: ${dB.executiveSummary}`,
        ...(dA.specialNuanceNote ? [`${cA} nuance: ${dA.specialNuanceNote}`] : []),
        ...(dB.specialNuanceNote ? [`${cB} nuance: ${dB.specialNuanceNote}`] : []),
      ],
    });
    actions.push({ label: `Open ${cA} Country Dossier`, kind: "country", target: cA });
    actions.push({ label: `Open ${cB} Country Dossier`, kind: "country", target: cB });
  }

  // Single-country deep dossier when user specifically asks about a country (e.g., "Tell me about Morocco / Ukraine / Bolivia / Kazakhstan")
  if (!sections.length && countries.length === 1 && !materials.length && !techs.length) {
    const d = buildCountryDossier(countries[0]);
    angles.push(`${d.country} unified national dependency profile`);
    clarificationNotes.push(d.specialNuanceNote ?? d.executiveSummary);
    const bullets: string[] = [];
    for (const s of d.stageExposures.slice(0, 4)) {
      bullets.push(
        `${s.techLabel} S${s.stageOrder} (${s.subsegmentLabel}): ${s.sharePct.toFixed(1)}%${s.breachesCrma ? " [>65% CRMA breach]" : ""}`,
      );
      sources.push({ title: `${s.techLabel} · ${s.stageShortName}`, url: s.sourceUrl });
    }
    for (const m of d.mineralHoldings.slice(0, 3)) {
      bullets.push(
        `${m.materialName} (${m.measure === "identified-resources" ? "identified resources" : m.measure}): ${m.displayValue}${m.worldSharePct !== null ? ` (${m.worldSharePct}% of world)` : ""}`,
      );
      sources.push({ title: m.sourceTitle, url: m.sourceUrl });
    }
    if (d.hiddenChampions.length) {
      bullets.push(
        `Hidden Champions (${d.hiddenChampions.length}): ${d.hiddenChampions.map((h) => `${h.company} (${h.secretChokepoint})`).join("; ")}`,
      );
    }
    sections.push({ heading: `${d.country} · Verified Material Chokepoints`, bullets });
    actions.push({ label: `Open ${d.country} Country Dossier`, kind: "country", target: d.country });
    actions.push({ label: `Simulate Removing ${d.country}`, kind: "shock", target: `country:${d.country}` });
  }

  // If no specialized section fired yet, synthesize directly from the top retrieved RAG chunks + legacy precision lookup!
  if (!sections.length) {
    const legacy = legacyAnswerQuestion(question, capacity, prevMemory?.legacyContext);
    const legacyMatched = !legacy.text.startsWith("I couldn’t find a reviewed answer");
    if (legacyMatched) {
      nextMemory.legacyContext = legacy.context;
      for (const s of legacy.sources) sources.push(s);
    }

    if (evidence.length > 0 || legacyMatched) {
      const topChunk = evidence[0];
      const lead = legacyMatched
        ? legacy.text
        : `${topChunk.title}: ${topChunk.snippet}`;
      clarificationNotes.push(lead);
      angles.push(
        ...matchedConcepts.map((c) => c.label),
        ...(matchedConcepts.length === 0 && topChunk ? [topChunk.category] : []),
      );

      const bullets = evidence.slice(legacyMatched ? 0 : 1, 5).map(
        (e) => `[${e.category}] ${e.title} — ${e.snippet}`,
      );
      if (bullets.length) {
        sections.push({
          heading: "Grounded Retrieval Across Material Earth",
          bullets,
        });
      }
      for (const e of evidence.slice(0, 4)) {
        sources.push({ title: e.sourceLabel, url: e.url });
      }
      // Attach actions from retrieved chunks
      const { chunks } = buildRagCorpus();
      for (const e of evidence.slice(0, 3)) {
        const full = chunks.find((c) => c.id === e.id);
        if (full?.action) actions.push(full.action);
      }
    } else {
      // Honest Scope Boundary (never hallucinate, always guide rationally)
      const isForecastOrAdvice = /\b(stock|buy|sell|invest|price tomorrow|predict|recipe|medical advice|cure|joke|poem)\b/i.test(question);
      const boundary = isForecastOrAdvice
        ? "Material Earth is a strictly provenance-verified physical supply-chain observatory (USGS MCS 2026, IEA, WNA, USP, SEC filings) — it intentionally does NOT forecast live market prices, recommend investments, or speculate beyond primary engineering records."
        : "I couldn’t find an exact verified record matching every term in your question inside Material Earth’s current 15-technology, 45-material corpus. Rather than guess, here is how you can explore verified records nearby:";
      return {
        text: boundary,
        digest: {
          summary: "Question sits outside Material Earth’s verified primary-source scope — returning an honest boundary rather than fabricating.",
          mode: "Scope Boundary",
          angles: ["Out-of-scope / unverified query guard"],
          entities: allEntities,
        },
        clarification: boundary,
        sections: [
          {
            heading: "Try Asking Material Earth About",
            bullets: [
              "Geology & Grade Paradoxes: Nickel Class 1 vs. Class 2 (Russia/Indonesia/Ukraine), South America’s Lithium Triangle & Bolivia’s 23 Mt Uyuni trap, Light vs. Heavy Rare Earths.",
              "Flag vs. Corporate Owner & Controls: Who owns DRC cobalt or Indonesian nickel, or China’s 2023–2026 export-control timeline.",
              "Civilization Chains & Scale Math: Solar PV silver/antimony, Nuclear Rosatom SWU, Morocco phosphate & pharma KSMs, or 'How much copper & lithium for 5 GW of AI data centers?'",
            ],
          },
        ],
        evidence: [],
        actions: [
          { label: "Inspect Geology Paradoxes", kind: "paradox", target: "nickel-class1-vs-class2" },
          { label: "Open AI & EV Scale Calculator", kind: "scale", target: "ai-campus" },
        ],
        sources: [],
        memory: nextMemory,
      };
    }
  }

  // Always add any top RAG citations & actions if sparse
  for (const e of evidence.slice(0, 3)) {
    sources.push({ title: e.sourceLabel, url: e.url });
  }
  if (countries.length === 1 && !actions.some((a) => a.kind === "country")) {
    actions.push({ label: `Open ${countries[0]} Dossier`, kind: "country", target: countries[0] });
  }
  if (techs.length >= 1 && !actions.some((a) => a.kind === "tech")) {
    const t = techs[0];
    actions.push({
      label: `Explore ${TECHNOLOGY_META_BY_ID[t]?.shortLabel ?? t}`,
      kind: "tech",
      target: t,
    });
  }

  const finalAngles = angles.length
    ? Array.from(new Set(angles))
    : matchedConcepts.length
      ? matchedConcepts.map((c) => c.label)
      : [evidence[0]?.category ?? "Material Earth verified lookup"];

  const mode: RagAnswer["digest"]["mode"] =
    finalAngles.length >= 2
      ? "Multi-Angle Synthesis"
      : hasNickelAngle || hasLithiumTriangleAngle || hasHeavyReeAngle || hasGraphiteAngle || hasOwnershipAngle
        ? "Rational Clarification"
        : countries.length === 1 && !techs.length && !materials.length
          ? "Country Intelligence"
          : "Direct Evidence Lookup";

  const clarification = clarificationNotes.join(" ");
  const digestSummary =
    finalAngles.length >= 2
      ? `Digested ${finalAngles.length} distinct angles: ${finalAngles.map((a, i) => `(${i + 1}) ${a}`).join(" · ")}.`
      : `Digested as ${mode}: ${finalAngles[0]}.`;

  const flatText = [
    clarification,
    ...sections.flatMap((s) => [`${s.heading}:`, ...s.bullets]),
  ].join(" ");

  return {
    text: flatText,
    digest: {
      summary: digestSummary,
      mode,
      angles: finalAngles,
      entities: allEntities,
    },
    clarification,
    sections,
    evidence,
    actions: dedupeActions(actions),
    sources: dedupeCitations(sources),
    memory: nextMemory,
  };
}
