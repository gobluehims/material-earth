# Verification record

## Globe home and product routes, 24 November 2026

The canonical root opens the Surface globe over the first battery route. All 18 catalogue designs have a sourced product itinerary. Some designs share a family example. The route catalogue distinguishes documented examples, announced projects and illustrative sequences. City anchors give the stages a location. The connecting curves show their order.

- App source SHA-256 `2e3ef2b3d82ae7315859a392bebd88479745bf718434f164b9029efd678dc8e6`. Production tree SHA-256 `65be6ea1cb3e75138436d86c0b6b6dc7209bfc3308086a3551783f9fb0cdb840`. Route revision `routes-2026-11-24.1` has source SHA-256 `c6f43244ddf16559d7d52c89d1cf2e2a9858cc6efe0e5f1cba074756fb6a9e2b`. The commodity snapshot remains `2026-11-24.1`. The battery model remains `anl-nmc811-lfp-2023-v1`, version 1.0.0.
- The production build, 33 automated tests, snapshot validator and historical-site validator passed. The build retained its existing bundle-size advisory. Route tests cover catalogue completeness, geodesic endpoints, the moving marker and reduced motion.
- Browser verification used local Playwright because the Browser plugin was unavailable. On phone-sized WebKit, each product displayed its globe, ordered stages and source links. The 320-pixel sweep found no horizontal overflow. At 390 × 844 the globe canvas began 216 pixels from the top and was 349 pixels tall. Desktop Chrome at 1440 × 900 produced different globe frames with animation enabled and identical frames with reduced motion.
- The globe, flat map, browser Back, explicit comparison links and Ask remained accessible. Disabling WebGL exposed a working flat-map fallback. An independent reviewer identified nearby cities whose dots overlapped at world scale. The final build adds fitted regional maps and an optional Australian detail on the opening route. On 320-pixel WebKit the Australian pair was 90 pixels apart in the local detail. The Chilean pairs were 80 and 23 pixels apart in the inset and 224 and 64 pixels apart on the regional flat map. The English jet-blade stages were 37 pixels apart in the inset.
- The existing iPhone review preview was updated under the owner's authorization for device testing. Netlify deployment `6b05f04205b3b6850974680c` served all 12 published assets byte-for-byte as built. Over HTTPS, iPhone-sized WebKit opened the globe, switched to the Galileo route, restored it after reload, opened Ask, followed the explicit comparison link and displayed the regional details. Physical iPhone Safari touch and performance acceptance remain with the owner. [iPhone preview](https://iphone-review--material-earth-astra.netlify.app/)

## Ask Material Earth on iPhone, 24 November 2026

The phone test build adds a local question box for material uses, historical sites, country figures and the NMC811–LFP comparison. Country follow-ups reuse the previous material and measure. A source link accompanies reported facts, and unsupported requests explain the coverage available. The app keeps questions in memory for the current page session.

