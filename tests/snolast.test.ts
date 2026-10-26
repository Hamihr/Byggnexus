import { test } from "node:test";
import assert from "node:assert/strict";
import {
  lesTall, snolastPaMark, osloIntervall, formfaktor, snolastPaTak, flatelastForLag, summerEgenlast, tilHorisontal,
  skjevLastSaltak, kontrollerEgneVerdier,
  KOMMUNER, KOMMUNERADER, finnKommune, type EgenlastLag,
} from "../src/lib/beregninger/snolast.ts";
import { TAKKONSTRUKSJONER, TILLEGG } from "../src/lib/beregninger/egenlastTabell.ts";

/* Fasit fra 471.041 og regnet for hånd:
 *  - Kongsvinger, H under H_g: s_k = 3,5 (pkt. 23, eksempel)
 *  - Eksempel pkt. 23: μ₁ = 0,5, s_k = 3,5 → s = 1,75 kN/m² (s_γ er tatt ut av kalkulatoren)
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

test("snølast på tak: eksempelet i 471.041 pkt. 23 (karakteristisk verdi)", () => {
  const r = snolastPaTak({ mu: 0.5, Ce: 1.0, Ct: 1.0, sk: 3.5 });
  nær(r.verdi!.s, 1.75);
  assert.deepEqual(Object.keys(r.verdi!), ["s"], "ingen dimensjonerende verdi i resultatet");
  assert.equal(r.meldinger.length, 0);
  assert.equal(snolastPaTak({ mu: 0.5, Ce: null, Ct: 1, sk: 3.5 }).status, "mangler-inndata");
  assert.equal(snolastPaTak({ mu: 0.5, Ce: 0, Ct: 1, sk: 3.5 }).status, "ugyldig");
});

test("snølast på tak: samme tilfelle med μ₁ fra formelen (42° → 0,48) gir 1,68", () => {
  const mu = formfaktor("saltak", 42, false).verdi!.mu;
  nær(snolastPaTak({ mu, Ce: 1, Ct: 1, sk: 3.5 }).verdi!.s, 1.68);
});

test("C_t > 1,0 avvises, avvik fra 1,0 gir varsel", () => {
  assert.equal(snolastPaTak({ mu: 0.8, Ce: 1, Ct: 1.2, sk: 3 }).status, "ugyldig");
  const lav = snolastPaTak({ mu: 0.8, Ce: 1, Ct: 0.8, sk: 3 });
  assert.equal(lav.status, "beregnet");
  nær(lav.verdi!.s, 1.92);
  assert.equal(lav.meldinger.length, 1);
  const ce = snolastPaTak({ mu: 0.8, Ce: 1.2, Ct: 1, sk: 3 });
  nær(ce.verdi!.s, 2.88);
  assert.match(ce.meldinger[0], /dokumenteres/);
});

test("skjev last på saltak: halv last på redusert side", () => {
  assert.deepEqual(skjevLastSaltak(1.68), { redusertSide: 0.84, fullSide: 1.68 });
});

test("egne verdier: H_g og Δs_k må oppgis sammen", () => {
  const g = { sk0: 3, Hu: null, Hg: null, dsk: null, skmaks: null };
  assert.deepEqual(kontrollerEgneVerdier(g), []);
  assert.equal(kontrollerEgneVerdier({ ...g, Hg: 150 }).length, 1);
  assert.equal(kontrollerEgneVerdier({ ...g, dsk: 1 }).length, 1);
  assert.equal(kontrollerEgneVerdier({ ...g, sk0: null }).length, 1);
});

test("snølast på mark: merknad om høye strøk når tabellen ikke har s_k,maks", () => {
  assert.equal(snolastPaMark(grunnlag("Askim"), 400).meldinger.length, 1);
  assert.equal(snolastPaMark(grunnlag("Askim"), 200).meldinger.length, 0);
  assert.equal(snolastPaMark(grunnlag("Ullensaker"), 500).meldinger.length, 0, "s_k,maks finnes");
});

test("μ₁ er kontinuerlig ved 30° og 60° og avtar med takvinkelen", () => {
  nær(formfaktor("saltak", 30.0001, false).verdi!.mu, 0.8, 1e-4);
  nær(formfaktor("saltak", 59.9999, false).verdi!.mu, 0, 1e-4);
  let forrige = Infinity;
  for (let a = 0; a <= 70; a += 0.5) {
    const m = formfaktor("pulttak", a, false).verdi!.mu;
    assert.ok(m <= forrige + 1e-12, `μ₁ øker ved ${a}°`);
    forrige = m;
  }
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

test("egenlast: tretak med takstein (1,1 kN/m² skrå) ved 42° → 1,4802 kN/m² horisontalt", () => {
  nær(tilHorisontal(1.1, 42).verdi!, 1.480194, 1e-5);
});

test("tabell 3: rader kontrollert mot skjermbildene av tabellen", () => {
  const forventet: [string, string | null, number | null, number | null, number | null, number | null, number | null][] = [
    ["Askim", null, 3.0, 130, 250, 0.5, null],
    ["Fredrikstad", null, 2.5, null, 150, 0.5, null],
    ["Ullensaker", null, 4.5, 201, 350, 1.0, 6.5],
    ["Hurdal", null, 5.0, 198, 250, 1.0, 6.5],
    ["Kongsvinger", null, 3.5, 146, 250, 1.0, 6.5],
    ["Engerdal", "nær Trøndelag", 4.0, 548, 650, 1.0, 7.5],
    ["Lesja", null, 4.0, 625, 750, 1.0, 6.5],
    ["Øystre Slidre", null, 4.5, 501, 650, 1.0, 6.5],
    ["Drammen", null, 3.5, null, 150, 1.0, null],
    ["Hol", null, 5.0, 540, 650, 1.0, 6.5],
    ["Nedre Eiker", null, 3.5, 5, 150, 1.0, 6.5],
    ["Lardal", null, 5.0, 70, 150, 0.5, 6.5],
    ["Drangedal", null, 4.5, 72, 150, 1.0, 6.5],
  ];
  for (const [k, v, sk0, Hu, Hg, dsk, skmaks] of forventet) {
    const r = grunnlag(k, v);
    assert.deepEqual([r.sk0, r.Hu, r.Hg, r.dsk, r.skmaks], [sk0, Hu, Hg, dsk, skmaks], `${k} ${v ?? ""}`);
  }
});

test("tabell 3: intern konsistens i datasettet", () => {
  for (const r of KOMMUNERADER) {
    const navn = `${r.kommune} ${r.variant ?? ""}`;
    if (r.Hu !== null && r.Hg !== null) assert.ok(r.Hu < r.Hg, `H_u ≥ H_g: ${navn}`);
    if (r.sk0 !== null && r.skmaks !== null) assert.ok(r.sk0 <= r.skmaks, `s_k,0 > s_k,maks: ${navn}`);
    if (r.dsk !== null) assert.ok(r.dsk === 0.5 || r.dsk === 1, `uventet Δs_k: ${navn}`);
    if (r.Hg !== null) assert.ok(r.Hg % 100 === 50, `uventet H_g: ${navn}`);
  }
  for (const k of KOMMUNER) assert.ok(k.rader[0].variant === null || k.kommune === "Oslo", `første rad er en variant: ${k.etikett}`);
});

test("471.031: tretak er skrå flate, andre tak horisontal, tillegg peker på gyldige konstruksjoner", () => {
  for (const k of TAKKONSTRUKSJONER) assert.equal(k.flate, k.tabell === "42" ? "skrå" : k.tabell === "46" ? "uavklart" : "horisontal", k.id);
  const id = new Set(TAKKONSTRUKSJONER.map((k) => k.id));
  for (const t of TILLEGG) for (const g of t.gjelder) assert.ok(id.has(g), `${t.id} → ${g}`);
});
