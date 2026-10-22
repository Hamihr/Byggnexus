import { test } from "node:test";
import assert from "node:assert/strict";
import {
  risiko, riskLabel, alarpBrudd, harAlarpAdvarsel, oppsummering,
  MAL_DATA, lagRad, raderForMal, standardHeader,
  dokumentId, pdfMeta, pdfTabellRad, pdfRisikoFarge, pdfFilnavn,
} from "../src/lib/beregninger/sja.ts";

test("risiko = S × K", () => {
  assert.equal(risiko(3, 5), 15);
  assert.equal(risiko(1, 1), 1);
  assert.equal(risiko(5, 5), 25);
  assert.equal(risiko(0, 4), 0);
  assert.equal(risiko(-2, 3), -6);
});

test("riskLabel: terskler ≤5 Lav, ≤12 Middels, ellers Høy", () => {
  // Alle mulige produkter av 1–5: 1,2,3,4,5,6,8,9,10,12,15,16,20,25
  for (const r of [0, -6, 1, 4, 5]) assert.equal(riskLabel(r), "Lav");
  for (const r of [5.5, 6, 8, 9, 10, 12]) assert.equal(riskLabel(r), "Middels");
  for (const r of [12.5, 13, 15, 16, 20, 25]) assert.equal(riskLabel(r), "Høy");
  // NaN: begge sammenligninger er false → "Høy"
  assert.equal(riskLabel(NaN), "Høy");
});

test("ALARP-grense ≥ 15", () => {
  assert.equal(alarpBrudd(14), false);
  assert.equal(alarpBrudd(15), true);
  assert.equal(alarpBrudd(25), true);
  assert.equal(harAlarpAdvarsel([]), false);
  assert.equal(harAlarpAdvarsel([lagRad({ restS: 3, restK: 4 })]), false); // 12
  assert.equal(harAlarpAdvarsel([lagRad(), lagRad({ restS: 3, restK: 5 })]), true); // 15
});

test("PDF-farge: ≥15 rød, ≥6 gul, ellers grønn", () => {
  assert.deepEqual(pdfRisikoFarge(25), [220, 38, 38]);
  assert.deepEqual(pdfRisikoFarge(15), [220, 38, 38]);
  assert.deepEqual(pdfRisikoFarge(12), [217, 119, 6]);
  assert.deepEqual(pdfRisikoFarge(6), [217, 119, 6]);
  assert.deepEqual(pdfRisikoFarge(5), [22, 163, 74]);
  assert.deepEqual(pdfRisikoFarge(0), [22, 163, 74]);
  assert.deepEqual(pdfRisikoFarge(NaN), [22, 163, 74]);
});

test("lagRad: standardverdier og overstyring", () => {
  const r = lagRad();
  assert.equal(typeof r.id, "string");
  assert.ok(r.id.length > 0);
  assert.deepEqual({ ...r, id: "x" }, {
    id: "x", operasjon: "", fare: "", s: 3, k: 3, tiltak: "", restS: 1, restK: 2, ansvarlig: "", nsRef: "NS 5814",
  });
  assert.equal(lagRad({ s: 5, nsRef: "NEK 400" }).s, 5);
  assert.equal(lagRad({ s: 5, nsRef: "NEK 400" }).k, 3);
  assert.notEqual(lagRad().id, lagRad().id);
});

test("maler: innhold og tom mal gir tre blanke rader", () => {
  assert.equal(MAL_DATA.tom.length, 0);
  const tom = raderForMal("tom");
  assert.equal(tom.length, 3);
  assert.ok(tom.every((r) => r.operasjon === "" && r.s === 3 && r.k === 3));

  const stilas = raderForMal("stilas");
  assert.deepEqual(stilas.map((r) => [r.operasjon, r.s, r.k, r.restS, r.restK]), [
    ["Montere stilas", 3, 5, 2, 3],
    ["Kontroll av rød lapp", 2, 4, 1, 2],
    ["Sikring av verktøy", 3, 4, 1, 3],
  ]);
  assert.deepEqual(raderForMal("graving").map((r) => r.nsRef), ["Byggherreforskriften §17", "Graveforskriften", "AML §4-1"]);
  assert.deepEqual(raderForMal("elektro").map((r) => r.s * r.k), [20, 20, 12]);
});

test("oppsummering for malene (regnet for hånd)", () => {
  // Stilas: R = 15, 8, 12 → én Høy; Rest-R = 6, 2, 3 → maks 6, ingen ALARP
  assert.deepEqual(oppsummering(raderForMal("stilas")), { antall: 3, hoyInitial: 1, maksRest: 6, alarp: 0 });
  // Graving: R = 20, 16, 10 → to Høy; Rest-R = 6, 3, 2
  assert.deepEqual(oppsummering(raderForMal("graving")), { antall: 3, hoyInitial: 2, maksRest: 6, alarp: 0 });
  // Elektro: R = 20, 20, 12 → to Høy; Rest-R = 6, 2, 2
  assert.deepEqual(oppsummering(raderForMal("elektro")), { antall: 3, hoyInitial: 2, maksRest: 6, alarp: 0 });
  // Tom: R = 9 ×3; Rest-R = 2 ×3
  assert.deepEqual(oppsummering(raderForMal("tom")), { antall: 3, hoyInitial: 0, maksRest: 2, alarp: 0 });
  assert.deepEqual(oppsummering([]), { antall: 0, hoyInitial: 0, maksRest: null, alarp: 0 });
  assert.deepEqual(oppsummering([lagRad({ restS: 5, restK: 5 }), lagRad({ restS: 3, restK: 5 })]),
    { antall: 2, hoyInitial: 0, maksRest: 25, alarp: 2 });
});

test("standardHeader: dato i ISO-format (UTC) og fast ansvarlig", () => {
  const h = standardHeader();
  assert.match(h.dato, /^\d{4}-\d{2}-\d{2}$/);
  assert.equal(h.ansvarlig, "Hamim Ihrari");
  assert.equal(h.prosjekt, "");
  assert.equal(h.sted, "");
  assert.equal(h.leder, "");
});

test("PDF-innhold: dok-ID, metadata, rad og filnavn", () => {
  assert.equal(dokumentId("2026-10-22"), "BN-SJA-20261022");
  assert.equal(dokumentId(""), "BN-SJA-");
  const h = { prosjekt: "", dato: "2026-10-22", sted: "", ansvarlig: "Ola", leder: "" };
  assert.deepEqual(pdfMeta(h), [
    ["Prosjekt:", "—", "Dato:", "2026-10-22"],
    ["Sted:", "—", "Ansvarlig:", "Ola"],
    ["Arbeidsleder:", "—", "", ""],
  ]);
  assert.equal(pdfFilnavn(h), "SJA_ByggNexus_2026-10-22.pdf");
  assert.equal(pdfFilnavn({ ...h, prosjekt: "Bjørvika B3" }), "SJA_Bjørvika B3_2026-10-22.pdf");
  const rad = raderForMal("stilas")[0];
  assert.deepEqual(pdfTabellRad(rad), [
    "Montere stilas", "Fall fra høyde", 3, 5, 15, "Sikkerhetsele og fallsikring", 2, 3, 6, "Arbeidsleder", "AML §4-4",
  ]);
});
