# Material Earth

**Connect modern hardware to the physical materials, geography, and industrial stages behind it.**

Material Earth is an open-source, zero-backend React / TypeScript / Three.js visualization platform that pairs interactive engineering dissections with source-backed mineral geography, dated country statistics, and parametric design comparisons. Everything runs locally in the browser—no backend, API keys, or tile tokens required.

> **Live demo:** https://material-earth-astra.netlify.app/

![Material Earth — 3D globe, geodesic supply routes, and isometric hardware cutaways](public/material-earth-social.jpg)

---

## What's Inside

| Experience | What You Can Explore |
| :--- | :--- |
| **Interactive 3D Globe & Product Routes** | Three.js Earth with atmospheric Fresnel rim, starfield, click-to-fly itinerary stops (`Surface`, linked `Both sides` hemispheres, flat `Map` / WebGL fallback, and `Statistics` views) tracing **18 product designs** across **9 technology families** with regional detail insets and source links. |
| **Interactive Isometric Hardware Instruments** | Multi-part interactive isometric bench instruments across all **9 technology families** (`Fig 01`–`Fig 09`, built with an MIT-licensed isometric SVG kit) linking every physical assembly directly to its material and geographic evidence. |
| **3D Permanent-Magnet Traction Motor Cutaway** | Interactive toon-shaded 3D cutaway (adapted from the MIT-licensed Inkworks renderer) with live rotor spin, rotating stator field vector, direct 3D part picking, 2D end-view toggle, and direct links to neodymium, copper, and iron evidence. Accessible in one click from **Guided exploration → Traction motor cutaway (3D)**, the motor inspector, Search, or the **Ornans, France** stop. |
| **NMC811 vs. LFP Battery Design Study** | Parametric **1–200 kWh** comparison built from Argonne National Laboratory `ANL-24/06` Table 12, interactive isometric planar cell bench with live `kWh` dial gauge, 5-step evidence coverage strip (`Requirement → Mining → Refining → Battery-grade conversion → Supplier allocation`), CSV/JSON lineage exports, and round-trip Earth view bridge. |
| **Tonnage Lens & Known vs. Unknown** | Zero-based linear country equalizer bars, three-country concentration signal, and non-additive separation of **Reserves**, **Identified resources**, and **Undiscovered estimates** (including USGS copper's 2015 global assessment). |
| **921 Historical Mineral Sites (USGS MRDS)** | Curated, deterministically sampled historical locations with scale-aware symbol grouping, member lists, and direct links to original MRDS records. |
| **Ask Material Earth & Global Search** | Deterministic, zero-hallucination local lookup (`Ask`) supporting country observations, two-country comparisons, follow-up queries, material uses, historical sites, and `1–200 kWh` battery queries—plus instant `Cmd/Ctrl+K` search across all records. |

### Technology Families Covered

Batteries (`NMC`, `LFP`) · Electric motors (`Permanent-magnet NdFeB`, `Induction`) · Semiconductors (`Silicon logic`, `Silicon power`, `SiC`, `GaN`) · Gas turbines (`CMSX-4`, `René N4`) · Aerospace alloys (`Ti-6Al-4V`, `6-4 ELI`) · Infrared & optics (`Germanium IR`, `Optical fibre`) · Hydrogen (`PEM electrolyser`) · Superconducting magnets (`Nb-Ti`, `Nb₃Sn`) · Atomic clocks (`Rb-87 vapor cell`).

---

## Epistemic & Scientific Rigor

Material Earth is built to be **verifiably honest** about what published data support and where coverage stops:

- **Missing ≠ Zero ≠ Withheld:** Unavailable and USGS-withheld (`W`) figures are never coerced to `0`.
- **Non-additive stock classes:** Reserves, identified resources, and undiscovered resource assessments are never summed or subtracted to fabricate an "unexplored" remainder.
- **Explicit route confidence:** Every route is labeled as a **Documented supply example**, **Announced project**, or **Illustrative sequence**.
- **No fabricated supplier edges:** Country production tables stay at country scale and are never attributed to individual historical mines or claimed as a specific battery's suppliers.
- **Reproducible, SHA-256-pinned provenance:** All upstream source archives are pinned by SHA-256 in [`data/source-manifest.json`](data/source-manifest.json), with 34 source entries inspectable inside the app's **Sources** drawer.

### Current Data Snapshot & Scope

- **Commodity snapshot:** Revision **`2026-11-24.1`** (retrieved **6 September 2026 UTC**), using **USGS MCS 2026 v1.3** (revised **27 May 2026**; 2025 production/refining estimates, 2026 reserve stocks).
  - 9 technology families, 18 variants, 36 materials, 921 unique historical MRDS sites (from 922 retained records; systematic MRDS updates ceased in 2011), 231 dated country/aggregate statistic records across 8 reviewed materials (`lithium`, `nickel`, `cobalt`, `copper`, `manganese`, `natural graphite`, `niobium`, `rhenium`; copper includes refining), and 29 resource-assessment records (`lithium` identified resources, `copper` 2015 global identified/undiscovered assessment).
- **Product routes:** Revision **`routes-2026-11-24.1`** ([`src/data/routes.ts`](src/data/routes.ts)).
- **Battery design model:** **`anl-nmc811-lfp-2023-v1` v1.0.0** (reviewed **9 September 2026**), transcribed from Argonne `ANL-24/06` Table 12 (BatPaC values accessed **5 May 2023**).

See [docs/SOURCES.md](docs/SOURCES.md) for the complete source inventory and explicit coverage gaps.

---

## Quick Start

Requires **Node.js 22.12+** (or current LTS) and npm.

```sh
npm ci
npm run dev
```

Open **http://127.0.0.1:4376**.

For a production build and local preview:

```sh
npm run build
npm run preview
```

> Netlify runs `npm run build` and publishes the untracked `dist/` directory at the origin root (asset paths are root-relative). Do not open `dist/index.html` directly via `file://`.

## Verify & Reproduce

```sh
npm run validate:data         # Validates snapshot schema, provenance, coordinates & contracts
npm test                      # Runs automated unit & regression suite (33 tests)
python3 scripts/validate-mrds.py  # Cross-checks all 921 normalized sites against retained MRDS CSV
npm run build                 # TypeScript check (tsc -b) + Vite production bundle
```

To reproduce the local snapshot from pinned upstream archives, see [docs/INGESTION.md](docs/INGESTION.md).

---

## Project Structure

- `src/App.tsx` & `src/state.ts` — Application shell, view coordination, and shareable URL state
- `src/components/Globe.tsx` & `GlobeRoutes.ts` — On-demand Three.js spherical Earth, paired hemispheres, and animated great-circle routes
- `src/components/TractionMotorExplainer.tsx`, `tractionMotorScene.ts`, `inkMotorRenderer.ts` — Interactive 3D toon-shaded permanent-magnet motor cutaway & 2D end-view fallback
- `src/components/BatteryCompare.tsx` & `BatteryCell.tsx` — Parametric NMC811 vs. LFP comparison study & exports
- `src/components/TonnagePanel.tsx` — Zero-baseline equalizer bars & Known/Unknown resource lens
- `src/data/` — Bundled snapshot (`snapshot.json`), product routes (`routes.ts`), battery model (`battery-model.json`), and deterministic Q&A engine (`ask.ts`)
- `scripts/` — Source fetcher, snapshot builder, data validators, and `node:test` suites
- `src/credits.ts` — Centralized creator attribution and optional repo/contact/newsletter links

### Documentation

- [Source inventory and coverage gaps](docs/SOURCES.md)
- [Battery design model and assumptions](docs/BATTERY-MODEL.md)
- [Snapshot ingestion and audit guide](docs/INGESTION.md)
- [Design and runtime architecture](docs/DESIGN.md)
- [Verification and QA record](docs/QA.md)
- [Two-minute demo script](docs/DEMO.md)
- [Third-party asset and renderer notices](THIRD_PARTY_NOTICES.md)

---

## Custom Interactive Explainers & Digital Product Passports

Material Earth is open-source software created by **Himanshu Saxena**.

If your team builds hardware, batteries, clean energy, robotics, or **EU Digital Product Passport / Battery Passport** interfaces and wants a bespoke interactive 3D cutaway, parametric trade-off calculator, or source-backed supply-chain explorer, fixed-scope custom builds are available.

- Configure your live contact, newsletter, and GitHub links in [`src/credits.ts`](src/credits.ts) to enable direct links in the app's footer and Credits dialog.

## License & Attribution

Application source code is released under the **[MIT License](LICENSE)** (© 2026 Himanshu Saxena).

Public-domain U.S. government datasets (USGS, DOE, NASA), Natural Earth cartography, cited research publications, and third-party software/renderer components (including the MIT-licensed Inkworks toon/edge renderer in [`public/licenses/inkworks.txt`](public/licenses/inkworks.txt)) retain their respective licenses and terms. See [`THIRD_PARTY_NOTICES.md`](THIRD_PARTY_NOTICES.md).
