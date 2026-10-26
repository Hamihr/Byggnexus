import { test } from "node:test";
import assert from "node:assert/strict";
import {
  lesTall, snolastPaMark, osloIntervall, formfaktor, snolastPaTak, flatelastForLag, summerEgenlast, tilHorisontal,
  KOMMUNER, KOMMUNERADER, finnKommune, type EgenlastLag,
} from "../src/lib/beregninger/snolast.ts";
import { TAKKONSTRUKSJONER, TILLEGG } from "../src/lib/beregninger/egenlastTabell.ts";

/* Fasit fra 471.041 og regnet for hånd:
 *  - Kongsvinger, H under H_g: s_k = 3,5 (pkt. 23, eksempel)
 *  - Eksempel pkt. 23: μ₁ = 0,5, s_k = 3,5, k_L = 0,8 → s = 1,75, s_γ = 2,10 kN/m²
 *  - Askim (s_k,0 3,0, H_g 250, Δs_k 0,5), H = 400: n = ⌈1,5⌉ = 2 → 4,0
 *  - Ullensaker (4,5 / 350 / 1,0 / maks 6,5), H = 500: n = 2 → 6,5; H = 600: n = 3 → 7,5 begrenses til 6,5
 *  - μ₁(42°) = 0,8 · 18/30 = 0,48 · μ₁(45°) = 0,4
 *  - tilHorisontal(0,7; 30°) = 0,7 / cos 30° = 0,80829 */
const nær = (a: number, b: number, tol = 1e-6) => assert.ok(Math.abs(a - b) <= tol, `${a} ≠ ${b}`);
const grunnlag = (navn: string, variant: string | null = null) => {
  const r = KOMMUNERADER.find((x) => x.kommune === navn && x.variant === variant);
  assert.ok(r, `fant ikke ${navn}`);
  return r!;
};
const lag = (p: Partial<EgenlastLag>): EgenlastLag =>
  ({ id: "x", beskrivelse: "Lag", metode: "direkte", flatelast: null, tykkelse: null, tyngdetetthet: null, ...p });

test("lesTall: komma, mellomrom, tomt felt og ugyldig tekst", () => {
  assert.equal(lesTall("2,5"), 2.5);
  assert.equal(lesTall(" 1 200 "), 1200);
  assert.equal(lesTall(""), null);
  assert.equal(lesTall("abc"), null);
  assert.equal(lesTall("0"), 0);
});

test("tabell 3: 480 rader, 19 fylker og like kommunenavn skilles med fylke", () => {
  assert.equal(KOMMUNERADER.length, 480);
  assert.equal(new Set(KOMMUNERADER.map((r) => r.fylke)).size, 19);
  assert.ok(KOMMUNER.some((k) => k.etikett === "Våler (Østfold)"));
  assert.ok(KOMMUNER.some((k) => k.etikett === "Våler (Hedmark)"));
  assert.equal(finnKommune("våler"), undefined, "tvetydig navn gir ingen treff");
  assert.equal(finnKommune("Våler (Hedmark)")?.fylke, "Hedmark");
  assert.equal(finnKommune("kongsvinger")?.rader[0].sk0, 3.5);
});

test("snølast på mark: under H_g gjelder grunnverdien (eksempel Kongsvinger)", () => {
  const r = snolastPaMark(grunnlag("Kongsvinger"), 140);
  assert.equal(r.status, "beregnet");
  assert.equal(r.verdi!.sk, 3.5);
  assert.equal(r.verdi!.n, 0);
});

test("snølast på mark: n rundes opp, og s_k begrenses av s_k,maks", () => {
  assert.equal(snolastPaMark(grunnlag("Askim"), 400).verdi!.sk, 4.0);
  assert.equal(snolastPaMark(grunnlag("Askim"), 251).verdi!.n, 1);
  assert.equal(snolastPaMark(grunnlag("Askim"), 350).verdi!.n, 1);
  assert.equal(snolastPaMark(grunnlag("Askim"), 350.5).verdi!.n, 2);
  const u5 = snolastPaMark(grunnlag("Ullensaker"), 500).verdi!;
  assert.equal(u5.sk, 6.5);
  assert.equal(u5.begrenset, false);
  const u6 = snolastPaMark(grunnlag("Ullensaker"), 600).verdi!;
  assert.equal(u6.ubegrenset, 7.5);
  assert.equal(u6.sk, 6.5);
  assert.equal(u6.begrenset, true);
});

