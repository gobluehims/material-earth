import { data } from "./index";

export interface ScaleMaterialRequirement {
  materialId: string;
  materialLabel: string;
  requiredTonnes: number;
  unitFormula: string;
  worldAnnualTonnes: number | null;
  pctOfWorldAnnual: number | null;
  dominantChokepoint: string;
  impliedAssetsNote: string;
  sourceTitle: string;
  sourceUrl: string;
}

export interface ScalePreset {
  id: string;
  label: string;
  shortLabel: string;
  unitLabel: string;
  min: number;
  max: number;
  step: number;
  defaultValue: number;
  hasMixSlider?: boolean;
  mixLabel?: string;
  defaultMixPct?: number;
  headline: string;
  description: string;
}

export interface ScaleCalculationResult {
  preset: ScalePreset;
  scaleValue: number;
  mixPct: number;
  firewallNotice: string;
  rows: ScaleMaterialRequirement[];
  highestPinch: ScaleMaterialRequirement | null;
}

const U_GCMO =
  "https://iea.blob.core.windows.net/assets/19c60aa0-ee07-4a20-a138-33c967ac5008/GlobalCriticalMineralsOutlook2026.pdf";
const U_BAT = "https://www.anl.gov/cse/batpac-model-software";
const U_SOLAR =
  "https://iea.blob.core.windows.net/assets/d2ee601d-6b1a-4cd2-a0e8-db02dc64332c/SpecialReportonSolarPVGlobalSupplyChains.pdf";
const U_WNA =
  "https://world-nuclear.org/information-library/nuclear-fuel-cycle/conversion-enrichment-and-fabrication/uranium-enrichment";
const U_CU = "https://pubs.usgs.gov/periodicals/mcs2026/mcs2026-copper.pdf";
const U_AG = "https://pubs.usgs.gov/periodicals/mcs2026/mcs2026-silver.pdf";
const U_SB = "https://pubs.usgs.gov/periodicals/mcs2026/mcs2026-antimony.pdf";
const U_IN = "https://pubs.usgs.gov/periodicals/mcs2026/mcs2026-indium.pdf";
const U_NI = "https://pubs.usgs.gov/periodicals/mcs2026/mcs2026-nickel.pdf";
const U_LI = "https://pubs.usgs.gov/periodicals/mcs2026/mcs2026-lithium.pdf";
const U_RE = "https://pubs.usgs.gov/periodicals/mcs2026/mcs2026-rare-earths.pdf";

export const SCALE_FIREWALL_NOTICE =
  "SCENARIO CALCULATOR · Transparent parameterized engineering intensities grounded in IEA, Argonne BatPaC, WNA & USGS MCS 2026 annual production totals — NOT an empirical demand forecast.";

export const SCALE_PRESETS: readonly ScalePreset[] = [
  {
    id: "ai-campus",
    label: "AI Hyperscale Data Centers & Grid",
    shortLabel: "AI Data Centers",
    unitLabel: "GW IT + Grid",
    min: 1,
    max: 25,
    step: 1,
    defaultValue: 5,
    headline: "How much copper, electrical steel, silver & BESS lithium does a multi-GW AI buildout pull?",
    description:
      "Combines hyperscale campus power distribution, substations, grid transformers, 4-hour BESS backup, and high-speed InP optical interconnects.",
  },
  {
    id: "ev-fleet",
    label: "EV Fleet Ramp (75 kWh Packs)",
    shortLabel: "EV Fleet",
    unitLabel: "Million EVs",
    min: 1,
    max: 50,
    step: 1,
    defaultValue: 10,
    hasMixSlider: true,
    mixLabel: "NMC811 share (rest LFP)",
    defaultMixPct: 45,
    headline: "See how shifting between NMC811 and LFP transforms Class 1 nickel, cobalt, lithium & graphite demand.",
    description:
      "Grounded directly in Material Earth’s Argonne BatPaC 75 kWh cell model plus IEA traction-motor copper & rare-earth intensities.",
  },
  {
    id: "solar-bess",
    label: "Utility Solar PV + 4-hr BESS",
    shortLabel: "Solar + BESS",
    unitLabel: "GW Solar",
    min: 10,
    max: 500,
    step: 10,
    defaultValue: 100,
    headline: "Trace silicon metal, silver paste, antimony glass, copper & battery storage collisions.",
    description:
      "Models crystalline silicon TOPCon utility deployments paired with 4-hour LFP grid storage using post-2025 thrifted silver loadings.",
  },
  {
    id: "jet-engines",
    label: "Commercial Turbofan Jet Engines",
    shortLabel: "Jet Engines",
    unitLabel: "Engines",
    min: 100,
    max: 5000,
    step: 100,
    defaultValue: 1000,
    headline: "Tiny unit volumes—yet massive shares of global rhenium, hafnium & Class 1 vacuum-melt nickel.",
    description:
      "Reflects single-crystal CMSX-4 turbine blades, Ti-6Al-4V fan/compressor stages, and high-purity vacuum-induction melt stock.",
  },
  {
    id: "nuclear-fleet",
    label: "Commercial Nuclear Baseload (LWR)",
    shortLabel: "Nuclear Fleet",
    unitLabel: "GWe Reactors",
    min: 1,
    max: 50,
    step: 1,
    defaultValue: 10,
    headline: "Calculate annual uranium & centrifuge SWU requirements against Western ex-Russia capacity.",
    description:
      "Uses WNA standard 1 GWe light-water reactor annual reload fuel & separative work unit (SWU) benchmarks.",
  },
];

