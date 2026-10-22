import { test } from "node:test";
import assert from "node:assert/strict";
import {
  cellColor, riskSumColor, riskSumLabel, riskTextColor, kMax, dominantKode, STORAGE_KEY, NS5815_MAL,
  SANNSYNLIGHET_KLASSER, KONSEKVENS_KLASSER, tomtGrunnlag, tomFase3, tomProsjektInfo,
  gyldigeKonsekvensTyper, gyldigeUsikkerhetsTyper, konsekvensTyperForFilter, grunnlagErGyldig, initFilter,
  synkroniserFilter, fjernKonsekvensKodeFraHendelser, fjernKonsekvensKodeFraFase4, fjernUsikkerhetsKodeFraHendelser,
  nyHendelse, dupliserHendelse, migrerHendelser, migrerFase4Data, normaliserImporterteHendelser,
  risikoScore, fase2Utregning, unikeProsesser, visteProsesserTekst, byggFase2CellLabels, byggFase4CellLabels,
  harFase4Data, fase4Oppsummering, fase4RadVerdier, deltaRTekst, pctRedTekst, fase4Formler, pdfFotTekst,
  fase2PdfHode, fase2PdfRader, fase2PdfRKolonne, fase2PdfRCelle, hexTilRgb, pdfCellLabels, pdfRestCellLabels,
  pdfEvalueringTekster, fase4PdfHode, fase4PdfRader, fase4PdfRKolonne, fase4PdfRFarge,
  type Hendelse, type Fase4Rad, type Grunnlag,
} from "../src/lib/beregninger/skaderisiko.ts";

const H = (o: Partial<Hendelse>): Hendelse => ({
  id: "x", prosessNr: "1", prosessNavn: "Graving", hendelseNr: "1", arsak: "", usikkerhetsTyper: [],
  sannsynlighet: 0, konsBesk: "", kVerdier: {}, naermereBesk: "", tiltak: "", ansvarlig: "", frist: "",
  visUtregning: false, ...o,
});
const F4 = (o: Partial<Fase4Rad>): Fase4Rad => ({ hendelseId: "x", sEtter: 0, kEtterVerdier: {}, kommentar: "", ...o });

const KT = gyldigeKonsekvensTyper(NS5815_MAL); // P, M, Ø, YM

// Testsett (regnet for hånd, R = S × max(K)):
//  a: S=4, K={P:5,M:2}     → Kmax 5, R 20 (Høy).  Etter: S'=2, K'={P:2} → R' 4  → ΔR 16, 80 %
//  b: S=3, K={M:3,Ø:3}     → Kmax 3, R 9 (Moderat). Etter: S'=3, K'={M:5} → R' 15 → ΔR -6, -66,67 %
//  c: S=1, K={YM:1}        → R 1 (Lav). Ingen fase 4-rad.
//  d: S=0, K={P:4}         → R 0 (mangler S)
const a = H({ id: "a", prosessNr: "1", prosessNavn: "Graving", hendelseNr: "1", arsak: "Ras i grøft", usikkerhetsTyper: ["T"], sannsynlighet: 4, kVerdier: { P: 5, M: 2 }, tiltak: "Avstiving", ansvarlig: "Ola", frist: "2026-11-01" });
const b = H({ id: "b", prosessNr: "1", prosessNavn: "Graving", hendelseNr: "2", usikkerhetsTyper: ["O", "H"], sannsynlighet: 3, kVerdier: { M: 3, "Ø": 3 } });
const c = H({ id: "c", prosessNr: "2", prosessNavn: "Støping", hendelseNr: "1", usikkerhetsTyper: [], sannsynlighet: 1, kVerdier: { YM: 1 } });
const d = H({ id: "d", prosessNr: "2", prosessNavn: "Støping", hendelseNr: "2", sannsynlighet: 0, kVerdier: { P: 4 } });
const SETT = [a, b, c, d];
const F4DATA: Record<string, Fase4Rad> = {
  a: F4({ hendelseId: "a", sEtter: 2, kEtterVerdier: { P: 2 }, kommentar: "ok" }),
  b: F4({ hendelseId: "b", sEtter: 3, kEtterVerdier: { M: 5 }, kommentar: "" }),
  d: F4({ hendelseId: "d", sEtter: 0, kEtterVerdier: {}, kommentar: "ikke vurdert" }),
};

