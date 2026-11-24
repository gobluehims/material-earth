# Snapshot ingestion and audit

The application ships with a complete, validated local snapshot. Rebuilding research data is optional; `npm ci` and `npm run dev` do not download the raw archive.

## Reproduce this exact snapshot

From the app directory, with Python 3.10+:

```sh
python3 scripts/fetch-sources.py
python3 scripts/build-snapshot.py
python3 scripts/validate-mrds.py
npm run validate:data
npm test
npm run build
```

Both Python ingestion scripts accept `--source-dir /absolute/path/to/original/files`. By default the original inputs are downloaded into `work/sources/` (roughly 69 MB). Python's standard library is sufficient. `fetch-sources.py` checks each download against SHA-256 hashes in `data/source-manifest.json` before saving it. The builder independently verifies the same inputs. A changed release stops the process; it never silently imports a different report.

The four pinned original files are the official MRDS CSV archive, MCS 2026 PDF, DOE 2023 assessment PDF and NASA TM-2009-215819 PDF. Supplemental engineering publications are linked in the source inventory and paraphrased in the curated relationship definitions; copyrighted figures are not bundled. An inaccessible URL should be retried through its official publication landing page or the reviewed local file, preserving the hash. Do not bypass a changed-source error by automatically accepting a new hash.

The original raw archive is deliberately excluded from the deliverable and browser payload. `data/mrds-selected.csv` retains all original columns for the 922 sampled source records. Their merged presentation has 921 sites. The downloaded snapshot under `public/data/` is identical in meaning to `src/data/snapshot.json`.

## How data are normalized

**Country statistics:** The eight reviewed MCS country tables are transcribed explicitly in `scripts/build-snapshot.py`. This is a human-reviewed transcription pipeline, not an automatic PDF-to-number scraper. The script records PDF page, publication revision, original units, contained-material basis, qualifiers and footnote caveats. Selected public-domain table text is retained in `data/audit/` for convenient review. PDF page numbers differ from printed page numbers by four in these chapters.

Superscript footnotes are removed, never concatenated with values. For example Australia's lithium reserves are 8,400,000 t, while the JORC-equivalent footnote specifies 5,100,000 t. They are not interchangeable. Source dashes explicitly defined as zero become zero; `W` stays withheld; `NA`, “Small” and “Large” stay unquantified; `>` stays a lower bound. Rounded world totals remain source totals, even when country sums differ. “Other countries” and world totals stay aggregates and are never point coordinates.

Production/refining `year` means reporting year (2025). For reserves, `year` is 2026 and `yearBasis` is “publication edition”; it is not a claimed measurement date for every deposit. Source publication and snapshot retrieval dates remain separate. `meta.revision` identifies the local dataset version. Increment it when correcting transcription or provenance against the same pinned inputs. The UI labels reserve stocks accordingly.

**Resource assessments:** The separate `resourceAssessments` collection transcribes the World Resources paragraphs on MCS PDF pages 123 (lithium) and 77 (copper). It retains category, country, value, original unit, year, year basis, readable period, qualifier, contained-material basis, source and note. Lithium includes 27 measured-and-indicated observations from the 2026 edition; copper includes two world estimates as of 2015. Unknown countries/categories have no invented record. The world copper identified value excludes past production. These observations are not summed or subtracted to manufacture an unexplored remainder. Appendix C definitions are a separate source entry.

The floating panel uses `src/data/tonnage.mjs` for country ranking and independent stock observations. It converts t/kt/kg to metric tonnes through the same tested conversion as comparison. The selected country remains visible even below the top six, withheld values remain null, and resource rows never inherit a world estimate for a selected country. Bar animation follows data changes only and supports reduced motion.

**MRDS geography:** Read actual `dep_id`, `site_name`, `latitude`, `longitude`, `country`, `commod1..3`, `dev_stat`, `oper_type`, `score`, `dep_type` and source URL. Ignore records without valid nonzero coordinates. Link materials only through commodity fields, not mentions in reference prose. Normalize the legacy commodity name “Niobium (Columbium)” to niobium. Country-name aliases align common names with Natural Earth polygons.

Select reproducibly by information score, country and stable source ID. Seed at most 70 records per material, at most three per material/country and one per 5-degree cell. Merge the union and retain all co-commodity relationships; consequently final per-material counts can exceed those seed limits. This is a geographically spread demonstration subset, not a representative statistical sample or a completeness ranking. The globe and flat map group overlapping interaction targets at the current projection scale; every included record remains an inspectable member and numbered symbols report record counts. The site browser also exposes every included record.

Historical `Producer` / `Past Producer` records are presented as mines; `Prospect` is a deposit/prospect category; `Occurrence` stays occurrence. `Plant` or `oper_type=Processing Plant` is a processing facility. Unknown status remains an unclassified historical record. None establishes current operation. Exact case-insensitive name/latitude/longitude duplicates are merged, with `duplicateSourceIds` preserving lineage; nearby but nonidentical records are not merged. Farallon Negro is the one exact duplicate pair in this subset.

`validate-mrds.py` checks every normalized coordinate, name, material link and merged original ID against the retained CSV. Geographic presence is never converted into mine output or an assumed supply route.

**Engineering relationships:** Technology → variant → component → material links each carry a role, status and source IDs. Featured composition is qualitative unless an explicit published alloy fact is cited. Required, optional and manufacturing-input relationships are distinct. Alternative designs are explained in prose. The turbine examples use TMS Tables I/II for exact constituent inclusion: CMSX-4 includes Re/Hf; René N4 omits these and includes Nb (Cb). Schematics are educational illustrations, not scanned or measured geometry.

**Mass conversion:** Original t, kt and kg remain in the snapshot and individual-material statistics. Commodity comparison invokes the tested `src/data/units.mjs`: 1 kt = 1,000 t; 1 kg = 0.001 t. It preserves nulls and rejects unsupported units. No ore-to-contained-metal, oxide-to-element or proprietary bill-of-material conversion is performed. The separate battery design study uses published kg/kWh × selected kWh, with scope and method described in `BATTERY-MODEL.md`.

**Battery design study:** `src/data/battery-model.json` is the canonical reviewed transcription of the NMC811-G and LFP-G columns of Argonne ANL-24/06, Table 12. It is separate from the September 6 commodity snapshot. `src/data/battery.mjs` performs capacity scaling, country-share validation, and CSV/JSON export. The source registry merges this model's evidence record for the UI without changing the downloadable commodity snapshot. When updating, visually check the actual PDF table, retain source literals (including dashes), revise the model ID/version, source locator, period, review date and PDF checksum, and update the independent numeric regression cases in `scripts/battery.test.mjs`. Do not replace unknown values with zero or infer a natural/synthetic graphite split.

## Update deliberately

1. Inspect the new official release, schema, reuse terms and reporting periods.
2. Save new original files separately and review table values, units, qualifier legends and footnotes.
3. Update source metadata, curated tables, snapshot date and the reviewed manifest hashes together. A new release may require changing labels and supported measures.
4. Rebuild, run every validator and test, then review source changes and representative UI states. Update regression fixtures only when the source supports the new values.
5. Inspect coordinates, duplicate resolutions, unknown values and comparison bases. Record new coverage gaps in `docs/SOURCES.md`.

Adding a technology requires data and a reusable component diagram; adding statistics requires an explicit source basis and compatible measure. Geochemical samples, manufacturing capacity and projections would need separate schemas and views before ingestion. Additional resource assessments must retain their own classification, scope and assessment date in the dedicated schema.
