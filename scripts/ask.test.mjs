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
});