test("riskSumColor/riskSumLabel: terskler 0, 5/6, 14/15", () => {
  for (const r of [0, -3]) { assert.equal(riskSumColor(r), "transparent"); assert.equal(riskSumLabel(r), "–"); }
  for (const r of [1, 5]) { assert.equal(riskSumColor(r), "#00B050"); assert.equal(riskSumLabel(r), "Lav risiko"); }
  for (const r of [6, 14]) { assert.equal(riskSumColor(r), "#FFC000"); assert.equal(riskSumLabel(r), "Moderat"); }
  for (const r of [15, 25]) { assert.equal(riskSumColor(r), "#FF0000"); assert.equal(riskSumLabel(r), "Høy risiko"); }
  // Desimaler mellom tersklene (5,5 > 5 → moderat; 14,5 > 14 → høy)
  assert.equal(riskSumLabel(5.5), "Moderat");
  assert.equal(riskSumLabel(14.5), "Høy risiko");
});

test("riskTextColor: mørk tekst kun i moderat-båndet (5 < r ≤ 14)", () => {
  assert.equal(riskTextColor(5), "#fff");
  assert.equal(riskTextColor(6), "#333");
  assert.equal(riskTextColor(14), "#333");
  assert.equal(riskTextColor(15), "#fff");
  assert.equal(riskTextColor(0), "#fff");
});

test("cellColor: K-klasse 0–5 og >5", () => {
  assert.deepEqual([0, 1, 2, 3, 4, 5, 6].map(cellColor),
    ["transparent", "#c6efce", "#ffeb9c", "#ffcc00", "#ffa500", "#ff6b6b", "#ff6b6b"]);
});

test("kMax: tom = 0, negative gir 0, ellers maks", () => {
  assert.equal(kMax({}), 0);
  assert.equal(kMax({ P: 0 }), 0);
  assert.equal(kMax({ P: -2 }), 0);
  assert.equal(kMax({ P: 5, M: 2 }), 5);
});

test("dominantKode: høyeste kode, likhet slås sammen med /", () => {
  assert.equal(dominantKode({}), "");
  assert.equal(dominantKode({ P: 0 }), "");
  assert.equal(dominantKode({ P: 5, M: 2 }), "P");
  assert.equal(dominantKode({ M: 3, "Ø": 3 }), "M/Ø");
  assert.equal(dominantKode({ M: 2, "Ø": 4, P: 4 }), "Ø/P");
});

test("konstanter: lagringsnøkkel, mal og referansetabeller", () => {
  assert.equal(STORAGE_KEY, "skaderisiko-v3");
  assert.deepEqual(NS5815_MAL.konsekvensTyper.map(r => r.kode), ["P", "M", "Ø", "YM"]);
  assert.deepEqual(NS5815_MAL.usikkerhetsTyper.map(r => r.kode), ["T", "O", "H", "E", "Y"]);
  assert.equal(NS5815_MAL.evalStrategier.length, 5);
  assert.equal(NS5815_MAL.aversjonNivaer.length, 3);
  assert.equal(SANNSYNLIGHET_KLASSER.length, 5);
  assert.equal(KONSEKVENS_KLASSER[4][3], "K5 = Katastrofal");
});

test("standardverdier", () => {
  assert.deepEqual(tomtGrunnlag(), { usikkerhetsTyper: [], konsekvensTyper: [], evalStrategier: [], aversjonNivaer: [] });
  assert.equal(tomFase3().begrunnelse, "");
  const p = tomProsjektInfo();
  assert.equal(p.revisjon, "A");
  assert.match(p.dato, /^\d{4}-\d{2}-\d{2}$/);
});

