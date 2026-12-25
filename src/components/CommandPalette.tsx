import { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  Anchor,
  ArrowUpRight,
  Building2,
  CalendarClock,
  ChevronRight,
  Contrast,
  Crown,
  GitBranch,
  Globe2,
  GraduationCap,
  Maximize2,
  MessageCircle,
  Printer,
  Scale,
  Search,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Wrench,
  Zap,
} from "lucide-react";
import {
  canonicalCountry,
  data,
  materialById,
  variantEntries,
} from "../data";
import { askRagAnalyst, type RagAnswer } from "../data/ragEngine";
import { FACILITY_STATE_LABELS, supplyChains } from "../data/supply-chains";
import {
  allAtlasFacilities,
  ECONOMY_DUEL_PRESETS,
  STRESS_TEST_PRESETS,
  TECHNOLOGY_META_BY_ID,
  type AtlasFacility,
} from "../data/supply-chains/atlas";
import { guidedIntelBriefings } from "../data/supply-chains/briefings";
import {
  BYPRODUCT_CASCADES,
  DUAL_SHOCK_PRESETS,
  ENGINEERING_SUBSTITUTIONS,
  HIDDEN_CHAMPION_CATEGORY_LABELS,
  HIDDEN_CHAMPIONS,
  MARITIME_CHOKEPOINTS,
  MATURITY_LABELS,
  type HiddenChampion,
} from "../data/intel-overlays";
import type { Action, State } from "../state";
import { Modal } from "./Dialogs";

type Kind =
  | "all"
  | "action"
  | "champion"
  | "facility"
  | "technology"
  | "material"
  | "country"
  | "site";

type SearchAction = Exclude<Action, { type: "restore" | "patch" }>;

type PaletteItem =
  | {
      key: string;
      kind: "action";
      name: string;
      detail: string;
      badge: string;
      run: () => void;
    }
  | {
      key: string;
      kind: "champion";
      name: string;
      detail: string;
      badge: string;
      champion: HiddenChampion;
    }
  | {
      key: string;
      kind: "facility";
      name: string;
      detail: string;
      badge: string;
      facility: AtlasFacility;
    }
  | {
      key: string;
      kind: "technology" | "material" | "country" | "site";
      name: string;
      detail: string;
      badge: string;
      actions?: SearchAction[];
      study?: "battery" | "motor";
    };