test("snølast på mark: manglende, ugyldige og særskilte tilfeller", () => {
  assert.equal(snolastPaMark(grunnlag("Askim"), null).status, "mangler-inndata");
  assert.equal(snolastPaMark(grunnlag("Askim"), -5).status, "ugyldig");
  const veita = snolastPaMark(grunnlag("Luster", "Veitastrond"), 900);
  assert.equal(veita.verdi!.sk, 7.0);
  assert.equal(veita.meldinger.length, 1);
  const breen = snolastPaMark(grunnlag("Luster", "nær Jostedalsbreen"), 300);
  assert.equal(breen.status, "avventer-grunnlag");
  assert.equal(breen.verdi, undefined);
});

test("Oslo: høydeintervaller", () => {
  const oslo = finnKommune("Oslo")!;
  assert.equal(osloIntervall(oslo.rader, 100).verdi!.sk0, 3.5);
  assert.equal(osloIntervall(oslo.rader, 150).verdi!.sk0, 3.5);
  assert.equal(osloIntervall(oslo.rader, 200).verdi!.sk0, 4.5);
  assert.equal(osloIntervall(oslo.rader, 300).verdi!.sk0, 5.5);
  assert.equal(osloIntervall(oslo.rader, 400).verdi!.sk0, 6.5);
  assert.equal(osloIntervall(oslo.rader, null).status, "mangler-inndata");
});

test("formfaktor μ₁ etter fig. 23 a", () => {
  assert.equal(formfaktor("flatt", null, false).verdi!.mu, 0.8);
  assert.equal(formfaktor("saltak", 30, false).verdi!.mu, 0.8);
  nær(formfaktor("saltak", 42, false).verdi!.mu, 0.48);
  nær(formfaktor("pulttak", 45, false).verdi!.mu, 0.4);
  assert.equal(formfaktor("saltak", 60, false).verdi!.mu, 0);
  assert.equal(formfaktor("saltak", 50, true).verdi!.mu, 0.8);
  assert.equal(formfaktor("saltak", null, false).status, "mangler-inndata");
  assert.equal(formfaktor("saltak", 95, false).status, "ugyldig");
});

test("snølast på tak: eksempelet i 471.041 pkt. 23", () => {
  const r = snolastPaTak({ mu: 0.5, Ce: 1.0, Ct: 1.0, sk: 3.5, kL: 0.8 });
  nær(r.verdi!.s, 1.75);
  nær(r.verdi!.sGamma, 2.1);
  assert.equal(snolastPaTak({ mu: 0.5, Ce: null, Ct: 1, sk: 3.5, kL: 0.8 }).status, "mangler-inndata");
  assert.equal(snolastPaTak({ mu: 0.5, Ce: 0, Ct: 1, sk: 3.5, kL: 0.8 }).status, "ugyldig");
});

test("egenlast: lag og sum", () => {
  nær(flatelastForLag(lag({ metode: "tetthet", tykkelse: 36, tyngdetetthet: 5 })).verdi!, 0.18);
  const sum = summerEgenlast([lag({ flatelast: 0.5 }), lag({ metode: "tetthet", tykkelse: 36, tyngdetetthet: 5 })]);
  nær(sum.verdi!, 0.68);
  assert.equal(summerEgenlast([lag({ flatelast: 0.5 }), lag({})]).status, "mangler-inndata");
  assert.equal(summerEgenlast([]).status, "mangler-inndata");
});

test("egenlast: omregning fra skrå takflate til horisontalprojeksjon", () => {
  nær(tilHorisontal(0.7, 30).verdi!, 0.808290, 1e-5);
  assert.equal(tilHorisontal(0.7, 0).verdi!, 0.7);
  assert.equal(tilHorisontal(0.7, null).status, "mangler-inndata");
});

test("471.031: tretak er skrå flate, andre tak horisontal, tillegg peker på gyldige konstruksjoner", () => {
  for (const k of TAKKONSTRUKSJONER) assert.equal(k.flate, k.tabell === "42" ? "skrå" : k.tabell === "46" ? "uavklart" : "horisontal", k.id);
  const id = new Set(TAKKONSTRUKSJONER.map((k) => k.id));
  for (const t of TILLEGG) for (const g of t.gjelder) assert.ok(id.has(g), `${t.id} → ${g}`);
});
