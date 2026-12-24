import {
  canonicalCountry,
  countriesFor,
  countryAliases,
  data,
  formatValue,
  materialById,
  measureNames,
  records,
  sourceById,
  variantEntries,
} from "./index";
import { batteryModel, batteryRows } from "./battery.mjs";
import type { BatteryValue } from "./battery.mjs";
import {
  FACILITY_STATE_LABELS,
  STATUS_LABELS,
  stageById,
  supplyChains,
  type Provenance,
  type SupplyChainFacility,
  type TechnologySupplyChain,
} from "./supply-chains";
import {
  allAtlasFacilities,
  compareTwoEconomies,
  concentrationLeaderboard,
  crmaBreachSummary,
  isStalledFacility,
  runStressTest,
  STRESS_TEST_PRESETS,
  TECHNOLOGY_META_BY_ID,
} from "./supply-chains/atlas";
import {
  BYPRODUCT_CASCADES,
  CROSS_TECH_COLLISIONS,
  DUAL_SHOCK_PRESETS,
  ENGINEERING_SUBSTITUTIONS,
  EU_CRMA_CEILING_PCT,
  HIDDEN_CHAMPION_CATEGORY_LABELS,
  HIDDEN_CHAMPIONS,
  INVISIBLE_BADGES,
  MARITIME_CHOKEPOINTS,
  MATURITY_LABELS,
  PHYSICAL_HANDLING_PROFILES,
  PIPELINE_HORIZON_ENTRIES,
  POLICY_BENCHMARKS,
  TTS_FRAMEWORK,
} from "./intel-overlays";
import {
  runCompoundDualShock,
  traceByproductCascade,
} from "./intel-overlays/domino";
import type { Material, Measure, Statistic } from "../types";

type Citation = { title: string; url: string };
type CountryContext = { material: string; measure: Measure };
export type Answer = {
  text: string;
  sources: Citation[];
  context?: CountryContext;
};
export type Exchange = { id: number; question: string; answer: Answer };
type Term = [label: string, id: string];

