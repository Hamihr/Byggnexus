import { test } from "node:test";
import assert from "node:assert/strict";
import { lagId, lagNode, STANDARD_STATE, pilPath, safe, pdfNodeRader } from "../src/lib/beregninger/bowtie.ts";

test("lagId/lagNode: kort base36-id, tom tekst som standard", () => {
  for (let i = 0; i < 50; i++) assert.match(lagId(), /^[0-9a-z]{1,7}$/);
  const n = lagNode();
  assert.equal(n.tekst, "");
  assert.equal(lagNode("Sterk vind").tekst, "Sterk vind");
});

test("STANDARD_STATE: eksempeldata som komponenten laster", () => {
  assert.equal(STANDARD_STATE.topphendelse, "Kran mister last");
  assert.deepEqual(STANDARD_STATE.trusler.map((n) => n.tekst), ["Defekt løfteutstyr", "Sterk vind"]);
  assert.deepEqual(STANDARD_STATE.forebyggende.map((n) => n.tekst), ["Sertifisering og sjekkliste", "Vindmåler med stopp-grense"]);
  assert.deepEqual(STANDARD_STATE.reaktive.map((n) => n.tekst), ["Avsperret løftesone", "Bruk av hjelm og verneutstyr"]);
  assert.deepEqual(STANDARD_STATE.konsekvenser.map((n) => n.tekst), ["Alvorlig personskade", "Materiell skade"]);
});

test("pilPath: kubisk bezier med kontrollpunkt i horisontal midte", () => {
  // cx = (0+100)/2 = 50
  assert.equal(pilPath(0, 0, 100, 50), "M0,0 C50,0 50,50 100,50");
  // cx = (10.5+20)/2 = 15.25
  assert.equal(pilPath(10.5, 3, 20, 3), "M10.5,3 C15.25,3 15.25,3 20,3");
  // negativ retning (venstre): cx = (100+0)/2 = 50
  assert.equal(pilPath(100, -5, 0, 5), "M100,-5 C50,-5 50,5 0,5");
});

test("safe: filnavn-trygg tekst, maks 30 tegn", () => {
  assert.equal(safe("Nybygg Storgata 14"), "Nybygg_Storgata_14");
  assert.equal(safe("Ærø/Bø-hus"), "Ærø_Bø_hus");
  assert.equal(safe(""), "");
  assert.equal(safe("Ukjent"), "Ukjent");
  assert.equal(safe("a".repeat(40)), "a".repeat(30));
});

test("pdfNodeRader: rekkefølge trusler → forebyggende → topp → reaktive → konsekvenser", () => {
  assert.deepEqual(pdfNodeRader(STANDARD_STATE), [
    ["Defekt løfteutstyr", "Trussel", "Venstre side"],
    ["Sterk vind", "Trussel", "Venstre side"],
    ["Sertifisering og sjekkliste", "Barriere", "Forebyggende"],
    ["Vindmåler med stopp-grense", "Barriere", "Forebyggende"],
    ["Kran mister last", "Topphendelse", "Sentral"],
    ["Avsperret løftesone", "Barriere", "Reaktiv"],
    ["Bruk av hjelm og verneutstyr", "Barriere", "Reaktiv"],
    ["Alvorlig personskade", "Konsekvens", "Høyre side"],
    ["Materiell skade", "Konsekvens", "Høyre side"],
  ]);
  // Tomme kolonner: kun topphendelsen (også tom tekst) gjenstår
  const tom = { topphendelse: "", trusler: [], forebyggende: [], reaktive: [], konsekvenser: [] };
  assert.deepEqual(pdfNodeRader(tom), [["", "Topphendelse", "Sentral"]]);
});
