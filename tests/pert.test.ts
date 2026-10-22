import { test } from "node:test";
import assert from "node:assert/strict";
import {
  parseN, beregnTeStandard, beregnTeAvansert, beregnSigma, fmt2, fmt0, DEFAULT_RADER,
  beregnRader, beregnTotaler, erUlogisk, diffVisning, totalDiff, pdfRader,
  normalPDF, normalKurve, PAD, INNER_W, type Rad,
} from "../src/lib/beregninger/pert.ts";

const near = (a: number, b: number, eps = 1e-9) => assert.ok(Math.abs(a - b) < eps, `${a} ≉ ${b}`);
const rad = (id: string, L: string, T: string, H: string, tiltak = ""): Rad => ({ id, tiltak, L, T, H });

test("parseN: komma, punktum, tomt, negativt, ugyldig", () => {
  assert.equal(parseN("4"), 4);
  assert.equal(parseN("2,5"), 2.5);
  assert.equal(parseN("2.5"), 2.5);
  assert.equal(parseN("0"), 0);
  assert.equal(parseN(""), null);
  assert.equal(parseN("-1"), null);   // negative avvises
  assert.equal(parseN("abc"), null);
  assert.equal(parseN("12abc"), 12);  // parseFloat-oppførsel beholdes
});

test("tₑ og σ – håndregnet", () => {
  // (4 + 4·6 + 14)/6 = 42/6 = 7 ; (14−4)/6 = 1,666…
  assert.equal(beregnTeStandard(4, 6, 14), 7);
  near(beregnSigma(4, 14), 10 / 6);
  // (8 + 2,9·14 + 35)/4,9 = 83,6/4,9 = 17,0612244898
  near(beregnTeAvansert(8, 14, 35), 83.6 / 4.9);
  near(beregnTeAvansert(4, 6, 14), 35.4 / 4.9); // 7,2244897959
  assert.equal(beregnTeStandard(0, 0, 0), 0);
});

test("formatering nb-NO", () => {
  assert.equal(fmt2(7), "7,00");
  assert.equal(fmt2(1), "1,00");
  assert.equal(fmt2(null), "—");
  assert.equal(fmt0(null), "—");
  assert.equal(fmt0(29), "29");
  assert.equal(fmt0(34.136), "34");
  assert.equal(fmt2(-1), "−1,00");        // nb-NO bruker U+2212
  assert.equal(fmt0(12345.6), "12 346");  // hardt mellomrom som tusenskille
});

test("kjent verdi fra live-siden: L=4, T=6, H=14 → tₑ 7,00, avvik +1,00", () => {
  const [r] = beregnRader([rad("r1", "4", "6", "14")], beregnTeStandard);
  assert.equal(fmt2(r.Te), "7,00");
  assert.equal(diffVisning(r.diff).tekst, "+1,00");
  assert.equal(diffVisning(r.diff).tone, "over");
});

test("tomme startrader gir ingen data", () => {
  const b = beregnRader(DEFAULT_RADER, beregnTeStandard);
  assert.equal(b.length, 3);
  assert.ok(b.every((r) => r.Te === null && r.diff === null));
  const t = beregnTotaler(b);
  assert.deepEqual(t, { harData: false, sumTe: 0, sumT: 0, sigmaTot: 0, p85: 0, risikoAvs: 0 });
});

const TRE = [rad("a", "4", "6", "14"), rad("b", "3", "5", "10"), rad("c", "8", "14", "35")];

test("totaler standard – tre aktiviteter", () => {
  // tₑ: 7 + 5,5 + 16,5 = 29 ; σ_tot = √((10² + 7² + 27²)/36) = √878/6 = 4,93851079668
  // P85 = 29 + 1,04·4,93851 = 34,1360512285 ; ΣT = 25
  const t = beregnTotaler(beregnRader(TRE, beregnTeStandard));
  assert.equal(t.harData, true);
  near(t.sumTe, 29);
  assert.equal(t.sumT, 25);
  near(t.sigmaTot, Math.sqrt(878) / 6);
  near(t.p85, 34.13605122854341);
  near(t.risikoAvs, 5.136051228543406, 1e-9);
  assert.equal(fmt0(t.sumTe), "29");
  assert.equal(fmt0(t.p85), "34");
  assert.equal(fmt2(t.sigmaTot), "4,94");
  assert.equal(fmt2(t.risikoAvs), "5,14");
  assert.equal(totalDiff(t.sumTe, t.sumT), 4);
});

