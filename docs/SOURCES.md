# Sources, provenance and known coverage gaps

The commodity and relationship snapshot was retrieved **2026-09-06 UTC**. Local revision **2026-11-24.1** restores the natural graphite reserves footnote and gives rhenium reserves their own material basis. Both corrections use the original USGS PDF. All 33 source entries below are available in the app. Individual relationships and quantitative rows reference their supporting source IDs.

## Quantitative and geographic coverage

| Material | Mine output and reserves | Original unit and basis | Refining |
|---|---|---|---|
| Lithium | MCS 2026 PDF p. 123 | t contained Li, not lithium-carbonate equivalent | Unavailable |
| Nickel | p. 137 | t contained Ni | Unavailable |
| Cobalt | p. 75 | t contained Co | Unavailable |
| Copper | p. 77 | kt contained Cu | 2025 refinery output, kt |
| Manganese | p. 129 | kt manganese content | Unavailable |
| Natural graphite | p. 97 | t natural graphite, excluding synthetic | Unavailable |
| Niobium | p. 139 | t contained Nb | Unavailable |
| Rhenium | p. 161 | kg of rhenium. Mine output is recovered byproduct and excludes secondary output. Reserves are reported stock. | Unavailable |

The 231 records include unknown values and published world/other-country aggregates. They are not 231 known independent measurements. Production/refining use 2025 estimates. Reserve stocks are identified as published in the 2026 edition. MCS v1.3 was revised 27 May 2026, after initial publication on 6 February 2026.

MRDS contributes **921 unique sites from 922 retained original records**, spread by deterministic sampling from its full downloadable CSV. Its global coverage is uneven and systematic updating ceased in 2011. Historical mines, deposits/prospects, occurrences, processing facilities and unclassified records are distinct. No geochemical sample is labelled a deposit. Point counts do not measure resource abundance, recovery or current operation. Generalized Natural Earth geometry has 177 country features and may omit small jurisdictions; the search and statistics lists still expose included country records.

## Product route examples

Route evidence revision **routes-2026-11-24.1** covers all 18 catalogue designs. **Documented supply example** means the cited report describes the transfer or delivery being shown. **Announced project** means the source records a supply plan. **Illustrative sequence** uses separately sourced locations and stages to explain how the product family works. Related designs may share an industry example where the exact grade or device chain is unspecified.

Route anchors are approximate city or facility locations. Great-circle connectors show stage order at globe scale. Plant details and any documented project or supplier relationship are scoped in each itinerary’s source panel. The route record and source links live in [the route catalogue](../src/data/routes.ts), separately from the commodity and relationship snapshot.

### Traction motor teaching cutaway