test("gyldige typer: trim for konsekvens (K-kolonner), ikke trim for usikkerhet/filter", () => {
  const g: Grunnlag = {
    ...tomtGrunnlag(),
    usikkerhetsTyper: [{ id: "1", kode: " ", besk: "x" }, { id: "2", kode: "T", besk: "" }],
    konsekvensTyper: [{ id: "3", kode: " ", besk: "x" }, { id: "4", kode: "P", besk: "Person" }],
  };
  assert.equal(gyldigeUsikkerhetsTyper(g).length, 1);           // " " er truthy
  assert.deepEqual(gyldigeKonsekvensTyper(g).map(r => r.id), ["4"]);
  assert.deepEqual(konsekvensTyperForFilter(g).map(r => r.id), ["3", "4"]);
});

test("grunnlagErGyldig: krever minst én U og én K med kode og beskrivelse", () => {
  assert.equal(grunnlagErGyldig(tomtGrunnlag()), false);
  assert.equal(grunnlagErGyldig(NS5815_MAL), true);
  assert.equal(grunnlagErGyldig({ ...NS5815_MAL, konsekvensTyper: [] }), false);
  assert.equal(grunnlagErGyldig({ ...NS5815_MAL, usikkerhetsTyper: [{ id: "u", kode: "T", besk: "  " }] }), false);
});

test("initFilter og synkroniserFilter", () => {
  const f = initFilter(NS5815_MAL, SETT);
  assert.deepEqual(f.plotProsess, { Graving: true, "Støping": true });
  assert.equal(Object.keys(f.plotKonsekvens).length, 4);
  const før = { ...tomFase3(), plotProsess: { Graving: false } };
  const etter = synkroniserFilter(før, SETT, NS5815_MAL);
  assert.equal(etter.plotProsess.Graving, false);       // eksisterende valg beholdes
  assert.equal(etter.plotProsess["Støping"], true);
  assert.equal(etter.plotUsikkerhet.T, true);
});

test("kaskadesletting av koder", () => {
  assert.deepEqual(fjernKonsekvensKodeFraHendelser([a], "P")[0].kVerdier, { M: 2 });
  assert.deepEqual(fjernKonsekvensKodeFraFase4(F4DATA, "M").b.kEtterVerdier, {});
  assert.deepEqual(fjernUsikkerhetsKodeFraHendelser([b], "O")[0].usikkerhetsTyper, ["H"]);
});

test("nyHendelse: første = P1/H1, ellers arver prosess og øker H-nr i samme prosess", () => {
  const første = nyHendelse([], "n1");
  assert.equal(første.prosessNr, "1");
  assert.equal(første.prosessNavn, "");
  assert.equal(første.hendelseNr, "1");
  assert.equal(første.sannsynlighet, 0);
  const neste = nyHendelse(SETT, "n2");   // siste er d (Støping, H 2) → H 3
  assert.equal(neste.prosessNavn, "Støping");
  assert.equal(neste.prosessNr, "2");
  assert.equal(neste.hendelseNr, "3");
  // Tomt hendelseNr regnes som 0; ikke-numerisk gir NaN+1 = "NaN" (eksisterende oppførsel)
  assert.equal(nyHendelse([H({ hendelseNr: "" })], "n").hendelseNr, "1");
  assert.equal(nyHendelse([H({ hendelseNr: "abc" })], "n").hendelseNr, "NaN");
});

test("dupliserHendelse: kopi rett etter originalen, H-nr + 1", () => {
  const res = dupliserHendelse(SETT, "a", "kopi");
  assert.deepEqual(res.map(h => h.id), ["a", "kopi", "b", "c", "d"]);
  assert.equal(res[1].hendelseNr, "2");
  assert.equal(dupliserHendelse(SETT, "finnes-ikke", "k"), SETT);
});

