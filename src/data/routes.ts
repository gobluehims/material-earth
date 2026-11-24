import { geoDistance, geoInterpolate } from "d3-geo";

export const routesRevision = "routes-2026-11-24.1";

export type RouteStop = {
  city: string;
  lat: number;
  lon: number;
  stage: string;
};
export type ProductRoute = {
  title: string;
  kind: "illustrative" | "announced" | "documented";
  stops: readonly RouteStop[];
  sources: readonly { label: string; url: string }[];
  note?: string;
};

const stop = (
  city: string,
  lat: number,
  lon: number,
  stage: string,
): RouteStop => ({ city, lat, lon, stage });

const siliconChip: ProductRoute = {
  title: "Silicon-chip manufacturing stages",
  kind: "illustrative",
  stops: [
    stop("Chandler, United States", 33.31, -111.84, "Wafer fabrication"),
    stop("Penang, Malaysia", 5.35, 100.3, "Assembly and test"),
  ],
  sources: [
    {
      label: "Intel manufacturing locations",
      url: "https://www.intel.com/content/www/us/en/support/articles/000089875/programs/intel-corporation.html",
    },
  ],
  note: "Intel identifies each site’s role. The selected device’s production chain is unspecified.",
};

const jetBlades: ProductRoute = {
  title: "Jet-engine production stages",
  kind: "illustrative",
  stops: [
    stop(
      "Rotherham, United Kingdom",
      53.43,
      -1.36,
      "Single-crystal blade casting",
    ),
    stop(
      "Derby, United Kingdom",
      52.92,
      -1.48,
      "Trent engine assembly and testing",
    ),
  ],
  sources: [
    {
      label: "Rolls-Royce advanced casting facility",
      url: "https://www.rolls-royce.com/media/press-releases-archive/yr-2012/120621-advanced-casting-facility-rotherham.aspx/1000",
    },
    {
      label: "Rolls-Royce engine production test facility",
      url: "https://www.rolls-royce.com/media/our-stories/discover/2023/poweroftrent-how-does-our-production-test-facility-work.aspx",
    },
  ],
  note: "Named facilities illustrate industry stages. Use of the selected alloy at those facilities is unspecified.",
};

const titaniumMill: ProductRoute = {
  title: "Aerospace titanium mill products",
  kind: "illustrative",
  stops: [
    stop(
      "Morgantown, United States",
      40.16,
      -75.9,
      "Alloy melt, ingot and slab",
    ),
    stop(
      "Toronto, United States",
      40.46,
      -80.6,
      "Mill-product conversion and certification",
    ),
  ],
  sources: [
    {
      label: "TIMET Morgantown certification",
      url: "https://www.timet.com/documents/quality/morgantown/morgantown-as-iso.pdf",
    },
    {
      label: "TIMET Toronto certification",
      url: "https://www.timet.com/documents/quality/toronto/toronto-as-iso.pdf",
    },
    {
      label: "TIMET aerospace titanium sheet",
      url: "https://www.timet.com/products/sheet.html",
    },
  ],
  note: "The certifications identify production capabilities. Grade-specific transfers and aircraft customers are unspecified.",
};

