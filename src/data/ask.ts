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
  "I couldn’t find a reviewed answer in Material Earth. Try a material, technology or site name, or ask for one material, country and measure.";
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

export function answerQuestion(
  input: string,
  referenceCapacity = 75,
  context?: CountryContext,
): Answer {
  const normalized = normalize(input);
  const uppercaseUS = /\bUS\b/.test(input);
  const historical = historicalSiteAnswer(normalized, uppercaseUS);
  if (historical) return historical;
  const query = uppercaseUS
    ? normalize(input.replace(/\bUS\b/g, "United States"))
    : normalized;
  if (!query || unsupported.test(query)) return answer(noAnswer);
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
