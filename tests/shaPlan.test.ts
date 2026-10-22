import { test } from "node:test";
import assert from "node:assert/strict";
import {
  DEFAULT_PROSJEKT,
  STORAGE_KEY,
  SKADERISIKO_KEY,
  antallHoyrisiko,
  erFase1Gyldig,
  maksApenFase,
  newFremdrift,
  newRisiko,
  pdfFilnavn,
  pdfFremdriftRader,
  pdfInfoRader,
  pdfProduktUtheving,
  pdfRisikoRader,
  pdfTiltakRader,
  riskLabel,
  slaSammenImport,
  tolkSkaderisikoImport,
  type SHARisiko,
} from "../src/lib/beregninger/shaPlan.ts";

const risiko = (over: Partial<SHARisiko>): SHARisiko => ({ ...newRisiko(), ...over });

test("lagringsnøkler er uendret", () => {
  assert.equal(STORAGE_KEY, "sha-plan-v1");
  assert.equal(SKADERISIKO_KEY, "skaderisiko-v3");
});

test("riskLabel: terskler Lav ≤5, Moderat 6–14, Høy ≥15", () => {
  assert.equal(riskLabel(1), "Lav");
  assert.equal(riskLabel(5), "Lav");
  assert.equal(riskLabel(6), "Moderat");
  assert.equal(riskLabel(14), "Moderat");
  assert.equal(riskLabel(15), "Høy");
  assert.equal(riskLabel(25), "Høy");
  // grensetilfeller utenfor 1–25: 0 og negative gir Lav, 5.5 gir Moderat
  assert.equal(riskLabel(0), "Lav");
  assert.equal(riskLabel(-3), "Lav");
  assert.equal(riskLabel(5.5), "Moderat");
  assert.equal(riskLabel(14.5), "Høy");
});

test("nye rader har standardverdier", () => {
  const r = newRisiko();
  assert.equal(r.s, 3);
  assert.equal(r.k, 3);
  assert.equal(r.status, "åpen");
  assert.equal(r.arbeidsfase, "");
  assert.match(r.id, /^[a-z0-9]{1,7}$/);
  const f = newFremdrift();
  assert.deepEqual({ ...f, id: "" }, { id: "", arbeidsfase: "", startdato: "", sluttdato: "", ansvarlig: "", notat: "" });
  assert.match(DEFAULT_PROSJEKT.utarbeidetDato, /^\d{4}-\d{2}-\d{2}$/);
  assert.equal(DEFAULT_PROSJEKT.prosjektnavn, "");
});

test("erFase1Gyldig krever prosjektnavn, adresse og KU", () => {
  const full = { ...DEFAULT_PROSJEKT, prosjektnavn: "Nybygg", adresse: "Storgata 12", shaKoordUtforelse: "Kari" };
  assert.equal(erFase1Gyldig(full), true);
  assert.equal(erFase1Gyldig(DEFAULT_PROSJEKT), false);
  assert.equal(erFase1Gyldig({ ...full, prosjektnavn: "" }), false);
  assert.equal(erFase1Gyldig({ ...full, adresse: "" }), false);
  assert.equal(erFase1Gyldig({ ...full, shaKoordUtforelse: "" }), false);
  // KP er ikke påkrevd; mellomrom teller som utfylt (ingen trim i dag)
  assert.equal(erFase1Gyldig({ ...full, shaKoordProsjektering: "" }), true);
  assert.equal(erFase1Gyldig({ ...full, adresse: " " }), true);
  assert.equal(maksApenFase(true), 4);
  assert.equal(maksApenFase(false), 1);
});

test("antallHoyrisiko teller R ≥ 15", () => {
  const rs = [risiko({ s: 3, k: 5 }), risiko({ s: 5, k: 5 }), risiko({ s: 2, k: 7 }), risiko({ s: 3, k: 3 })];
  // 15 ✓, 25 ✓, 14 ✗, 9 ✗
  assert.equal(antallHoyrisiko(rs), 2);
  assert.equal(antallHoyrisiko([]), 0);
});