function normalize(text: string) {
  return text
    .normalize("NFKD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/['’]s\b/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

const has = (query: string, term: string) => ` ${query} `.includes(` ${term} `);
const number = (value: number) =>
  value.toLocaleString("en-US", { maximumFractionDigits: 3 });

const materialTerms = (
  [
    ["natural graphite", "graphite"],
    ...data.materials.map((m): Term => [normalize(m.name), m.id]),
  ] satisfies Term[]
).sort((a, b) => b[0].length - a[0].length);
const countryTerms = (
  [
    ...Array.from(
      new Set([
        ...data.statistics.map((row) => row.country),
        ...data.resourceAssessments.map((row) => row.country),
        ...data.sites.map((site) => site.country),
      ]),
    ).map((country): Term => [normalize(country), canonicalCountry(country)]),
    ...Object.entries(countryAliases).map(([alias, country]): Term => [
      normalize(alias),
      country,
    ]),
    ["usa", "United States"],
    ["u s a", "United States"],
    ["u s", "United States"],
    ["uk", "United Kingdom"],
    ["drc", "Democratic Republic of the Congo"],
    ["world", "World total"],
    ["global", "World total"],
    ["globally", "World total"],
    ["worldwide", "World total"],
  ] satisfies Term[]
).sort((a, b) => b[0].length - a[0].length);
const siteTerms = data.sites
  .map((site) => ({ site, term: normalize(site.name) }))
  .filter(({ term }) => term)
  .sort((a, b) => b.term.length - a.term.length);
const unsupported =
  /\b(price|prices|forecast|forecasts|predict|supplier|suppliers|buy|sell|recipe|code|poem|song|joke|write|health|toxic|safe|invest|recommend)\b/;
const noAnswer =
  "I couldn’t find a reviewed answer in Material Earth. Try a material, technology, site, battery supply-chain stage (chemical refining, pCAM/CAM, separators, gigafactories, recycling), named company/plant, or ask for one material, country and measure.";
const grammarWords =
  "a an about are as at by can country did do does for from give had has have how i in is it many me much of on please show tell the to total was were what where which who would you";
const commodityWords = new Set(
  `${grammarWords} contained estimate estimated edition publication reported published figure value extract extraction identified undiscovered large largest leading mine mines mined mining most output produce produces produced producer production refinery refineries refine refined refines refining reserve reserves resource resources top tonnes tons`.split(
    " ",
  ),
);
const commodityCompareWords = new Set([
  ...commodityWords,
  "and",
  "between",
  "compare",
  "comparison",
  "versus",
  "vs",
]);
const studyWords = new Set(
  `${grammarWords} and battery batteries capacity cell chemistry compare comparison design designs difference different equal ev input inputs kwh material materials model modeled or pack reference same table use used uses versus vs between more less than`.split(
    " ",
  ),
);
const siteWords = new Set(
  `${grammarWords} active coordinates current currently define documented explain find historical list listed locate located location map materials mine mines operation operational operating record recorded search site status still`.split(
    " ",
  ),
);
const useWords = new Set(
  `${grammarWords} application applications function functions purpose role technology technologies use used uses using`.split(
    " ",
  ),
);
const yearPattern = /^(?:19|20)\d{2}$/;
const studyPattern = /\b(?:nmc811|nmc 811|lfp|lithium iron phosphate)\b/g;
const capacityPattern = /([+-]?(?:\d[\d,]*(?:\.\d+)?|\.\d+))\s*kWh\b/gi;

function lookupTerms(query: string, terms: Term[]) {
  let remaining = ` ${query} `;
  const matches = new Set<string>();
  for (const [label, id] of terms) {
    if (!label || !remaining.includes(` ${label} `)) continue;
    matches.add(id);
    remaining = remaining.replaceAll(` ${label} `, " ");
  }
  return { matches: [...matches], remaining: remaining.trim() };
}

function hasUnsupportedWords(query: string, words: Set<string>) {
  return query
    .split(/\s+/)
    .some((word) => word && !words.has(word) && !yearPattern.test(word));
}

function answer(
  text: string,
  ids: string[] = [],
  extra: Citation[] = [],
): Answer {
  const sources = [
    ...extra,
    ...[...new Set(ids)].flatMap((id) => {
      const source = sourceById[id];
      return source
        ? [{ title: `${source.publisher} · ${source.title}`, url: source.url }]
        : [];
    }),
  ];
  return { text, sources };
}

function historicalSiteAnswer(query: string, uppercaseUS: boolean) {
  const term = siteTerms.find(({ term }) => has(query, term))?.term;
  if (!term) return;

  const remainder = lookupTerms(query, [[term, term]]).remaining;
  const location = lookupTerms(
    uppercaseUS ? remainder.replace(/\bus\b/g, "united states") : remainder,
    countryTerms,
  );
  const intent = location.remaining;
  if (
    intent &&
    !/^(in|at)$/.test(intent) &&
    !/\b(site|record|mine|mines|operating|operation|active|located|where|historical|find|materials|coordinates|status|define|explain|tell me about|search for|what is)\b/.test(
      intent,
    )
  )
    return;
  if (location.matches.length > 1)
    return answer("Choose one country to look up a historical site.");

  const country = location.matches[0];
  const candidates = siteTerms.filter(
    ({ site, term: name }) =>
      name === term && (!country || canonicalCountry(site.country) === country),
  );
  if (!candidates.length)
    return answer(
      `No historical site with that name matches ${country}. Try the site name by itself.`,
    );
  if (candidates.length > 1)
    return answer(
      country
        ? `Several historical records match that name in ${country}. Use catalogue search to choose a site.`
        : "Several historical records match that name. Add a country or use catalogue search to choose a site.",
    );

  const { site } = candidates[0];
  const sources = [{ title: `USGS MRDS · ${site.name}`, url: site.url }];
  if (
    /\b(how much|production|reserves?|resources?|output|refined|refinery)\b/.test(
      intent,
    )
  )
    return answer(
      "This historical site record does not establish site-level tonnage. Ask for a material and country to find available country statistics.",
      [],
      sources,
    );
  if (
    /\b(?:19|20)\d{2}\b/.test(intent) ||
    hasUnsupportedWords(intent, siteWords)
  )
    return answer(
      "The historical record covers the site’s location, listed materials and record status. Try asking where the site is or what the inventory recorded.",
      [],
      sources,
    );
  const materials = site.materials
    .map((id) => materialById[id].name)
    .join(", ");
  return answer(
    `${site.name} is a historical MRDS record in ${site.country} (${site.lat.toFixed(4)}°, ${site.lon.toFixed(4)}°). It lists ${materials}. Historical status: ${site.historicalStatus}. The inventory does not confirm current operation.`,
    [],
    sources,
  );
}

function statAnswer(row: Statistic, material: Material) {
  const period =
    row.measure === "reserves"
      ? `${row.year} publication edition`
      : `${row.year} estimate`;
  const figure =
    row.qualifier === "not quantified" ? "Not quantified" : formatValue(row);
  return {
    ...answer(
      `${row.country} · ${material.name} ${measureNames[row.measure].toLowerCase()} · ${period}. ${figure}. ${row.basis}.${row.note ? ` ${row.note}` : ""}`,
      [row.source],
    ),
    context: { material: material.id, measure: row.measure },
  };
}

function countryAnswer(
  material: Material,
  measure: Measure,
  country: string | undefined,
  years: string[] = [],
  ranked = false,
): Answer {
  const label = measureNames[measure].toLowerCase();
  const series = records(material.id, measure);
  if (!series.length)
    return answer(
      `No reviewed ${material.name.toLowerCase()} ${label} table is available in Material Earth.`,
    );
  const year = series[0].year;
  if (years.some((value) => value !== String(year)))
    return answer(
      `This ${material.name.toLowerCase()} ${label} table covers the ${year} ${measure === "reserves" ? "publication edition" : "estimate"}. There is no reviewed observation for the requested year.`,
      [series[0].source],
    );
  if (ranked) {
    const leading = countriesFor(material.id, measure).find(
      (row) => row.value !== null,
    );
    if (leading) {
      const result = statAnswer(leading, material);
      return {
        ...result,
        text: `Largest quantified country row in the reviewed table. ${result.text}`,
      };
    }
  }
  if (!country)
    return answer(
      `Which country or world total for ${material.name.toLowerCase()} ${label}?`,
    );
  const row = series.find((item) => item.country === country);
  return row
    ? statAnswer(row, material)
    : answer(
        `No reviewed ${material.name.toLowerCase()} ${label} observation is available for ${country}.`,
        [series[0].source],
      );
}

function compareCountriesAnswer(
  material: Material,
  measure: Measure,
  pair: [string, string],
  years: string[] = [],
): Answer {
  const label = measureNames[measure].toLowerCase();
  const series = records(material.id, measure);
  if (!series.length)
    return answer(
      `No reviewed ${material.name.toLowerCase()} ${label} table is available in Material Earth.`,
    );
  const year = series[0].year;
  if (years.some((value) => value !== String(year)))
    return answer(
      `This ${material.name.toLowerCase()} ${label} table covers the ${year} ${measure === "reserves" ? "publication edition" : "estimate"}. There is no reviewed observation for the requested year.`,
      [series[0].source],
    );
  const period =
    measure === "reserves" ? `${year} publication edition` : `${year} estimate`;
  const parts = pair.map((country) => {
    const row = series.find((item) => item.country === country);
    if (!row) return `${country}: no reviewed observation`;
    const figure =
      row.qualifier === "not quantified" ? "Not quantified" : formatValue(row);
    return `${country}: ${figure}`;
  });
  return answer(
    `${material.name} ${label} · ${period}. ${parts.join(". ")}. ${series[0].basis}.`,
    [series[0].source],
  );
}

function describeBatteryValue(value: BatteryValue) {
  if (value.status === "absent") return "absent in the modeled cathode";
  return value.kg === null ? "unquantified" : `${number(value.kg)} kg`;
}

function batteryAnswer(
  input: string,
  materials: string[],
  referenceCapacity: number,
) {
  const stated = [...input.matchAll(capacityPattern)];
  const capacity = stated.length
    ? Number(stated[0][1].replaceAll(",", ""))
    : referenceCapacity;
  if (
    stated.length > 1 ||
    !Number.isFinite(capacity) ||
    capacity < 1 ||
    capacity > 200
  )
    return answer("Choose one battery capacity between 1 and 200 kWh.");
  if (materials.length > 1)
    return answer(
      "Choose one material to compare in the NMC811 and LFP reference designs.",
    );
  const rows = batteryRows(capacity);
  const row = rows.find((item) => item.material === materials[0]);
  const source = [
    {
      title: "Argonne National Laboratory · ANL-24/06, Table 12",
      url: batteryModel.source.url,
    },
  ];
  if (materials.length && !row)
    return answer(
      "The reference comparison has no entry for that material. Try lithium, nickel, cobalt, manganese or graphite.",
      [],
      source,
    );
  const scope =
    "These are selected modeled inputs scaled from Argonne’s published kg/kWh values.";
  if (row) {
    const relatedSources = row.lineageSources.filter(
      (id) => id !== batteryModel.source.id,
    );
    return answer(
      `${number(capacity)} kWh reference battery · ${row.form}. NMC811: ${describeBatteryValue(row.nmc811)}. LFP: ${describeBatteryValue(row.lfp)}. ${scope}`,
      relatedSources,
      source,
    );
  }
  const graphite = rows.find((item) => item.material === "graphite")!;
  return answer(
    `At ${number(capacity)} kWh, modeled anode graphite is ${describeBatteryValue(graphite.nmc811)} in NMC811 and ${describeBatteryValue(graphite.lfp)} in LFP. Nickel, cobalt and manganese are absent from the modeled LFP cathode. ${scope}`,
    [],
    source,
  );
}

function citationsFromProvenances(items: Provenance[]): Citation[] {
  const seen = new Set<string>();
  const list: Citation[] = [];
  for (const prov of items) {
    if (seen.has(prov.url)) continue;
    seen.add(prov.url);
    const src = sourceById[prov.sourceId];
    list.push({
      title: `${src?.publisher ?? prov.sourceId} · ${prov.locator} (${prov.date}, ${STATUS_LABELS[prov.status]})`,
      url: prov.url,
    });
  }
  return list;
}

function formatFacilityLine(
  chain: TechnologySupplyChain,
  fac: SupplyChainFacility,
): string {
  const st = stageById(chain, fac.stageId);
  const p = fac.capacity.provenance;
  return `${fac.company} — ${fac.name} (${fac.city}, ${fac.country}; ${st.shortName}; ${FACILITY_STATE_LABELS[fac.facilityState]}): ${fac.productForm}; ${fac.capacity.display} [${STATUS_LABELS[p.status]}, ${p.date}; scope: ${p.scope}].`;
}

const supplyCountryAliases: ReadonlyArray<[string, string]> = [
  ["european union", "European Union"],
  ["eu", "European Union"],
  ["europe", "European Union"],
  ["united states", "United States"],
  ["usa", "United States"],
  ["u s", "United States"],
  ["united kingdom", "United Kingdom"],
  ["uk", "United Kingdom"],
  ["south korea", "South Korea"],
  ["korea", "South Korea"],
  ["south africa", "South Africa"],
  ["democratic republic of the congo", "Democratic Republic of the Congo"],
  ["dr congo", "Democratic Republic of the Congo"],
  ["drc", "Democratic Republic of the Congo"],
  ["congo", "Democratic Republic of the Congo"],
  ["china", "China"],
  ["taiwan", "Taiwan"],
  ["australia", "Australia"],
  ["chile", "Chile"],
  ["argentina", "Argentina"],
  ["indonesia", "Indonesia"],
  ["morocco", "Morocco"],
  ["japan", "Japan"],
  ["canada", "Canada"],
  ["brazil", "Brazil"],
  ["germany", "Germany"],
  ["france", "France"],
  ["netherlands", "Netherlands"],
  ["belgium", "Belgium"],
  ["malaysia", "Malaysia"],
  ["norway", "Norway"],
  ["finland", "Finland"],
  ["switzerland", "Switzerland"],
  ["poland", "Poland"],
  ["russia", "Russia"],
  ["kazakhstan", "Kazakhstan"],
  ["zimbabwe", "Zimbabwe"],
  ["italy", "Italy"],
  ["israel", "Israel"],
  ["qatar", "Qatar"],
  ["sweden", "Sweden"],
  ["peru", "Peru"],
  ["india", "India"],
  ["austria", "Austria"],
];

const techTopicMatchers: ReadonlyArray<[RegExp, string]> = [
  [/\b(ai data center|ai data centers|ai datacenter|datacenter|datacenters|data center|data centers|hyperscale|grid power|goes|transformer steel|large power transformer|lpt|gas turbine|haleu|t glass|abf film|spruce pine)\b/, "ai-datacenters"],
  [/\b(humanoid|robotics|robot|robots|strain wave|harmonic drive|nabtesco|rv reducer|cycloidal|linear guide|thk|peek|sika|mersen|sgl)\b/, "robotics"],
  [/\b(quantum|cryogenic|cryogenics|qubit|qubits|dilution refrigerator|dilution fridge|bluefors|helium 3|he 3|he3|silicon 28|si 28|si28|deuterium|vat group|uhv valve)\b/, "quantum"],
  [/\b(battery|batteries|lfp|nmc|gigafactory|gigafactories|cathode|anode|electrolyte|separator)\b/, "batteries"],
  [/\b(motor|motors|ndfeb|permanent magnet|rare earth|ndpr|dysprosium|terbium|induction motor|traction motor)\b/, "motors"],
  [/\b(semiconductor|semiconductors|chip|chips|wafer|wafers|euv|lithography|osat|foundry|fab|fabs|sic|gan|polysilicon)\b/, "semiconductors"],
  [/\b(turbine|turbines|superalloy|superalloys|cmsx|rene|single crystal|rhenium|hafnium|jet engine)\b/, "turbines"],
  [/\b(aerospace|airframe|titanium|kroll|ti 6al 4v|ti64|sponge|boeing|airbus)\b/, "aerospace"],
  [/\b(optic|optics|infrared|ir lens|optical fibre|optical fiber|fiber optic|fibre optic|subsea cable|znse|germanium refining|gecl4|geo2)\b/, "optics"],
  [/\b(hydrogen|electrolyser|electrolyzer|pem|iridium|pfsa|nafion|ccm)\b/, "hydrogen"],
  [/\b(superconducting|superconductor|nbti|nb ti|nb3sn|mri magnet|iter|cern|hl lhc|cryomagnet|niobium)\b/, "magnets"],
  [/\b(atomic clock|atomic clocks|rubidium clock|rafs|csac|galileo clock|rb 87|rb87|vapor cell)\b/, "clocks"],
];

function detectSupplyChain(query: string): TechnologySupplyChain | undefined {
  for (const [pattern, techId] of techTopicMatchers) {
    if (pattern.test(query)) {
      return supplyChains.find((c) => c.technologyId === techId);
    }
  }
  return undefined;
}

function matchSupplyCountry(query: string): string | undefined {
  for (const [alias, canonical] of supplyCountryAliases) {
    if (has(query, alias)) return canonical;
  }
  return undefined;
}

const facilityTokens = supplyChains.flatMap((chain) =>
  chain.facilities.map((facility) => {
    const tokens = new Set<string>();
    const add = (raw: string) => {
      const n = normalize(raw);
      if (n.length >= 4) tokens.add(n);
    };
    add(facility.name);
    add(facility.company);
    add(`${facility.company} ${facility.city}`);
    // Add distinctive brand/location aliases where unambiguous
    for (const part of facility.company.split(/[/()]/)) {
      const n = normalize(part);
      if (
        n.length >= 4 &&
        ![
          "corp",
          "holdings",
          "energy",
          "materials",
          "resources",
          "minerals",
          "chemical",
          "group",
          "corporation",
          "technologies",
          "solutions",
          "limited",
          "battery",
        ].includes(n)
      ) {
        tokens.add(n);
      }
    }
    const cityNorm = normalize(facility.city.split("/")[0].split(",")[0]);
    if (
      cityNorm.length >= 5 &&
      ![
        "louis",
        "north",
        "south",
        "western",
        "central",
        "silesia",
        "ontario",
      ].includes(cityNorm)
    ) {
      tokens.add(cityNorm);
    }
    return {
      chain,
      facility,
      tokens: [...tokens].sort((a, b) => b.length - a.length),
    };
  }),
);

function supplyChainAnswer(input: string, query: string): Answer | undefined {
  const batteries = supplyChains[0];
  if (!batteries) return undefined;

  // Never intercept pure USGS mine-production refusal tests (e.g. "China synthetic graphite mine production")
  if (
    /\bsynthetic graphite\b/.test(query) &&
    /\b(mine|mined|mining)\b/.test(query)
  ) {
    return undefined;
  }
  // Never intercept pure Argonne kWh intensity comparisons or invalid-country battery intensity tests
  if (
    /\d\s*kwh\b/i.test(input) ||
    /\bnmc811\b|\bnmc 811\b/.test(query) ||
    (/\bhow much\b/.test(query) &&
      /\b(lfp|nmc)\b/.test(query) &&
      /\b(use|uses|in a|in an)\b/.test(query))
  ) {
    return undefined;
  }
  // Never intercept pure USGS/snapshot commodity, historical discovery, or material-use queries
  if (
    /\b(discovered|discovery|first mined|first found)\b/.test(query) ||
    /^(?:what is|what are|tell me about|explain|define)?\s*(?:germanium|silicon carbide|sic|gallium nitride|gan|lithium|nickel|cobalt|copper|rhenium|niobium|graphite)\b(?:\s+used for)?$/.test(
      query,
    ) ||
    /\bsmartphone\b/.test(query)
  ) {
    return undefined;
  }

  const targetChain = detectSupplyChain(query) ?? batteries;

  // 0W-A. Wave D — Hidden Champions (32 Accidental Monopolists & Single-Asset Singularities)
  const matchedChampions = HIDDEN_CHAMPIONS.filter((hc) => {
    const terms = [
      hc.company,
      ...hc.company.split(/[/()]/),
      hc.id.replace(/^hc-/, "").replaceAll("-", " "),
    ]
      .map((t) => normalize(t))
      .filter((t) => t.length >= 3);
    if (terms.some((tok) => tok.length >= 4 && has(query, tok))) return true;
    if (hc.id === "hc-toto" && /\btoto\b|\btoilet\b|\bbidet\b|\belectrostatic chuck\b/.test(query)) return true;
    if (hc.id === "hc-ajinomoto" && /\bajinomoto\b|\bmsg\b|\babf\b/.test(query)) return true;
    if (hc.id === "hc-coorstek" && /\bcoorstek\b|\bcoors\b|\bbeer\b/.test(query)) return true;
    if (hc.id === "hc-wlgore" && /\bgore\b|\bgore tex\b|\bgoretex\b/.test(query)) return true;
    if (hc.id === "hc-bekaert" && /\bbekaert\b|\bptl\b|\btitanium felt\b/.test(query)) return true;
    if (hc.id === "hc-kao" && /\bkao\b|\bslurry\b|\bcmp\b/.test(query)) return true;
    if (hc.id === "hc-nittobo" && /\bnittobo\b|\bt glass\b/.test(query)) return true;
    if (hc.id === "hc-lasertec" && /\blasertec\b|\bactinic\b/.test(query)) return true;
    if (hc.id === "hc-vat-group" && /\bvat group\b|\buhv valve\b|\bvacuum valve\b/.test(query)) return true;
    if (hc.id === "hc-disco" && /\bdisco\b|\bdicing saw\b/.test(query)) return true;
    if (hc.id === "hc-phillips66-humber" && /\bhumber\b|\bneedle coke\b|\bphillips 66\b/.test(query)) return true;
    if (hc.id === "hc-mega-presses" && /\binterforge\b|\b65k\b|\b65 000\b|\b75k\b|\b75 000\b|\bmega press\b|\bforging press\b/.test(query)) return true;
    if (hc.id === "hc-subsea-repeaters" && /\bsubcom\b|\basn\b|\bsubsea repeater\b/.test(query)) return true;
    if (hc.id === "hc-cable-ships" && /\bprysmian\b|\bnkt\b|\bnexans\b|\bcable ship\b|\bclv\b/.test(query)) return true;
    if (hc.id === "hc-gfl" && /\bgujarat fluorochemicals\b|\bgfl\b|\bex china pvdf\b/.test(query)) return true;
    if (hc.id === "hc-heg-graphite-india" && /\bheg\b|\bgraphite india\b|\buhp electrode\b/.test(query)) return true;
    if (hc.id === "hc-spruce-pine" && /\bspruce pine\b|\bsibelco\b|\bquartz corp\b|\bultra pure quartz\b/.test(query)) return true;
    if (hc.id === "hc-bluefors" && /\bbluefors\b|\bdilution refrigerator\b|\bdilution fridge\b/.test(query)) return true;
    return false;
  });
  if (
    matchedChampions.length > 0 &&
    !/\b(dual shock|compound shock|what happens if.*and)\b/.test(query)
  ) {
    const picks = matchedChampions.slice(0, 3);
    const text = picks
      .map(
        (hc) =>
          `${hc.company} (${hc.hqCity}, ${hc.country}; ${HIDDEN_CHAMPION_CATEGORY_LABELS[hc.category]}): Public identity: ${hc.publicIdentity} → Secret chokepoint: ${hc.secretChokepoint} (${hc.shareDisplay}). ${hc.whyIrreplaceable} [${STATUS_LABELS[hc.provenance.status]}, ${hc.provenance.date}].`,
      )
      .join(" ");
    return answer(
      text,
      [],
      citationsFromProvenances(picks.map((hc) => hc.provenance)),
    );
  }
  if (/\b(hidden champion|hidden champions|accidental monopolist|accidental monopolists)\b/.test(query)) {
    const sample = HIDDEN_CHAMPIONS.slice(0, 5);
    return answer(
      `Material Earth tracks ${HIDDEN_CHAMPIONS.length} primary-sourced Hidden Champions (accidental monopolists, single-asset physical singularities, micro-monopolies & ex-China challengers). Examples: ${sample.map((h) => `${h.company} (${h.publicIdentity} → ${h.secretChokepoint})`).join("; ")}.`,
      [],
      citationsFromProvenances(sample.map((h) => h.provenance)),
    );
  }

  // 0W-B. Wave D — Compound Dual-Shock Wargaming
  if (/\b(dual shock|compound shock|simultaneous shock|both.*shock|china.*qatar|china.*drc|taiwan.*asml|taiwan.*netherlands|japan.*china)\b/.test(query)) {
    const preset =
      (/\bdrc\b|\bcongo\b|\bcobalt\b/.test(query)
        ? DUAL_SHOCK_PRESETS.find((d) => d.id === "dual-china-drc")
        : /\bqatar\b|\bhelium\b/.test(query)
          ? DUAL_SHOCK_PRESETS.find((d) => d.id === "dual-china-qatar")
          : /\btaiwan\b|\basml\b|\bnetherlands\b/.test(query)
            ? DUAL_SHOCK_PRESETS.find((d) => d.id === "dual-taiwan-netherlands")
            : /\bjapan\b/.test(query)
              ? DUAL_SHOCK_PRESETS.find((d) => d.id === "dual-japan-china")
              : DUAL_SHOCK_PRESETS[0]) ?? DUAL_SHOCK_PRESETS[0];
    const res = runCompoundDualShock(preset.shockA, preset.shockB);
    if (res) {
      const topOv = res.overlappingStages
        .slice(0, 4)
        .map(
          (ov) =>
            `${ov.techShortLabel} S${ov.stageOrder} (${res.resultA.country}: ${ov.exposureA.shareDisplay}; ${res.resultB.country}: ${ov.exposureB.shareDisplay})`,
        )
        .join("; ");
      return answer(
        `Compound Dual-Shock — ${res.resultA.country} + ${res.resultB.country}: ${res.combinedAffectedTechIds.length} of ${supplyChains.length} technologies and ${res.combinedAffectedStages.length} stages exposed, with ${res.overlappingStages.length} directly overlapping stages and ${res.vanishedBackups.length} ex-country backup plant(s) vanishing because they sit inside the other disrupted hub (${res.survivingOperating.length} operating alternatives survive).${topOv ? ` Top overlapping stages: ${topOv}.` : ""}`,
        [],
        citationsFromProvenances(
          res.combinedAffectedStages.slice(0, 4).map((s) => s.provenance),
        ),
      );
    }
  }

  // 0W-C. Wave D — Host-Industry / Byproduct Cascades (Oil-Waste Sulfuric Acid, Nassar Companion Metals)
  if (
    /\b(sulfuric acid|h2so4|oil waste|byproduct cascade|companion metal|companionality|nassar|maslin|bayer liquor|host industry|zinc byproduct|copper byproduct|lng byproduct)\b/.test(
      query,
    )
  ) {
    const matchedHosts = BYPRODUCT_CASCADES.filter((bc) => {
      if (/\bsulfuric\b|\bh2so4\b|\boil\b|\bmaslin\b/.test(query) && bc.id === "host-oil-gas") return true;
      if (/\balumina\b|\bbayer\b|\bgallium\b/.test(query) && bc.id === "host-alumina") return true;
      if (/\bzinc\b|\bgermanium\b|\bindium\b/.test(query) && bc.id === "host-zinc") return true;
      if (/\bcopper\b|\bmolybdenum\b|\brhenium\b|\bcobalt\b/.test(query) && bc.id === "host-copper") return true;
      if (/\blng\b|\bhelium\b/.test(query) && bc.id === "host-lng") return true;
      return false;
    });
    const pick = matchedHosts[0] ?? BYPRODUCT_CASCADES[0];
    const trace = traceByproductCascade(pick.id, 25);
    if (trace) {
      const rippleStr = pick.ripples
        .map((r) => `${r.companionMaterial} (${r.companionalityDisplay}): ${r.mechanism}`)
        .join(" ");
      return answer(
        `Host-Industry Byproduct Cascade — ${pick.hostIndustry}: [Empirical fact] ${pick.hostShareSummary} ${rippleStr} ${trace.simulatedCompanionShortfallNote}`,
        [],
        citationsFromProvenances([pick.provenance]),
      );
    }
  }

  // 0W-D. Wave D — 6 Invisible Chokepoint Badges (PFAS, MOFCOM Process-IP, Natural Rubber Fungus, Isotope-Locked)
  if (
    /\b(pfas|3m exit|echa|fluorinert|novec|mofcom|recipe ip|process ip|leaf blight|fungus|natural rubber|aircraft tire|aircraft tires|hevea|isotope locked|tritium decay|helium 3|he 3|he3|silicon 28|si 28|si28|nuclear weapons decay|invisible chokepoint)\b/.test(
      query,
    )
  ) {
    const matchedBadges = INVISIBLE_BADGES.filter((b) => {
      if (/\bpfas\b|\b3m\b|\becha\b|\bfluorinert\b|\bnovec\b/.test(query) && b.id === "pfas-exposed") return true;
      if (/\bmofcom\b|\brecipe ip\b|\bprocess ip\b/.test(query) && b.id === "process-ip-restricted") return true;
      if (/\bfungus\b|\bleaf blight\b|\brubber\b|\btire\b|\bhevea\b/.test(query) && b.id === "biological-vulnerability") return true;
      if (/\bisotope\b|\btritium\b|\bhelium 3\b|\bhe 3\b|\bhe3\b|\bsilicon 28\b|\bsi 28\b|\bsi28\b|\bnuclear weapons\b/.test(query) && b.id === "isotope-locked") return true;
      return false;
    });
    const list = matchedBadges.length > 0 ? matchedBadges : [...INVISIBLE_BADGES];
    return answer(
      list
        .map(
          (b) =>
            `${b.label} — ${b.headline}: ${b.summary} [${STATUS_LABELS[b.provenance.status]}, ${b.provenance.date}].`,
        )
        .join(" "),
      [],
      citationsFromProvenances(list.map((b) => b.provenance)),
    );
  }

  // 0W-E. Wave D — Historical Dominoes (2011 Tohoku, 2020-2022 COVID Chip Crunch) & TTS Framework
  if (
    /\b(tohoku|carvalho|pichler|simchi levi|time to survive|tts|ttr|covid chip|40 days|5 days inventory|leontief cliff)\b/.test(
      query,
    )
  ) {
    const phases = TTS_FRAMEWORK.phases;
    return answer(
      `Historical Domino Evidence & Time-to-Survive (TTS) Framework: ${phases.map((p) => `${p.label} (${p.title}): ${p.mechanism} [${p.academicBasis}]`).join(" ")} Note: Interactive TTS outputs in Material Earth are explicitly badged SCENARIO SIMULATION.`,
      [],
      citationsFromProvenances(phases.map((p) => p.provenance)),
    );
  }

  // 0W-F. Wave D — AI Cross-Technology Resource Collisions
  if (
    /\b(cross tech|resource collision|ai.*collision|ai.*battery|ai.*turbine|ai.*grid|goes|transformer steel|large power transformer|lpt)\b/.test(
      query,
    ) &&
    /\b(collision|compete|competes|bottleneck|ai|grid|transformer|turbine|battery)\b/.test(
      query,
    )
  ) {
    return answer(
      `AI Data Center Cross-Technology Resource Collisions (${CROSS_TECH_COLLISIONS.length}): ${CROSS_TECH_COLLISIONS.map((c) => `${c.sharedResource} (${TECHNOLOGY_META_BY_ID[c.sourceTechId]?.shortLabel ?? c.sourceTechId} × ${TECHNOLOGY_META_BY_ID[c.targetTechId]?.shortLabel ?? c.targetTechId}): ${c.summary}`).join(" ")}`,
      [],
      citationsFromProvenances(CROSS_TECH_COLLISIONS.map((c) => c.provenance)),
    );
  }

  // 0A. Wave B+C — Maritime Chokepoints & Physical/Hazmat Logistics (Shipper & Material Handler)
  const asksMaritime =
    /\b(malacca|hormuz|bab el mandeb|bab-el-mandeb|suez|panama canal|taiwan strait|cape of good hope|maritime chokepoint|maritime chokepoints|maritime corridor|maritime corridors|shipping strait|shipping straits|sea lane|sea lanes)\b/.test(
      query,
    );
  if (asksMaritime) {
    const matchedStraits = MARITIME_CHOKEPOINTS.filter((cp) => {
      const hay = normalize(`${cp.id} ${cp.name} ${cp.shortName} ${cp.region}`);
      return (
        has(query, normalize(cp.shortName)) ||
        has(query, normalize(cp.name)) ||
        (cp.id === "bab-el-mandeb-suez" &&
          /\b(suez|red sea|bab el mandeb)\b/.test(query)) ||
        (cp.id === "strait-of-malacca" && /\bmalacca\b/.test(query)) ||
        (cp.id === "strait-of-hormuz" && /\bhormuz\b/.test(query)) ||
        (cp.id === "panama-canal" && /\bpanama\b/.test(query)) ||
        (cp.id === "taiwan-strait" && /\btaiwan strait\b/.test(query)) ||
        (cp.id === "cape-of-good-hope" && /\bcape of good hope\b/.test(query)) ||
        hay.includes(query)
      );
    });
    const list = matchedStraits.length > 0 ? matchedStraits : [...MARITIME_CHOKEPOINTS];
    const text =
      matchedStraits.length > 0
        ? list
            .map(
              (cp) =>
                `${cp.name} (${cp.region}; ${cp.linkedArcIds.length} linked atlas corridors): ${cp.metricDisplay} [${STATUS_LABELS[cp.provenance.status]}, ${cp.provenance.date}]. ${cp.corridorRole} Key commodities: ${cp.keyCommodities.join(", ")}.`,
            )
            .join(" ")
        : `Material Earth tracks ${list.length} strategic maritime chokepoints linked to cross-border corridors: ${list
            .map((cp) => `${cp.shortName} (${cp.metricDisplay}; ${cp.linkedArcIds.length} arcs)`)
            .join("; ")}.`;
    return answer(
      text,
      [],
      citationsFromProvenances(list.map((cp) => cp.provenance)),
    );
  }

  const asksHazmat =
    !/\b(alternative|alternatives|escape hatch|escape hatches|substitution|substitutions|redesign)\b/.test(
      query,
    ) &&
    /\b(hazmat|imdg|phmsa|49 cfr|hazard class|packing group|un\s*2680|un\s*1963|un\s*1838|un\s*1052|un\s*1295|un\s*2803|un\s*1423|un\s*3480|un\s*3077|un\s*2923|un\s*3288|un number|un numbers|iso tank|cryogenic helium|liquid helium|hydrolysis|hf gas|moisture reactivity|co2 uptake|air transport|air forbidden|shipped|shipping rule|transport rule|handling reality|physical form|black mass waste|2025 934|basel)\b/.test(
      query,
    );
  if (asksHazmat) {
    const matchedProfiles = PHYSICAL_HANDLING_PROFILES.filter((hp) => {
      const hay = normalize(
        `${hp.title} ${hp.unNumber} ${hp.physicalForm} ${hp.hazardClass} ${hp.handlingReality}`,
      );
      if (/\bun\s*2680\b|\blioh\b|\blithium hydroxide\b|\bspodumene\b/.test(query) && hp.id === "haz-lioh-spodumene") return true;
      if (/\bun\s*1963\b|\bliquid helium\b|\bcryogenic\b|\biso tank\b|\bhelium\b/.test(query) && hp.id === "haz-liquid-helium") return true;
      if (/\bun\s*1838\b|\bticl4\b|\btitanium tetrachloride\b/.test(query) && hp.id === "haz-ticl4-kroll") return true;
      if (/\bun\s*1052\b|\banhydrous hf\b|\bhydrogen fluoride\b|\bhydrofluoric\b/.test(query) && hp.id === "haz-anhydrous-hf") return true;
      if (/\bun\s*1295\b|\bsihcl3\b|\btrichlorosilane\b/.test(query) && hp.id === "haz-trichlorosilane") return true;
      if (/\bun\s*2803\b|\bgallium\b|\baluminum embrittlement\b/.test(query) && hp.id === "haz-gallium-metal") return true;
      if (/\bun\s*1423\b|\brubidium\b/.test(query) && hp.id === "haz-rubidium-metal") return true;
      if (/\blipf6\b|\bhydrolysis\b|\belectrolyte\b|\bun\s*2923\b|\bun\s*3288\b/.test(query) && hp.id === "haz-lipf6-electrolyte") return true;
      if (/\bblack mass\b|\b2025 934\b|\bun\s*3077\b|\bun\s*3480\b/.test(query) && hp.id === "haz-black-mass") return true;
      if (/\bbauxite\b|\balumina\b|\bmass ratio\b/.test(query) && hp.id === "haz-bauxite-alumina") return true;
      if (/\bniso4\b|\bcoso4\b|\bmhp\b|\bhydrate\b/.test(query) && hp.id === "haz-ni-co-intermediates") return true;
      return query.split(/\s+/).some((w) => w.length >= 6 && hay.includes(w));
    });
    const list =
      matchedProfiles.length > 0
        ? matchedProfiles.slice(0, 3)
        : PHYSICAL_HANDLING_PROFILES.slice(0, 4);
    const text = list
      .map(
        (hp) =>
          `${hp.title} (${hp.unNumber}; ${hp.hazardClass}; Air: ${hp.airTransportRule}): ${hp.physicalForm}. ${hp.handlingReality} Mass/logistics ratio: ${hp.massRatioNote} [${STATUS_LABELS[hp.provenance.status]}, ${hp.provenance.date}].`,
      )
      .join(" ");
    return answer(
      text,
      [],
      citationsFromProvenances(list.map((hp) => hp.provenance)),
    );
  }

  // 0B. Wave B+C — EU CRMA 65% Compliance Ceilings & US IRA/FEOC Benchmarks (CEO & Policy)
  const asksPolicy =
    /\b(crma|critical raw materials act|65%|65 percent|compliance ceiling|concentration ceiling|policy benchmark|policy benchmarks|feoc|30d|ira|public law 119 21|g7 rare earth|single country ceiling|2024 1252)\b/.test(
      query,
    );
  if (asksPolicy) {
    const summary = crmaBreachSummary(EU_CRMA_CEILING_PCT);
    const totalQuant =
      summary.breachingGlobalStages.length + summary.compliantGlobalStages.length;
    const topBreaches = summary.breachingGlobalStages
      .slice(0, 6)
      .map(
        (e) =>
          `${e.techShortLabel} S${e.stageOrder} (${e.topCountry} ${e.sharePct}% — ${e.subsegmentLabel})`,
      )
      .join("; ");
    const bmNotes = POLICY_BENCHMARKS.map(
      (b) => `${b.jurisdiction} ${b.shortLabel}: ${b.summary}`,
    ).join(" ");
    return answer(
      `EU CRMA (Regulation (EU) 2024/1252) 65% single third-country ceiling audit: ${summary.breachingGlobalStages.length} of ${totalQuant} quantified global supply-chain stages in Material Earth exceed 65% (${summary.compliantGlobalStages.length} ≤65%; ${summary.qualitativeOrTradeStages.length} qualitative or trade benchmarks). Tightest breaches: ${topBreaches}. Policy benchmarks: ${bmNotes}`,
      [],
      citationsFromProvenances([
        ...POLICY_BENCHMARKS.map((b) => b.provenance),
        ...summary.breachingGlobalStages.slice(0, 3).map((e) => e.provenance),
      ]),
    );
  }

  // 0C. Wave B+C — 2025 Actual vs. 2030F/2035F Announced Pipeline Horizon
  const asksHorizon =
    /\b(2030|2030f|2032|2032f|2035|2035f|announced pipeline|pipeline horizon|2025 vs 2030|actual vs 2030|future concentration)\b/.test(
      query,
    ) &&
    !/\b(mine production in 2020|in 2019|in 2020)\b/.test(query);
  if (asksHorizon) {
    const detectedTech = detectSupplyChain(query);
    const matches = detectedTech
      ? PIPELINE_HORIZON_ENTRIES.filter(
          (h) => h.technologyId === detectedTech.technologyId,
        )
      : PIPELINE_HORIZON_ENTRIES.filter((h) => h.projectedPct !== null).slice(
          0,
          6,
        );
    const picks = matches.length > 0 ? matches.slice(0, 5) : PIPELINE_HORIZON_ENTRIES.slice(0, 5);
    const text = picks
      .map(
        (h) =>
          `${h.segmentLabel} (${h.leaderCountry}): 2025 Actual ${h.actual2025Display} [${STATUS_LABELS[h.actualStatus]}] → ${h.horizonLabel} ${h.projectedDisplay} [${STATUS_LABELS[h.projectedStatus]}]. ${h.deltaNote}`,
      )
      .join(" ");
    return answer(
      `2025 Actual vs. Announced Pipeline Horizon: ${text}`,
      [],
      citationsFromProvenances(picks.map((h) => h.provenance)),
    );
  }

  // 0D. Wave B+C — Engineering Substitution & Redesign Escape Hatches (CTO & Systems Engineer)
  const asksSubstitution =
    /\b(escape hatch|escape hatches|substitution|substitutions|substitute|redesign|engineering alternative|engineering alternatives|alternatives? to|sodium ion|na ion|ferrite motor|eesm|externally excited|induction motor|grain boundary diffusion|gbd|gan on si|alkaline electroly|aem electroly|rebco|hts magnet|drycool|blueseal|sealed helium|chip scale atomic|csac|optical clock|rene n4|sic cmc|cfrp|al li|ebchr|chalcogenide|znse)\b/.test(
      query,
    );
  if (asksSubstitution) {
    const detectedTech = detectSupplyChain(query);
    const directMatched = ENGINEERING_SUBSTITUTIONS.filter((s) => {
      if (/\bsodium ion\b|\bna ion\b/.test(query) && s.id === "sub-bat-naion") return true;
      if (/\blfp\b/.test(query) && /\b(nmc|alternative|substitute|escape)\b/.test(query) && s.id === "sub-bat-lfp") return true;
      if (/\b(eesm|externally excited)\b/.test(query) && s.id === "sub-mot-eesm") return true;
      if (/\b(induction|ferrite|rare earth free)\b/.test(query) && s.id === "sub-mot-ferrite-im") return true;
      if (/\b(grain boundary|gbd|dysprosium|terbium)\b/.test(query) && s.id === "sub-mot-gbd") return true;
      if (/\b(ndfeb|traction motor|permanent magnet)\b/.test(query) && s.technologyId === "motors") return true;
      if (/\b(gan|sic|silicon carbide|gallium nitride)\b/.test(query) && s.technologyId === "semiconductors") return true;
      if (/\b(alkaline|aem|iridium|pem|electrolyser|electrolyzer)\b/.test(query) && s.technologyId === "hydrogen") return true;
      if (/\b(rebco|hts|drycool|blueseal|sealed helium|liquid helium|mri|nbti|nb3sn|superconducting)\b/.test(query) && s.technologyId === "magnets") return true;
      if (/\b(csac|optical clock|rubidium|rafs|atomic clock)\b/.test(query) && s.technologyId === "clocks") return true;
      if (/\b(rene n4|rhenium|sic cmc|turbine|superalloy)\b/.test(query) && s.technologyId === "turbines") return true;
      if (/\b(cfrp|al li|ebchr|titanium|aerospace)\b/.test(query) && s.technologyId === "aerospace") return true;
      if (/\b(chalcogenide|znse|germanium|optic)\b/.test(query) && s.technologyId === "optics") return true;
      return false;
    });
    const matched =
      directMatched.length > 0
        ? directMatched
        : ENGINEERING_SUBSTITUTIONS.filter((s) => {
            if (detectedTech && s.technologyId === detectedTech.technologyId) return true;
            const hay = normalize(
              `${s.baseline} ${s.alternative} ${s.chokepointBypassed} ${s.materialTradeOff} ${s.performanceTradeOff} ${s.keyMetricDisplay}`,
            );
            return query.split(/\s+/).some((w) => w.length >= 6 && hay.includes(w));
          });
    const picks =
      matched.length > 0
        ? matched.slice(0, 3)
        : ENGINEERING_SUBSTITUTIONS.slice(0, 4);
    const text = picks
      .map((s) => {
        const meta = TECHNOLOGY_META_BY_ID[s.technologyId];
        return `[${meta?.shortLabel ?? s.technologyId}] ${s.baseline} → ${s.alternative} (${MATURITY_LABELS[s.maturity]}; bypasses ${s.chokepointBypassed}): ${s.keyMetricDisplay}. Material trade-off: ${s.materialTradeOff} Performance: ${s.performanceTradeOff} [${STATUS_LABELS[s.provenance.status]}, ${s.provenance.date}].`;
      })
      .join(" ");
    return answer(
      `Primary-sourced engineering redesign escape hatches: ${text}`,
      [],
      citationsFromProvenances(picks.map((s) => s.provenance)),
    );
  }

  // 0E. Wave B+C — Head-to-Head Economy Duel (Compare 2 Economies across all 9 technologies)
  const asksDuelIntent =
    /\b(duel|head to head|economy duel|9 tech|nine tech|all 9|supply chain|value chain|stages|facilities|plants)\b/.test(
      query,
    ) && /\b(compare|vs|versus|duel|against|and)\b/.test(query);
  if (asksDuelIntent) {
    const duelAliasMap: ReadonlyArray<[string, string]> = [
      ["japan and south korea", "Japan & South Korea"],
      ["japan south korea", "Japan & South Korea"],
      ["eu 27", "European Union"],
      ["eu27", "European Union"],
      ...supplyCountryAliases,
    ];
    let rem = ` ${query} `;
    const found: string[] = [];
    for (const [alias, canonical] of duelAliasMap) {
      if (rem.includes(` ${alias} `) && !found.includes(canonical)) {
        found.push(canonical);
        rem = rem.replaceAll(` ${alias} `, " ");
      }
      if (found.length === 2) break;
    }
    if (found.length === 2) {
      const duel = compareTwoEconomies(found[0], found[1]);
      const topGaps = duel.sharpGapStages
        .slice(0, 4)
        .map(
          (g) =>
            `${g.techShortLabel} S${g.stageOrder} (${g.leader === "A" ? duel.countryA : duel.countryB} leads: ${g.metricA} vs. ${g.metricB})`,
        )
        .join("; ");
      return answer(
        `Economy Duel — ${duel.countryA} vs. ${duel.countryB} across all 9 technologies (54 stages): ${duel.countryA} has ${duel.silhouetteA.dominantStageCount} dominant / ${duel.silhouetteA.majorStageCount} major stages and ${duel.countsA.total} mapped plants (${duel.countsA.operating} operating, ${duel.countsA.pipeline} pipeline, ${duel.countsA.stalled} stalled); ${duel.countryB} has ${duel.silhouetteB.dominantStageCount} dominant / ${duel.silhouetteB.majorStageCount} major stages and ${duel.countsB.total} plants (${duel.countsB.operating} operating, ${duel.countsB.pipeline} pipeline, ${duel.countsB.stalled} stalled). Stage-by-stage depth edge: ${duel.countryA} ${duel.totalStagesALeads} – ${duel.totalStagesBLeads} ${duel.countryB} (${duel.totalTiedStages} tied; ${duel.sharpGapStages.length} sharp depth gaps).${topGaps ? ` Widest gaps: ${topGaps}.` : ""}`,
        [],
        citationsFromProvenances(
          [...duel.facilitiesA.slice(0, 2), ...duel.facilitiesB.slice(0, 2)].map(
            (f) => f.capacity.provenance,
          ),
        ),
      );
    }
  }

  // 0. World Atlas cross-technology stress-test, chokepoint leaderboard & stalled-plant queries
  if (
    /\b(stalled|paused|care and maintenance|idled|halted|delayed)\b/.test(
      query,
    ) &&
    /\b(plant|plants|facility|facilities|project|projects|mine|mines|refinery|refineries|electrolyser|electrolyzer|battery|clean tech|supply chain)\b/.test(
      query,
    )
  ) {
    const stalled = allAtlasFacilities().filter((fac) =>
      isStalledFacility(fac.facilityState),
    );
    const summary = stalled
      .map(
        (fac) =>
          `${fac.company} — ${fac.name} (${fac.city}, ${fac.country}; ${fac.techShortLabel}; ${FACILITY_STATE_LABELS[fac.facilityState]}): ${fac.capacity.display} [${STATUS_LABELS[fac.capacity.provenance.status]}, ${fac.capacity.provenance.date}]`,
      )
      .join(" · ");
    return answer(
      `Documented care-and-maintenance or paused facilities across all ${supplyChains.length} Material Earth technologies (${stalled.length}): ${summary}.`,
      [],
      citationsFromProvenances(stalled.map((f) => f.capacity.provenance)),
    );
  }

  if (
    /\b(biggest|top|highest|most concentrated|tightest|worst)\b/.test(query) &&
    /\b(chokepoint|chokepoints|bottleneck|bottlenecks|monopoly|monopolies|concentrated|concentration|supply chain)\b/.test(
      query,
    )
  ) {
    const top = concentrationLeaderboard()
      .filter((e) => e.basis === "global-share" && e.sharePct !== null)
      .slice(0, 6);
    const items = top
      .map(
        (e) =>
          `${e.techShortLabel} S${e.stageOrder} (${e.stageShortName}): ${e.topCountry} ${e.sharePct}% — ${e.subsegmentLabel} [${STATUS_LABELS[e.provenance.status]}, ${e.provenance.date}]`,
      )
      .join("; ");
    return answer(
      `Tightest verified single-country global supply-chain concentrations across all ${supplyChains.length * 6} stages (plus ASML Netherlands 100% EUV scanners): ${items}.`,
      [],
      citationsFromProvenances(top.map((e) => e.provenance)),
    );
  }

  const asksShock =
    /\b(stress test|disruption|disrupted|stops? exporting|export ban|export control|export controls|embargo|cut off|cuts off|outage|shock|what happens if)\b/.test(
      query,
    );
  const shockCountry =
    matchSupplyCountry(query) ?? (has(query, "qatar") ? "Qatar" : undefined);
  if (asksShock && shockCountry) {
    const matchingPreset = STRESS_TEST_PRESETS.find(
      (p) => p.country === shockCountry,
    );
    const result = runStressTest(matchingPreset?.id ?? shockCountry);
    const topExposed = result.affectedStages
      .slice(0, 5)
      .map(
        (s) =>
          `${s.techShortLabel} S${s.stageOrder} (${s.stageShortName}: ${s.shareDisplay}, ${s.provenance.date})`,
      )
      .join("; ");
    return answer(
      `Stress-test exposure for ${result.country} across all ${supplyChains.length} Material Earth technologies: ${result.affectedTechIds.length} technologies and ${result.affectedStages.length} stages exposed. Highest verified exposures: ${topExposed}. Mapped plants: ${result.inCountryFacilities.length} inside ${result.country}, ${result.exCountryAlternatives.operating.length} operating ex-${result.country} alternatives, ${result.exCountryAlternatives.pipeline.length} ramping/planned, and ${result.exCountryAlternatives.stalled.length} stalled/paused.`,
      [],
      citationsFromProvenances(
        result.affectedStages.slice(0, 5).map((s) => s.provenance),
      ),
    );
  }

  // 1. Country value-chain depth queries across ALL 12 technologies
  const asksDepth =
    /\b(how far|value chain|processing chain|which stages|what stages|supply chain depth|stages does|stage depth|supply chain)\b/.test(
      query,
    ) &&
    /\b(battery|batteries|lfp|nmc|ev|motor|motors|rare earth|semiconductor|semiconductors|chip|turbine|turbines|aerospace|titanium|optic|optics|fiber|fibre|hydrogen|pem|magnet|magnets|superconducting|clock|clocks|atomic|ai|datacenter|data center|grid|robot|robotics|humanoid|quantum|cryogenic|stages|processing|chain|go|goes|reach|reaches)\b/.test(
      query,
    );
  const depthCountry = matchSupplyCountry(query);
  if (asksDepth && depthCountry) {
    const profile = targetChain.countryDepth.find(
      (item) => item.country === depthCountry,
    );
    if (profile) {
      const activeStages = profile.stages
        .filter((cell) => cell.level !== "absent")
        .map(
          (cell) =>
            `Stage ${stageById(targetChain, cell.stageId).order} (${stageById(targetChain, cell.stageId).shortName}): ${cell.metric.display} [${STATUS_LABELS[cell.metric.provenance.status]}, ${cell.metric.provenance.date}]`,
        )
        .join("; ");
      return answer(
        `${profile.country} reaches ${profile.furthestStageLabel} in the 6-stage ${targetChain.technologyId} supply chain. ${profile.summary} Stage evidence: ${activeStages}.`,
        [],
        citationsFromProvenances(
          profile.stages
            .filter((cell) => cell.level !== "absent")
            .map((cell) => cell.metric.provenance)
            .slice(0, 4),
        ),
      );
    }
  }
  if (
    /\b(how far|value chain depth|processing chain)\b/.test(query) &&
    /\b(countries|country|battery|batteries|motor|semiconductor|hydrogen|aerospace|turbine|magnet|optic|clock|stages)\b/.test(
      query,
    )
  ) {
    const ladder = targetChain.countryDepth
      .map((p) => `${p.country}: ${p.furthestStageLabel}`)
      .join(" · ");
    return answer(
      `Country value-chain depth across the 6 ${targetChain.technologyId} stages: ${ladder}.`,
      [],
      citationsFromProvenances([
        targetChain.stages[0].bottleneckMetric.provenance,
        targetChain.stages[1].bottleneckMetric.provenance,
        targetChain.stages[2].bottleneckMetric.provenance,
        targetChain.stages[5].bottleneckMetric.provenance,
      ]),
    );
  }

  // 2. Named company / plant lookups across ALL 149 facilities in all 9 technologies
  const plantContext =
    /\b(plant|plants|facility|facilities|refinery|refineries|gigafactory|gigafactories|factory|factories|fab|fabs|mine|company|companies|where|status|capacity|operating|paused|makes|produce|produces|battery|batteries|recycling|separator|electrolyte|cathode|anode|lithium|nickel|cobalt|graphite|magnet|motor|semiconductor|euv|wafer|turbine|blade|titanium|sponge|germanium|fiber|fibre|hydrogen|electrolyser|electrolyzer|superconducting|mri|iter|cern|clock|atomic|rubidium)\b/.test(
      query,
    );
  const genericTokens = new Set([
    "tesla",
    "vale",
    "rio tinto",
    "basf",
    "intel",
    "boeing",
    "airbus",
    "corning",
    "coherent",
    "safran",
    "siemens",
    "philips",
    "ge",
    "ati",
    "rtx",
    "cummins",
    "microsoft",
    "apple",
    "china",
    "japan",
    "france",
    "germany",
    "canada",
    "brazil",
    "united states",
    "united kingdom",
  ]);
  const matchedFacilities = facilityTokens.filter(({ chain: facChain, facility, tokens }) => {
    if (
      detectSupplyChain(query) &&
      detectSupplyChain(query)!.technologyId !== facChain.technologyId &&
      !tokens.some((tok) => tok.length >= 6 && !genericTokens.has(tok) && has(query, tok))
    ) {
      return false;
    }
    return tokens.some((tok) => {
      if (!has(query, tok)) return false;
      if (genericTokens.has(tok)) return plantContext;
      if (tok === normalize(facility.country)) return false;
      if (tok.length < 5 && !plantContext) return false;
      return true;
    });
  });
  if (
    matchedFacilities.length > 0 &&
    !/\b(mine production|reserves|resources)\b/.test(query)
  ) {
    const picks = matchedFacilities.slice(0, 3);
    const text = picks
      .map(({ chain: c, facility }) => formatFacilityLine(c, facility))
      .join(" ");
    return answer(
      text,
      [],
      citationsFromProvenances(
        picks.map(({ facility }) => facility.capacity.provenance),
      ),
    );
  }

  // 3. Stage 2 exact chemical & metallurgical refining pathways across ALL 9 technologies
  const allPathwayMatchers: Array<[RegExp, string, string]> = [
    // Batteries
    [/\b(li2co3|lioh|lithium carbonate|lithium hydroxide|spodumene|brine refining|battery lithium refining|lithium refining|lithium chemical)\b/, "batteries", "li-spodumene-brine"],
    [/\b(niso4|nickel sulfate|nickel sulphate|mhp|hpal|battery nickel refining|battery grade nickel)\b/, "batteries", "ni-niso4"],
    [/\b(coso4|cobalt sulfate|cobalt sulphate|battery cobalt refining|cobalt refining|cobalt chemical)\b/, "batteries", "co-coso4"],
    [/\b(fepo4|iron phosphate|purified phosphoric acid|phosphoric acid|ppa|feso4)\b/, "batteries", "fe-p-fepo4"],
    [/\b(mnso4|manganese sulfate|manganese sulphate|hpmsm)\b/, "batteries", "mn-mnso4"],
    [/\b(spherical graphite|cspg|battery grade graphite|battery graphite|anode graphite refining|graphite refining)\b/, "batteries", "gr-spherical"],
    // Motors
    [/\b(ndpr|nd2o3|rare earth separation|rare earth refining|magnet rare earth)\b/, "motors", "ndpr-oxide-metal"],
    [/\b(dysprosium|terbium|dy2o3|tb4o7|hree|heavy rare earth)\b/, "motors", "hree-dy-tb"],
    [/\b(electrical steel|noes|silicon steel)\b/, "motors", "fe-si-noes"],
    // Semiconductors
    [/\b(polysilicon|trichlorosilane|electronic grade silicon)\b/, "semiconductors", ""],
    [/\b(refined gallium|gallium refining|bayer liquor|tmga)\b/, "semiconductors", ""],
    // Turbines
    [/\b(ammonium perrhenate|nh4reo4|rhenium refining|rhenium pellets)\b/, "turbines", ""],
    [/\b(hafnium separation|hafnium refining)\b/, "turbines", ""],
    // Aerospace
    [/\b(kroll|titanium sponge|ticl4|ti sponge)\b/, "aerospace", ""],
    [/\b(vanadium master alloy|v al|v2o5)\b/, "aerospace", ""],
    // Optics
    [/\b(geo2|gecl4|germanium refining|zone refined germanium|znse|chalcogenide)\b/, "optics", ""],
    // Hydrogen
    [/\b(iridium catalyst|iro2|pgm refining|pfsa|nafion|ionomer)\b/, "hydrogen", ""],
    // Magnets
    [/\b(high rrr|nb2o5|niobium refining|nb ti rod|nb3sn)\b/, "magnets", ""],
    // Clocks
    [/\b(rb 87|rb87|rubidium refining|rubidium isotope)\b/, "clocks", ""],
  ];
  const matchedPathways: Array<{ pw: NonNullable<TechnologySupplyChain["stages"][number]["chemicalPathways"]>[number] }> = [];
  const seenPwIds = new Set<string>();
  for (const [pattern, techId, pathwayId] of allPathwayMatchers) {
    if (!pattern.test(query)) continue;
    const ch = supplyChains.find((c) => c.technologyId === techId);
    const st2 = ch?.stages[1];
    const pws = st2?.chemicalPathways ?? [];
    const found = pathwayId
      ? pws.find((p) => p.id === pathwayId)
      : pws.find((p) =>
          pattern.test(
            normalize(`${p.id} ${p.name} ${p.formula} ${p.feedstock} ${p.refinedForm}`),
          ),
        ) ?? pws[0];
    if (found && !seenPwIds.has(`${techId}:${found.id}`)) {
      seenPwIds.add(`${techId}:${found.id}`);
      matchedPathways.push({ pw: found });
    }
  }
  if (matchedPathways.length > 0) {
    const provs: Provenance[] = [];
    const parts = matchedPathways.slice(0, 3).map(({ pw }) => {
      provs.push(
        pw.leaderMetric.provenance,
        ...pw.countryShares.map((s) => s.provenance),
      );
      const shares = pw.countryShares
        .filter((s) => s.sharePct !== null)
        .map(
          (s) =>
            `${s.country}: ${s.sharePct}%${s.volume ? ` (${number(s.volume.value)} ${s.volume.unit})` : ""} [${STATUS_LABELS[s.provenance.status]}, ${s.provenance.date}]`,
        )
        .join("; ");
      return `${pw.name} (${pw.formula}) · Route: ${pw.feedstock}${pw.intermediate ? ` → ${pw.intermediate}` : ""} → ${pw.refinedForm}. ${pw.leaderMetric.display} (${pw.leaderMetric.provenance.date}, ${STATUS_LABELS[pw.leaderMetric.provenance.status]}; scope: ${pw.leaderMetric.provenance.scope}).${shares ? ` Country shares: ${shares}.` : ""}`;
    });
    return answer(parts.join(" "), [], citationsFromProvenances(provs));
  }

  // 4. Midstream/downstream/recycling stage queries across ALL 9 technologies
  const stageMatchers: Array<[RegExp, string, string, string?]> = [
    // Batteries
    [/\b(chemical refining|battery refining|battery chemical refining|stage 2 refining)\b/, "batteries", "chemical-refining", undefined],
    [/\b(pcam|cathode precursor|precursors?)\b/, "batteries", "precursor-cam-aam", "pcam-capacity"],
    [/\b(lfp cam|lfp cathode)\b/, "batteries", "precursor-cam-aam", "lfp-cam"],
    [/\b(nmc cam|nmc cathode|nickel based cathode)\b/, "batteries", "precursor-cam-aam", "nmc-cam"],
    [/\b(aam|anode active material|battery anode share|anode share)\b/, "batteries", "precursor-cam-aam", "aam-capacity"],
    [/\b(cathode active material|cam share|cam capacity)\b/, "batteries", "precursor-cam-aam", undefined],
    [/\b(separator|separators|membrane|membranes)\b/, "batteries", "separators-electrolytes", "separators"],
    [/\b(electrolyte|electrolytes|lipf6)\b/, "batteries", "separators-electrolytes", "electrolytes"],
    [/\b(gigafactory|gigafactories|cell manufacturing|cell capacity|battery cells|battery cell)\b/, "batteries", "cell-gigafactories", "all-cells-capacity"],
    [/\b(pre treatment|pretreatment|shredding)\b/, "batteries", "recycling", "recycling-pretreatment"],
    [/\b(battery recycling|black mass|material recovery|spent batteries|hydrometallurgical)\b/, "batteries", "recycling", "recycling-recovery"],
    // Motors
    [/\b(ndfeb magnets?|sintered magnets?|permanent magnets?|rare earth magnets?)\b/, "motors", "magnet-wire-alloys", undefined],
    [/\b(magnet recycling)\b/, "motors", "recycling", undefined],
    // Semiconductors
    [/\b(euv|lithography|leading edge logic|advanced logic|foundry share|fab share)\b/, "semiconductors", "lithography-fabs", undefined],
    [/\b(osat|advanced packaging|atp share|chip packaging)\b/, "semiconductors", "osat-packaging", undefined],
    [/\b(silicon wafers?|sic wafers?|gan wafers?|epitaxy)\b/, "semiconductors", "wafers-epitaxy", undefined],
    // Turbines
    [/\b(single crystal|sx blades?|turbine blades?|investment casting)\b/, "turbines", "sx-blade-casting", undefined],
    [/\b(superalloy revert|rhenium recycling)\b/, "turbines", "recycling", undefined],
    // Aerospace
    [/\b(airframes?|jetliner deliveries|commercial aircraft|boeing 787|airbus a350)\b/, "aerospace", "airframe-assembly", undefined],
    [/\b(titanium recycling|titanium revert|buy to fly)\b/, "aerospace", "recycling", undefined],
    // Optics
    [/\b(subsea cables?|submarine cables?|optical fibre cables?|optical fiber cables?|fiber drawing|fibre drawing)\b/, "optics", "fiber-lenses", undefined],
    [/\b(germanium recycling|germanium scrap)\b/, "optics", "recycling", undefined],
    // Hydrogen
    [/\b(electrolysers?|electrolyzers?|pem stacks?|green hydrogen capacity)\b/, "hydrogen", "stack-manufacturing", undefined],
    [/\b(iridium recycling|pgm recycling|catalyst recovery)\b/, "hydrogen", "recycling", undefined],
    // Magnets
    [/\b(superconducting wires?|superconducting strands?|nbti wire|nb3sn strand)\b/, "magnets", "strand-wire", undefined],
    [/\b(mri magnets?|iter magnets?|cern magnets?|cryomagnets?|helium vulnerability)\b/, "magnets", "cryomagnet-systems", undefined],
    // Clocks
    [/\b(rafs|csac|rubidium clocks?|atomic clocks?|galileo clocks?|vapor cells?)\b/, "clocks", "clock-assembly", undefined],
    // AI Data Centers & Grid Power (#10)
    [/\b(ai data centers?|hyperscale|grid power|power transformers?|heavy duty gas turbines?|haleu|bess)\b/, "ai-datacenters", "cell-gigafactories", undefined],
    // Humanoid & Precision Robotics (#11)
    [/\b(humanoid|robotics|harmonic drive|nabtesco|strain wave|rv reducers?|linear guides?|peek composites?)\b/, "robotics", "separators-electrolytes", undefined],
    // Quantum Computing & Cryogenics (#12)
    [/\b(quantum computing|quantum computers?|cryogenics?|dilution refrigerators?|deuterium passivation)\b/, "quantum", "separators-electrolytes", undefined],
  ];
  const matchedStages: Array<{ techId: string; stageId: string; subId?: string }> = [];
  const seenStageSubs = new Set<string>();
  for (const [pattern, techId, stageId, preferredSubId] of stageMatchers) {
    if (!pattern.test(query)) continue;
    const key = `${techId}:${stageId}:${preferredSubId ?? "default"}`;
    if (seenStageSubs.has(key)) continue;
    seenStageSubs.add(key);
    matchedStages.push({ techId, stageId, subId: preferredSubId });
  }
  if (matchedStages.length > 0) {
    const provs: Provenance[] = [];
    const parts = matchedStages.slice(0, 3).map(({ techId, stageId, subId }) => {
      const ch = supplyChains.find((c) => c.technologyId === techId) ?? batteries;
      const stage = stageById(ch, stageId);
      const sub =
        (subId
          ? stage.subsegments.find((s) => s.id === subId)
          : stage.subsegments[0]) ?? stage.subsegments[0];
      const shares = sub.countryShares
        .filter((s) => s.sharePct !== null)
        .map(
          (s) =>
            `${s.country}: ${s.sharePct}%${s.volume ? ` (${number(s.volume.value)} ${s.volume.unit})` : ""} [${STATUS_LABELS[s.provenance.status]}, ${s.provenance.date}]`,
        )
        .join("; ");
      const totalPart = sub.globalTotal
        ? ` Global total: ${sub.globalTotal.display} (${sub.globalTotal.provenance.date}, ${STATUS_LABELS[sub.globalTotal.provenance.status]}).`
        : "";
      provs.push(
        stage.bottleneckMetric.provenance,
        ...(sub.globalTotal ? [sub.globalTotal.provenance] : []),
        ...sub.countryShares.map((s) => s.provenance),
      );
      return `${ch.title} · ${stage.name} — ${sub.label}.${totalPart} Concentration: ${stage.bottleneckMetric.display}.${shares ? ` Shares: ${shares}.` : ""} Scope: ${sub.unitNote}.`;
    });
    return answer(parts.join(" "), [], citationsFromProvenances(provs));
  }

  // 5. LFP vs NMC market share & cross-stage China exposure comparison
  if (
    /\b(lfp|nmc)\b/.test(query) &&
    /\b(market share|dominate|dominates|china|vulnerability|exposure|supply chain|concentration)\b/.test(
      query,
    )
  ) {
    const nmc = batteries.variants.find((v) => v.id === "nmc")!;
    const lfp = batteries.variants.find((v) => v.id === "lfp")!;
    return answer(
      `LFP vs NMC global supply-chain concentration: LFP reached ${lfp.marketShare.display} (${lfp.marketShare.provenance.date}, ${STATUS_LABELS[lfp.marketShare.provenance.status]}) with ${lfp.concentrationMetric.display} (${lfp.concentrationMetric.provenance.date}, Cheng et al. 2024) and 98% of LFP CAM in China (IEA 2026). NMC represents ${nmc.marketShare.display} with ${nmc.concentrationMetric.display} (${nmc.concentrationMetric.provenance.date}, Cheng et al. 2024) and ~67% China / ~30% South Korea / ~5% Japan in NMC CAM.`,
      [],
      citationsFromProvenances([
        lfp.marketShare.provenance,
        lfp.concentrationMetric.provenance,
        stageById(batteries, "precursor-cam-aam").bottleneckMetric.provenance,
      ]),
    );
  }

  return undefined;
}

export function answerQuestion(
  input: string,
  referenceCapacity = 75,
  context?: CountryContext,
): Answer {
  const normalized = normalize(input);
  const uppercaseUS = /\bUS\b/.test(input);
  const historical = historicalSiteAnswer(normalized, uppercaseUS);
  if (historical && !historical.text.startsWith("The historical record covers"))
    return historical;
  const query = uppercaseUS
    ? normalize(input.replace(/\bUS\b/g, "United States"))
    : normalized;
  const allowTechnicalTerms =
    /\b(imdg|phmsa|49 cfr|hazmat|un\s*\d{4}|hydrolysis|2030f|2030 pipeline|2035f|announced pipeline|escape hatch|crma)\b/.test(
      query,
    );
  if (!query || (!allowTechnicalTerms && unsupported.test(query)))
    return historical ?? answer(noAnswer);
  const supplyChainHit = supplyChainAnswer(input, query);
  if (supplyChainHit) return supplyChainHit;
  if (historical) return historical;
  const lookup = query.replace(
    /^(?:(?:what (?:is|are)|tell me about|find|search for|define|explain|where is) )?(?:an? |the )?/,
    "",
  );
  const materials = lookupTerms(query, materialTerms);
  const materialIds = materials.matches;
  if (!materialIds.length && /^[A-Z][a-zA-Z0-9]{0,3}$/.test(input.trim())) {
    materialIds.push(
      ...data.materials
        .filter((m) => m.symbol.toLowerCase() === query)
        .map((m) => m.id),
    );
  }
  const countryLookup = lookupTerms(materials.remaining, countryTerms);
  const countries = countryLookup.matches;
  const followup = query.match(/^(?:and|what about|how about) (?:the )?(.+)$/);
  if (context && followup) {
    const match = lookupTerms(followup[1], countryTerms);
    if (match.matches.length === 1 && !match.remaining)
      return countryAnswer(
        materialById[context.material],
        context.measure,
        match.matches[0],
      );
  }
  const years = query.match(/\b(?:19|20)\d{2}\b/g) ?? [];
  const reserve = /\breserves?\b/.test(query);
  const refining =
    /\b(refine|refined|refines|refining|refinery|refineries)\b/.test(query);
  const resource = /\b(resources?|undiscovered|identified)\b/.test(query);
  const production =
    /\b(mine|mines|mined|mining|extract|extraction)\b/.test(query) ||
    (!refining &&
      /\b(output|production|produce|produces|produced|producer)\b/.test(query));
  const quantitative = reserve || refining || resource || production;
  const study = query.match(studyPattern);
  const hasCapacity = /\d\s*kwh\b/i.test(input);
  const batteryStudyQuery =
    Boolean(study) ||
    (hasCapacity && /\b(battery|batteries|cell|pack|ev)\b/.test(query));

  if (batteryStudyQuery) {
    if (quantitative || countries.length)
      return answer(
        "Ask for either a modeled battery material at one capacity or a dated commodity total for one country.",
      );
    const compared = normalize(
      input.replaceAll(capacityPattern, "kWh"),
    ).replaceAll(studyPattern, " ");
    const studyMaterials = lookupTerms(
      compared.replace(/\s+/g, " ").trim(),
      materialTerms,
    );
    if (hasUnsupportedWords(studyMaterials.remaining, studyWords))
      return answer(noAnswer);
    if (
      years.some(
        (year) =>
          ![batteryModel.referencePeriod.slice(0, 4), "2024"].includes(year),
      )
    )
      return answer(
        "The reference comparison uses BatPaC values accessed in 2023 and published in Argonne’s 2024 report.",
      );
    return batteryAnswer(input, studyMaterials.matches, referenceCapacity);
  }

  if (materialIds.length > 1)
    return answer(
      `I found ${materialIds.map((id) => materialById[id].name).join(", ")}. Ask about one material at a time.`,
    );
  const material = materialById[materialIds[0]];
  const measures: Measure[] = [];
  if (production) measures.push("production");
  if (reserve) measures.push("reserves");
  if (refining) measures.push("refining");
  const explicitCompare = /\b(compare|versus|vs)\b/.test(query);

  if (quantitative) {
    if (
      explicitCompare &&
      countries.length === 2 &&
      material &&
      measures.length === 1 &&
      !resource
    ) {
      if (
        /\b(synthetic graphite|battery grade|lithium carbonate|lce)\b/.test(
          query,
        )
      )
        return answer(
          "The reviewed country tables have no figures for that material form. Try contained lithium or natural graphite.",
        );
      if (hasUnsupportedWords(countryLookup.remaining, commodityCompareWords))
        return answer(
          "I can compare dated country totals for one material and measure. Try Compare Australia and Chile lithium mine production.",
        );
      return compareCountriesAnswer(
        material,
        measures[0],
        [countries[0], countries[1]],
        years,
      );
    }
    if (
      countries.length > 1 ||
      /\b(compare|versus|vs|between|besides|except)\b/.test(query)
    )
      return answer("Choose one country or ask for the world total.");
    if (!material)
      return answer(
        "Which material should I look up? Try lithium, copper or natural graphite.",
      );
    if (measures.length + Number(resource) > 1)
      return answer(
        "Choose one measure. I can look up mine production, reserves, refinery output or resource assessments.",
      );
    const country = countries[0];
    if (country && /\b(and|or)\b/.test(query) && !resource)
      return answer(
        "Ask for one country and measure at a time, such as Australia lithium mine production.",
      );
    if (
      /\b(synthetic graphite|battery grade|lithium carbonate|lce)\b/.test(query)
    )
      return answer(
        "The reviewed country tables have no figures for that material form. Try contained lithium or natural graphite.",
      );
    const ranked = /\b(most|largest|leading|top)\b/.test(query);
    if (hasUnsupportedWords(countryLookup.remaining, commodityWords))
      return answer(
        !country && !ranked
          ? "Which country or world total should I use? Ask for one material, measure and location."
          : "I can look up dated country totals for one material and measure. Try Australia lithium mine production or world lithium reserves.",
      );
    if (ranked && country && country !== "World total")
      return answer(
        "Ask for the largest row in the reviewed world table or for one country’s figure.",
      );
    if (resource) {
      const category = has(query, "undiscovered")
        ? "undiscovered"
        : has(query, "identified")
          ? "identified"
          : null;
      const available = data.resourceAssessments.filter(
        (row) =>
          row.material === material.id &&
          (!category || row.category === category),
      );
      if (!country && available.length)
        return answer(
          "Which country or world total for the resource assessment?",
        );
      const matches = available.filter((row) => row.country === country);
      const requested = matches.filter((row) =>
        years.every((year) => year === String(row.year)),
      );
      if (matches.length && !requested.length)
        return answer(
          `The reviewed assessment period is ${[...new Set(matches.map((row) => row.period))].join(" or ")}. No matching assessment is available for the requested year.`,
          matches.map((row) => row.source),
        );
      if (!requested.length)
        return answer(
          `No reviewed resource assessment is available for ${material.name.toLowerCase()}${country ? ` in ${country}` : ""}.`,
        );
      return answer(
        `${country} · ${material.name}. ${requested.map((row) => `${row.category === "identified" ? "Identified resources" : "Estimated undiscovered resources"} (${row.period}) · ${row.value === null ? "Unavailable" : `${number(row.value)} ${row.unit}`} · ${row.basis}.`).join(" ")}`,
        requested.map((row) => row.source),
      );
    }
    return countryAnswer(material, measures[0], country, years, ranked);
  }

  if (
    !years.length &&
    explicitCompare &&
    countries.length === 2 &&
    material &&
    !hasUnsupportedWords(countryLookup.remaining, commodityCompareWords)
  )
    return answer(
      `Which measure for ${material.name.toLowerCase()} in ${countries[0]} and ${countries[1]}? Try mine production, reserves or refinery output.`,
    );
  if (years.length || countries.length > 1) return answer(noAnswer);
  if (countries.length) {
    const country = countries[0];
    if (material)
      return answer(
        `Which measure for ${material.name.toLowerCase()} in ${country}? Try mine production, reserves, refinery output or resources.`,
      );
    if (countryTerms.some(([label, id]) => label === lookup && id === country))
      return answer(
        `Ask for one material and measure in ${country}, such as lithium mine production or graphite reserves.`,
      );
    return answer(noAnswer);
  }
  const variants = variantEntries.filter(({ tech, variant }) =>
    [tech.name, variant.name, variant.label].some(
      (name) => lookup === normalize(name),
    ),
  );
  if (variants.length && !material) {
    const matches = variants.slice(0, 2);
    return answer(
      matches
        .map(({ variant }) => `${variant.name}. ${variant.description}`)
        .join(" "),
      matches.flatMap(({ variant }) => variant.sources),
    );
  }
  if (
    material &&
    (materialTerms.some(
      ([term, id]) => id === material.id && term === lookup,
    ) ||
      /^[A-Z][a-zA-Z0-9]{0,3}$/.test(input.trim()) ||
      ((/\b(used|uses|use)\b/.test(query) || /^what does .+ do$/.test(query)) &&
        !hasUnsupportedWords(materials.remaining, useWords)))
  ) {
    const examples = variantEntries
      .flatMap(({ variant }) =>
        variant.components.flatMap((component) =>
          component.materials
            .filter((item) => item.material === material.id)
            .map((item) => ({
              name: `${variant.name} (${component.name})`,
              sources: item.sources,
            })),
        ),
      )
      .slice(0, 2);
    const names = examples.map((entry) => entry.name).join(" and ");
    return answer(
      `${material.summary}${names ? ` Catalogue examples include ${names}.` : ""}`,
      [...material.sources, ...examples.flatMap((entry) => entry.sources)],
    );
  }
  return answer(noAnswer);
}
