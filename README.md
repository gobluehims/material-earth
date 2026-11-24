# Material Earth

Follow product stages on an interactive globe and explore the source-backed
catalogue behind modern technology.

A working React / TypeScript exhibit with a Three.js Earth, technology component illustrations, country statistics, a floating tonnage infographic, comparison, search, source details and a guided tour. All application data and basemaps are local. External requests occur only when you follow a source link.

## Run

Use Node.js 22.12+ (or a current supported Node release) and npm.

```sh
npm ci
npm run dev
```

Open **http://127.0.0.1:4376**. For the production build:

```sh
npm run build
npm run preview
```

Stop the development server before starting the preview on the same port. Override a busy port with `npm run dev -- --port 4377`. The included `dist/` is the validated production build and can be served with any static HTTP server. Deploy it at the origin root; asset paths are root-relative. Do not open the HTML directly with `file://`.

## Explore

- The root opens the Surface globe with an Australia–South Korea lithium example. Choose from 18 product designs to see documented or illustrative stages, city labels and source links. Open **Historical sites** for MRDS and commodity evidence. **Compare** opens the 75 kWh NMC811–LFP study on first visit.
- The arrows show stage order. Pause the traveling marker to keep routes static, or use reduced motion in Display settings. **Map** offers the same itinerary as a flat view, including when the browser cannot run WebGL. Regional views show nearby stages in more detail.
- Select a technology, component, then material. The globe, material explanation and country statistics update together.
- Catalogue labels distinguish technologies with reviewed country tables from relationship-only entries. When a technology contains a quantitatively covered material, the first selection prefers it.
- Drag the Earth, scroll to zoom, or use the zoom/reset buttons. Keyboard: focus the globe, use arrow keys, + / −, Home and Enter. Interaction stops automatic rotation.
- Switch Surface, Both sides, Map or Statistics without clearing the selected material or country. Both sides pairs linked opaque near and opposite hemispheres so every filtered site is shown on one side. Legacy `view=translucent` links open this view. Display settings contain basemap and reduced-motion controls; data measure is separate.
- Site types use small mine, deposit, occurrence, processing and historical-record symbols with larger interaction targets. Numbered symbols contain real grouped records at the current map scale and open a complete member list. Hover or focus a site or country for its actual record or country evidence; historical site status does not establish current operation.
- Open **Tonnage lens** beside the Earth. Its equalizer-style country bars follow material, measure and country selection. Click a bar or country label to focus the map. **Known & unknown** separates reserve stocks, identified resources and sourced undiscovered estimates; unavailable figures are never shown as zero. The panel collapses and moves below the globe on mobile.
- Where three compatible quantified country rows and a published world total exist, the lens and Statistics view show their combined share. Withheld and unavailable rows are excluded and disclosed.
- Open **Compare → Battery design study** or the link below the globe for a sourced **NMC811 vs LFP** comparison. Start with technology, design comparison or evidence; each choice moves focus to the corresponding section of the same model. Choose 1–200 kWh of reference battery capacity; paired component layers filter the material table. Quantified electrode inputs come from Argonne Table 12; missing quantities remain unquantified.
- Follow a material into separate mining/refining country context. A compact coverage strip distinguishes the modeled requirement, mining, refining, battery-grade conversion and supplier-allocation evidence. Open Earth and return without losing capacity, component, material, stage or country. Country shares use a compatible published world denominator; they do not describe the reference battery’s suppliers. CSV exports include the engineering assumptions and source locator; JSON also includes source records and the reviewed commodity observations.
- **Other comparisons** retains the original variant/material explorer. Its country charts use a shared metric-ton scale; these remain commodity totals, not per-technology quantities.
- Search technology, component, material, country or historical site. Cmd/Ctrl+K opens search. The tour, source drawer and share action are available on desktop and mobile. Share URLs retain the selected product, geography or comparison, and omit defaults on the globe home.
- **Ask** looks up materials, historical sites, country figures and the NMC811–LFP study on desktop and mobile. Try `Australia lithium mine production` or `What is germanium used for?`. Answers use the bundled records and link to their sources. Your questions stay in the current page session.

## Included content

Nine technology families, 18 representative variants, 36 materials, 921 unique historical sites, 231 dated production/reserve/refining records and 29 resource-assessment records. Country tables cover lithium, nickel, cobalt, copper, manganese, natural graphite, niobium and rhenium. Refining is available for copper. Resource coverage includes measured and indicated lithium resources for 26 countries plus the world total, and two world copper observations from a 2015 assessment cited in MCS 2026. Values outside the reviewed scope remain unavailable.

The snapshot was retrieved **6 September 2026 UTC**. Local revision **2026-11-24.1** completes the natural graphite reserves footnote and corrects the rhenium reserves basis. Commodity statistics use **USGS MCS 2026 v1.3**, revised **27 May 2026**, predominantly **2025 estimates**. Reserve stocks are identified by their 2026 publication edition. MRDS is a curated historical inventory whose systematic updates ceased in 2011. Site counts describe coverage, not abundance or current operation.

The battery study is a separate versioned model, reviewed **9 September 2026**, based on **ANL-24/06, Table 12, printed p. 83 / PDF p. 101**, using BatPaC values accessed **5 May 2023**. It supplies five quantitative material comparisons plus explicitly unquantified related components. The combined source drawer has 34 records. See [Battery model and assumptions](docs/BATTERY-MODEL.md).

## Verify and extend

```sh
npm run validate:data
npm test
python3 scripts/validate-mrds.py
npm run build
```

- [Source inventory and coverage](docs/SOURCES.md)
- [Reproduce and update the snapshot](docs/INGESTION.md)
- [Browser and data verification](docs/QA.md)
- [Two-minute demo script](docs/DEMO.md)
- [Design and architecture](docs/DESIGN.md)
- [Third-party asset attribution](THIRD_PARTY_NOTICES.md)

Source entities live in `src/data/snapshot.json`; relationship and table authoring lives in `scripts/build-snapshot.py`. Reusable illustrations and views are in `src/components/`. `src/state.ts` coordinates selection and shareable URLs. No backend, model API key, tile-provider token or authentication is required.

## Creator credit

© 2026 Himanshu Saxena · Material Earth. A visible footer opens Credits & sources, including implementation, scientific and basemap attribution. The display name and year are centralized in `src/credits.ts`. Government data and third-party assets retain their respective terms.