function worldAnnualTonnesFor(materialId: string): number | null {
  const prod = data.statistics.find(
    (s) =>
      s.material === materialId &&
      s.country === "World total" &&
      s.measure === "production" &&
      s.value !== null,
  );
  const ref = data.statistics.find(
    (s) =>
      s.material === materialId &&
      s.country === "World total" &&
      s.measure === "refining" &&
      s.value !== null,
  );
  const pick = prod ?? ref;
  if (!pick || pick.value === null) return null;
  if (pick.unit === "kt") return pick.value * 1000;
  if (pick.unit === "kg") return pick.value / 1000;
  return pick.value;
}

export function computeScaleDemand(
  presetId: string,
  rawScale?: number,
  rawMixPct?: number,
): ScaleCalculationResult {
  const preset =
    SCALE_PRESETS.find((p) => p.id === presetId) ?? SCALE_PRESETS[0];
  const scaleValue = Math.max(
    preset.min,
    Math.min(preset.max, rawScale ?? preset.defaultValue),
  );
  const mixPct = Math.max(
    0,
    Math.min(100, rawMixPct ?? preset.defaultMixPct ?? 50),
  );

  const makeRow = (
    materialId: string,
    materialLabel: string,
    requiredTonnes: number,
    unitFormula: string,
    dominantChokepoint: string,
    impliedAssetsNote: string,
    sourceTitle: string,
    sourceUrl: string,
    overrideWorldTonnes?: number | null,
  ): ScaleMaterialRequirement => {
    const worldAnnualTonnes =
      overrideWorldTonnes !== undefined
        ? overrideWorldTonnes
        : worldAnnualTonnesFor(materialId);
    const pctOfWorldAnnual =
      worldAnnualTonnes && worldAnnualTonnes > 0
        ? Math.round((requiredTonnes / worldAnnualTonnes) * 10000) / 100
        : null;
    return {
      materialId,
      materialLabel,
      requiredTonnes,
      unitFormula,
      worldAnnualTonnes,
      pctOfWorldAnnual,
      dominantChokepoint,
      impliedAssetsNote,
      sourceTitle,
      sourceUrl,
    };
  };

  let rows: ScaleMaterialRequirement[] = [];

  if (preset.id === "ai-campus") {
    rows = [
      makeRow(
        "copper",
        "Refined Copper (campus + grid)",
        scaleValue * 30000,
        "~30,000 t Cu / GW (power distribution, busbars & grid upgrades)",
        "China 48.3% refined Cu · Chile 23% mined",
        `≈ ${(scaleValue * 0.15).toFixed(1)} medium copper mines’ annual output`,
        "USGS MCS 2026 Copper & IEA",
        U_CU,
        29000000,
      ),
      makeRow(
        "silicon",
        "Metallurgical / Polysilicon & UPQ",
        scaleValue * 1200,
        "~1,200 t Si equiv. / GW (server silicon + Spruce Pine crucibles)",
        "China 87% MG-Si · Spruce Pine NC >80% UPQ",
        "Collides directly with solar wafers & logic fabs",
        "USGS MCS 2026 Silicon",
        U_SOLAR,
      ),
      makeRow(
        "silver",
        "Silver (switchgear & high-speed boards)",
        scaleValue * 15,
        "~15 t Ag / GW (electrical contacts, servers & busbars)",
        "Mexico 24.2% · structural 9.7 kt annual market deficit",
        `≈ ${((scaleValue * 15) / 26000 * 100).toFixed(2)}% of annual world Ag mining`,
        "USGS MCS 2026 Silver",
        U_AG,
      ),
      makeRow(
        "lithium",
        "Lithium (4-hr BESS backup)",
        scaleValue * 380,
        "~380 t Li / GW (assuming 4 GWh LFP backup per GW)",
        "China ~65%+ Li refining · Australia 31.7% / Chile 19.3% mined",
        `≈ ${(scaleValue * 380 / 290000 * 100).toFixed(2)}% of 2025 world mined Li`,
        "USGS MCS 2026 Lithium & BatPaC",
        U_LI,
      ),
      makeRow(
        "graphite",
        "Battery-Grade Graphite (BESS anodes)",
        scaleValue * 3200,
        "~3,200 t graphite / GW (4 GWh BESS backup)",
        "China >90% spherical purification & >75% synthetic",
        "Directly exposed to China Dec 2023 graphite controls",
        "IEA GCMO 2026",
        U_GCMO,
      ),
      makeRow(
        "indium",
        "Indium (InP AI optical transceivers)",
        scaleValue * 0.4,
        "~0.4 t In / GW (high-speed InP laser diodes & photodetectors)",
        "China 69.1% refined In (Feb 2025 export controls: -72% exports)",
        "Zn-smelter byproduct; 100% U.S. import reliant",
        "USGS MCS 2026 Indium",
        U_IN,
      ),
    ];
  } else if (preset.id === "ev-fleet") {
    const nmcFrac = mixPct / 100;
    const lfpFrac = 1 - nmcFrac;
    const liPerEvKg = nmcFrac * 7.7 + lfpFrac * 7.9;
    const niPerEvKg = nmcFrac * 53.0;
    const coPerEvKg = nmcFrac * 6.6;
    const grPerEvKg = 68.0;
    const cuPerEvKg = 53.0;
    const reePerEvKg = 2.0;

    rows = [
      makeRow(
        "lithium",
        "Contained Lithium (75 kWh packs)",
        Math.round(scaleValue * liPerEvKg * 1000),
        `~${liPerEvKg.toFixed(1)} kg Li / EV (${mixPct}% NMC811 · ${100 - mixPct}% LFP)`,
        "China ~65%+ Li chemicals · Australia/Chile/Argentina upstream",
        `≈ ${(scaleValue * liPerEvKg * 1000 / 290000 * 100).toFixed(1)}% of 2025 world mined Li`,
        "Argonne BatPaC & USGS MCS 2026",
        U_BAT,
      ),
      makeRow(
        "nickel",
        "Class 1 Battery Nickel (NMC share only)",
        Math.round(scaleValue * niPerEvKg * 1000),
        `~53 kg Class 1 Ni / NMC811 EV (0 kg in LFP)`,
        "China 75% NiSO₄ · Russia/Canada/Norway Class 1 sulfide",
        `≈ ${(scaleValue * niPerEvKg * 1000 / 1200000 * 100).toFixed(1)}% of global Class 1 / battery Ni (~1.2 Mt est.)`,
        "Argonne BatPaC & USGS MCS 2026",
        U_NI,
        1200000,
      ),
      makeRow(
        "cobalt",
        "Cobalt (NMC share only)",
        Math.round(scaleValue * coPerEvKg * 1000),
        `~6.6 kg Co / NMC811 EV (0 kg in LFP)`,
        "DRC >70% mined (quotas) · China 75.6% refined",
        `≈ ${(scaleValue * coPerEvKg * 1000 / 290000 * 100).toFixed(1)}% of 2025 world Co output`,
        "Argonne BatPaC & IEA GCMO 2026",
        U_GCMO,
      ),
      makeRow(
        "graphite",
        "Anode Graphite (Natural + Synthetic)",
        Math.round(scaleValue * grPerEvKg * 1000),
        "~68 kg battery-grade graphite / 75 kWh EV",
        "China >90% spherical natural & >75% synthetic",
        "Largest single material by mass in every Li-ion cell",
        "Argonne BatPaC & IEA GCMO 2026",
        U_GCMO,
      ),
      makeRow(
        "copper",
        "Refined Copper (foil, motor, harness)",
        Math.round(scaleValue * cuPerEvKg * 1000),
        "~53 kg Cu / BEV (vs. ~23 kg in ICE vehicle)",
        "China 48.3% refined Cu · Chile 23% / DRC 13.9% mined",
        `≈ ${(scaleValue * cuPerEvKg * 1000 / 29000000 * 100).toFixed(2)}% of world refined Cu`,
        "IEA Critical Minerals & USGS MCS 2026",
        U_CU,
        29000000,
      ),
      makeRow(
        "neodymium",
        "Magnet Rare Earths (NdPr + Dy/Tb)",
        Math.round(scaleValue * reePerEvKg * 1000),
        "~2.0 kg REO / EV permanent-magnet traction motor",
        "China >90% heavy Dy/Tb separation & magnet sintering (Apr 2025 controls)",
        "Induction motors eliminate REE entirely at ~3–5% efficiency trade-off",
        "IEA GCMO 2026 & USGS MCS 2026",
        U_RE,
        390000,
      ),
    ];
  } else if (preset.id === "solar-bess") {
    rows = [
      makeRow(
        "silicon",
        "Metallurgical Silicon → Polysilicon",
        scaleValue * 2800,
        "~2,800 t Si / GW c-Si PV (~2.8 g/W incl. kerf loss)",
        "China 87% MG-Si · ~90% polysilicon · ~96% wafers",
        "Requires Spruce Pine NC ultra-pure quartz crucibles",
        "IEA Solar PV & USGS MCS 2026",
        U_SOLAR,
      ),
      makeRow(
        "silver",
        "Silver Metallization Paste (thrifted)",
        scaleValue * 11,
        "~11 t Ag / GW (~11 mg/W post-2025 thrifting)",
        "Mexico 24.2% · Peru 13.8% · China 13.1% mined",
        `≈ ${((scaleValue * 11) / 26000 * 100).toFixed(1)}% of annual world silver mine output`,
        "USGS MCS 2026 Silver & Silver Institute",
        U_AG,
      ),
      makeRow(
        "antimony",
        "Antimony (Solar-Glass Clarifier)",
        scaleValue * 180,
        "~180 t Sb / GW (sodium antimonate fining agent in PV front glass)",
        "China/Russia/Tajikistan = 85.5% world Sb (Dec 2024 U.S. ban)",
        `≈ ${((scaleValue * 180) / 110000 * 100).toFixed(1)}% of annual world antimony mining`,
        "USGS MCS 2026 Antimony",
        U_SB,
      ),
      makeRow(
        "copper",
        "Refined Copper (PV + BESS + Grid)",
        scaleValue * 5000,
        "~5,000 t Cu / GW utility PV + inverters + cabling",
        "China 48.3% refined Cu · Chile 23% mined",
        `≈ ${((scaleValue * 5000) / 29000000 * 100).toFixed(2)}% of global refined Cu`,
        "IEA Critical Minerals & USGS MCS 2026",
        U_CU,
        29000000,
      ),
      makeRow(
        "lithium",
        "Lithium (4-hr LFP BESS Storage)",
        scaleValue * 420,
        "~420 t Li / GW (assuming 4 GWh utility LFP storage per GW)",
        "Chile/Argentina brines → China ~65%+ refining",
        `≈ ${((scaleValue * 420) / 290000 * 100).toFixed(1)}% of 2025 world mined Li`,
        "USGS MCS 2026 Lithium",
        U_LI,
      ),
    ];
  } else if (preset.id === "jet-engines") {
    rows = [
      makeRow(
        "rhenium",
        "Rhenium (CMSX-4 Single-Crystal Blades)",
        Math.round(scaleValue * 0.0025 * 100) / 100,
        "~2.5 kg Re / large high-bypass turbofan (3–6% Re alloy)",
        "Chile (Molymet) & Poland/U.S. MoS₂ roaster flue-gas byproduct",
        `≈ ${((scaleValue * 0.0025) / 62 * 100).toFixed(1)}% of ~62 t/yr world primary Re supply`,
        "USGS MCS 2026 Rhenium",
        U_GCMO,
        62,
      ),
      makeRow(
        "nickel",
        "Class 1 Vacuum-Grade Nickel",
        scaleValue * 1.8,
        "~1.8 t ultra-pure Class 1 Ni / commercial turbofan",
        "Canada, Norway, UK, Japan & Russia (Norilsk) — NOT laterite NPI",
        "Requires <5 ppm Pb/Bi/S tramp elements",
        "USGS MCS 2026 Nickel",
        U_NI,
        1200000,
      ),
      makeRow(
        "titanium",
        "Aerospace-Grade Titanium (Ti-6Al-4V)",
        scaleValue * 1.6,
        "~1.6 t aerospace sponge/billet / turbofan (fan & compressor)",
        "Japan (Toho/Osaka Titanium) & Kazakhstan/Russia VSMPO",
        "Requires premium rotor-grade Kroll sponge",
        "USGS MCS 2026 Titanium",
        U_GCMO,
        320000,
      ),
      makeRow(
        "cobalt",
        "Electrolytic Cobalt Cathode",
        scaleValue * 0.25,
        "~250 kg high-purity Co cathode / engine hot-section",
        "Norway, Finland, Canada, Japan (70% U.S. imports) vs. China 75.6% total",
        "Strict vacuum-melt aerospace qualification required",
        "USGS MCS 2026 Cobalt",
        U_GCMO,
      ),
      makeRow(
        "hafnium",
        "Hafnium (Nuclear-Zr Separated)",
        Math.round(scaleValue * 0.0012 * 100) / 100,
        "~1.2 kg Hf / turbofan (superalloy grain-boundary & TBCs)",
        "France (Framatome) & U.S. (ATI) nuclear Zr/Hf separation (~70 t/yr world)",
        `≈ ${((scaleValue * 0.0012) / 70 * 100).toFixed(1)}% of ~70 t/yr global Hf supply`,
        "USGS MCS 2026 Zirconium & Hafnium",
        U_GCMO,
        70,
      ),
    ];
  } else {
    // nuclear-fleet
    rows = [
      makeRow(
        "uranium",
        "Natural Uranium (Annual Reloads)",
        scaleValue * 170,
        "~170 t U / GWe / yr steady-state LWR (~500 t U initial core)",
        "Kazakhstan ~40% · Canada ~17% · Namibia ~11% (Chinese-owned mines)",
        `≈ ${((scaleValue * 170) / 60000 * 100).toFixed(1)}% of ~60,000 t U/yr world primary mining`,
        "World Nuclear Association",
        U_WNA,
        60000,
      ),
      makeRow(
        "uranium",
        "Centrifuge Enrichment Work (kSWU/yr)",
        scaleValue * 120,
        "~120 kSWU / GWe / yr (reported here in kSWU)",
        "Rosatom ~42.8% global SWU · Western enrichers ~25,000 kSWU/yr total",
        `≈ ${((scaleValue * 120) / 25000 * 100).toFixed(1)}% of ALL Western non-Russian SWU capacity`,
        "World Nuclear Association",
        U_WNA,
        70000,
      ),
      makeRow(
        "copper",
        "Refined Copper (Turbine & Grid Tie)",
        scaleValue * 1500,
        "~1,500 t Cu / GWe plant & transmission tie-in",
        "China 48.3% refined Cu",
        "Low metal intensity per MWh vs. intermittent renewables",
        "IEA Critical Minerals",
        U_CU,
        29000000,
      ),
    ];
  }

  const highestPinch =
    [...rows]
      .filter((r) => r.pctOfWorldAnnual !== null)
      .sort((a, b) => (b.pctOfWorldAnnual ?? 0) - (a.pctOfWorldAnnual ?? 0))[0] ??
    null;

  return {
    preset,
    scaleValue,
    mixPct,
    firewallNotice: SCALE_FIREWALL_NOTICE,
    rows,
    highestPinch,
  };
}
