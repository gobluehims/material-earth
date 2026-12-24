# NMC811–LFP battery design study

The study compares selected electrode material quantities at a common battery-capacity basis. It is a reference calculation, not a commercial pack specification, complete bill of materials, supplier-tracing system, or new BatPaC simulation.

## Source and vintage

Argonne National Laboratory, **Securing Critical Materials for the U.S. Electric Vehicle Industry**, ANL-24/06 (2024), **Table 12, printed p. 83 / PDF p. 101**. [Original report](https://publications.anl.gov/anlpubs/2024/03/187907.pdf#page=101).

The table attributes its material intensities to BatPaC data accessed **May 5, 2023**. Both the NMC811-G (Energy) and LFP-G (Energy) columns were visually checked against the original PDF on **September 9, 2026**. Source SHA-256: `75e1a3b01de0545418c8f7e034c0b4c5bd5339365e229ae89f7eacdf15e360e0`.

Only factual values are transcribed with attribution; the report's text, figures, proprietary inputs and model software are not redistributed. The source record does not assert a blanket public-domain license.

## Quantities and interpretation

| Input             | NMC811-G kg/kWh | LFP-G kg/kWh |
| ----------------- | --------------: | -----------: |
| Cathode lithium   |            0.10 |         0.10 |
| Cathode nickel    |            0.70 |            — |
| Cathode cobalt    |            0.09 |            — |
| Cathode manganese |            0.08 |            — |
| Anode graphite    |            0.98 |         1.09 |

The source puts lithium with the cathode; its value is not presented as whole-pack lithium including electrolyte. Source dashes for LFP nickel, cobalt and manganese are retained and interpreted as absence from the defined cathode. The UI calls this **Not in cathode**, rather than a zero for the complete pack.

LFP's iron and phosphorus, current collectors, electrolyte and separator are not quantified in this table. Qualitative links use the existing DOE battery/critical-materials evidence. Their quantities remain null. Graphite's natural/synthetic split is unspecified.

`kg = published kg/kWh × selected kWh`

The default 75 kWh example therefore yields 52.5 kg cathode nickel for NMC811, 7.5 kg cathode lithium for each design, and 73.5 / 81.75 kg anode graphite. The 1–200 kWh input range is an interface constraint, not a source validity interval. Scaling retains fixed published intensities; cell dimensions and pack designs are not reoptimized. There is no nominal-to-usable energy conversion.

**Uncertainty is not quantified by Table 12.** Its rounded point values are neither confidence bounds nor guarantees for commercial cells. No uncertainty band is invented. No total material mass, pack mass, range, cost, carbon intensity or performance equivalence is calculated.

## Geographic context

The study reuses the independently reviewed **2025 estimates in USGS MCS 2026**. Engineering and geography therefore have separate reference periods. Production, refining, and battery-grade conversion are distinct stages. Only copper has reviewed refining coverage in this snapshot; no mining series is substituted for refining.

Country share is `country output / published world output × 100`, only when period, unit, contained-material basis and source match, both values are compatible numeric observations, and the world denominator is positive. Unknown or withheld countries remain unknown. The function does not sum known countries to fabricate a world total. Relevant source footnotes accompany the denominator; lithium's world output excludes withheld U.S. production.

The natural-graphite map excludes synthetic graphite, while the battery model does not allocate graphite by origin. Country shares are **commodity context**, not shares of the modeled battery's sourcing. No supplier edge, country allocation, procurement risk score or missing-stage concentration is inferred.

## State and exports

The URL preserves capacity, component filter, selected material, stage and country while moving from the study into Earth and back. The persistent return bridge bypasses the study’s default-selection action. Because the study exposes mining and refining context, a reserve view explicitly returns as mining rather than silently displaying a different stage. The original qualitative variant/material comparisons remain under **Other comparisons**.

CSV includes all model rows, source literals, statuses, intensities, scaled kg, differences, formula, vintage, source locator, uncertainty and scope. Null numeric fields are blank. JSON includes the same comparison plus the current selection, relevant unmodified mining/refining observations, and all referenced source records. The old `/data/snapshot.json` remains the original commodity/relationship snapshot; the battery model is exported through the study.

Data lives in `src/data/battery-model.json`; calculations and exports in `src/data/battery.mjs`; rendering in `src/components/BatteryCompare.tsx`. `scripts/battery.test.mjs` checks transcription, scaling, null/absence semantics, denominator compatibility and export lineage.

## Cell illustration and comparison journey

The comparison uses one shared, representative planar cell section for both chemistries, rather than assigning either a commercial cell shape. Its order is copper collector → graphite anode → porous separator → cathode → aluminium collector. Collector roles follow the existing DOE-backed relationships in the snapshot. Electrolyte fills pore space across both electrodes and the separator, following the existing [DandeLiion reference, introduction and Figure 1](https://arxiv.org/pdf/2102.06534#page=2). It is not drawn as an additional solid sheet. Particle marks, dimensions and thicknesses are illustrative and carry no quantitative encoding.

The selected result uses original table intensities for relative change: `(LFP intensity − NMC811 intensity) / NMC811 intensity × 100`. Only two modeled values with a positive NMC811 baseline produce a percentage; absent, unknown and zero baselines do not. At 75 kWh the graphite result displays 73.5 / 81.8 kg and about 11% more for LFP, while the existing exports retain 81.75 kg and their source literals and provenance. No model input or source observation changed in this interface pass.

The geography action moves keyboard focus to the existing map section and names its stage explicitly. An unavailable refining selection stays unavailable when the material changes. The URL retains the study capacity, component, material, stage and country when opening Earth view; the persistent return action restores that comparison context. History navigation restores the selection and capacity input, including after an invalid draft. Mobile keeps the comparison identity and capacity in a compact sticky bar, with a direct return from the cell to its selected result. Both system and in-app reduced-motion preferences suppress the new transitions.

Three reader-controlled starting points move keyboard focus to the cell technology, normalized design comparison or evidence section of the same model. A compact five-step coverage strip distinguishes published material requirements, reviewed mining and refining series, battery-grade conversion (linking directly to the separate 6-stage global supply-chain explorer on Stage 2), and unavailable supplier allocation. No country output or global capacity share is converted into an automaker-specific supplier claim.

## Companion 6-stage global supply-chain atlas

The Argonne Table 12 intensity model remains an independent per-kWh engineering calculation (`anl-nmc811-lfp-2023-v1`, v1.0.0) and is never blended into an inferred bill-of-materials supplier allocation. For stage-by-stage global geography beyond commodity mining—spanning Stage 1 raw extraction, Stage 2 exact chemical refining (`Li₂CO₃`/`LiOH·H₂O`, `NiSO₄`, `CoSO₄`, `FePO₄`, `MnSO₄`, spherical graphite), Stage 3 pCAM/CAM/AAM, Stage 4 separators & electrolytes, Stage 5 gigafactories, and Stage 6 recycling—readers can jump directly from `Compare` into the synced 3D globe **6-stage battery supply-chain atlas** (`src/data/supply-chains/batteries.json`, revision `supply-chain-2026-12-22.1`), where every figure carries its own date, scope, status, locator, and primary URL.
