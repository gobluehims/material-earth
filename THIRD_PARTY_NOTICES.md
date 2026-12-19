# Creator and attribution

© 2026 Himanshu Saxena · Material Earth. Creator: Himanshu Saxena. Implementation: built with Astra in Codex. This creator credit does not alter the public-domain status or license terms of government data, publications, software dependencies or other third-party assets listed below.

# Third-party sources and assets

- **Earth texture:** NASA Blue Marble imagery, via Bjørn Sandvik's [WebGL Earth example](https://github.com/turban/webgl-earth), file `images/2_no_clouds_4k.jpg`. The bundled copy is `public/earth.jpg`. See the [NASA Blue Marble 2002 description](https://science.nasa.gov/resource/blue-marble-2002/) and NASA image-use terms. The imagery is used as an illustrative basemap.
- **Country boundaries:** Natural Earth 1:110m, distributed by `world-atlas` 2.0.2. [Natural Earth public-domain terms](https://www.naturalearthdata.com/about/terms-of-use/). The local copy is `public/data/world.json`.
- **USGS / DOE / NASA documents and data:** U.S. government public-domain material, with third-party content excluded from reproduction. Original citations and reporting metadata are retained. Only the selected original MRDS fields, factual table transcriptions and original engineering paraphrases are distributed here.
- **Engineering publications and manufacturer documentation:** Linked and paraphrased with source IDs. TMS, Intel, Infineon, TIMET, CERN and other publisher figures are not reproduced. Generated educational SVG diagrams are original schematic artwork, labelled illustrative.
- **Interface concept:** Generated specifically for this build with OpenAI ImageGen; retained in `docs/design-concept.png` as a design reference, not application data.
- **Code dependencies:** React, Vite, TypeScript, Three.js, D3, topojson-client, world-atlas and Lucide. Exact installed versions are in `package-lock.json`; package license files remain in their npm distributions. No external font download is required.
- **Inkworks renderer.** The traction motor cutaway adapts the three-step toon ramp, mesh feature edges and silhouette shader from the Inkworks kit at commit `8769b7d4191088a94448294d7bd28ae84d34906c`. Copyright © 2026 exploraX. [Pinned renderer source](https://github.com/Moh4696/inkworks-skill/blob/8769b7d4191088a94448294d7bd28ae84d34906c/skills/inkworks/kit/js/kit.js) · [Bundled MIT license](public/licenses/inkworks.txt)
- **Anatomy isometric SVG kit.** The interactive isometric component instruments and planar battery test bench use the MIT-licensed Anatomy isometric projection and solid-shading kit (`src/components/iso/`).
- **Social preview artwork.** `public/material-earth-social.jpg` is generated editorial Open Graph preview artwork for link sharing, not scientific measurement data.
