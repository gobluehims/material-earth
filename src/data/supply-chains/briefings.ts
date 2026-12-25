import {
  stageById,
  supplyChainsByTechnology,
  type Provenance,
} from "./index";
import { facilityByAtlasKey, runStressTest } from "./atlas";
import {
  BYPRODUCT_CASCADES,
  GEOLOGY_PARADOXES,
  hiddenChampionById,
  INVISIBLE_BADGES,
  OWNERSHIP_MATRIX,
} from "../intel-overlays";
import type { State } from "../../state";

export interface IntelBriefingStep {
  id: string;
  title: string;
  takeaway: string;
  metricDisplay: string;
  provenance: Provenance;
  focus: { lat: number; lon: number; zoom?: number };
  statePatch: Partial<State>;
}

export interface IntelBriefing {
  id: string;
  title: string;
  shortTitle: string;
  subtitle: string;
  tag: string;
  steps: IntelBriefingStep[];
}

function stageProv(techId: string, stageId: string) {
  const chain = supplyChainsByTechnology[techId];
  const st = stageById(chain, stageId);
  return {
    display: st.bottleneckMetric.display,
    provenance: st.bottleneckMetric.provenance,
  };
}

function facProv(atlasKey: string) {
  const fac = facilityByAtlasKey(atlasKey);
  if (!fac) throw new Error(`Missing briefing facility: ${atlasKey}`);
  return {
    fac,
    display: `${fac.company} — ${fac.name}: ${fac.capacity.display}`,
    provenance: fac.capacity.provenance,
  };
}

function hcProv(championId: string) {
  const hc = hiddenChampionById(championId);
  if (!hc) throw new Error(`Missing briefing hidden champion: ${championId}`);
  return {
    hc,
    display: `${hc.company} (${hc.hqCity}): ${hc.shareDisplay}`,
    provenance: hc.provenance,
  };
}

function badgeProv(badgeId: string) {
  const b = INVISIBLE_BADGES.find((x) => x.id === badgeId);
  if (!b) throw new Error(`Missing briefing badge: ${badgeId}`);
  return {
    badge: b,
    display: `${b.label} — ${b.headline}`,
    provenance: b.provenance,
  };
}

let cachedBriefings: IntelBriefing[] | null = null;