export const productRoutes: Readonly<Record<string, ProductRoute>> = {
  nmc: {
    title: "Lithium for batteries",
    kind: "documented",
    stops: [
      stop("Pilgangoora, Australia", -21.16, 118.9, "Spodumene concentrate"),
      stop("Port Hedland, Australia", -20.31, 118.6, "Concentrate export"),
      stop(
        "Gwangyang, South Korea",
        34.94,
        127.7,
        "Lithium hydroxide refining",
      ),
    ],
    sources: [
      {
        label: "PLS chemical facility",
        url: "https://www.pls.com/assets/p-pls-chemical-facility",
      },
      {
        label: "PLS 2024 annual report",
        url: "https://www.pls.com/storage/announcements/2024-annual-report-incorporating-appendix-4e-2024-08-26.pdf",
      },
    ],
    note: "PLS reports the first Port Hedland–Gwangyang shipment in 2023. Reference cell suppliers are unspecified.",
  },
  lfp: {
    title: "Lithium carbonate for batteries",
    kind: "documented",
    stops: [
      stop(
        "Salar de Atacama, Chile",
        -23.5,
        -68.25,
        "Lithium brine concentration",
      ),
      stop(
        "Salar del Carmen, Chile",
        -23.57,
        -70.22,
        "Lithium carbonate production",
      ),
      stop("Mejillones, Chile", -23.1, -70.45, "One listed export port"),
    ],
    sources: [
      {
        label: "SQM technical report, pp. 157–158",
        url: "https://ir.sqm.com/static-files/3dc5b22f-a183-49e7-abc9-8b3d44901aed",
      },
    ],
    note: "SQM reports truck transfer from the salar to the plant and names alternative export ports. Reference cell suppliers are unspecified.",
  },
  ndfeb: {
    title: "Coradia permanent-magnet traction",
    kind: "illustrative",
    stops: [
      stop("Ornans, France", 47.1, 6.14, "Permanent-magnet traction motor"),
      stop("Reichshoffen, France", 48.93, 7.67, "Train design and assembly"),
    ],
    sources: [
      {
        label: "Alstom 2015 product declaration, p. 6",
        url: "https://www.alstom.com/sites/alstom.com/files/2018/07/12/coradia_polyvalent_-_environmental_product_declaration_-_nov_2015.pdf#page=6",
      },
    ],
    note: "The declaration identifies the two facilities and the motor type. Permanent-magnet composition is unspecified.",
  },
  induction: {
    title: "Model S production in 2015",
    kind: "illustrative",
    stops: [
      stop(
        "Fremont, United States",
        37.55,
        -121.99,
        "Motor and vehicle manufacture",
      ),
      stop(
        "Tilburg, Netherlands",
        51.56,
        5.08,
        "European final assembly and testing",
      ),
    ],
    sources: [
      {
        label: "Tesla 2015 annual filing",
        url: "https://ir.tesla.com/_flysystem/s3/sec/000156459016013195/tsla-10k_20151231.html",
      },
      {
        label: "Tesla European assembly announcement",
        url: "https://ir.tesla.com/press-release/tesla-motors-announces-major-european-distribution-center",
      },
    ],
    note: "The sources describe Tesla’s historical induction motors and the two facilities’ production roles.",
  },
  "silicon-logic": siliconChip,
  "silicon-power": siliconChip,
  "sic-power": {
    title: "Silicon carbide materials and devices",
    kind: "illustrative",
    stops: [
      stop("Durham, United States", 36.0, -78.9, "Silicon carbide materials"),
      stop(
        "Marcy, United States",
        43.17,
        -75.29,
        "Silicon carbide device fabrication",
      ),
    ],
    sources: [
      {
        label: "Wolfspeed operations and quality certifications",
        url: "https://www.wolfspeed.com/company/about/quality/",
      },
    ],
  },
  "gan-power": {
    title: "GaN power-device development",
    kind: "illustrative",
    stops: [
      stop("Ottawa, Canada", 45.42, -75.7, "Power-device design"),
      stop(
        "Hsinchu, Taiwan",
        24.81,
        120.97,
        "Manufacturing supply-chain management",
      ),
    ],
    sources: [
      {
        label: "GaN Systems 2022 certification, p. 2",
        url: "https://gansystems.com/wp-content/uploads/2022/08/ISO_9001-2015_certification_FS710826_exp_20251001-.pdf#page=2",
      },
    ],
    note: "The 2022 certificate describes both locations’ roles. The diagram illustrates the stages.",
  },
  cmsx4: jetBlades,
  "rene-n4": jetBlades,
  ti64: titaniumMill,
  "ti64-eli": titaniumMill,
  "ir-optics": {
    title: "Germanium infrared optics",
    kind: "illustrative",
    stops: [
      stop(
        "Quapaw, United States",
        36.95,
        -94.79,
        "Germanium refining and crystal growth",
      ),
      stop("Dundee, United Kingdom", 56.46, -2.97, "Infrared optical coating"),
    ],
    sources: [
      {
        label: "Umicore site directory",
        url: "https://www.umicore.com/en/locations/all-sites/",
      },
    ],
  },
  fiber: {
    title: "Optical fibre to cable",
    kind: "illustrative",
    stops: [
      stop(
        "Wilmington, United States",
        34.23,
        -77.94,
        "Optical fibre manufacture",
      ),
      stop(
        "Hickory, United States",
        35.73,
        -81.34,
        "Optical cable manufacture",
      ),
    ],
    sources: [
      {
        label: "Corning optical cable campus",
        url: "https://www.corning.com/worldwide/en/about-us/news-events/corning-opens-optical-cable-manufacturing-campus-in-north-carolina-to-accelerate-broadband-buildouts-and-connect-the-unconnected.html",
      },
    ],
  },
  "rubidium-clock": {
    title: "Galileo navigation payload",
    kind: "documented",
    stops: [
      stop(
        "Guildford, United Kingdom",
        51.24,
        -0.57,
        "Navigation payload integration",
      ),
      stop("Bremen, Germany", 53.08, 8.8, "Satellite integration"),
    ],
    sources: [
      {
        label: "SSTL 2012 payload delivery",
        url: "https://www.sstl.co.uk/media-hub/latest-news/2012/sstl-delivers-payload-for-first-galileo-foc-satellite",
      },
      {
        label: "ESA Galileo timing technology",
        url: "https://www.esa.int/Applications/Satellite_navigation/Galileo/Galileo_technology_developments3",
      },
    ],
  },
  pem: {
    title: "Normand’Hy electrolyser project",
    kind: "announced",
    stops: [
      stop("Berlin, Germany", 52.52, 13.41, "PEM stack manufacture"),
      stop(
        "Port-Jérôme-sur-Seine, France",
        49.49,
        0.57,
        "Normand’Hy electrolyser project",
      ),
    ],
    sources: [
      {
        label: "Siemens Energy supply agreement",
        url: "https://www.siemensenergy.com/global/en/home/press-releases/250%2C000-tons-less-CO2-thanks-to-renewable-hydrogen.html",
      },
    ],
  },
  nbti: {
    title: "LHC upgrade Nb-Ti dipole",
    kind: "documented",
    stops: [
      stop("Tsukuba, Japan", 36.08, 140.11, "KEK dipole testing"),
      stop("Geneva area, Switzerland", 46.23, 6.05, "CERN dipole delivery"),
    ],
    sources: [
      {
        label: "KEK Nb–Ti dipole testing",
        url: "https://www2.kek.jp/arl/en/highlight-en/e20260821/",
      },
      {
        label: "CERN magnet delivery record",
        url: "https://hilumilhc.web.cern.ch/magnet-deliveries-kicking-off-the-year/",
      },
    ],
  },
  nb3sn: {
    title: "LHC upgrade Nb₃Sn focusing magnet",
    kind: "documented",
    stops: [
      stop(
        "Batavia, United States",
        41.85,
        -88.31,
        "Fermilab assembly and testing",
      ),
      stop("Geneva area, Switzerland", 46.23, 6.05, "CERN magnet delivery"),
    ],
    sources: [
      {
        label: "Fermilab 2023 magnet delivery",
        url: "https://news.fnal.gov/2023/12/first-u-s-built-focusing-magnet-for-lhc-upgrade-arrives-at-cern/",
      },
    ],
  },
};

export function routeLegs(route: ProductRoute) {
  return route.stops.slice(1).map((to, i) => {
    const from = route.stops[i];
    const start: [number, number] = [from.lon, from.lat];
    const end: [number, number] = [to.lon, to.lat];
    return {
      interpolate: geoInterpolate(start, end),
      distance: geoDistance(start, end),
    };
  });
}

export function isRegionalRoute(route: ProductRoute) {
  return route.stops.every((from) =>
    route.stops.every(
      (to) => geoDistance([from.lon, from.lat], [to.lon, to.lat]) < 0.16,
    ),
  );
}