test("migrering av gammelt lagringsformat (kHelse/kPerson, khEtter/kpEtter)", () => {
  const gammel = [{ ...H({ id: "g" }), kVerdier: undefined as unknown as Record<string, number>, kHelse: 3, kPerson: 4, ansvarlig: undefined as unknown as string }];
  const m = migrerHendelser(gammel);
  assert.deepEqual(m[0].kVerdier, { H: 3, S: 4 });
  assert.equal(m[0].ansvarlig, "");
  const f = migrerFase4Data({ g: { ...F4({}), kEtterVerdier: undefined as unknown as Record<string, number>, khEtter: 2, kpEtter: 0 } });
  assert.deepEqual(f.g.kEtterVerdier, { H: 2 });
  assert.equal(normaliserImporterteHendelser([H({ visUtregning: true })])[0].visUtregning, false);
});

test("risikoScore: R = S × Kmax, 0 når S eller K mangler", () => {
  assert.equal(risikoScore(a), 20);  // 4 × 5
  assert.equal(risikoScore(b), 9);   // 3 × 3
  assert.equal(risikoScore(c), 1);
  assert.equal(risikoScore(d), 0);   // S = 0
  assert.equal(risikoScore(H({ sannsynlighet: 3 })), 0);
});

test("fase2Utregning: R og KaTeX-tekst; farge/etikett klassifiseres på R", () => {
  const u = fase2Utregning(a, KT);
  assert.equal(u.kMaxVal, 5);
  assert.equal(u.r, 20);
  assert.equal(u.label, "Høy risiko");       // R = 20 ≥ 15
  assert.equal(u.color, "#FF0000");
  const m = fase2Utregning(H({ sannsynlighet: 3, kVerdier: { P: 3 } }), KT);
  assert.equal(m.r, 9); assert.equal(m.label, "Moderat"); assert.equal(m.color, "#FFC000");
  const l = fase2Utregning(H({ sannsynlighet: 1, kVerdier: { P: 5 } }), KT);
  assert.equal(l.r, 5); assert.equal(l.label, "Lav risiko");
  assert.equal(u.textColor, "#fff");         // riskTextColor(R = 20)
  assert.equal(u.kValuesStr, "K_{P} = 5, K_{M} = 2, K_{Ø} = 0, K_{YM} = 0");
  assert.equal(u.steg1, "K = \\max(5,\\,2,\\,0,\\,0) = 5");
  assert.equal(u.steg2, "R = S \\times K = 4 \\times 5 = 20");
  const tom = fase2Utregning(H({}), KT);
  assert.equal(tom.label, "–");
  assert.equal(tom.color, "#eee");
});

test("matrise-etiketter Fase 2 og filter", () => {
  const alleFilter = { ...tomFase3(), ...initFilter(NS5815_MAL, SETT) };
  const l = byggFase2CellLabels(SETT, alleFilter, KT);
  assert.deepEqual(Object.keys(l).sort(), ["1-1", "3-3", "4-5"]);   // d mangler S
  assert.equal(l["4-5"][0].label, "1:1-P");
  assert.equal(l["3-3"][0].label, "1:2-M/Ø");
  // Prosessfilter av
  assert.equal(Object.keys(byggFase2CellLabels(SETT, { ...alleFilter, plotProsess: { Graving: false } }, KT)).length, 1);
  // Usikkerhet: b har O og H; bare O av → fortsatt med. Begge av → ute. c (ingen typer) alltid med.
  assert.ok(byggFase2CellLabels(SETT, { ...alleFilter, plotUsikkerhet: { O: false } }, KT)["3-3"]);
  assert.equal(byggFase2CellLabels(SETT, { ...alleFilter, plotUsikkerhet: { O: false, H: false } }, KT)["3-3"], undefined);
  // Konsekvensfilter P av → a har M=2 igjen → med; YM av → c ute
  const kf = byggFase2CellLabels(SETT, { ...alleFilter, plotKonsekvens: { P: false, YM: false } }, KT);
  assert.ok(kf["4-5"]);
  assert.equal(kf["1-1"], undefined);
  // Ingen gyldige K-typer → konsekvensfilteret ignoreres
  assert.ok(byggFase2CellLabels(SETT, { ...alleFilter, plotKonsekvens: { YM: false } }, [])["1-1"]);
});

