# Material Earth design and implementation decisions

React + TypeScript + Vite. Three.js spherical Earth, local Natural Earth polygons shared with a SVG flat-map renderer. CesiumJS evaluated: strong WGS84, globe translucency, morphTo2D support, but terrain / high precision subsurface rendering are unnecessary for this dated point-and-country snapshot; the smaller Three.js architecture has no tile provider, token or runtime data dependency. No invented subsurface geometry.

Design reference: generated full app concept (built-in image generation). Charcoal #0b1013, panel #10171b, off-white #f1f0e9, muted text #9ba8ad, sage #bdd0a1, peach #e5b082, separators #283237. Serif editorial titles, sans-serif system UI. 64px top bar, 224px technology rail, flexible globe, 340px scrollable inspector, bottom provenance strip. Visible keyboard focus. Thin-stroke Lucide icons. Globe is the dominant content. On tablet collapse left rail to a selector; on mobile stack globe then inspector with useful 400px globe height.

Reusable regions: header/search, technology rail, globe/map, view toolbar, component illustration, material inspector, statistics, compare, sources drawer, guided tour. Shared normalized data and reducer coordinate all selections. App-specific changes to the concept are permitted by functional requirements: material/country browsing, real guided actions, accessible controls, exact sourced claims, functional legends and missing-data notes. All diagrams are educational SVG illustrations, an intentional scientific clarity choice allowed by the brief.

Plan: verify source schema and metadata; normalize a bounded snapshot; implement shell and globe; connect technology/component/material/country journeys; add comparisons, search, tour and sources; validate data; build and browser-test desktop/mobile; document gaps and demo.

## Final design fidelity ledger

The generated concept is retained as `design-concept.png`. Final desktop and mobile captures were inspected against it and the functional brief.

| Aspect                    | Implementation and verification                                                                                                                                                                                                                           |
| ------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Overall layout            | Header, technology rail, dominant Earth and scrollable context panel retain the concept hierarchy. Desktop 1536×1024 uses 250px rail and 350px inspector. At narrower widths the toolbar moves onto a separate row.                                       |
| Globe scale and geography | The Earth occupies most of the central region; real local Blue Marble imagery and country boundaries replace decorative or invented cartography. A 936×740 canvas at the checked desktop size gives the globe the visual emphasis.                        |
| Typography                | Editorial serif titles and system sans-serif controls preserve the reference contrast. Essential inspector explanations are 12px; secondary dates and units remain visible next to the values. No remote font dependency.                                 |
| Palette and surfaces      | Charcoal, muted sage selection, peach alternate comparison, thin borders and restrained atmospheric light match the concept. Selected buttons and map features use shape/stroke as well as color.                                                         |
| Component imagery         | Battery, motor, semiconductor, turbine and magnet receive interactive SVG component treatments. These deliberately replace concept artwork with reusable, labelled educational geometry.                                                                  |
| Content                   | Source-backed functions, actual site names, explicit dates/units and honest empty states replace decorative specimen text. Numeric point-count decorations were excluded because they could imply abundance.                                              |
| Responsive behavior       | Tablet uses a technology selector; mobile stacks Earth then inspector and comparison columns. A two-row mobile header makes search, sources, tour and sharing accessible. Checked at 390×844, 1024×900, 1280×900 and 1536×1024 without document overflow. |
| Interaction               | Component selection, material use links, geographic records, comparisons, manual tour and share URLs work as application state. Surface/Both sides/Map changes retain selection and the mounted globe camera.                                             |

Intentional deviations serve the requested functionality: sourced educational diagrams, a denser source drawer, additional semantic data controls, and a stacked mobile layout. The result follows the concept's composition and palette without pretending to be a pixel-identical reproduction of generated text or geometry.

## Runtime design

React and TypeScript with Vite; one Three.js globe renderer and shared Natural Earth polygons for SVG maps. The Both sides view uses scissored near and opposite cameras in that one renderer, with linked rotation and zoom. CesiumJS was considered early for ellipsoid precision, translucency and map morphing. This exhibit has no measured subsurface geometry, terrain requirement or live tile layers, so a local spherical renderer avoids those costs and credentials. SVG maps are lightweight country comparisons, not a second tile/globe engine.

The Earth geometry is bounded (96×64 segments), device pixel ratio capped at 2, and marker work limited to the selected material's curated subset. Texture and topology load locally with visible loading states. The globe remains mounted across views to retain orientation, but GPU rendering stops while hidden or the document is backgrounded. Renderer resources are disposed on teardown. WebGL construction failure offers the SVG world map and site list.

Country totals are kept out of site objects. The reducer coordinates technology, component, material, country, site and views. The default battery study uses the canonical root URL; non-default share links serialize only the state needed to restore the selection. Camera orientation, zoom and display preferences persist within the session but are not serialized into share links. Dataset and relationship authoring is separated from presentation.

Geographic points use type-specific 4–6px symbols inside larger pointer and keyboard targets. A shared projection helper groups overlapping targets, retains every source record as a member and puts the selected record first. Number badges therefore report record coverage, never output or abundance. Shared custom previews expose historical site metadata or the selected material’s actual country observation; missing reviewed country data is explicit. Historical inventory status is not treated as current operation.

## Tonnage lens extension

A collapsible editorial card sits beside the Earth. Oversized serif totals, fine rules, a numbered country key and six segmented bars give the card an infographic character while preserving zero-based linear encoding. Country bars use contained-material mass, never marker counts. Their accent follows the material; peach indicates the selected country. Values animate for 420 ms when the underlying selection changes, with no idle bouncing or invented live-data motion.

Known & unknown uses independently labelled horizontal observations: sage for reserves, blue for identified resources and hatched amber for an undiscovered estimate. Nulls use an empty dashed track and explicit text. Dates, classification and the non-additive caveat remain in the panel, with a direct source link. Copper's 2015 assessment supplies the sourced undiscovered example.

React owns the card and DOM bars; the existing Three.js context remains the only globe renderer. The panel is collapsed by default and opens beside a shifted globe on desktop; it becomes inline below the globe on mobile. Its open state and tab round-trip through the URL. When compatible source, year, unit and basis checks pass, a concentration signal reports the share of the published world total held by the three leading quantified country rows. It never fills withheld or missing observations. A visible creator footer opens a modal with detailed attribution; creator constants are centralized in `src/credits.ts`.