test("import: manglende/ugyldige data gir riktige meldinger", () => {
  assert.deepEqual(tolkSkaderisikoImport(null), { ok: false, melding: "Ingen data funnet i Risikovurdering-verktøyet. Fyll ut Risikovurdering først." });
  assert.deepEqual(tolkSkaderisikoImport(""), { ok: false, melding: "Ingen data funnet i Risikovurdering-verktøyet. Fyll ut Risikovurdering først." });
  const ingen = { ok: false, melding: "Ingen hendelser funnet i Risikovurdering-data." };
  assert.deepEqual(tolkSkaderisikoImport(JSON.stringify({ hendelser: [] })), ingen);
  assert.deepEqual(tolkSkaderisikoImport(JSON.stringify({ hendelser: "x" })), ingen);
  assert.deepEqual(tolkSkaderisikoImport("null"), ingen);
  const feil = { ok: false, melding: "Feil ved import — kontroller at data er gyldig JSON." };
  assert.deepEqual(tolkSkaderisikoImport("{ikke json"), feil);
  assert.deepEqual(tolkSkaderisikoImport("[null]"), feil); // h.sVerdi på null kaster
});

test("import: felt mappes, K = maks av positive kVerdier", () => {
  const res = tolkSkaderisikoImport(JSON.stringify({
    hendelser: [
      { type: "Stillas", beskrivelse: "Fall", sVerdi: 4, kVerdier: [2, 5, 0, -1], ansvarlig: "Ola", frist: "2026-11-01" },
      {},
    ],
  }));
  assert.equal(res.ok, true);
  if (!res.ok) return;
  assert.equal(res.melding, "✓ Importerte 2 hendelser fra Risikovurdering.");
  const [a, b] = res.importerte;
  assert.deepEqual({ ...a, id: "" }, { id: "", arbeidsfase: "Stillas", farekilder: "", risikobeskrivelse: "Fall", s: 4, k: 5, tiltak: "", ansvarlig: "Ola", frist: "2026-11-01", status: "åpen" });
  assert.equal(b.s, 3);
  assert.equal(b.k, 3);
  // kVerdier som objekt (dagens Risikovurdering-format) gir høyeste K
  const obj = tolkSkaderisikoImport(JSON.stringify([{ kVerdier: { H: 5 } }]));
  assert.equal(obj.ok && obj.importerte[0].k, 5);
  assert.equal(obj.ok && obj.melding, "✓ Importerte 1 hendelse fra Risikovurdering.");
  // bare ikke-positive kVerdier: standard K = 3 (før: -Infinity)
  const neg = tolkSkaderisikoImport(JSON.stringify([{ kVerdier: [0, -2] }]));
  assert.equal(neg.ok && neg.importerte[0].k, 3);
});

test("import: data slik Risikovurdering faktisk lagrer dem (skaderisiko-v3)", () => {
  const lagret = {
    grunnlag: {}, fase3: {}, fase4Data: [], prosjektInfo: {},
    hendelser: [{
      id: "x", prosessNr: "1", prosessNavn: "Riving", hendelseNr: "1", arsak: "Asbest i plater",
      usikkerhetsTyper: ["F"], sannsynlighet: 4, konsBesk: "Helseskade ved innånding",
      kVerdier: { P: 5, M: 2, Ø: 0, YM: 0 }, naermereBesk: "", tiltak: "Kartlegging og sanering",
      ansvarlig: "Kari", frist: "2026-12-01", visUtregning: false,
    }],
  };
  const res = tolkSkaderisikoImport(JSON.stringify(lagret));
  assert.equal(res.ok, true);
  if (!res.ok) return;
  assert.deepEqual({ ...res.importerte[0], id: "" }, {
    id: "", arbeidsfase: "Riving", farekilder: "Asbest i plater", risikobeskrivelse: "Helseskade ved innånding",
    s: 4, k: 5, tiltak: "Kartlegging og sanering", ansvarlig: "Kari", frist: "2026-12-01", status: "åpen",
  });
  // sannsynlighet 0 (ikke satt) → standard S = 3
  const tom = tolkSkaderisikoImport(JSON.stringify({ hendelser: [{ sannsynlighet: 0, kVerdier: {} }] }));
  assert.equal(tom.ok && tom.importerte[0].s, 3);
  assert.equal(tom.ok && tom.importerte[0].k, 3);
});