test("matrise-etiketter Fase 4", () => {
  const f = { ...tomFase3() };
  const l = byggFase4CellLabels(SETT, f, F4DATA, KT);
  assert.deepEqual(Object.keys(l).sort(), ["2-2", "3-5"]);
  assert.equal(l["2-2"][0].label, "1:1-P'");
  assert.equal(harFase4Data(F4DATA), true);
  assert.equal(harFase4Data({ d: F4DATA.d }), false);
  assert.equal(harFase4Data({}), false);
});

test("unike prosesser og «Viser x av y»", () => {
  assert.deepEqual(unikeProsesser([...SETT, H({ prosessNavn: "" })]), ["Graving", "Støping"]);
  assert.equal(visteProsesserTekst(["Graving", "Støping"], { ...tomFase3(), plotProsess: { Graving: false } }), "Viser 1 av 2 prosesser");
});

test("fase4Oppsummering: tellinger og ΔR-totaler", () => {
  const o = fase4Oppsummering(SETT, F4DATA);
  // R' a = 4 (grønn), b = 15 (rød), d ikke vurdert
  assert.equal(o.greenCount, 1);
  assert.equal(o.yellowCount, 0);
  assert.equal(o.redCount, 1);
  // ΣR = 20 + 9 + 1 + 0×4 = 30 ; ΣR' = 4 + 15 = 19 ; Δ = 11 ; 11/30 = 36,666… %
  assert.equal(o.sigmaRFor, 30);
  assert.equal(o.sigmaREtter, 19);
  assert.equal(o.deltaTotal, 11);
  assert.equal(o.pctTotalRed.toFixed(0), "37");
  assert.equal(o.kritiskEtterCount, 1);
  const tom = fase4Oppsummering([], {});
  assert.equal(tom.sigmaRFor, 0);
  assert.equal(tom.pctTotalRed, 0);
});

test("fase4Oppsummering: grenser 5/6 og 14/15", () => {
  const hs = [H({ id: "p" }), H({ id: "q" }), H({ id: "r" }), H({ id: "s" })];
  const f: Record<string, Fase4Rad> = {
    p: F4({ sEtter: 5, kEtterVerdier: { P: 1 } }),  // 5  grønn
    q: F4({ sEtter: 3, kEtterVerdier: { P: 2 } }),  // 6  gul
    r: F4({ sEtter: 2, kEtterVerdier: { P: 7 } }),  // 14 gul
    s: F4({ sEtter: 5, kEtterVerdier: { P: 3 } }),  // 15 rød
  };
  const o = fase4Oppsummering(hs, f);
  assert.deepEqual([o.greenCount, o.yellowCount, o.redCount, o.kritiskEtterCount], [1, 2, 1, 1]);
});

test("fase4RadVerdier og tekster", () => {
  const va = fase4RadVerdier(a, F4DATA.a);
  assert.deepEqual([va.rFor, va.kMaxEtter, va.rEtter, va.deltaR], [20, 2, 4, 16]);
  assert.equal(va.pctRed, 80);
  assert.equal(va.statusLabel, "Lav risiko");
  assert.equal(va.isKritisk, false);
  const vb = fase4RadVerdier(b, F4DATA.b);
  assert.equal(vb.deltaR, -6);
  assert.equal(pctRedTekst(vb.pctRed), "-67%");   // -6/9 = -66,67 %
  assert.equal(vb.isKritisk, true);
  const vc = fase4RadVerdier(c, undefined);
  assert.equal(vc.deltaR, null);
  assert.equal(vc.statusLabel, "–");
  assert.equal(vc.statusColor, "#eee");
  assert.equal(deltaRTekst(16), "↓ 16");
  assert.equal(deltaRTekst(-6), "↑ 6");
  assert.equal(deltaRTekst(0), "0");
  assert.equal(deltaRTekst(null), "–");
  assert.equal(pctRedTekst(null), "–");
  const fm = fase4Formler(KT, F4DATA.a, va);
  assert.equal(fm.r, "R' = 2 \\times 2 = 4");
  assert.equal(fm.delta, "\\Delta R = 20 - 4 = 16");
  assert.equal(fm.pct, "\\frac{\\Delta R}{R} = 80.0\\%");
});