export function CommandPalette({
  initial = "",
  kind: initialKind = "all",
  capacity,
  onSelect,
  onPatch,
  onFlyFacility,
  onFlyChampion,
  onBatteryStudy,
  onMotorExplainer,
  onOpenBriefings,
  onOpenBoardroom,
  onToggleCinema,
  onOpenAskDialog,
  onClose,
}: {
  initial?: string;
  kind?: "all" | "material" | "country" | "technology";
  capacity: number;
  onSelect: (...actions: SearchAction[]) => void;
  onPatch: (patch: Partial<State>) => void;
  onFlyFacility: (fac: AtlasFacility) => void;
  onFlyChampion?: (champion: HiddenChampion, shock?: boolean) => void;
  onBatteryStudy: () => void;
  onMotorExplainer: () => void;
  onOpenBriefings: () => void;
  onOpenBoardroom?: () => void;
  onToggleCinema: () => void;
  onOpenAskDialog: (prefill?: string) => void;
  onClose: () => void;
}) {
  const [query, setQuery] = useState(initial);
  const [kind, setKind] = useState<Kind>(initialKind);
  const [inlineAnswer, setInlineAnswer] = useState<{
    question: string;
    answer: RagAnswer;
  } | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  const totalTechs = supplyChains.length;
  const totalStages = totalTechs * 6;
  const totalFacilities = useMemo(() => allAtlasFacilities().length, []);
  const totalBriefings = useMemo(() => guidedIntelBriefings().length, []);

  const items = useMemo<PaletteItem[]>(() => {
    const quickActions: PaletteItem[] = [
      {
        key: "act-domino-mental-map",
        kind: "action",
        name: "Interactive Causal Domino Mental Map (Country, Company, Dual-Shock & Byproduct Chains)",
        detail:
          "Watch any country cutoff, Hidden Champion halt, dual-shock collision, or host-industry drop cascade tier by tier with green escape hatches",
        badge: "DOMINO MAP",
        run: () => {
          onPatch({
            view: "surface",
            geoLayer: "chain",
            intelScope: "global",
            intelDeck: "stress",
            intelShock: "china-export-controls",
            dualShockB: null,
            championShockId: null,
            showShading: true,
            showPlants: true,
            showArcs: true,
            autoRotate: false,
          });
          onClose();
        },
      },
      {
        key: "act-geology-truth",
        kind: "action",
        name: "Geology & Grade Paradoxes (Class 1 Nickel, Lithium Triangle, Heavy REEs)",
        detail:
          "Why headline tonnage lies: Russia/Indonesia/Ukraine nickel grades, Bolivia’s 23 Mt Salar de Uyuni trap & heavy Dy/Tb ionic clays",
        badge: "GEOLOGY",
        run: () => {
          onPatch({
            view: "surface",
            geoLayer: "chain",
            intelScope: "global",
            intelDeck: "truth",
            intelShock: null,
            dualShockB: null,
            championShockId: null,
            autoRotate: false,
          });
          onClose();
        },
      },
      {
        key: "act-scale-calculator",
        kind: "action",
        name: "Demand & BOM Scale Calculator (AI GW, 10M EVs, 100 GW Solar, Nuclear, Jets)",
        detail:
          "Compute exact tonnes & % of 2025 global annual supply required for real-world buildouts",
        badge: "BOM MATH",
        run: () => {
          onPatch({
            view: "surface",
            geoLayer: "chain",
            intelScope: "global",
            intelDeck: "scale",
            intelShock: null,
            dualShockB: null,
            championShockId: null,
            autoRotate: false,
          });
          onClose();
        },
      },
      {
        key: "act-country-dossier",
        kind: "action",
        name: "Unified Click-Any-Country Dossier (15 Chains · 45 Materials · Flag vs. Owner)",
        detail:
          "Inspect Russia, Ukraine, Bolivia, Indonesia, Morocco, Kazakhstan, China, DRC & 30+ nations in one dependency brief",
        badge: "DOSSIER",
        run: () => {
          onPatch({
            view: "surface",
            geoLayer: "chain",
            intelScope: "global",
            intelDeck: "country",
            intelShock: null,
            autoRotate: false,
          });
          onClose();
        },
      },
      {
        key: "act-hidden-champions",
        kind: "action",
        name: `Hidden Champions Layer (${HIDDEN_CHAMPIONS.length} Accidental Monopolists & Single-Asset Pins)`,
        detail:
          "Toggle gold Hidden Champion markers on 3D Earth & browse Public Identity → Secret Chokepoint flip-cards",
        badge: "CHAMPIONS",
        run: () => {
          onPatch({
            view: "surface",
            geoLayer: "chain",
            intelScope: "global",
            intelDeck: "champions",
            showHiddenChampions: true,
            intelShock: null,
            dualShockB: null,
            championShockId: null,
            autoRotate: false,
          });
          onClose();
        },
      },
      ...DUAL_SHOCK_PRESETS.map<PaletteItem>((dp) => ({
        key: `act-dualshock-${dp.id}`,
        kind: "action",
        name: `Compound Dual-Shock: ${dp.label}`,
        detail: `${dp.tagline} · Overlapping stages & vanished backups on 3D Earth`,
        badge: "DUAL-SHOCK",
        run: () => {
          onPatch({
            view: "surface",
            geoLayer: "chain",
            intelScope: "global",
            intelDeck: "stress",
            intelShock: dp.shockA,
            dualShockB: dp.shockB,
            championShockId: null,
            showShading: true,
            showPlants: true,
            showArcs: true,
            autoRotate: false,
          });
          onClose();
        },
      })),
      ...BYPRODUCT_CASCADES.map<PaletteItem>((bc) => ({
        key: `act-cascade-${bc.id}`,
        kind: "action",
        name: `Byproduct Cascade: ${bc.hostIndustry} → ${bc.ripples.map((r) => r.companionMaterial).join(" / ")}`,
        detail: `${bc.hostShareSummary} · Deterministic companion-metal ripple scenario`,
        badge: "CASCADE",
        run: () => {
          onPatch({
            view: "surface",
            geoLayer: "chain",
            intelScope: "global",
            intelDeck: "stress",
            byproductHostId: bc.id,
            intelShock: null,
            dualShockB: null,
            championShockId: null,
            autoRotate: false,
          });
          onClose();
        },
      })),
      ...STRESS_TEST_PRESETS.map<PaletteItem>((preset) => ({
        key: `act-shock-${preset.id}`,
        kind: "action",
        name: `Stress-Test: ${preset.label}`,
        detail: `${preset.tag} · Overlay crimson disrupted hub & ex-country alternatives on 3D Earth`,
        badge: "SHOCK",
        run: () => {
          onPatch({
            view: "surface",
            geoLayer: "chain",
            intelScope: "global",
            intelDeck: "stress",
            intelShock: preset.id,
            dualShockB: null,
            championShockId: null,
            intelCountry: preset.country,
            showShading: true,
            showPlants: true,
            showArcs: true,
            autoRotate: false,
          });
          onClose();
        },
      })),
      {
        key: "act-maritime",
        kind: "action",
        name: "Maritime Chokepoints Layer (6 Strategic Straits & Canals)",
        detail:
          "Plot Malacca, Hormuz, Bab el-Mandeb/Suez, Panama, Taiwan Strait & Cape of Good Hope on 3D Earth",
        badge: "MARITIME",
        run: () => {
          onPatch({
            view: "surface",
            geoLayer: "chain",
            showMaritime: true,
            showArcs: true,
            autoRotate: false,
          });
          onClose();
        },
      },
      {
        key: "act-crma-65",
        kind: "action",
        name: `EU CRMA 65% Concentration Breaches · ${totalStages}-Stage Ranking`,
        detail:
          "Highlight every global supply-chain stage exceeding the statutory 65% third-country ceiling",
        badge: "POLICY",
        run: () => {
          onPatch({
            view: "surface",
            geoLayer: "chain",
            intelScope: "global",
            intelDeck: "leaderboard",
            showCrmaCeiling: true,
            horizonMode: "actual-2025",
            autoRotate: false,
          });
          onClose();
        },
      },
      {
        key: "act-horizon-2030f",
        kind: "action",
        name: "2025 Actual vs. 2030F Announced Pipeline Horizon",
        detail:
          "Compare reported 2025 concentration against IEA GCMO 2026, GEVO 2025, SIA/BCG & GHR 2026 projections",
        badge: "2030F",
        run: () => {
          onPatch({
            view: "surface",
            geoLayer: "chain",
            intelScope: "global",
            intelDeck: "leaderboard",
            showCrmaCeiling: true,
            horizonMode: "pipeline-2030f",
            autoRotate: false,
          });
          onClose();
        },
      },
      ...ECONOMY_DUEL_PRESETS.map<PaletteItem>((preset) => ({
        key: `act-duel-${preset.id}`,
        kind: "action",
        name: `Economy Duel: ${preset.label}`,
        detail: `${preset.tagline} · Contrasting Cyan vs. Coral overlay on 3D Earth`,
        badge: "DUEL",
        run: () => {
          onPatch({
            view: "surface",
            geoLayer: "chain",
            intelScope: "global",
            intelDeck: "duel",
            intelShock: null,
            duelCountryA: preset.countryA,
            duelCountryB: preset.countryB,
            showShading: true,
            showPlants: true,
            showArcs: true,
            autoRotate: false,
          });
          onClose();
        },
      })),
      ...(onOpenBoardroom
        ? [
            {
              key: "act-boardroom-pdf",
              kind: "action" as const,
              name: "Boardroom Executive Dossier · Print / Save as PDF",
              detail:
                "Publication-grade executive brief with KPIs, concentration table, facilities & numbered URLs",
              badge: "PDF",
              run: () => {
                onClose();
                onOpenBoardroom();
              },
            },
          ]
        : []),
      ...MARITIME_CHOKEPOINTS.map<PaletteItem>((cp) => ({
        key: `act-strait-${cp.id}`,
        kind: "action",
        name: `Strait: ${cp.name}`,
        detail: `${cp.region} · ${cp.metricDisplay} · ${cp.linkedArcIds.length} linked trade corridors`,
        badge: "MARITIME",
        run: () => {
          onPatch({
            view: "surface",
            geoLayer: "chain",
            showMaritime: true,
            selectedChokepoint: cp.id,
            showArcs: true,
            autoRotate: false,
          });
          onClose();
        },
      })),
      ...ENGINEERING_SUBSTITUTIONS.map<PaletteItem>((sub) => {
        const meta = TECHNOLOGY_META_BY_ID[sub.technologyId];
        return {
          key: `act-escape-${sub.id}`,
          kind: "action",
          name: `Escape Hatch: ${sub.baseline} → ${sub.alternative}`,
          detail: `${meta?.shortLabel ?? sub.technologyId} · ${MATURITY_LABELS[sub.maturity]} · Bypasses ${sub.chokepointBypassed} · ${sub.keyMetricDisplay}`,
          badge: "ESCAPE",
          run: () => {
            onPatch({
              view: "surface",
              geoLayer: "chain",
              intelScope: "tech",
              intelDeck: "chain",
              intelShock: null,
              variant: meta?.defaultVariantId ?? "nmc",
              supplyStage: "chemical-refining",
              autoRotate: false,
            });
            onClose();
          },
        };
      }),
      {
        key: "act-global-149",
        kind: "action",
        name: `All ${totalTechs} Technologies · ${totalFacilities} Verified Plants on 3D Earth`,
        detail: "Switch unified Earth to Global intelligence scope with all trade corridors",
        badge: "GLOBAL",
        run: () => {
          onPatch({
            view: "surface",
            geoLayer: "chain",
            intelScope: "global",
            intelDeck: "plants",
            intelShock: null,
            dualShockB: null,
            championShockId: null,
            showPlants: true,
            showArcs: true,
            autoRotate: false,
          });
          onClose();
        },
      },
      {
        key: "act-stalled",
        kind: "action",
        name: "Filter Stalled / Paused Facilities",
        detail:
          "Albemarle Kemerton · Li-Cycle Rochester/Magdeburg · Cummins Fridley · Nyrstar Tennessee",
        badge: "REALITY",
        run: () => {
          onPatch({
            view: "surface",
            geoLayer: "chain",
            intelScope: "global",
            intelDeck: "plants",
            intelPlantFilter: "stalled",
            intelShock: null,
            dualShockB: null,
            championShockId: null,
            showPlants: true,
            autoRotate: false,
          });
          onClose();
        },
      },
      {
        key: "act-briefings",
        kind: "action",
        name: `Launch ${totalBriefings} Guided Intel Briefings (Learn Mode)`,
        detail:
          "Interactive 3D Earth walkthroughs covering Hidden Champions, Tohoku/COVID, Aviation Fungus, Quantum & Self-Collisions",
        badge: "LEARN",
        run: () => {
          onClose();
          onOpenBriefings();
        },
      },
      {
        key: "act-both-sides",
        kind: "action",
        name: "Toggle Dual-Hemisphere View (Both Sides)",
        detail: "Compare near and opposite hemispheres simultaneously on 3D Earth",
        badge: "VIEW",
        run: () => {
          onPatch({ view: "both", autoRotate: false });
          onClose();
        },
      },
      {
        key: "act-cinema",
        kind: "action",
        name: "Toggle Full-Bleed Cinema Mode",
        detail: "Collapse sidebars so the 3D Blue Marble Earth fills your screen",
        badge: "CINEMA",
        run: () => {
          onClose();
          onToggleCinema();
        },
      },
    ];

    const champions: PaletteItem[] = HIDDEN_CHAMPIONS.map((hc) => ({
      key: `hc-${hc.id}`,
      kind: "champion",
      name: `${hc.company} · ${hc.publicIdentity} → ${hc.secretChokepoint}`,
      detail: `${hc.hqCity}, ${hc.country} · ${HIDDEN_CHAMPION_CATEGORY_LABELS[hc.category]} · ${hc.shareDisplay}`,
      badge: "CHAMPION",
      champion: hc,
    }));

    const facilities: PaletteItem[] = allAtlasFacilities().map((fac) => ({
      key: `fac-${fac.atlasKey}`,
      kind: "facility",
      name: `${fac.company} — ${fac.name}`,
      detail: `${fac.city}, ${fac.country} · ${fac.techShortLabel} S${fac.stageOrder} · ${FACILITY_STATE_LABELS[fac.facilityState]} · ${fac.capacity.display}`,
      badge: fac.techShortLabel.toUpperCase(),
      facility: fac,
    }));

    const techs: PaletteItem[] = [
      {
        key: "battery-design-study",
        kind: "technology",
        name: "NMC811 vs LFP battery design study",
        detail: "Argonne Table 12 · Compare battery materials and country evidence",
        badge: "COMPARE",
        study: "battery",
      },
      {
        key: "traction-motor-3d",
        kind: "technology",
        name: "Permanent-magnet traction motor · 3D cutaway",
        detail: "Interactive 3D cutaway · Spin rotor, stator field & material links",
        badge: "3D",
        study: "motor",
      },
      ...variantEntries.map<PaletteItem>(({ tech, variant }) => ({
        key: `var-${variant.id}`,
        kind: "technology",
        name: variant.name,
        detail: `${tech.name} · ${variant.label}`,
        badge: "TECH",
        actions: [{ type: "variant", id: variant.id }],
      })),
    ];

    const materials: PaletteItem[] = data.materials.map((m) => ({
      key: `mat-${m.id}`,
      kind: "material",
      name: m.name,
      detail: `${m.symbol} · ${m.kind}`,
      badge: m.symbol,
      actions: [{ type: "material", id: m.id }],
    }));

    const countries: PaletteItem[] = Array.from(
      new Set([
        ...data.statistics.map((s) => s.country),
        ...data.sites.map((s) => canonicalCountry(s.country)),
      ]),
    )
      .filter((s) => !["Other countries", "World total", ""].includes(s))
      .sort()
      .map<PaletteItem>((name) => ({
        key: `cty-${name}`,
        kind: "country",
        name,
        detail: "Inspect documented supply-chain depth & country evidence",
        badge: "COUNTRY",
        actions: [{ type: "country", name }],
      }));

    const sites: PaletteItem[] = data.sites.map((s) => ({
      key: `site-${s.id}`,
      kind: "site",
      name: s.name,
      detail: `${s.country} · ${s.type} · historical · ${s.materials.map((id) => materialById[id]?.name).join(", ")}`,
      badge: "MRDS",
      actions: [{ type: "site", id: s.id }],
    }));

    return [
      ...quickActions,
      ...champions,
      ...facilities,
      ...techs,
      ...materials,
      ...countries,
      ...sites,
    ];
  }, [
    onClose,
    onOpenBoardroom,
    onOpenBriefings,
    onPatch,
    onToggleCinema,
    totalBriefings,
    totalFacilities,
    totalStages,
    totalTechs,
  ]);

  const trimmed = query.trim();
  const lower = trimmed.toLowerCase();
  const filtered = useMemo(() => {
    return items.filter(
      (item) =>
        (kind === "all" || item.kind === kind) &&
        (!lower ||
          `${item.name} ${item.detail} ${item.badge}`
            .toLowerCase()
            .includes(lower)),
    );
  }, [items, kind, lower]);

  const looksLikeQuestion =
    trimmed.length >= 6 &&
    (/\?$/.test(trimmed) ||
      /\b(who|what|where|how|which|why|compare|happens|stops|dominates|share|status|paused|stalled|chokepoint|disruption|refining|recycling|crma|2030|2030f|pipeline|maritime|strait|hormuz|malacca|hazmat|imdg|substitution|alternative|escape hatch|duel|versus|vs|toto|ajinomoto|coorstek|nittobo|lasertec|bluefors|pfas|sulfuric|mofcom|fungus|rubber|helium 3|silicon 28|haleu|harmonic|nabtesco|peek|tohoku|dual shock|byproduct|class 1|class 2|laterite|sulfide|golden triangle|lithium triangle|bolivia|uyuni|ukraine|russia|rosatom|antimony|silver|indium|bismuth|tellurium|potash|phosphate|morocco|pharma|ksm|owner|ownership|gw|million ev)\b/i.test(
        trimmed,
      ));

  const runAsk = () => {
    if (!trimmed) return;
    setInlineAnswer({
      question: trimmed,
      answer: askRagAnalyst(trimmed, capacity),
    });
  };

  return (
    <Modal
      title="Command · Ask & Search Material Earth"
      className="command-palette-dialog"
      onClose={onClose}
    >
      <form
        className="search-field command-field"
        onSubmit={(event) => {
          event.preventDefault();
          if (looksLikeQuestion || filtered.length === 0) {
            runAsk();
          } else {
            const first = filtered[0];
            if (first.kind === "action") first.run();
            else if (first.kind === "champion") {
              onFlyChampion?.(first.champion, false);
              onClose();
            } else if (first.kind === "facility") {
              onFlyFacility(first.facility);
              onClose();
            } else if (first.study === "battery") {
              onBatteryStudy();
              onClose();
            } else if (first.study === "motor") {
              onClose();
              onMotorExplainer();
            } else if (first.actions) {
              onSelect(...first.actions);
              onClose();
            }
          }
        }}
      >
        <Search size={18} aria-hidden="true" />
        <input
          ref={inputRef}
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            if (inlineAnswer) setInlineAnswer(null);
          }}
          placeholder={`Ask a question, jump to any of ${totalFacilities} plants or ${HIDDEN_CHAMPIONS.length} Hidden Champions, run a dual-shock…`}
          aria-label="Ask or search Material Earth"
        />
        {trimmed && (
          <button
            type="button"
            className="cmd-ask-btn"
            onClick={runAsk}
          >
            <Sparkles size={13} aria-hidden="true" /> Ask
          </button>
        )}
      </form>

      {!trimmed && !inlineAnswer && (
        <div className="cmd-quick-prompts" aria-label="Quick primary-source questions">
          <span>Try asking:</span>
          {[
            "How do Russia & Ukraine nickel grades differ, and what about South America's golden triangle for lithium?",
            "Who really owns DRC cobalt & Indonesian nickel mines vs. their host flags?",
            "How much copper, silver & lithium does a 5 GW AI data center need?",
            "How does Russia's Rosatom control nuclear enrichment & what did China restrict in 2023–2025?",
          ].map((prompt) => (
            <button
              key={prompt}
              type="button"
              onClick={() => {
                setQuery(prompt);
                setInlineAnswer({
                  question: prompt,
                  answer: askRagAnalyst(prompt, capacity),
                });
              }}
            >
              <Sparkles size={11} aria-hidden="true" />
              {prompt}
            </button>
          ))}
        </div>
      )}

      {inlineAnswer && (
        <section className="cmd-inline-answer" aria-live="polite">
          <div className="cmd-answer-head">
            <span className="sc-kicker">
              <MessageCircle size={12} aria-hidden="true" /> Primary-Sourced
              Answer
            </span>
            <button
              type="button"
              className="text-button"
              onClick={() => {
                onClose();
                onOpenAskDialog(inlineAnswer.question);
              }}
            >
              Continue in Ask thread <ChevronRight size={13} />
            </button>
          </div>
          <p>
            <strong>[{inlineAnswer.answer.digest.mode}]</strong>{" "}
            {inlineAnswer.answer.clarification}
          </p>
          {inlineAnswer.answer.sources.length > 0 && (
            <div className="cmd-answer-sources">
              {inlineAnswer.answer.sources.slice(0, 4).map((src) => (
                <a
                  key={src.url}
                  href={src.url}
                  target="_blank"
                  rel="noreferrer"
                >
                  {src.title}
                  <ArrowUpRight size={11} aria-hidden="true" />
                </a>
              ))}
            </div>
          )}
        </section>
      )}

      <div className="filter-tabs" role="tablist" aria-label="Filter results">
        {(
          [
            ["all", "All"],
            ["action", "Commands"],
            ["champion", `Hidden Champions (${HIDDEN_CHAMPIONS.length})`],
            ["facility", `${totalFacilities} Plants`],
            ["technology", "Technologies"],
            ["material", "Materials"],
            ["country", "Countries"],
            ["site", "MRDS Sites"],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={kind === id}
            className={kind === id ? "active" : ""}
            onClick={() => setKind(id)}
          >
            {label}
          </button>
        ))}
      </div>

      {looksLikeQuestion && !inlineAnswer && (
        <button
          type="button"
          className="cmd-ask-suggestion"
          onClick={runAsk}
        >
          <MessageCircle size={15} aria-hidden="true" />
          <span>
            <strong>Ask Material Earth:</strong> “{trimmed}”
          </span>
          <em>Press Enter</em>
        </button>
      )}

      <div className="search-count">
        {filtered.length.toLocaleString("en-US")}{" "}
        {filtered.length === 1 ? "result" : "results"}
        {filtered.length > 60 ? " · showing first 60" : ""}
      </div>

      <div className="search-results">
        {filtered.slice(0, 60).map((item) => (
          <button
            key={item.key}
            type="button"
            onClick={() => {
              if (item.kind === "action") {
                item.run();
              } else if (item.kind === "champion") {
                onFlyChampion?.(item.champion, false);
                onClose();
              } else if (item.kind === "facility") {
                onFlyFacility(item.facility);
                onClose();
              } else if (item.study === "battery") {
                onBatteryStudy();
                onClose();
              } else if (item.study === "motor") {
                onClose();
                onMotorExplainer();
              } else if (item.actions) {
                onSelect(...item.actions);
                onClose();
              }
            }}
          >
            <span className="cmd-item-icon" aria-hidden="true">
              {item.kind === "champion" ? (
                <Crown size={15} />
              ) : item.kind === "action" ? (
                item.badge === "CHAMPIONS" ? (
                  <Crown size={15} />
                ) : item.badge === "DUAL-SHOCK" ? (
                  <Zap size={15} />
                ) : item.badge === "CASCADE" ? (
                  <GitBranch size={15} />
                ) : item.badge === "SHOCK" ? (
                  <ShieldAlert size={15} />
                ) : item.badge === "MARITIME" ? (
                  <Anchor size={15} />
                ) : item.badge === "POLICY" ? (
                  <ShieldCheck size={15} />
                ) : item.badge === "2030F" ? (
                  <CalendarClock size={15} />
                ) : item.badge === "DUEL" ? (
                  <Scale size={15} />
                ) : item.badge === "ESCAPE" ? (
                  <Wrench size={15} />
                ) : item.badge === "PDF" ? (
                  <Printer size={15} />
                ) : item.badge === "REALITY" ? (
                  <AlertTriangle size={15} />
                ) : item.badge === "LEARN" ? (
                  <GraduationCap size={15} />
                ) : item.badge === "VIEW" ? (
                  <Contrast size={15} />
                ) : item.badge === "CINEMA" ? (
                  <Maximize2 size={15} />
                ) : (
                  <Globe2 size={15} />
                )
              ) : item.kind === "facility" ? (
                <Building2 size={15} />
              ) : (
                <Search size={14} />
              )}
            </span>
            <span className="cmd-item-copy">
              <strong>{item.name}</strong>
              <small>{item.detail}</small>
            </span>
            <em className={`cmd-kind-badge kind-${item.kind}`}>
              {item.badge}
            </em>
            <ChevronRight size={14} aria-hidden="true" />
          </button>
        ))}
        {!filtered.length && !inlineAnswer && (
          <div className="empty">
            No matching record. Press <strong>Ask</strong> above to query the
            full primary-source engine directly.
          </div>
        )}
      </div>
    </Modal>
  );
}