test("totaler avansert – samme rader", () => {
  // Σ(L+2,9T+H)/4,9 = (42,4+29,5+83,6)/4,9 = 146,5/4,9 = 29,8979591837
  const t = beregnTotaler(beregnRader(TRE, beregnTeAvansert));
  near(t.sumTe, 146.5 / 4.9);
  near(t.sigmaTot, Math.sqrt(878) / 6); // σ er lik i begge metoder
  near(t.p85, 35.03401041221687);
  assert.equal(fmt2(t.sumTe), "29,90");
  assert.equal(fmt0(t.p85), "35");
});

test("ugyldige rader: L>T, T>H, negative og blandet", () => {
  const b = beregnRader([
    rad("a", "6", "4", "14"),  // L>T
    rad("b", "4", "16", "14"), // T>H
    rad("c", "-1", "6", "14"), // negativ → null, ikke ulogisk
    rad("d", "4", "6", ""),    // mangler H
    rad("e", "5", "5", "5"),   // grense: L=T=H er gyldig
  ], beregnTeStandard);
  assert.deepEqual(b.map(erUlogisk), [true, true, false, false, false]);
  assert.deepEqual(b.map((r) => r.Te), [null, null, null, null, 5]);
  assert.equal(b[4].sigma, 0);
  // T teller i ΣT selv om raden er ugyldig (eksisterende oppførsel)
  const t = beregnTotaler(b);
  assert.equal(t.sumT, 4 + 16 + 6 + 6 + 5);
  assert.equal(t.sumTe, 5);
  assert.equal(t.p85, 5);       // σ_tot = 0
  assert.equal(totalDiff(t.sumTe, t.sumT), null);
});

test("diffVisning terskler", () => {
  assert.deepEqual(diffVisning(null), { tone: "tom", tekst: "—" });
  assert.deepEqual(diffVisning(0), { tone: "null", tekst: "0,00" });
  assert.deepEqual(diffVisning(0.0049), { tone: "null", tekst: "0,00" });
  assert.deepEqual(diffVisning(-0.0049), { tone: "null", tekst: "0,00" });
  assert.deepEqual(diffVisning(0.005), { tone: "over", tekst: "+0,01" });
  assert.deepEqual(diffVisning(-0.5), { tone: "under", tekst: "−0,50" });
  assert.equal(totalDiff(10.004, 10), null);  // under terskel 0,005
  assert.ok(totalDiff(10.006, 10)! > 0.005);   // over terskel
  assert.equal(totalDiff(10, 10), null);
  near(totalDiff(10.01, 10)!, 0.01, 1e-12);
});

test("pdfRader: kun beregnede rader, fortegn som i PDF", () => {
  const b = beregnRader([rad("a", "4", "6", "14", "Graving"), rad("b", "", "", ""), rad("c", "5", "5", "5")], beregnTeStandard);
  assert.deepEqual(pdfRader(b), [
    ["Graving", "4,00", "6,00", "14,00", "7,00", "+1,00"],
    ["—", "5,00", "5,00", "5,00", "5,00", "0,00"],
  ]);
});

test("normalPDF og graf-geometri", () => {
  near(normalPDF(0, 0, 1), 1 / Math.sqrt(2 * Math.PI));       // 0,398942…
  near(normalPDF(4, 2, 2), 0.12098536225957168);               // z = 1: e^(−0,5)/(2·√(2π)) = 0,120985…
  assert.equal(normalPDF(1, 1, 0), 0);
  assert.equal(normalKurve(0, 1), null);
  assert.equal(normalKurve(10, 0), null);
  const k = normalKurve(29, 2)!;
  assert.equal(k.lo, 22);
  assert.equal(k.hi, 36);
  near(k.p85, 31.08);
  assert.equal(k.xPos(k.lo), PAD.l);
  assert.equal(k.xPos(k.hi), PAD.l + INNER_W);
  assert.deepEqual(k.xAxisVals, [25, 27, 29, 31, 33]);
  assert.ok(k.linePath.startsWith("M16.0,"));
  assert.ok(k.sigmaFill.endsWith(" Z"));
});