test("PDF: fot, hoder, rader og fargeceller", () => {
  assert.equal(pdfFotTekst({ ...tomProsjektInfo(), prosjektNr: "P-7", revisjon: "B" }, 2, 5), "Side 2 av 5 | ProsjektNr: P-7 | Rev.: B");
  assert.equal(pdfFotTekst({ ...tomProsjektInfo(), revisjon: "" }, 1, 5), "Side 1 av 5");
  assert.equal(fase2PdfHode(KT).length, 6 + 4 + 5);
  assert.equal(fase2PdfRKolonne(KT), 11);
  assert.equal(fase2PdfHode(KT)[fase2PdfRKolonne(KT)], "R");
  const rader = fase2PdfRader([a, d], KT);
  assert.deepEqual(rader[0], ["1", "Graving", "1", "Ras i grøft", "T", 4, "5", "2", "–", "–", "5", "20", "Avstiving", "Ola", "2026-11-01"]);
  assert.deepEqual(rader[1].slice(5, 11), ["–", "4", "–", "–", "–", "4"]);
  assert.equal(rader[1][11], "–");
  assert.deepEqual(fase2PdfRCelle(a), { fillColor: "#FF0000", textColor: "#ffffff" });
  assert.deepEqual(fase2PdfRCelle(b), { fillColor: "#FFC000", textColor: "#000000" });   // 9
  assert.deepEqual(fase2PdfRCelle(H({ sannsynlighet: 13, kVerdier: { P: 1 } })), { fillColor: "#FFC000", textColor: "#000000" }); // 13 ≤ 14: samme som siden
  assert.deepEqual(fase2PdfRCelle(H({ sannsynlighet: 15, kVerdier: { P: 1 } })), { fillColor: "#FF0000", textColor: "#ffffff" });
  assert.equal(fase2PdfRCelle(d), null);
  assert.deepEqual(hexTilRgb("#FFC000"), [255, 192, 0]);
  assert.deepEqual(pdfCellLabels(SETT), { "4-5": ["1:1"], "3-3": ["1:2"], "1-1": ["2:1"] });
  assert.deepEqual(pdfRestCellLabels(SETT, F4DATA), { "2-2": ["1:1"], "3-5": ["1:2"] });
  const ev = pdfEvalueringTekster(NS5815_MAL, { ...tomFase3(), evalueringValg: "R" });
  assert.equal(ev.evaluering, "Evalueringsstrategi: R – Reduser sannsynlighet");
  assert.equal(ev.aversjon, "Risikoaversjon: Ikke valgt");
  assert.equal(ev.begrunnelse, null);
});

test("PDF Fase 4: rader, R'-kolonne og farge", () => {
  assert.equal(fase4PdfRKolonne(KT), 9);
  assert.equal(fase4PdfHode(KT)[fase4PdfRKolonne(KT)], "R'");
  const r = fase4PdfRader(SETT, F4DATA, KT);
  assert.deepEqual(r[0], ["1:1", "Graving", "Ras i grøft", "2", "2", "–", "–", "–", "2", "4", "- 16", "80%", "Lav risiko", "ok"]);
  assert.deepEqual(r[1].slice(9, 13), ["15", "+ 6", "-67%", "Høy risiko"]);
  assert.equal(r[2][12], "Ikke vurdert");
  assert.equal(r[3][13], "ikke vurdert");
  assert.deepEqual(fase4PdfRFarge(r[0], KT), [0, 176, 80]);
  assert.deepEqual(fase4PdfRFarge(r[1], KT), [255, 0, 0]);
  assert.equal(fase4PdfRFarge(r[2], KT), null);
  // Samme grense som siden: 13–14 gul, 15 rød
  assert.deepEqual(fase4PdfRFarge(["", "", "", "1", "13"], []), [255, 192, 0]);
  assert.deepEqual(fase4PdfRFarge(["", "", "", "1", "14"], []), [255, 192, 0]);
  assert.deepEqual(fase4PdfRFarge(["", "", "", "1", "15"], []), [255, 0, 0]);
});