The Ornans itinerary opens a representative permanent-magnet synchronous motor with one pole pair. Its example field turns at the same speed as the rotor with a fixed illustrative lead. Geometry, dimensions, pole count and field angle are schematic teaching choices. The catalogue's DOE references support the NdFeB rotor magnet, copper winding and electrical-steel material relationships. The route's Alstom declaration supports its facility and motor-type information. [Microchip motor principle](https://onlinedocs.microchip.com/oxy/GUID-69278EBA-9F00-4CEE-8103-2998236856BD-en-US-2/GUID-232FB98C-DB53-4E8B-9603-421460DED99D.html) · [TI application report, sections 2–3](https://www.ti.com/lit/an/sprabz0a/sprabz0a.pdf) · [Rendering attribution](../THIRD_PARTY_NOTICES.md)

## Resource assessment coverage

The separate `resourceAssessments` collection has **29 records**. Lithium's MCS 2026 World Resources paragraph reports measured and indicated resources in contained lithium tonnes: 26 countries and a rounded world total of **150 million t**. It does not supply a global undiscovered lithium tonnage.

The copper paragraph cites an assessment **as of 2015**: **1.5 billion t identified, unextracted copper** (excluding past production) and **3.5 billion t estimated undiscovered copper**. MCS cites USGS SIR 2018–5160, version 1.2, December 2021 (DOI 10.3133/sir20185160). Only its world figures, as quoted by the inspected MCS chapter, are included; no country breakdown is inferred. These are neither 2025 output nor a 2026 geological reassessment.

The **Known & unknown** panel keeps these observations separate from reserves and annual output. Reserves concern economic recoverability; identified resources have geological evidence; undiscovered resources are postulated through assessment. The three differently dated observations are **not additive**. The app never computes “unexplored” as resources minus reserves. Missing assessment coverage stays unquantified. Definitions follow MCS 2026 Appendix C, PDF pp. 221–222.

## Deliberate gaps

- No verified quantitative series is supplied for every material. Missing, withheld and unquantified values remain distinct from zero.
- Gallium's MCS low-purity primary output is not relabelled as mine production or high-purity refining. Its verified bauxite/zinc-processing byproduct relationship is qualitative here.
- Aggregate rare-earth-oxide and platinum-group totals are not assigned to individual Nd, Dy, Pt or Ir. Semiconductor-grade purity and manufacturing capacity are not inferred from mineral statistics.
- Graphite notes distinguish mined natural graphite from manufactured synthetic graphite. SiC, GaN and polyolefin are manufactured materials; their constituent links do not establish a supply chain.
- Copper is the only included refining series. Rhenium's “mine” series is explicitly the USGS recovered-byproduct estimate; Chile's footnote includes roaster residues originating in several countries.
- Exploration targets, geochemical concentration samples, forecasts and subsurface geometry are outside this snapshot. Product routes cite selective examples for specific stages or documented transfers. The separate battery study scales published kg/kWh values, with no complete battery composition or supplier allocation. See `BATTERY-MODEL.md`.
- USMIN was evaluated as U.S.-focused. Its individual releases were not merged without record reconciliation. CMMI sample chemistry was not conflated with mineral inventories. The IEA explorer was inspected as a supplementary scenario source and no projections were imported. The USGS Critical Minerals Atlas was evaluated; the newer MCS 2026 release supplies the implemented country statistics.
- Commodity-specific MCS chapters improve quantitative coverage; additional USGS/USMIN deposit releases remain future ingestion work rather than fabricated global sites.
- The catalogue uses representative published designs and historical process examples, not a complete composition for every commercial product. Intel's 45 nm high-k example is dated 2007. The turbine and aerospace alloy facts describe component materials, not whole engines or aircraft. No official critical-mineral classification is assigned without a selected jurisdiction and edition.
- Spherical Earth positions and generalized cartography are appropriate for this exhibit. They are not a survey-grade geodesy or precise border product. Natural basemap imagery is illustrative.

## Full inventory

### `mcs` — Mineral Commodity Summaries 2026, v1.3

[USGS](https://pubs.usgs.gov/publication/mcs2026) · Source date: 2026-05-27.

Period: 2025 estimates; reserves as published in 2026. Scope: Global country totals.

First published 2026-02-06. Revised May 27. Values transcribed from the downloaded PDF; footnote superscripts removed, original units retained. Country values may not sum to rounded world totals.

Reuse: Public domain (U.S. Government); third-party material excluded.

### `mrds` — Mineral Resources Data System

[USGS](https://mrdata.usgs.gov/mrds/) · Source date: Historical inventory; systematic updates ceased 2011.

Period: Record-specific historical information. Scope: Global, uneven coverage.

Deterministic curated subset of the official CSV archive: higher-information records first, up to three records per material/country and one per 5° grid cell; seed up to 70 per material. The union retains co-commodity relationships, so displayed counts may exceed seed limits. Exact duplicate name/coordinate records are merged with original IDs retained. Historical Producer does not establish current operation. Coordinates unchanged. The legacy commodity label Niobium (Columbium) is normalized to niobium.

Reuse: Public domain (U.S. Government); third-party material excluded.

### `atlas` — Critical Minerals Atlas

[USGS](https://www.usgs.gov/tools/critical-minerals-atlas) · Source date: 2025-08-14.

Period: 2023 data from 2025 MCS and 2023 Yearbook. Scope: Global.

Evaluated as a starting point; its older country statistics are superseded here by the 2026 MCS snapshot.

Reuse: Public domain (U.S. Government); third-party material excluded.

### `usmin` — USMIN Mineral Deposit Database

[USGS](https://www.usgs.gov/centers/gggsc/science/usmin-mineral-deposit-database) · Source date: Release-specific.

Period: Historical and updated commodity-specific releases. Scope: United States.

Evaluated: U.S.-focused, not a global inventory. Not combined with MRDS because duplicate entity resolution and individual release schemas require additional review.

Reuse: Public domain (U.S. Government); third-party material excluded.

### `doe` — Critical Materials Assessment 2023

[U.S. Department of Energy](https://www.energy.gov/sites/default/files/2023-07/doe-critical-material-assessment_07312023.pdf) · Source date: 2023-07-31.

Period: 2023 engineering assessment. Scope: Energy technologies.

Supports representative battery, motor and electrolyser material relationships. Projections and generic material intensities are not imported.

Reuse: Public domain (U.S. Government); third-party material excluded.

### `battery` — Advanced Batteries R&D, FY2016

[U.S. Department of Energy / Argonne](https://www.energy.gov/sites/prod/files/2018/03/f49/FY2016_APR_Advanced_Batteries_R%26D_Part-1of5-opt.pdf) · Source date: FY2016.

Period: Representative cell chemistry research. Scope: Lithium-ion cell designs.

Supports NMC / LFP cathodes and graphite anodes; this exhibit describes chemistry qualitatively, without a proprietary bill of materials.

Reuse: Public domain (U.S. Government); third-party material excluded.

### `electrolyte` — DandeLiion: a solver for lithium-ion battery models

[Kirk et al.](https://arxiv.org/abs/2102.06534) · Source date: 2021-02-12.

Period: Published cell-model materials. Scope: Representative cells.

Supports representative LiPF6 electrolyte and graphite, LFP, NMC materials. No numerical performance model is used.

Reuse: Linked research; original paraphrases only.

### `motor` — Electric Motors Research and Development

[U.S. Department of Energy](https://www.energy.gov/cmei/vehicles/electric-motors-research-and-development) · Source date: 2014.

Period: Representative motor architectures. Scope: Electric drive systems.

Permanent-magnet rotor and stator architecture; induction is a documented alternative. Additional constituent mapping from DOE 2023.

Reuse: Public domain (U.S. Government); third-party material excluded.

### `intel` — High-k and metal gate silicon process

[Intel](https://www.intc.com/news-events/press-releases/detail/1065/intels-transistor-technology-breakthrough-represents) · Source date: 2007-01-27.

Period: Published 45 nm process example. Scope: Silicon logic.

Historical representative process, not a claim about every modern chip. Silicon devices, hafnium-based gate dielectric and copper interconnects.

Reuse: Manufacturer documentation; linked, paraphrased, no images reproduced.

### `power` — Wide-bandgap semiconductors: SiC / GaN

[Infineon](https://www.infineon.com/technology/wide-bandgap-semiconductors-sic-gan) · Source date: Undated; inspected 2026-09-06.

Period: Representative published device families. Scope: Power electronics.

Qualitative comparison of silicon, SiC and GaN. No universal performance ranking or cross-device bill of materials.

Reuse: Manufacturer documentation; original paraphrases only.

### `gan` — GaN on silicon and GaN on silicon carbide

[Infineon](https://www.infineon.com/product-information/gan-on-silicon-and-gan-on-silicon-carbide-for-power-electronics-a-review) · Source date: Undated; inspected 2026-09-06.

Period: Published substrate alternatives. Scope: GaN power devices.

GaN is a manufactured epitaxial layer. The selected design uses a silicon substrate; SiC substrates are a documented alternative.

Reuse: Manufacturer documentation; original paraphrases only.

### `nasa` — Alloy Design Challenge: Development of Low Density Superalloys for Turbine Blade Applications

[NASA, TM-2009-215819](https://ntrs.nasa.gov/citations/20100011899) · Source date: 2009.

Period: Published research alloys. Scope: Turbine airfoils.

Published alloy comparisons including CMSX-4 and René N4; rhenium improves high-temperature creep resistance. Educational blade geometry is not a measured model.

Reuse: Public domain (U.S. Government); third-party material excluded.

### `superalloys` — Development of the Rhenium Containing Superalloys CMSX-4 & CM 186 LC

[Harris et al., TMS Superalloys 1992](https://www.tms.org/Superalloys/10.7449/1992/Superalloys_1992_297_306.pdf#page=2) · Source date: 1992.

Period: Published nominal alloy compositions. Scope: Turbine blade alloys.

Tables I and II, p. 298, give René N4 and CMSX-4 compositions. Page 299 explains rhenium strengthening. René N4 includes niobium (Cb) and omits Re and Hf; CMSX-4 includes 3 wt% Re and 0.1 wt% Hf.

Reuse: Linked research; factual compositions and original paraphrases only; figures not reproduced.

### `timet` — TIMETAL 6-4, 6-4 ELI & 6-4-.1Ru datasheet

[TIMET](https://www.timet.com/documents/datasheets/alpha-and-beta-alloys/timetal-6-4.pdf) · Source date: Datasheet; edition not stated.

Period: Published alloy grades. Scope: Airframe and engine component applications.

Nominal Ti–6Al–4V is an alloy designation. Specified ranges differ by grade; not the composition of an entire aircraft. ELI has lower interstitial limits.

Reuse: Manufacturer documentation; original paraphrases only.

### `ge` — Mineral commodity profiles: Germanium

[USGS](https://pubs.usgs.gov/publication/ofr20041218) · Source date: 2005-05-13.

Period: Material functions and geology. Scope: Germanium.

Supports IR optics, optical-fibre glass and zinc-smelting byproduct relationship. Historical production values not imported.

Reuse: Public domain (U.S. Government); third-party material excluded.

### `pem` — Water Electrolyzers and Fuel Cells Supply Chain

[U.S. Department of Energy](https://www.energy.gov/sites/default/files/2022-02/Fuel%20Cells%20%26%20Electrolyzers%20Supply%20Chain%20Report%20-%20Final_0.pdf) · Source date: 2022-02.

Period: Published electrolyser architecture. Scope: Hydrogen production.

PEM: iridium-based oxygen-evolution catalyst, platinum-based hydrogen-evolution catalyst, titanium hardware; alkaline is an alternative architecture.

Reuse: Public domain (U.S. Government); third-party material excluded.

### `cern` — Cryogenics: low temperatures, high performance

[CERN](https://home.web.cern.ch/science/engineering/cryogenics-low-temperatures-high-performance/) · Source date: Undated; inspected 2026-09-06.

Period: LHC Nb-Ti magnet design. Scope: Accelerator magnets.

Nb-Ti coils maintained at 1.9 K with a helium circuit. No field-performance extrapolation.

Reuse: CERN documentation; original paraphrases only.

### `wire` — Niobium Titanium and Copper wire samples

[CERN](https://cds.cern.ch/record/2253655) · Source date: 2017.

Period: LHC conductor construction. Scope: Accelerator magnets.

Copper-clad Nb-Ti multifilament conductor.

Reuse: CERN documentation; original paraphrases only.

### `nb3sn` — Powering the field forward

[CERN Courier](https://cern-courier.web.cern.ch/a/powering-the-field-forward/) · Source date: 2017.

Period: HL-LHC magnet research. Scope: Accelerator magnets.

Nb3Sn is formed by heat treatment of a copper/niobium/tin precursor. Higher-field potential with brittle-conductor manufacturing challenges.

Reuse: CERN documentation; original paraphrases only.

### `nist` — Clocks Galore

[NIST](https://www.nist.gov/atomic-clocks/how-atomic-clocks-work/clocks-galore) · Source date: 2024.

Period: Rubidium vapor-cell frequency references. Scope: Precision timekeeping.

Rb-87 vapor is interrogated optically and with microwaves; an oscillator is locked to atomic resonance. Qualitative illustration only.

Reuse: Public domain (U.S. Government); third-party material excluded.

### `earth` — Blue Marble Earth texture

[NASA; texture distributed by Bjørn Sandvik](https://github.com/turban/webgl-earth) · Source date: 2002 imagery; distribution 2013.

Period: Illustrative Earth basemap. Scope: Global.

Local 2_no_clouds_4k.jpg; Blue Marble attribution documented by original experiment. Texture is a visual basemap, never a geological measurement.

Reuse: NASA public-domain imagery; attribution retained.

### `ne` — Natural Earth 1:110m country boundaries

[Natural Earth via world-atlas](https://www.naturalearthdata.com/about/terms-of-use/) · Source date: world-atlas 2.0.2.

Period: Generalized cartographic boundaries. Scope: Global.

Local country topology; generalized boundaries are not authoritative border claims. Country aggregates are attached to polygons, never mine points.

Reuse: Public domain.

### `iea` — Critical Minerals Data Explorer

[International Energy Agency](https://www.iea.org/data-and-statistics/data-tools/critical-minerals-data-explorer) · Source date: 2026-07-27.

Period: Demand projections and scenarios. Scope: Global.

Evaluated as supplementary context; no scenario, refining or projected values ingested from this explorer.

Reuse: Linked only; no data redistributed.

### `cmmi` — Critical Minerals Mapping Initiative

[USGS / Geoscience Australia / Geological Survey of Canada](https://www.criticalminerals.org/) · Source date: Release-specific.

Period: Geochemical samples. Scope: International.

Evaluated, not ingested. Geochemical sample concentrations cannot be treated as deposits, reserves or production.

Reuse: Linked only; individual dataset terms apply.

### `mcs-lithium` — Lithium — MCS 2026 commodity chapter

[USGS](https://pubs.usgs.gov/periodicals/mcs2026/mcs2026.pdf?download=1#page=123) · Source date: 2026-05-27.

Period: 2025 estimates; reserve stock as reported in 2026; measured and indicated resources in the 2026 edition. Scope: Country aggregates.

PDF page 123. Manual transcription; superscript footnotes removed. Contained lithium (not lithium carbonate equivalent). World and Other countries retained as aggregates, not map points. The World Resources paragraph supplies 26 country observations and an approximately 150 million t world figure. No undiscovered lithium tonnage is inferred.

Reuse: Public domain (U.S. Government); third-party material excluded.

### `mcs-nickel` — Nickel — MCS 2026 commodity chapter

[USGS](https://pubs.usgs.gov/periodicals/mcs2026/mcs2026.pdf?download=1#page=137) · Source date: 2026-05-27.

Period: 2025 estimates; reserve stock as reported in 2026. Scope: Country aggregates.

PDF page 137. Manual transcription; superscript footnotes removed. Contained nickel. World and Other countries retained as aggregates, not map points.

Reuse: Public domain (U.S. Government); third-party material excluded.

### `mcs-cobalt` — Cobalt — MCS 2026 commodity chapter

[USGS](https://pubs.usgs.gov/periodicals/mcs2026/mcs2026.pdf?download=1#page=75) · Source date: 2026-05-27.

Period: 2025 estimates; reserve stock as reported in 2026. Scope: Country aggregates.

PDF page 75. Manual transcription; superscript footnotes removed. Contained cobalt. World and Other countries retained as aggregates, not map points.

Reuse: Public domain (U.S. Government); third-party material excluded.

### `mcs-rhenium` — Rhenium — MCS 2026 commodity chapter

[USGS](https://pubs.usgs.gov/periodicals/mcs2026/mcs2026.pdf?download=1#page=161) · Source date: 2026-05-27.

Period: 2025 estimates; reserve stock as reported in 2026. Scope: Country aggregates.

PDF page 161. Mine output estimates recovered rhenium associated with copper and molybdenum production and exclude secondary output (footnote 7). The reserves column reports stock in kilograms of rhenium and refers to Appendix C (footnote 8). The world total is an aggregate.

Reuse: Public domain (U.S. Government); third-party material excluded.

### `mcs-copper` — Copper — MCS 2026 commodity chapter

[USGS](https://pubs.usgs.gov/periodicals/mcs2026/mcs2026.pdf?download=1#page=77) · Source date: 2026-05-27.

Period: 2025 estimates; reserve stock as reported in 2026; copper resource assessment as of 2015. Scope: Country aggregates.

PDF page 77. Manual transcription; superscript footnotes removed. Contained copper; kt = thousand metric tons. World and Other countries retained as aggregates, not map points. The World Resources paragraph supplies identified unextracted copper of 1.5 billion t and estimated undiscovered copper of 3.5 billion t as of 2015. These are separate from annual output and 2026 reserves.

Reuse: Public domain (U.S. Government); third-party material excluded.

### `mcs-manganese` — Manganese — MCS 2026 commodity chapter

[USGS](https://pubs.usgs.gov/periodicals/mcs2026/mcs2026.pdf?download=1#page=129) · Source date: 2026-05-27.

Period: 2025 estimates; reserve stock as reported in 2026. Scope: Country aggregates.

PDF page 129. Manual transcription; superscript footnotes removed. Manganese content; kt = thousand metric tons. World and Other countries retained as aggregates, not map points.

Reuse: Public domain (U.S. Government); third-party material excluded.

### `mcs-graphite` — Graphite — MCS 2026 commodity chapter

[USGS](https://pubs.usgs.gov/periodicals/mcs2026/mcs2026.pdf?download=1#page=97) · Source date: 2026-05-27.

Period: 2025 estimates; reserve stock as reported in 2026. Scope: Country aggregates.

PDF page 97. Manual transcription; superscript footnotes removed. Natural graphite excludes synthetic graphite. Footnote 4 includes reserves for the United States, Austria, Germany and Ukraine in the world total without reporting separate country values. World and Other countries are retained as aggregates.

Reuse: Public domain (U.S. Government); third-party material excluded.

### `mcs-niobium` — Niobium — MCS 2026 commodity chapter

[USGS](https://pubs.usgs.gov/periodicals/mcs2026/mcs2026.pdf?download=1#page=139) · Source date: 2026-05-27.

Period: 2025 estimates; reserve stock as reported in 2026. Scope: Country aggregates.

PDF page 139. Manual transcription; superscript footnotes removed. Contained niobium. World and Other countries retained as aggregates, not map points.

Reuse: Public domain (U.S. Government); third-party material excluded.

### `resource-definitions` — Resource and reserve classification — MCS 2026 Appendix C

[USGS](https://pubs.usgs.gov/periodicals/mcs2026/mcs2026.pdf?download=1#page=221) · Source date: 2026-05-27.

Period: Definitions, not a tonnage assessment. Scope: Global terminology.

PDF pages 221–222: reserves concern economic recoverability; identified resources have geological evidence; undiscovered resources are postulated. These are not three additive slices of one known total.

Reuse: Public domain (U.S. Government); third-party material excluded.
