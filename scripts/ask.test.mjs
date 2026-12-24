import test from "node:test";
import assert from "node:assert/strict";
import { createServer } from "vite";

test("Ask retrieves dated evidence and distinguishes measures, blanks and scope", async (t) => {
  const server = await createServer({
    configFile: false,
    appType: "custom",
    optimizeDeps: { noDiscovery: true },
    server: { middlewareMode: true, ws: false, watch: null },
  });
  t.after(() => server.close());
  const { answerQuestion } = await server.ssrLoadModule("/src/data/ask.ts");

  await t.test(
    "country observations retain original units, dates, qualifiers and sources",
    () => {
      const australia = answerQuestion(
        "How much lithium did Australia mine in 2025?",
      );
      assert.match(australia.text, /Australia.*2025 estimate.*92,000 t/);
      assert.match(australia.sources[0].url, /#page=123$/);
      assert.match(
        answerQuestion("What are China’s lithium reserves?").text,
        /China.*2026 publication edition.*4,600,000 t/,
      );
      assert.match(
        answerQuestion("China copper refining").text,
        /2025 estimate.*14,000 kt/,
      );
      assert.match(
        answerQuestion("US lithium production").text,
        /United States.*Withheld/,
      );
      assert.match(answerQuestion("USA graphite mine production").text, /0 t/);
      assert.match(
        answerQuestion("World nickel reserves").text,
        /> 140,000,000 t/,
      );
      assert.match(
        answerQuestion("Germany graphite reserves").text,
        /Unavailable.*included in world total/,
      );
      const rhenium = answerQuestion("Chile rhenium reserves");
      assert.match(rhenium.text, /1,300,000 kg.*reserve stock/);
      assert.doesNotMatch(rhenium.text, /secondary output|roaster residues/);
      assert.match(rhenium.sources[0].url, /#page=161$/);
    },
  );

  await t.test(
    "ambiguity, unsupported years and missing coverage exit without guessed values",
    () => {
      const requestedYear = answerQuestion(
        "Australia lithium mine production in 2020",
      );
      assert.match(requestedYear.text, /2025.*no reviewed observation/i);
      assert.doesNotMatch(requestedYear.text, /92,000/);
      assert.match(answerQuestion("nickel refining").text, /no reviewed/i);
      assert.match(
        answerQuestion("lithium production in Australia and China").text,
        /choose one country/i,
      );
      assert.match(
        answerQuestion("lithium reserves Atlantis").text,
        /which country/i,
      );
      assert.match(
        answerQuestion("Australia lithium production and reserves").text,
        /choose one measure/i,
      );
      assert.doesNotMatch(
        answerQuestion("China synthetic graphite mine production").text,
        /1,400,000/,
      );
      assert.equal(
        answerQuestion("Tell me a joke about graphite").sources.length,
        0,
      );
      assert.match(
        answerQuestion("What's the weather tomorrow?").text,
        /couldn’t find a reviewed answer/i,
      );
      for (const query of [
        "Largest graphite producer in Europe",
        "What was Australia lithium production per capita?",
        "What year did Chile first mine copper?",
        "How much nickel is in an NMC811 battery produced in Russia?",
      ]) {
        const response = answerQuestion(query);
        assert.equal(response.sources.length, 0, query);
        assert.doesNotMatch(response.text, /[\d,]+ (?:t|kg|kt)\b/, query);
      }
    },
  );

  await t.test(
    "engineering, resource, historical and battery answers link the owning records",
    () => {
      const uses = answerQuestion("What is germanium used for?");
      assert.match(uses.text, /infrared optics.*optical.fibre/i);
      assert.ok(uses.sources.some(({ url }) => url.includes("ofr20041218")));
      const site = answerQuestion("Is Bernic Lake still operating?");
      assert.match(
        site.text,
        /historical MRDS.*does not confirm current operation/i,
      );
      assert.match(site.sources[0].url, /dep_id=10106784$/);
      assert.match(
        answerQuestion("Bernic Lake Canada").text,
        /historical MRDS record in Canada/,
      );
      assert.match(answerQuestion("Where is Bernic Lake?").text, /50\.4333°/);
      const discovery = answerQuestion(
        "Where was Bernic Lake mine first discovered?",
      );
      assert.doesNotMatch(discovery.text, /50\.4333°/);
      assert.match(discovery.text, /historical record covers/i);
      const phone = answerQuestion(
        "What uses germanium to build a smartphone?",
      );
      assert.doesNotMatch(phone.text, /infrared optics|optical.fibre/i);
      assert.equal(phone.sources.length, 0);
      assert.match(
        answerQuestion("World copper undiscovered resources").text,
        /2015.*3,500,000,000 t/,
      );
      const battery = answerQuestion("NMC811 vs LFP graphite at 100 kWh");
      assert.match(battery.text, /100 kWh.*98 kg.*109 kg/);
      assert.match(battery.sources[0].url, /#page=101$/);
      assert.match(
        answerQuestion("How much nickel does LFP use?").text,
        /absent in the modeled cathode/i,
      );
      assert.match(
        answerQuestion("Compare NMC811 and LFP at 1,100 kWh").text,
        /1 and 200 kWh/,
      );
      const evCobalt = answerQuestion(
        "How much cobalt is in a 75 kWh EV battery?",
      );
      assert.match(
        evCobalt.text,
        /75 kWh.*NMC811: 6\.75 kg.*LFP: absent in the modeled cathode/i,
      );
      assert.match(evCobalt.sources[0].url, /#page=101$/);
      const pairProd = answerQuestion(
        "Compare Australia and Chile lithium mine production",
      );
      assert.match(
        pairProd.text,
        /Lithium mine production.*2025 estimate.*Australia: 92,000 t.*Chile: 56,000 t/,
      );
      assert.match(pairProd.sources[0].url, /#page=123$/);
      assert.match(
        answerQuestion("Compare Australia and Chile lithium").text,
        /which measure for lithium in Australia and Chile/i,
      );
    },
  );

  await t.test(
    "site lookup resolves the complete historical name before country and measure intent",
    () => {
      for (const [query, record] of [
        ["Where is San Antonio Mine?", "10004272"],
        ["Where is La India?", "10086129"],
        ["Where is (Facility) Achinsk Refinery in Russia?", "10304208"],
        [
          "Is Ruwe in Democratic Republic of the Congo currently operating?",
          "10098402",
        ],
        ["Where is B-7 in Costa Rica?", "10007790"],
        ["Diaouala in Ivory Coast", "10003884"],
      ]) {
        const response = answerQuestion(query);
        assert.match(response.text, /is a historical MRDS record in/, query);
        assert.ok(response.sources[0].url.endsWith(`dep_id=${record}`), query);
      }
      assert.match(
        answerQuestion("Cerro Colorado").text,
        /Several historical records/,
      );
      assert.match(
        answerQuestion("Cerro Colorado in Spain").text,
        /historical MRDS record in Spain/,
      );
      assert.match(
        answerQuestion("Where is La India in India?").text,
        /No historical site/,
      );
      assert.doesNotMatch(
        answerQuestion("Where was La India first discovered?").text,
        /\d+\.\d+°/,
      );
    },
  );

  await t.test(
    "word lookups resolve compounds and a short follow-up carries the prior series only",
    () => {
      for (const input of ["silicon carbide", "SiC", "Gallium nitride", "GaN"])
        assert.ok(answerQuestion(input).sources.length, input);
      assert.match(answerQuestion("C").text, /graphite.*carbon/i);
      const prior = answerQuestion("Australia lithium mine production");
      const chile = answerQuestion("What about Chile?", 75, prior.context);
      assert.match(chile.text, /Chile.*56,000 t/);
      assert.match(chile.sources[0].url, /#page=123$/);
      assert.match(
        answerQuestion("And the US?", 75, prior.context).text,
        /United States.*Withheld/,
      );
      assert.doesNotMatch(
        answerQuestion("What about Chile in 2019?", 75, prior.context).text,
        /56,000 t/,
      );
      assert.match(
        answerQuestion(
          "What about Chile copper mine production?",
          75,
          prior.context,
        ).text,
        /Chile.*Copper.*5,300 kt/,
      );
      assert.doesNotMatch(
        answerQuestion("What about us?", 75, prior.context).text,
        /United States/,
      );
    },
  );

  await t.test(
    "6-stage battery supply-chain queries return dated, scoped, status-tagged primary answers",
    () => {
      const depthAus = answerQuestion(
        "How far up the battery supply chain does Australia go?",
      );
      assert.match(depthAus.text, /Australia reaches Stage 1–2/i);
      assert.match(depthAus.text, /31\.7%/);
      assert.ok(depthAus.sources.length >= 1);

      const niso4 = answerQuestion("Who dominates battery NiSO4 refining?");
      assert.match(niso4.text, /NiSO₄/);
      assert.match(niso4.text, /China: 75%/);
      assert.match(niso4.text, /Indonesia: 10%/);
      assert.ok(
        niso4.sources.some(({ url }) =>
          url.includes("GlobalCriticalMineralsOutlook2026.pdf"),
        ),
      );

      const fepo4 = answerQuestion("Who dominates FePO4 and purified phosphoric acid?");
      assert.match(fepo4.text, /FePO₄/);
      assert.match(fepo4.text, /China: 70%/);

      const lfpRecycle = answerQuestion(
        "Who dominates LFP cathode and battery recycling?",
      );
      assert.match(lfpRecycle.text, /98%/);
      assert.match(lfpRecycle.text, /90%/);
      assert.match(lfpRecycle.text, /South Korea: 6%/);

      const sep = answerQuestion("What is China's share of battery separators?");
      assert.match(sep.text, /82\.5%/);
      assert.match(sep.text, /15,895/);
      assert.ok(sep.sources.some(({ url }) => url.includes("energy.gov")));

      const catl = answerQuestion("Where are CATL battery plants?");
      assert.match(catl.text, /CATL/);
      assert.match(catl.text, /772 GWh/);
      assert.ok(catl.sources.some(({ url }) => url.includes("catl.com")));

      const kemerton = answerQuestion("What is the status of Kemerton lithium refinery?");
      assert.match(kemerton.text, /Albemarle/);
      assert.match(kemerton.text, /Care & maintenance/);
      assert.ok(kemerton.sources.some(({ url }) => url.includes("sec.gov")));

      const semiTw = answerQuestion(
        "How far up the semiconductor supply chain does Taiwan go?",
      );
      assert.match(semiTw.text, /Taiwan reaches/i);
      assert.ok(semiTw.sources.length >= 1);

      const ndfeb = answerQuestion("Who dominates NdFeB permanent magnets?");
      assert.match(ndfeb.text, /92%/);
      assert.ok(ndfeb.sources.length >= 1);

      const euv = answerQuestion("Who dominates EUV lithography?");
      assert.match(euv.text, /ASML|Netherlands|89%|100%/i);
      assert.ok(euv.sources.length >= 1);

      const sponge = answerQuestion("Who dominates titanium sponge Kroll refining?");
      assert.match(sponge.text, /70\.3%|China/);
      assert.ok(sponge.sources.length >= 1);

      const pem = answerQuestion("Who leads PEM electrolyser stack manufacturing?");
      assert.match(pem.text, /China|Europe|60%/i);
      assert.ok(pem.sources.length >= 1);

      const cbmm = answerQuestion("Where is CBMM Araxá niobium facility?");
      assert.match(cbmm.text, /CBMM|Arax/i);
      assert.ok(cbmm.sources.length >= 1);

      const chinaShock = answerQuestion("What happens if China stops exporting?");
      assert.match(chinaShock.text, /Stress-test exposure for China/i);
      assert.match(chinaShock.text, /12 technologies/i);
      assert.ok(chinaShock.sources.length >= 3);

      const qatarShock = answerQuestion("Qatar helium disruption");
      assert.match(qatarShock.text, /Stress-test exposure for Qatar/i);
      assert.match(qatarShock.text, /33\.2%/);
      assert.ok(qatarShock.sources.length >= 1);

      const chokepoints = answerQuestion("What are the biggest supply chain chokepoints?");
      assert.match(chokepoints.text, /99%/);
      assert.match(chokepoints.text, /98%/);
      assert.ok(chokepoints.sources.length >= 3);

      const stalledPlants = answerQuestion("Which clean tech facilities are paused or on care and maintenance?");
      assert.match(stalledPlants.text, /Albemarle/i);
      assert.match(stalledPlants.text, /Li-Cycle/i);
      assert.match(stalledPlants.text, /Cummins/i);
      assert.match(stalledPlants.text, /Nyrstar/i);
      assert.ok(stalledPlants.sources.length >= 4);
    },
  );

  await t.test(
    "Wave B+C Ask queries cover maritime chokepoints, hazmat/UN numbers, EU CRMA 65%, 2030F pipeline, Economy Duels, and engineering escape hatches",
    () => {
      const hormuz = answerQuestion("What passes through the Strait of Hormuz?");
      assert.match(hormuz.text, /Strait of Hormuz/i);
      assert.match(hormuz.text, /50%|sulphur|helium/i);
      assert.ok(hormuz.sources.length >= 1);

      const lioh = answerQuestion("What is the UN number and hazmat handling rule for LiOH?");
      assert.match(lioh.text, /UN 2680/);
      assert.match(lioh.text, /Class 8/);
      assert.ok(lioh.sources.some(({ url }) => url.includes("ecfr.gov")));

      const lipf6 = answerQuestion("How is LiPF6 electrolyte shipped under IMDG and hydrolysis rules?");
      assert.match(lipf6.text, /HF|hydrolysis|UN 2923/i);
      assert.ok(lipf6.sources.length >= 1);

      const blackMass = answerQuestion("What is the EU 2025/934 black mass hazardous waste rule?");
      assert.match(blackMass.text, /2025\/934|UN 3077|hazardous/i);
      assert.ok(blackMass.sources.length >= 1);

      const crma = answerQuestion("Which stages exceed the EU CRMA 65% ceiling?");
      assert.match(crma.text, /EU CRMA.*2024\/1252/i);
      assert.match(crma.text, /exceed 65%/i);
      assert.match(crma.text, /119-21|30D|September 30, 2025/i);
      assert.ok(crma.sources.some(({ url }) => url.includes("eur-lex.europa.eu")));

      const horizonBat = answerQuestion("Compare 2025 actual vs 2030F pipeline for battery refining");
      assert.match(horizonBat.text, /2025 Actual/i);
      assert.match(horizonBat.text, /2030F|2035F/i);
      assert.ok(horizonBat.sources.length >= 1);

      const horizonTurbine = answerQuestion("What is the 2030F pipeline projection for turbine superalloys?");
      assert.match(horizonTurbine.text, /Not disclosed/i);

      const duel = answerQuestion("Compare United States vs China across all 9 technologies");
      assert.match(duel.text, /Economy Duel — United States vs\. China/i);
      assert.match(duel.text, /Stage-by-stage depth edge/i);
      assert.ok(duel.sources.length >= 1);

      const escapeMotor = answerQuestion("What are the engineering alternatives to NdFeB magnets?");
      assert.match(escapeMotor.text, /EESM|Induction|Grain Boundary Diffusion/i);
      assert.ok(escapeMotor.sources.length >= 1);

      const escapeH2 = answerQuestion("Engineering escape hatch for PEM iridium electrolyzers");
      assert.match(escapeH2.text, /Alkaline|AEM/i);
      assert.ok(escapeH2.sources.length >= 1);

      const escapeMri = answerQuestion("What are the engineering alternatives to wet liquid helium NbTi MRI magnets?");
      assert.match(escapeMri.text, /REBCO|DryCool|BlueSeal|0\.7 L/i);
      assert.ok(escapeMri.sources.length >= 1);
    },
  );

  await t.test(
    "Wave D Ask queries cover Hidden Champions, Dual-Shocks, Byproduct Cascades, Invisible Badges, Tohoku/TTS & Frontier Techs #10–12",
    () => {
      const toto = answerQuestion("How does TOTO choke modern semiconductors?");
      assert.match(toto.text, /TOTO/i);
      assert.match(toto.text, /Electrostatic Chucks|ESC|Washlet|toilets/i);
      assert.ok(toto.sources.length >= 1);

      const ajinomoto = answerQuestion("What is Ajinomoto's secret chokepoint in AI chips?");
      assert.match(ajinomoto.text, /Ajinomoto/i);
      assert.match(ajinomoto.text, /ABF|95%/i);
      assert.ok(ajinomoto.sources.length >= 1);

      const dual = answerQuestion("What happens under a China and DRC cobalt dual shock?");
      assert.match(dual.text, /Compound Dual-Shock/i);
      assert.match(dual.text, /overlapping stages/i);
      assert.ok(dual.sources.length >= 1);

      const sulfuric = answerQuestion("Why does oil-waste sulfuric acid collide with EV batteries?");
      assert.match(sulfuric.text, /Sulfuric Acid|H₂SO₄|>80%/i);
      assert.match(sulfuric.text, /SCENARIO SIMULATION/);
      assert.ok(sulfuric.sources.length >= 1);

      const pfas = answerQuestion("How does the 3M PFAS exit and ECHA restriction affect supply chains?");
      assert.match(pfas.text, /PFAS|3M|ECHA|2025|2026/i);
      assert.ok(pfas.sources.length >= 1);

      const fungus = answerQuestion("Why do jetliner tires depend on one fungus not crossing the Pacific?");
      assert.match(fungus.text, /South American Leaf Blight|natural rubber|Hevea/i);
      assert.ok(fungus.sources.length >= 1);

      const quantum = answerQuestion("Why do quantum computers depend on nuclear weapons tritium decay?");
      assert.match(quantum.text, /Helium-3|tritium|Silicon-28|Isotope/i);
      assert.ok(quantum.sources.length >= 1);

      const tohoku = answerQuestion("What did Carvalho 2021 show about the 2011 Tohoku supply chain shock?");
      assert.match(tohoku.text, /Tohoku|Carvalho|0\.47|Time-to-Survive|SCENARIO SIMULATION/i);
      assert.ok(tohoku.sources.length >= 1);

      const aiCol = answerQuestion("How do AI data centers collide with grid transformers and turbines?");
      assert.match(aiCol.text, /Cross-Technology Resource Collisions/i);
      assert.match(aiCol.text, /GOES|Gas Turbines|Subsea/i);
      assert.ok(aiCol.sources.length >= 1);
    },
  );
});