- App source SHA-256 `536ec38e9002db2ed4a76b21eaf12ce6de76cfe130d6fcefdb601df0b6f121dd`. Production tree SHA-256 `532a5ce11379f8898785ca68871c1d3e6545a6bb2ecb97ebd4621f61ca9b4510`. The digest recipe appears in the local review below. The commodity dataset is `2026-11-24.1` and the battery model is `anl-nmc811-lfp-2023-v1`, version 1.0.0.
- The production build, 32 tests and both data validators passed. A separate check queried every one of the 231 country statistics and all 36 material names. The figures, qualifiers, dates, material summaries and source links matched the bundled records.
- All 29 resource-assessment questions returned the expected value, period and source. A separate historical-site audit covered 921 records. Of 915 distinct names, 909 resolved directly and six correctly prompted for clarification. With the country supplied, 913 records resolved and eight records shared both name and country with another entry. Current-operation questions retained the historical inventory caveat.
- An independent reviewer found cases where the chat gave total output for a per-capita request and general material uses for a question about a specific device. After corrections, the reviewer repeated those queries along with supported country, site, material and battery questions and found no outstanding material defect in those paths.
- The owner authorized pushing updates for iPhone testing. All 12 files on Netlify preview deployment `6b05e2fbf4311a1e964f3815` matched the local release byte for byte. iPhone-sized WebKit opened Ask over public HTTPS and returned sourced answers for Australian lithium output, Chinese copper refinery output and withheld US lithium output. These questions produced no network requests. [iPhone test build](https://iphone-review--material-earth-astra.netlify.app/)
- On the local production build, WebKit's 390 × 844 iPhone 13 profile showed 44-pixel Ask, input and Send controls. The Australia lookup returned 92,000 tonnes of lithium. The follow-up “And Canada?” returned 5,600 tonnes with the same year and source. At 320 pixels the composer fit the screen, and a five-question conversation scrolled without moving the input. Closing and reopening Ask retained the conversation. Desktop Chrome returned focus to Ask after Escape, Close and backdrop dismissal. Tab and Shift+Tab reached the citation, question field and Send. Testing the software keyboard and touch interaction on a physical iPhone is the owner's remaining device check.

## Local app and data review, 24 November 2026

The reviewed app source revision is `3bdfd55862f4`, built locally on an unborn `main` branch. No commit or PR identifies this checkout. The final candidate adds a search entry to the reviewed build. The search, map, reserve and export rechecks below identify the final bytes.

### Data evidence

Dataset revision `2026-11-24.1` uses the commodity snapshot retrieved on 6 September 2026 and USGS MCS 2026 v1.3. The battery study uses model `anl-nmc811-lfp-2023-v1`, version 1.0.0. Its source file SHA-256 is `eae662f803e9c1404ec6c8302ff128ad3c5367a2c9beb529ef0f26bd3f45590c`. [USGS publication and version history](https://pubs.usgs.gov/publication/mcs2026) · [Argonne Table 12, printed page 83](https://publications.anl.gov/anlpubs/2024/03/187907.pdf#page=101)

- Checked 231 country and aggregate statistics against the eight retained USGS tables. Checks included units, rounded totals, reported lower bounds, withheld values, zeros and footnote markers. Independently reconciled 27 lithium and two copper resource observations to the resource paragraphs. The numerical observations match. Argonne Table 12 agrees with the five modeled input rows for both battery designs, including the three LFP cathode dashes.
- Corrected three graphite reserve notes. The USGS includes Austria, Germany, Ukraine and the United States in the world total without publishing their individual reserve figures. Corrected the measurement basis on the ten rhenium reserve records. The production footnote about recovery and secondary output applies to recovered output. The reserve column reports stock. [Graphite table, footnote 4](https://pubs.usgs.gov/periodicals/mcs2026/mcs2026-graphite.pdf#page=2) · [Rhenium table, footnotes 7 and 8](https://pubs.usgs.gov/periodicals/mcs2026/mcs2026-rhenium.pdf#page=2)
- Downloaded the four original inputs again and checked each SHA-256 against the pinned manifest. Ran the current ingestion script in a temporary checkout. Its formatted snapshot, public download and retained MRDS CSV reproduced the candidate bytes exactly. The site validator matched 921 normalized locations to 922 original records.
- The formatted snapshot SHA-256 is `2038a290a1be92834dd01bf809a8bb3893dfaeda28cee182641c7155a4462beb`. The compact download SHA-256 is `c99409670a6d32b07c0b1ad7926ceea6f7c844d700104bc9deccd712d6c2a80e`.

### Browser evidence

The Browser plugin was unavailable. Browser checks used installed Playwright against the local production preview. A WebKit check at 390 × 844 selected 100 kWh and graphite. The interface and both downloaded formats gave 98 kg for NMC811 and 109 kg for LFP. The JSON retained the material selection and sources. The page fit the viewport.

At 1440 × 960, WebKit showed Chile, Australia and China accounting for 60% of reported world lithium reserves. Keyboard focus on Australia in the flat map showed 92,000 t of contained lithium, the 2025 estimate, and the USGS chapter. The battery page deferred the Three.js bundle and Earth texture until the globe was requested. With WebGL deliberately disabled, the fallback button opened the flat map and the country evidence remained accessible. Normal WebKit checks produced zero browser errors or warnings.

At 1440 pixels wide, four material labels crossed their button boundaries by 3–18 pixels in the original layout. Measured NMC cathode, CMSX-4 airfoil and GaN layer buttons after the change at 320, 390 and 1440 pixels. Every label fit inside its button and all nine pages fit the viewport.

WebKit also exercised global search from the battery study for Germanium, Bernic Lake, Kanggye-Deposits and Optical fibre. In all four cases a reload, Back to the study and Forward restored the expected page. The Kanggye selection retained its historical record ID and restored North Korea as the selected country from the URL.

WebKit loaded the 3D globe on the first Surface visit. Zoom and Both sides worked, and switching to the flat map and back preserved the same globe canvas. In Other comparisons, a CMSX-4/rhenium selection survived reload and Back. Switching to Explore restored the 100 kWh graphite comparison with China selected.

On desktop Chrome the six-step tour supported Pause and Resume, and its final evidence drawer included Argonne Table 12. Other comparisons opened the technology and material controls. Mobile Chrome restored Bernic Lake after sharing and reloading. The root and restored pages fit the 390-pixel viewport.

On the final build, searching the Technologies filter for NMC811 returned the named NMC811 vs LFP study. Chrome opened the study and Back returned to the CMSX-4 rhenium map at both 390 and 1440 pixels. WebKit repeated the four catalogue searches, reload and history checks, both exports, the Australia tooltip, lithium reserve share and forced WebGL fallback using the final assets.

### Candidate and review

- `npm test` passed 26 of 26 tests. The regressions include share URL round trips and compatible reserve totals. The reserve tests cover lower-bound and unquantified denominators. `npm run validate:data` and `python3 scripts/validate-mrds.py` passed. `npm run build` passed TypeScript and Vite compilation with the existing large-chunk size advisory.
- A separate reviewer inspected the navigation, country evidence, reserve calculation, data changes, styling and regression tests against a saved copy of the original files. The reviewer also ran the state regression independently and reported no outstanding finding.
- The source SHA-256 is `3bdfd55862f4a30512ae1f77916f9938472c2f5354b4cb93d3a2c93e7f336753`. The production tree SHA-256 is `0f6d30e142e41dd440f20e723273f59b498ed1947b8f502d6083f608d13093fc`. To reproduce either digest, sort the project-relative file paths lexicographically and hash the concatenation of each UTF-8 path, a NUL byte, its lowercase SHA-256 hex digest and a newline. The app inputs are all files under `src/` and `public/`, plus `index.html`, `package.json`, `package-lock.json`, `tsconfig.json` and `vite.config.ts`. The production digest uses all files under `dist/` with paths relative to the project root. Both exclude `.DS_Store`.
- Verification covered the local build and emulated viewport sizes. Physical-device behavior, field performance and the hosted release remain unverified. Publication is an owner decision.

## Historical checks from September 2026

Verified 6 September 2026 UTC in the Codex in-app browser. This report distinguishes observed browser checks from implementation review. The original checks remain historical evidence; the Both sides, geography-preview and battery-bridge changes were checked separately on 10 September as recorded below, without implying that every earlier journey was rerun.

## Automated checks — passed

- `npm run validate:data`: stable IDs, all relationship/source references, complete provenance metadata, coordinate ranges, exact duplicate entities, units, dates, qualifiers and matching browser/download snapshots.
- `npm test`: 13 tests covering data contracts, NMC/LFP cathode differences, CMSX-4/René N4 alloy differences, manufactured GaN/SiC relationships, reviewed USGS values and qualifiers, real comparison mass conversion, known MRDS coordinates, duplicate lineage and measure-specific source caveats, resource assessment dates and scope, unknown/withheld handling, country ranking and normalized tonnage.
- `python3 scripts/validate-mrds.py`: all **921 normalized sites** match **922 retained original records**, including exact coordinates, names, co-commodity links and merged IDs.
- `python3 scripts/fetch-sources.py --source-dir …`: all four existing original source files match their SHA-256 manifest.
- Exact snapshot regeneration produces identical SHA-256: `fe5f829a8a63b669cfa82c7533a9436850649864900c8254221162a5071836f9`.
- `npm run build`: TypeScript and Vite production build pass. A standard Vite bundle-size advisory remains for the Three.js and data-bearing JavaScript chunks; it is not a runtime error. See runtime limits below.

## Browser checks — passed

| Journey              | Observed result                                                                                                                                                                                                                                                                |
| -------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Application identity | The actual Vite production bundle, functioning WebGL canvas, Material Earth title and app content at `http://127.0.0.1:4376`; no framework error overlay.                                                                                                                      |
| Battery chemistry    | NMC cathode Li/Ni/Mn/Co/O changes to LFP Li/Fe/P/O. Selecting Anode shows graphite.                                                                                                                                                                                            |
| Every family         | All nine families load distinct component, material and explanatory content. Additional variant checks cover optical fibre, power semiconductors, alloys and superconductors.                                                                                                  |
| View preservation    | LFP/anode/graphite survives the flat-map switch. Site/material/country persists between Surface and Translucent.                                                                                                                                                               |
| Country selection    | China graphite production shows 1,400,000 t in 2025; selecting Canada in comparison coordinates both panels, even below the leading-country chart cutoff.                                                                                                                      |
| Geographic search    | “Bernic Lake” finds MRDS record 10106784, coordinates 50.43333, −95.45033, with historical status and the original source URL. A normalization audit found and corrected the legacy Niobium (Columbium) commodity label.                                                       |
| Reverse exploration  | “Who uses germanium?” returns IR optics and optical fibre; choosing fibre updates component, variant and material together.                                                                                                                                                    |
| Battery comparison   | NMC/LFP matrix marks nickel/cobalt/manganese absent from the featured LFP design and iron absent from NMC. Maps and charts remain coordinated.                                                                                                                                 |
| Power comparison     | Si → SiC → GaN distinguishes active compound, manufacturing inputs and silicon substrate. Unverified quantitative series remain unavailable.                                                                                                                                   |
| Mass conversion      | Copper Chile 5,300 kt becomes 5,300,000 t; rhenium Chile 30,000 kg becomes 30 t and U.S. 9,800 kg becomes 9.8 t on the shared scale.                                                                                                                                           |
| Refining gap         | Copper China displays 14,000,000 t in comparison (14,000 kt original). Rhenium refining stays unavailable.                                                                                                                                                                     |
| Display settings     | Opacity slider moves from 30% to 35%; far-side markers exist and use distinct hollow styling. Atlas/natural basemap selection works. Reduced motion disables automatic-rotation control. Reset and zoom controls work.                                                         |
| Sources              | Selection drawer exposes supporting TMS/NASA alloy sources and USGS dates, periods, units, reuse and transformation notes. Full inventory has 33 entries and a local snapshot download. Source tables and representative original publications were inspected during research. |
| Guided tour          | Start, Pause, Resume, Next, final Sources step and Explore freely work; no automatic advance.                                                                                                                                                                                  |
| Share and restore    | Share reports a copied link. Reload restores Bernic Lake and its selected rubidium-clock context. A shared comparison restores nickel as the first mapped constituent.                                                                                                         |
| Responsive layout    | 390×844 mobile, 1024×900 tablet, 1280×900 and 1536×1024 desktop checked. Corrected header overflow; no document horizontal overflow remained. Mobile comparison stacks; changing technology leaves comparison and resets to the globe.                                         |
| Runtime console      | No application errors or warnings observed in the tested journeys.                                                                                                                                                                                                             |

## Visual review

See `preview-desktop.jpg`, `preview-mobile.jpg`, `preview-compare.jpg` and the design fidelity ledger in `DESIGN.md`. The Earth, toolbar, selected material and source context were inspected for overlap and readability. The mobile header was corrected after an actual overflow check. Browser captures are saved after the viewport settles.

## Precise remaining limits

- Historical, curated MRDS coverage and only eight commodity tables; this is not a complete global inventory. See `SOURCES.md` for scientific gaps and excluded quantities.
- Browser testing used one Chromium-based in-app environment, not a cross-browser/device lab. Touch layout was verified through a mobile viewport; no physical-phone performance claim is made.
- WebGL fallback is implemented and reviewed but WebGL failure was not forced in this enabled browser. The SVG map and accessible site browser were directly exercised.
- No Lighthouse score or field performance benchmark is claimed. The uncompressed data-bearing JavaScript and Three.js chunks exceed Vite's default 500kB advisory; compressed JavaScript is roughly 280kB, plus local basemap assets. The full raw research archive is not served to the browser.
- This is a local runnable preview, not a public hosted deployment. Source links require a network connection; all core interactive data are local. URLs expect origin-root hosting.

## Tonnage lens and creator-credit extension — 6 September 2026

- Production build and data validator pass with 29 resource assessments and 33 sources. All 13 tests pass. Regenerating from the pinned source inputs preserves the snapshot hash above.
- Desktop at 1536×1024: six lithium bars and all six country labels fit in the panel; no document horizontal overflow. The globe leaves the expanded panel its own space. Additional caveats and source link remain scrollable within the card.
- Clicking Australia updates the hero and selection: 92,000 t mine output, 8.4 million t reserve stock, 10 million t identified resources. World view restores 37 million t reserves and 150 million t measured-and-indicated lithium resources. Undiscovered lithium remains unquantified.
- Copper world view shows 980 million t reserve stock (2026 edition), 1.5 billion t identified unextracted resources and 3.5 billion t undiscovered estimate, both labelled as the 2015 assessment cited in MCS 2026. No summation is performed.
- Copper China refinery output displays 14,000,000 t from the original 14,000 kt. The model tests verify selected-country resource gaps do not inherit world values and a selected withheld U.S. lithium observation remains available without becoming zero.
- Map switch preserves Australia and 92,000 t; collapse and reload preserve the collapsed panel. Resource tab and material also restore after reload. Reduced-motion control changes the computed bar transition from 0.42 s to 0 s.
- Mobile at 390×844: panel starts collapsed, expands inline below the globe, and has no panel or document horizontal overflow. Resource labels, unknown values and credits remain accessible. The full-page capture starts at scroll zero to keep the sticky header in its expected position.
- Credits shows Himanshu Saxena, implementation and scientific/asset acknowledgements. Its source action opens the 33-entry inventory. The resource source arrow opens the commodity chapter and Appendix C with distinct dates and definitions. Escape dismisses the dialogs.
- No runtime console entries were returned during these checks. The initial stale local preview tab was replaced after restarting its stopped server; the updated app then loaded and was exercised successfully.

Updated visual evidence: `preview-tonnage-desktop.jpg`, `preview-tonnage-mobile.jpg`, `preview-resources.jpg`, `preview-credits.jpg`. Existing screenshots record the earlier core-app verification. Browser/device and coverage limitations above still apply.

## Geography and battery workflow follow-up — 10 September 2026

The local Vite app was exercised with Playwright against an installed headless Chrome. No new browser package or checked-in test harness was added. The run covered desktop plus 1024px, 920px and 390px boundary viewports.

- All three reader starting points moved focus to distinct technology, comparison and evidence sections. A 100 kWh anode/graphite refining selection survived Earth, flat-map China selection, reload and return to the study. Aluminum-collector return and explicit reserves-to-mining normalization were also checked.
- The legacy `view=translucent` URL opened two linked opaque hemispheres. At the checked nickel state, all 125 filtered records were represented by 20 numbered or single-record symbols. A nine-member group opened every member, supported keyboard member selection and left focus on the newly visible selected marker.
- Country and site previews appeared on hover and keyboard focus with actual measure/source or historical-inventory metadata. Escape dismissed the preview until the pointer left and re-entered. Opposite-hemisphere Brazil hover and selection, viewport-local raycasting and clean console output were checked.
- The flat-map target size, 920px stacked-hemisphere label boundary, and 390px grouped-list scrolling and horizontal overflow checks passed after correction. JSON export retained the study selection and evidence.
- `npm test` passed 24/24 tests, including record retention, viewport separation, transitive grouping and supported site-type semantics. `npm run validate:data` passed with 921 sites, 231 statistics, 29 resource assessments and 33 sources. `npm run build` passed TypeScript and Vite compilation with the existing large-chunk advisory.

These checks used viewport emulation rather than a physical touch device and one Chromium engine rather than Safari or Firefox. The existing WebGL-failure, field-performance and source-network limits above remain unchanged. Temporary screenshots and scripts were kept outside the repository.