test("slaSammenImport beholder bare rader med arbeidsfase eller beskrivelse", () => {
  const tom = risiko({});
  const medFase = risiko({ arbeidsfase: "Graving" });
  const medBesk = risiko({ risikobeskrivelse: "Ras" });
  const ny = risiko({ arbeidsfase: "Import" });
  assert.deepEqual(slaSammenImport([tom, medFase, medBesk], [ny]), [medFase, medBesk, ny]);
  assert.deepEqual(slaSammenImport([], []), []);
});

test("PDF: prosjektinfo-rader", () => {
  const p = {
    ...DEFAULT_PROSJEKT,
    prosjektnavn: "Nybygg", adresse: "Storgata 12", byggherre: "Bygg AS", byggherreOrgnr: "999 999 999",
    byggherreKontakt: "Per", byggherreEpost: "per@bygg.no",
    shaKoordProsjektering: "Anne", shaKoordProsjekteringTlf: "",
    shaKoordUtforelse: "Kari", shaKoordUtforelseTlf: "+47 900 00 000",
    utarbeidetDato: "2026-10-22",
  };
  const rader = pdfInfoRader(p);
  assert.equal(rader.length, 11);
  assert.deepEqual(rader[2], ["Byggherre", "Bygg AS (org.nr: 999 999 999)"]);
  assert.deepEqual(rader[3], ["Byggherre kontakt", "Per · per@bygg.no"]);
  assert.deepEqual(rader[4], ["SHA-koordinator (prosjektering)", "Anne"]);
  assert.deepEqual(rader[5], ["SHA-koordinator (utførelse)", "Kari · +47 900 00 000"]);
  assert.deepEqual(rader[10], ["Dato", "2026-10-22"]);
  const tom = pdfInfoRader({ ...DEFAULT_PROSJEKT, byggherreEpost: "a@b.no" });
  assert.deepEqual(tom[2], ["Byggherre", ""]);
  assert.deepEqual(tom[3], ["Byggherre kontakt", " · a@b.no"]);
});

test("PDF: risiko-, tiltak- og fremdriftsrader", () => {
  const r = risiko({ arbeidsfase: "Stillas", farekilder: "Fall", risikobeskrivelse: "Fall fra høyde", s: 4, k: 4, tiltak: "Rekkverk", ansvarlig: "Ola", frist: "2026-11-01", status: "pågår" });
  assert.deepEqual(pdfRisikoRader([r]), [["Stillas", "Fall", "Fall fra høyde", "4", "4", "16", "Høy"]]);
  assert.deepEqual(pdfRisikoRader([risiko({ s: 2, k: 3 })])[0].slice(3), ["2", "3", "6", "Moderat"]);
  assert.deepEqual(pdfTiltakRader([r]), [["Fall fra høyde", "Rekkverk", "Ola", "2026-11-01", "pågår"]]);
  assert.deepEqual(pdfFremdriftRader([{ id: "x", arbeidsfase: "Grunnarbeid", startdato: "2026-01-01", sluttdato: "2026-02-01", ansvarlig: "Entr AS", notat: "" }]),
    [["Grunnarbeid", "2026-01-01", "2026-02-01", "Entr AS", ""]]);
  assert.deepEqual(pdfRisikoRader([]), []);
});

test("PDF: utheving av R-kolonne og filnavn", () => {
  assert.equal(pdfProduktUtheving(5), null);
  assert.equal(pdfProduktUtheving(6), "moderat");
  assert.equal(pdfProduktUtheving(14), "moderat");
  assert.equal(pdfProduktUtheving(15), "høy");
  assert.equal(pdfFilnavn("Nybygg  Storgata 12"), "sha-plan-nybygg-storgata-12.pdf");
  assert.equal(pdfFilnavn(""), "sha-plan-ukjent.pdf");
});