export function guidedIntelBriefings(): readonly IntelBriefing[] {
  if (cachedBriefings) return cachedBriefings;

  const batS1 = stageProv("batteries", "raw-extraction");
  const batS2 = stageProv("batteries", "chemical-refining");
  const batS3 = stageProv("batteries", "precursor-cam-aam");

  const asml = facProv("semiconductors:asml-veldhoven");
  const cbmm = facProv("magnets:fac-cbmm-araxa");
  const bushveld = stageProv("hydrogen", "raw-extraction");

  const qatarStress = runStressTest("qatar-helium-shock");
  const qatarMag = qatarStress.affectedStages.find(
    (s) => s.technologyId === "magnets",
  )!;
  const qatarSemi = qatarStress.affectedStages.find(
    (s) => s.technologyId === "semiconductors",
  )!;
  const magS6 = stageProv("magnets", "recycling");

  const kemerton = facProv("batteries:fac-kemerton-alb");
  const licycle = facProv("batteries:fac-licycle-magdeburg");
  const nyrstar = facProv("optics:nyrstar-middle-tn");

  const optS6 = stageProv("optics", "recycling");
  const batS6 = stageProv("batteries", "recycling");
  const motS6 = stageProv("motors", "recycling");

  // Wave D primary-sourced chapters (6–10)
  const hcToto = hcProv("hc-toto");
  const hcAjinomoto = hcProv("hc-ajinomoto");
  const hcCoorsTek = hcProv("hc-coorstek");
  const hcNittobo = hcProv("hc-nittobo");
  const hcMegaPress = hcProv("hc-mega-presses");
  const hcBluefors = hcProv("hc-bluefors");
  const hcVat = hcProv("hc-vat-group");

  const bioBadge = badgeProv("biological-vulnerability");
  const pfasBadge = badgeProv("pfas-exposed");
  const ipBadge = badgeProv("process-ip-restricted");

  const niParadox = GEOLOGY_PARADOXES.find((p) => p.id === "nickel-class1-vs-class2")!;
  const liParadox = GEOLOGY_PARADOXES.find((p) => p.id === "lithium-triangle-vs-spodumene")!;
  const reParadox = GEOLOGY_PARADOXES.find((p) => p.id === "ree-light-vs-heavy")!;
  const ownDrc = OWNERSHIP_MATRIX.find((o) => o.id === "own-drc-cmoc")!;
  const nucS3 = stageProv("nuclear", "centrifuge-enrichment");
  const lifeS1 = stageProv("fertilizers-pharma", "raw-extraction");

  const oilCascade = BYPRODUCT_CASCADES.find((c) => c.id === "host-oil-gas")!;
  const qS1 = stageProv("quantum", "raw-extraction");
  const qS2 = stageProv("quantum", "chemical-refining");
  const turbS4 = stageProv("turbines", "separators-electrolytes");

  const carvalhoProv: Provenance = {
    sourceId: "dom-carvalho-2021",
    url: "https://openalex.org/W3112933685",
    date: "2021-05",
    scope:
      "Carvalho et al. (QJE 2021): Great East Japan Earthquake shocks propagated across 3+ upstream/downstream supply tiers, lowering Japan's real GDP growth by ~0.47 percentage points.",
    status: "reported",
    locator: "Carvalho et al. (2021), QJE 136(2):1255–1321",
  };
  const covidChipsProv: Provenance = {
    sourceId: "dom-nist-chips",
    url: "https://www.nist.gov/chips",
    date: "2025",
    scope:
      "U.S. Dept. of Commerce Jan 2022 Semiconductor RFI & NIST CHIPS resilience record: median critical semiconductor inventories plunged from 40 days (2019) to <5 days (2021).",
    status: "reported",
    locator: "U.S. Commerce Semiconductor RFI (2022) & NIST CHIPS",
  };
  const pichlerProv: Provenance = {
    sourceId: "dom-pichler-2022",
    url: "https://doi.org/10.1016/j.jedc.2022.104527",
    date: "2022-11",
    scope:
      "Pichler et al. (JEDC 2022) dynamic input-output model explaining sharp non-linear Leontief output cliffs once critical-input safety stock hits zero.",
    status: "reported",
    locator: "Pichler et al. (2022), JEDC 144:104527",
  };

  cachedBriefings = [
    {
      id: "refining-paradox",
      title: "The Refining Chokepoint Paradox",
      shortTitle: "1. Refining Paradox",
      subtitle:
        "Why mining nations (Australia, Chile, DRC) rarely capture midstream value—and how battery metals converge on China.",
      tag: "Batteries · 3 steps",
      steps: [
        {
          id: "rp-1",
          title: "1. Geology spreads extraction across continents",
          takeaway:
            "Upstream EV battery mining is geographically split by geology: Australia leads hard-rock lithium, Chile & Argentina lead brines, Indonesia dominates mined nickel, and the DRC accounts for 74.2% of mined cobalt. Yet raw ore leaves these nations as concentrates and intermediates.",
          metricDisplay: batS1.display,
          provenance: batS1.provenance,
          focus: { lat: -18, lon: 118, zoom: 1.15 },
          statePatch: {
            view: "surface",
            geoLayer: "chain",
            intelScope: "tech",
            intelDeck: "chain",
            variant: "nmc",
            supplyStage: "raw-extraction",
            supplyChem: "all",
            supplyFacility: null,
            intelShock: null,
            showShading: true,
            showPlants: true,
            showArcs: true,
            showSitesOverlay: false,
            showRouteOverlay: false,
          },
        },
        {
          id: "rp-2",
          title: "2. Stage 2 chemical refining flips the map",
          takeaway:
            "Converting spodumene, brine, MHP, and flake graphite into battery-grade Li₂CO₃, LiOH, NiSO₄, CoSO₄, FePO₄, MnSO₄, and spherical graphite collapses the map into East Asia—where China refines ~70% of lithium, ~75% of cobalt, ~94.4% of battery graphite, and ~95% of high-purity MnSO₄.",
          metricDisplay: batS2.display,
          provenance: batS2.provenance,
          focus: { lat: 31, lon: 112, zoom: 1.35 },
          statePatch: {
            view: "surface",
            geoLayer: "chain",
            intelScope: "tech",
            intelDeck: "chain",
            variant: "nmc",
            supplyStage: "chemical-refining",
            supplyChem: "all",
            supplyFacility: null,
            intelShock: null,
            showShading: true,
            showPlants: true,
            showArcs: true,
          },
        },
        {
          id: "rp-3",
          title: "3. Downstream cathodes hit 98% concentration",
          takeaway:
            "By Stage 3 (Precursor / CAM / AAM), China holds 98% of global LFP cathode active material and ~95% of anode active material capacity—creating the tightest mass-market bottleneck in the energy transition.",
          metricDisplay: batS3.display,
          provenance: batS3.provenance,
          focus: { lat: 33, lon: 115, zoom: 1.4 },
          statePatch: {
            view: "surface",
            geoLayer: "chain",
            intelScope: "tech",
            intelDeck: "chain",
            variant: "lfp",
            supplyStage: "precursor-cam-aam",
            supplyChem: "lfp",
            supplyFacility: null,
            intelShock: null,
            showShading: true,
            showPlants: true,
            showArcs: true,
          },
        },
      ],
    },
    {
      id: "single-site-singularities",
      title: "Single-Site Civilization Singularities",
      shortTitle: "2. 3 Singularities",
      subtitle:
        "Three irreplaceable geographic choke points—in the Netherlands, Brazil, and South Africa—where almost no drop-in substitute exists.",
      tag: "Global · 3 steps",
      steps: [
        {
          id: "ss-1",
          title: "1. Netherlands: ASML's 100% EUV monopoly",
          takeaway:
            "Every cutting-edge <7 nm logic and AI chip on Earth relies on Extreme Ultraviolet (EUV) scanners engineered solely at ASML's campus in Veldhoven (with Carl Zeiss SMT optics in Germany). No drop-in ex-Netherlands commercial EUV manufacturer exists.",
          metricDisplay: asml.display,
          provenance: asml.provenance,
          focus: { lat: asml.fac.lat, lon: asml.fac.lon, zoom: 1.7 },
          statePatch: {
            view: "surface",
            geoLayer: "chain",
            intelScope: "global",
            intelDeck: "stress",
            intelShock: "netherlands-euv-shock",
            intelCountry: "Netherlands",
            supplyFacility: asml.fac.atlasKey,
            showShading: true,
            showPlants: true,
            showArcs: true,
          },
        },
        {
          id: "ss-2",
          title: "2. Brazil: 92.9% of Earth's niobium in Araxá & Catalão",
          takeaway:
            "Superconducting MRI scanners, CERN/ITER fusion magnets, and nickel-base jet-turbine superalloys all depend on niobium—92.9% of which comes from two carbonatite mines in Brazil (CBMM Araxá and CMOC Catalão), with Canada's underground Niobec at 5.4%.",
          metricDisplay: cbmm.display,
          provenance: cbmm.provenance,
          focus: { lat: cbmm.fac.lat, lon: cbmm.fac.lon, zoom: 1.55 },
          statePatch: {
            view: "surface",
            geoLayer: "chain",
            intelScope: "global",
            intelDeck: "stress",
            intelShock: "brazil-niobium-shock",
            intelCountry: "Brazil",
            supplyFacility: cbmm.fac.atlasKey,
            showShading: true,
            showPlants: true,
            showArcs: true,
          },
        },
        {
          id: "ss-3",
          title: "3. South Africa: Bushveld >80% iridium for PEM hydrogen",
          takeaway:
            "PEM water electrolysers need iridium oxide catalysts to survive acidic oxygen evolution. South Africa's Bushveld Igneous Complex supplies 70.6% of global platinum and >80% of iridium (~90% with Zimbabwe), tying global green-hydrogen scale-up to one geological basin.",
          metricDisplay: bushveld.display,
          provenance: bushveld.provenance,
          focus: { lat: -25.7, lon: 27.5, zoom: 1.5 },
          statePatch: {
            view: "surface",
            geoLayer: "chain",
            intelScope: "global",
            intelDeck: "stress",
            intelShock: "south-africa-pgm-shock",
            intelCountry: "South Africa",
            supplyFacility: null,
            showShading: true,
            showPlants: true,
            showArcs: true,
          },
        },
      ],
    },
    {
      id: "qatar-helium-domino",
      title: "The March 2026 Qatar Helium Domino",
      shortTitle: "3. Qatar Helium",
      subtitle:
        "How one natural-gas plant outage at Ras Laffan cascaded across hospital MRI cryomagnets and semiconductor wafer fabs.",
      tag: "2026 Shock · 3 steps",
      steps: [
        {
          id: "qh-1",
          title: "1. One liquefied-gas hub supplies ~1/3 of Earth's helium",
          takeaway:
            "Helium cannot be synthesized economically—it is stripped from specific natural-gas fields. USGS MCS 2026 places Qatar at 33.2% of global helium production (IEA: ~35%), making the March 2026 Ras Laffan halt an immediate cross-industry shock.",
          metricDisplay: `Qatar ${qatarMag.shareDisplay} (2025 global helium)`,
          provenance: qatarMag.provenance,
          focus: { lat: 25.9, lon: 51.5, zoom: 1.6 },
          statePatch: {
            view: "surface",
            geoLayer: "chain",
            intelScope: "global",
            intelDeck: "stress",
            intelShock: "qatar-helium-shock",
            intelCountry: "Qatar",
            supplyFacility: null,
            showShading: true,
            showPlants: true,
            showArcs: true,
          },
        },
        {
          id: "qh-2",
          title: "2. Semiconductor wafer cooling & leak testing hit immediately",
          takeaway:
            "Chipmakers rely on ultra-pure helium for wafer cooling during plasma etch, lithography purging, and vacuum leak testing. IEA GCMO 2026 documented acute fab supply exposure across East Asia, the U.S., and Europe after Ras Laffan halted.",
          metricDisplay: qatarSemi.shareDisplay,
          provenance: qatarSemi.provenance,
          focus: { lat: 28, lon: 118, zoom: 1.25 },
          statePatch: {
            view: "both",
            geoLayer: "chain",
            intelScope: "global",
            intelDeck: "stress",
            intelShock: "qatar-helium-shock",
            intelCountry: "Qatar",
            showShading: true,
            showPlants: true,
            showArcs: true,
          },
        },
        {
          id: "qh-3",
          title: "3. Engineering escape hatch: 0.7 L sealed-helium MRI magnets",
          takeaway:
            "Legacy hospital MRI cryostats require ~1,500 liters of liquid helium and periodic refills. New closed-cycle sealed magnets—Siemens Healthineers DryCool (0.7 L) and Philips BlueSeal (7 L)—cut helium inventory by >99%, turning a geological vulnerability into an engineering fix.",
          metricDisplay: magS6.display,
          provenance: magS6.provenance,
          focus: { lat: 49.5, lon: 10.5, zoom: 1.4 },
          statePatch: {
            view: "surface",
            geoLayer: "chain",
            intelScope: "tech",
            intelDeck: "chain",
            variant: "nbti",
            supplyStage: "recycling",
            supplyChem: "all",
            intelShock: null,
            showShading: true,
            showPlants: true,
            showArcs: true,
          },
        },
      ],
    },
    {
      id: "western-projects-stall",
      title: "Why Western Diversification Projects Stall",
      shortTitle: "4. Stalled Plants",
      subtitle:
        "Policy announcements vs. operating reality: four SEC- and company-documented Western projects paused or placed on care & maintenance.",
      tag: "Reality Check · 3 steps",
      steps: [
        {
          id: "ws-1",
          title: "1. Australia: Albemarle Kemerton LiOH on care & maintenance",
          takeaway:
            "Building ex-China chemical refining is capital-intensive and vulnerable to Chinese overcapacity pricing. Albemarle curtailed trains and placed Kemerton (Western Australia) on care & maintenance as lithium hydroxide prices collapsed—leaving Australian spodumene flowing back to Chinese converters.",
          metricDisplay: kemerton.display,
          provenance: kemerton.provenance,
          focus: { lat: kemerton.fac.lat, lon: kemerton.fac.lon, zoom: 1.65 },
          statePatch: {
            view: "surface",
            geoLayer: "chain",
            intelScope: "global",
            intelDeck: "plants",
            intelPlantFilter: "stalled",
            intelTechFilter: "all",
            intelStageOrder: "all",
            intelShock: null,
            supplyFacility: kemerton.fac.atlasKey,
            showShading: true,
            showPlants: true,
            showArcs: false,
          },
        },
        {
          id: "ws-2",
          title: "2. Germany & U.S.: Li-Cycle Rochester Hub paused",
          takeaway:
            "Hydrometallurgical black-mass refining outside China faces steep capex escalation. Li-Cycle paused construction on its flagship Rochester Hub while operating spokes—leaving ~90% of global battery material recovery capacity concentrated in China.",
          metricDisplay: licycle.display,
          provenance: licycle.provenance,
          focus: { lat: licycle.fac.lat, lon: licycle.fac.lon, zoom: 1.65 },
          statePatch: {
            view: "surface",
            geoLayer: "chain",
            intelScope: "global",
            intelDeck: "plants",
            intelPlantFilter: "stalled",
            intelTechFilter: "all",
            intelStageOrder: "all",
            intelShock: null,
            supplyFacility: licycle.fac.atlasKey,
            showShading: true,
            showPlants: true,
            showArcs: false,
          },
        },
        {
          id: "ws-3",
          title: "3. U.S.: Nyrstar Tennessee Ge & Cummins Fridley paused",
          takeaway:
            "Even strategic defense & clean-energy nodes face margin stress: Nyrstar placed its Middle Tennessee zinc–germanium mines on care & maintenance (despite China's 90% Ge refining dominance), while Cummins paused electrolyser production at Fridley, MN & Oevel, Belgium.",
          metricDisplay: nyrstar.display,
          provenance: nyrstar.provenance,
          focus: { lat: nyrstar.fac.lat, lon: nyrstar.fac.lon, zoom: 1.6 },
          statePatch: {
            view: "surface",
            geoLayer: "chain",
            intelScope: "global",
            intelDeck: "plants",
            intelPlantFilter: "stalled",
            intelTechFilter: "all",
            intelStageOrder: "all",
            intelShock: null,
            supplyFacility: nyrstar.fac.atlasKey,
            showShading: true,
            showPlants: true,
            showArcs: false,
          },
        },
      ],
    },
    {
      id: "circularity-gap",
      title: "The Circularity Gap (Stage 6 → Stage 2)",
      shortTitle: "5. Circularity Gap",
      subtitle:
        "Why optical germanium (~30%) and turbine rhenium (~22%) already loop commercially while rare-earth magnets (<1%) and old-scrap gallium (0%) stay linear.",
      tag: "Recycling · 3 steps",
      steps: [
        {
          id: "cg-1",
          title: "1. Where circularity works: Germanium & turbine revert",
          takeaway:
            "High unit value plus clean industrial manufacturing scrap makes recycling thrive today: ~30% of global germanium comes from recycled optical/IR scrap (>50% of Umicore Olen's Ge feed), and ~22% of global rhenium comes from jet-engine superalloy revert.",
          metricDisplay: optS6.display,
          provenance: optS6.provenance,
          focus: { lat: 51.15, lon: 4.86, zoom: 1.5 },
          statePatch: {
            view: "surface",
            geoLayer: "chain",
            intelScope: "tech",
            intelDeck: "chain",
            variant: "fiber",
            supplyStage: "recycling",
            supplyChem: "all",
            intelShock: null,
            showShading: true,
            showPlants: true,
            showArcs: true,
          },
        },
        {
          id: "cg-2",
          title: "2. Scaling fast—but concentrated: EV battery black mass",
          takeaway:
            "Battery recycling capacity is scaling rapidly for gigafactory scrap and retiring packs, yet Stage 6 mirrors Stage 2: China controls >75% of pre-treatment shredding and ~90% of hydrometallurgical black-mass recovery capacity.",
          metricDisplay: batS6.display,
          provenance: batS6.provenance,
          focus: { lat: 31, lon: 114, zoom: 1.35 },
          statePatch: {
            view: "surface",
            geoLayer: "chain",
            intelScope: "tech",
            intelDeck: "chain",
            variant: "nmc",
            supplyStage: "recycling",
            supplyChem: "all",
            intelShock: null,
            showShading: true,
            showPlants: true,
            showArcs: true,
          },
        },
        {
          id: "cg-3",
          title: "3. Still linear: <1% NdFeB magnets & 0% old-scrap gallium",
          takeaway:
            "Glued rotor magnets inside shredded vehicles and trace gallium inside discarded electronics remain economically hard to recover: end-of-life NdFeB magnet recycling is <1% globally (vs. 18% secondary copper), and U.S. old-scrap gallium recovery is 0%.",
          metricDisplay: motS6.display,
          provenance: motS6.provenance,
          focus: { lat: 36, lon: 112, zoom: 1.25 },
          statePatch: {
            view: "surface",
            geoLayer: "chain",
            intelScope: "tech",
            intelDeck: "chain",
            variant: "ndfeb",
            supplyStage: "recycling",
            supplyChem: "all",
            intelShock: null,
            showShading: true,
            showPlants: true,
            showArcs: true,
          },
        },
      ],
    },
    // ============ WAVE D BRIEFINGS (6–10) ============
    {
      id: "accidental-monopolists",
      title: "The Accidental Monopolists: Toilets, MSG & Beer Behind Modern AI",
      shortTitle: "6. Accidental Monopolists",
      subtitle:
        "How century-old consumer icons—TOTO, Ajinomoto, CoorsTek & Nittobo—accidentally became irreplaceable bottlenecks inside frontier AI chips.",
      tag: "Hidden Champions · 3 steps",
      steps: [
        {
          id: "am-1",
          title: "1. TOTO (Kitakyushu): Bidet porcelain → 300 mm Wafer Chucks",
          takeaway:
            "Famous for Washlet toilets, TOTO scaled a century of porcelain kiln firing mastery into nanometer-flat ceramic Electrostatic Chucks (ESCs) that clamp 300 mm silicon wafers dead-still inside corrosive plasma etch chambers.",
          metricDisplay: hcToto.display,
          provenance: hcToto.provenance,
          focus: { lat: hcToto.hc.lat, lon: hcToto.hc.lon, zoom: 1.65 },
          statePatch: {
            view: "surface",
            geoLayer: "chain",
            intelScope: "global",
            intelDeck: "champions",
            showHiddenChampions: true,
            selectedChampion: hcToto.hc.id,
            championShockId: null,
            intelShock: null,
            showShading: true,
            showPlants: true,
            showArcs: false,
          },
        },
        {
          id: "am-2",
          title: "2. Ajinomoto (Kawasaki): MSG seasoning → >95% AI Chip ABF Film",
          takeaway:
            "Accidentally invented from amino-acid fermentation byproducts, Ajinomoto Build-up Film (ABF) commands >95% global share insulating microscopic copper traces inside virtually every NVIDIA, AMD, and hyperscaler AI GPU package.",
          metricDisplay: hcAjinomoto.display,
          provenance: hcAjinomoto.provenance,
          focus: { lat: hcAjinomoto.hc.lat, lon: hcAjinomoto.hc.lon, zoom: 1.65 },
          statePatch: {
            view: "surface",
            geoLayer: "chain",
            intelScope: "global",
            intelDeck: "champions",
            showHiddenChampions: true,
            selectedChampion: hcAjinomoto.hc.id,
            championShockId: hcAjinomoto.hc.id,
            intelShock: null,
            showShading: true,
            showPlants: true,
            showArcs: true,
          },
        },
        {
          id: "am-3",
          title: "3. CoorsTek (Colorado) & Nittobo (Fukushima): Beer ceramics & T-Glass",
          takeaway:
            "Founded by beer patriarch Adolph Coors during 1910s Prohibition, CoorsTek makes plasma-proof fab etch ceramics in Golden, CO—while 100-year-old textile mill Nittobo controls ~90%+ of low-CTE T-Glass woven cloth stopping giant AI GPU packages from warping.",
          metricDisplay: `${hcCoorsTek.hc.company} & ${hcNittobo.display}`,
          provenance: hcCoorsTek.provenance,
          focus: { lat: hcCoorsTek.hc.lat, lon: hcCoorsTek.hc.lon, zoom: 1.55 },
          statePatch: {
            view: "surface",
            geoLayer: "chain",
            intelScope: "global",
            intelDeck: "champions",
            showHiddenChampions: true,
            selectedChampion: hcCoorsTek.hc.id,
            championShockId: null,
            intelShock: null,
            showShading: true,
            showPlants: true,
            showArcs: true,
          },
        },
      ],
    },
    {
      id: "tohoku-covid-dominoes",
      title: "2011 Tohoku & 2020–2022 COVID Chip Dominoes",
      shortTitle: "7. Tohoku & COVID",
      subtitle:
        "Verified historical post-mortem replay: how single-plant Tier-3 outages cascaded across global factories once safety buffers fell below 5 days.",
      tag: "Post-Mortem · 3 steps",
      steps: [
        {
          id: "tc-1",
          title: "1. March 2011 Tohoku: 3-tier network propagation (QJE 2021)",
          takeaway:
            "When the March 2011 earthquake disrupted Renesas's Naka automotive MCU fab, Shin-Etsu's Shirakawa 300 mm wafer plant, and Mitsubishi Gas Chemical's BT resin plant, Carvalho et al. (QJE 2021) proved shocks cascaded 3+ supply tiers deep, cutting Japan's real GDP growth by ~0.47 percentage points.",
          metricDisplay: "~0.47 pp GDP hit · 3+ network tiers (Carvalho et al. QJE 2021)",
          provenance: carvalhoProv,
          focus: { lat: 36.4, lon: 140.4, zoom: 1.65 },
          statePatch: {
            view: "surface",
            geoLayer: "chain",
            intelScope: "global",
            intelDeck: "stress",
            intelShock: "japan-chokepoint-shock",
            intelCountry: "Japan",
            showHiddenChampions: true,
            showShading: true,
            showPlants: true,
            showArcs: true,
          },
        },
        {
          id: "tc-2",
          title: "2. 2020–2022 COVID Chip Crunch: 40 days → <5 days inventory",
          takeaway:
            "U.S. Department of Commerce's Jan 2022 Semiconductor RFI documented that median chip inventories collapsed from 40 days in 2019 to under 5 days in 2021—leaving automotive and industrial assembly lines with zero cushion when Malaysia OSAT and Taiwan fabs faced lockdown disruptions.",
          metricDisplay: "Median chip buffer fell from 40 days (2019) to <5 days (2021)",
          provenance: covidChipsProv,
          focus: { lat: 24.8, lon: 121.0, zoom: 1.45 },
          statePatch: {
            view: "both",
            geoLayer: "chain",
            intelScope: "global",
            intelDeck: "stress",
            intelShock: "taiwan-logic-shock",
            intelCountry: "Taiwan",
            showShading: true,
            showPlants: true,
            showArcs: true,
          },
        },
        {
          id: "tc-3",
          title: "3. Leontief Cliffs: Why 1% missing input stops 100% of assembly",
          takeaway:
            "Pichler & Farmer (JEDC 2022) and Simchi-Levi's TTS/TTR framework formalize the lesson for 2026: when a single low-cost Tier-3 input hits zero safety stock—whether ABF film, GOES transformer steel, or He-3—downstream output falls off a non-linear cliff.",
          metricDisplay: "Leontief critical-input cliffs (Pichler et al. JEDC 2022)",
          provenance: pichlerProv,
          focus: { lat: 35.5, lon: 139.7, zoom: 1.3 },
          statePatch: {
            view: "surface",
            geoLayer: "chain",
            intelScope: "global",
            intelDeck: "stress",
            intelShock: "china-export-controls",
            dualShockB: "qatar-helium-shock",
            showShading: true,
            showPlants: true,
            showArcs: true,
          },
        },
      ],
    },
    {
      id: "aviation-fungus-presses",
      title: "Why Every Jetliner Depends on One Fungus Not Crossing the Pacific",
      shortTitle: "8. Aviation Fungus",
      subtitle:
        "100% natural-rubber aircraft tires vs. South American Leaf Blight, paired with Cold War 65k/75k-ton titanium presses and single-crystal blades.",
      tag: "Aerospace · 3 steps",
      steps: [
        {
          id: "af-1",
          title: "1. 100% of aircraft tires rely on SE Asian Hevea rubber",
          takeaway:
            "Synthetic rubber fails under the brutal tear and heat spikes of high-speed jetliner touchdowns. ~85%–90% of global natural rubber grows in genetically narrow Southeast Asian plantations spared only because South American Leaf Blight (Pseudocercospora / Microcyclus ulei) has never crossed the Pacific.",
          metricDisplay: bioBadge.display,
          provenance: bioBadge.provenance,
          focus: { lat: 4.5, lon: 102.0, zoom: 1.45 },
          statePatch: {
            view: "surface",
            geoLayer: "chain",
            intelScope: "tech",
            intelDeck: "chain",
            variant: "ti64",
            supplyStage: "raw-extraction",
            supplyChem: "all",
            intelShock: null,
            showShading: true,
            showPlants: true,
            showArcs: true,
          },
        },
        {
          id: "af-2",
          title: "2. Cold War 65,000-ton & 75,000-ton titanium forging presses",
          takeaway:
            "Shaping massive titanium wing spars and landing gear for Boeing and Airbus depends on a handful of 36-meter Cold War hydraulic monoliths: Europe's 65,000-ton Interforge press in Issoire, France (1976) and Russia's 75,000-ton VSMPO-AVISMA presses.",
          metricDisplay: hcMegaPress.display,
          provenance: hcMegaPress.provenance,
          focus: { lat: hcMegaPress.hc.lat, lon: hcMegaPress.hc.lon, zoom: 1.65 },
          statePatch: {
            view: "surface",
            geoLayer: "chain",
            intelScope: "global",
            intelDeck: "champions",
            showHiddenChampions: true,
            selectedChampion: hcMegaPress.hc.id,
            championShockId: hcMegaPress.hc.id,
            intelShock: null,
            showShading: true,
            showPlants: true,
            showArcs: true,
          },
        },
        {
          id: "af-3",
          title: "3. Single-crystal turbine blades collide with AI gas turbines",
          takeaway:
            "Inside the engines, Howmet Aerospace and Precision Castparts form an ultra-tight duopoly casting single-crystal nickel-rhenium superalloy blades—now facing direct cross-technology collision with surging AI data-center heavy-duty gas turbine orders.",
          metricDisplay: turbS4.display,
          provenance: turbS4.provenance,
          focus: { lat: 40.5, lon: -80.0, zoom: 1.45 },
          statePatch: {
            view: "surface",
            geoLayer: "chain",
            intelScope: "tech",
            intelDeck: "chain",
            variant: "cmsx4",
            supplyStage: "sx-blade-casting",
            supplyChem: "all",
            intelShock: null,
            championShockId: null,
            showShading: true,
            showPlants: true,
            showArcs: true,
          },
        },
      ],
    },
    {
      id: "nuclear-quantum-isotopes",
      title: "Nuclear Weapons Decay, Uranium Centrifuges & Quantum Computers",
      shortTitle: "9. Nuclear & Quantum",
      subtitle:
        "Physics you literally cannot mine: tritium-decay Helium-3, Helsinki dilution fridges, Swiss UHV valves, and centrifuge-enriched Silicon-28.",
      tag: "Quantum · 3 steps",
      steps: [
        {
          id: "nq-1",
          title: "1. Terrestrial Helium-3 comes from nuclear-weapons tritium decay",
          takeaway:
            "Superconducting quantum computers run near ~10 mK using Helium-3—an isotope barely found in Earth's crust. Nearly all supply comes from the radioactive decay (t½ = 12.32 yr) of tritium inside U.S. (Savannah River Site) and Russian nuclear weapons stockpiles.",
          metricDisplay: qS1.display,
          provenance: qS1.provenance,
          focus: { lat: 33.34, lon: -81.74, zoom: 1.55 },
          statePatch: {
            view: "surface",
            geoLayer: "chain",
            intelScope: "tech",
            intelDeck: "chain",
            variant: "superconducting-qpu",
            supplyStage: "raw-extraction",
            supplyChem: "all",
            intelShock: null,
            championShockId: null,
            showShading: true,
            showPlants: true,
            showArcs: true,
          },
        },
        {
          id: "nq-2",
          title: "2. Helsinki (Bluefors) & Haag (VAT): Europe's cryogenic bottleneck",
          takeaway:
            "Virtually every frontier superconducting quantum processor runs inside a cryogen-free dilution refrigerator built by Finland's Bluefors (or UK's Oxford Instruments), sealed by ~50%–70%-share ultra-high-vacuum valves from Switzerland's VAT Group.",
          metricDisplay: `${hcBluefors.hc.company} & ${hcVat.display}`,
          provenance: hcBluefors.provenance,
          focus: { lat: hcBluefors.hc.lat, lon: hcBluefors.hc.lon, zoom: 1.55 },
          statePatch: {
            view: "surface",
            geoLayer: "chain",
            intelScope: "global",
            intelDeck: "champions",
            showHiddenChampions: true,
            selectedChampion: hcBluefors.hc.id,
            championShockId: hcBluefors.hc.id,
            intelShock: null,
            showShading: true,
            showPlants: true,
            showArcs: true,
          },
        },
        {
          id: "nq-3",
          title: "3. Spin-free Silicon-28 & HALEU run on uranium gas centrifuges",
          takeaway:
            "Natural silicon's 4.68% ²⁹Si nuclear spin destroys qubit coherence. Isolating 99.999% pure ²⁸Si requires uranium-style gas centrifuges (Urenco Almelo, DOE ORNL, Russia ECP)—the same enrichment physics now racing to supply HALEU fuel for AI nuclear baseload.",
          metricDisplay: qS2.display,
          provenance: qS2.provenance,
          focus: { lat: 52.35, lon: 6.69, zoom: 1.6 },
          statePatch: {
            view: "surface",
            geoLayer: "chain",
            intelScope: "tech",
            intelDeck: "chain",
            variant: "spin-qubit",
            supplyStage: "chemical-refining",
            supplyChem: "spin-qubit",
            intelShock: null,
            championShockId: null,
            showShading: true,
            showPlants: true,
            showArcs: true,
          },
        },
      ],
    },
    {
      id: "self-collisions-pfas-acid-ip",
      title: "Self-Collisions: PFAS Bans, Oil-Waste Sulfuric Acid & Recipe-IP Export Controls",
      shortTitle: "10. Self-Collisions",
      subtitle:
        "When climate policy, chemical regulation, and IP export controls collide with clean-tech manufacturing itself.",
      tag: "Policy & Chemistry · 3 steps",
      steps: [
        {
          id: "sc-1",
          title: "1. PFAS Environmental Squeeze: 3M Exit & EU REACH (Dec 2026)",
          takeaway:
            "3M permanently exited all PFAS manufacturing on December 31, 2025 (ending Fluorinert & Novec chip cooling fluids), while ECHA's RAC and SEAC delivered final universal PFAS restriction opinions to the European Commission in December 2026—exposing EV PVDF binders and PEM Nafion membranes.",
          metricDisplay: pfasBadge.display,
          provenance: pfasBadge.provenance,
          focus: { lat: 50.85, lon: 4.35, zoom: 1.45 },
          statePatch: {
            view: "surface",
            geoLayer: "chain",
            intelScope: "tech",
            intelDeck: "chain",
            variant: "pem",
            supplyStage: "ccm-bipolar-plates",
            supplyChem: "all",
            intelShock: null,
            championShockId: null,
            showShading: true,
            showPlants: true,
            showArcs: true,
          },
        },
        {
          id: "sc-2",
          title: "2. Decarbonization vs. Food: >80% Sulfuric Acid Comes From Oil Waste",
          takeaway:
            "Maslin, Van Heerde & Day (Geographical Journal 2022) showed >80% of global sulfuric acid is scrubbed from crude-oil & gas refining. Phasing out fossil fuels creates a projected 100–320 Mt/yr H₂SO₄ deficit by 2040—pitting EV battery/copper leaching directly against crop fertilizers.",
          metricDisplay: oilCascade.hostShareSummary,
          provenance: oilCascade.provenance,
          focus: { lat: 26.5, lon: 56.2, zoom: 1.45 },
          statePatch: {
            view: "surface",
            geoLayer: "chain",
            intelScope: "global",
            intelDeck: "stress",
            byproductHostId: "host-oil-gas",
            showMaritime: true,
            selectedChokepoint: "strait-of-hormuz",
            intelShock: null,
            championShockId: null,
            showShading: true,
            showPlants: true,
            showArcs: true,
          },
        },
        {
          id: "sc-3",
          title: "3. Controlling the Recipe & Cartel Snapbacks: MOFCOM 2025 + DRC Nov 2026",
          takeaway:
            "Owning the mine no longer guarantees the material: China's July 2025 MOFCOM update restricted exporting LFP cathode and spodumene refining process-IP, while the DRC (~74.2% of mined cobalt) abruptly imposed a new sweeping cobalt export suspension on November 30, 2026.",
          metricDisplay: ipBadge.display,
          provenance: ipBadge.provenance,
          focus: { lat: 15.0, lon: 65.0, zoom: 1.2 },
          statePatch: {
            view: "both",
            geoLayer: "chain",
            intelScope: "global",
            intelDeck: "stress",
            intelShock: "china-export-controls",
            dualShockB: "drc-cobalt-shock",
            showShading: true,
            showPlants: true,
            showArcs: true,
          },
        },
      ],
    },
    {
      id: "why-tonnage-lies-grades-geology",
      title: "Why Tonnage Lies: Class 1 Nickel, Bolivia’s 23 Mt & Heavy Rare Earths",
      shortTitle: "11. Why Tonnage Lies",
      subtitle:
        "Two tonnes of the same element are rarely interchangeable: Class 1 sulfide vs. Class 2 laterite nickel, Salar de Uyuni’s Mg:Li trap, and light vs. heavy rare earths.",
      tag: "Geology Truth · 3 steps",
      steps: [
        {
          id: "tl-1",
          title: "1. Nickel Grade Split: Russia Class 1 Sulfide vs. Indonesia Class 2 Laterite",
          takeaway:
            "Indonesia mines 66.7% of world nickel (2.6 Mt), yet predominantly as Class 2 stainless laterite/MHP—whereas Russia (Norilsk, 200 kt = 5.1%), Canada, and Norway anchor ultra-high-purity Class 1 sulfide nickel needed for jet-engine blades & EVs. Ukraine is NOT a top USGS nickel miner (historically a Class 2 ferronickel smelter).",
          metricDisplay: "Indonesia 66.7% laterite · Russia 5.1% Class 1 sulfide · Australia -54%",
          provenance: niParadox.provenance,
          focus: { lat: 69.35, lon: 88.19, zoom: 1.45 },
          statePatch: {
            view: "surface",
            geoLayer: "chain",
            intelScope: "global",
            intelDeck: "truth",
            intelCountry: "Russia",
            country: "Russia",
            intelShock: null,
            championShockId: null,
            showShading: true,
            showPlants: true,
            showArcs: true,
          },
        },
        {
          id: "tl-2",
          title: "2. Andean Lithium Triangle (64 Mt) & Bolivia’s 23 Mt Uyuni Bottleneck",
          takeaway:
            "Argentina (28 Mt), Bolivia (23 Mt), and Chile (13 Mt) hold ~43% of Earth’s 150 Mt identified lithium resources—yet Australia leads annual output (92 kt spodumene → China LiOH) while Bolivia’s Salar de Uyuni produces near zero commercially because ~20:1 Mg:Li ratios disrupt cheap solar evaporation.",
          metricDisplay: "Lithium Triangle 64 Mt resources · Bolivia 23 Mt vs. ~0% output",
          provenance: liParadox.provenance,
          focus: { lat: -20.13, lon: -67.49, zoom: 1.6 },
          statePatch: {
            view: "surface",
            geoLayer: "chain",
            intelScope: "tech",
            intelDeck: "truth",
            variant: "lfp",
            supplyStage: "raw-extraction",
            intelCountry: "Bolivia",
            country: "Bolivia",
            intelShock: null,
            showShading: true,
            showPlants: true,
            showArcs: true,
          },
        },
        {
          id: "tl-3",
          title: "3. Light Bastnäsite (U.S./Australia) vs. Heavy Ionic Clays (China/Myanmar)",
          takeaway:
            "Mining 51 kt of rare earths at Mountain Pass (USA) supplies mostly light Nd/Pr—NOT heavy dysprosium & terbium from weathered ionic-adsorption clays in southern China and Burma/Myanmar (22 kt shipped into China) that China placed under strict April 2025 export licensing.",
          metricDisplay: "China/Myanmar >90% heavy Dy/Tb · Apr 2025 MOFCOM magnet controls",
          provenance: reParadox.provenance,
          focus: { lat: 25.85, lon: 114.93, zoom: 1.5 },
          statePatch: {
            view: "surface",
            geoLayer: "chain",
            intelScope: "global",
            intelDeck: "truth",
            intelCountry: "China",
            country: "China",
            intelShock: null,
            showShading: true,
            showPlants: true,
            showArcs: true,
          },
        },
      ],
    },
    {
      id: "flag-vs-owner-life-support",
      title: "Flag vs. Owner: Corporate Control, Rosatom SWU & Life-Support Chemistry",
      shortTitle: "12. Flag vs. Owner",
      subtitle:
        "Beyond geographic flags: Chinese corporate equity in DRC & Indonesia, Russia’s 43% nuclear enrichment share, and civilization’s non-substitutable food & medicine bottlenecks.",
      tag: "Civilization · 3 steps",
      steps: [
        {
          id: "fo-1",
          title: "1. Geographic Flags Hide Corporate Control (DRC, Indonesia, Namibia)",
          takeaway:
            "Mines under DRC, Indonesian, Australian, and Namibian flags are frequently equity-controlled and offtake-bound by foreign industrial champions—including CMOC in DRC cobalt, Tsingshan/Huayou in Indonesian nickel, and CGN/CNNC in Namibian uranium.",
          metricDisplay: "10 flagship mines · Extraction Flag ≠ Corporate Owner or Offtake",
          provenance: ownDrc.provenance,
          focus: { lat: -10.61, lon: 26.15, zoom: 1.5 },
          statePatch: {
            view: "surface",
            geoLayer: "chain",
            intelScope: "global",
            intelDeck: "truth",
            intelCountry: "Democratic Republic of the Congo",
            country: "Democratic Republic of the Congo",
            intelShock: null,
            showShading: true,
            showPlants: true,
            showArcs: true,
          },
        },
        {
          id: "fo-2",
          title: "2. Nuclear Fuel Chokepoint: Rosatom Holds ~43% of World SWU Enrichment",
          takeaway:
            "Kazakhstan mines ~40% of world uranium, yet only four entities hold 99.5% of commercial centrifuge enrichment—led by Russia’s Rosatom (~42.8%). As U.S. Public Law 118-62 waivers expire in 2028, Western utilities face an acute non-Russian SWU & HALEU deficit.",
          metricDisplay: nucS3.display,
          provenance: nucS3.provenance,
          focus: { lat: 57.24, lon: 60.08, zoom: 1.35 },
          statePatch: {
            view: "surface",
            geoLayer: "chain",
            intelScope: "tech",
            intelDeck: "chain",
            variant: "lwr-leu",
            supplyStage: "centrifuge-enrichment",
            intelShock: null,
            showShading: true,
            showPlants: true,
            showArcs: true,
          },
        },
        {
          id: "fo-3",
          title: "3. Civilization Day-1 Baseline: Morocco 68.5% Phosphate & China 41% Pharma KSMs",
          takeaway:
            "USGS reports zero biological substitutes and zero commercial recycling for agricultural N, P, or K—Morocco holds 68.5% (50 Gt) of world phosphate reserves and Canada/Russia/Belarus mine 63% of potash, while USP maps 41% of U.S. pharmaceutical Key Starting Materials as sole-sourced from China.",
          metricDisplay: lifeS1.display,
          provenance: lifeS1.provenance,
          focus: { lat: 32.88, lon: -6.91, zoom: 1.45 },
          statePatch: {
            view: "surface",
            geoLayer: "chain",
            intelScope: "tech",
            intelDeck: "chain",
            variant: "npk-fertilizers",
            supplyStage: "raw-extraction",
            intelCountry: "Morocco",
            country: "Morocco",
            intelShock: null,
            showShading: true,
            showPlants: true,
            showArcs: true,
          },
        },
      ],
    },
  ];
  return cachedBriefings;
}
