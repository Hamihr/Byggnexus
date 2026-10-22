import { test } from "node:test";
import assert from "node:assert/strict";
import { beregn, fmt, fmtKr, lesInndataPDF, lesInndataSteg, EKSEMPEL, TOM, type Inputs } from "../src/lib/beregninger/lcc.ts";

const near = (a: number, b: number, eps = 1e-6) => assert.ok(Math.abs(a - b) < eps, `${a} ≉ ${b}`);
const med = (o: Partial<Inputs>): Inputs => ({ ...EKSEMPEL, ...o });

// Forventet regnet i Python: rEff=0.04, q=1.04^20, AF=(q-1)/(rEff*q)
test("Eksempel (vindu 80 000 kr) → NNV −2 971 kr", () => {
  const r = beregn(EKSEMPEL)!;
  near(r.rEff, 0.04);
  near(r.AF, 13.590326344967698);
  near(r.NV_B, 81541.95806980619);
  near(r.NV_V, 6795.163172483849);
  near(r.NV_RV, 2281.934731006461);
  near(r.NNV, -2971.270371671197);
  near(r.tilbakebetalingstid!, 14.545454545454545);
  assert.equal(fmtKr(r.NNV), "−2 971 kr");
  assert.equal(fmt(r.AF, 3), "13,590");
  assert.equal(fmt(r.tilbakebetalingstid!, 1), "14,5");
  assert.equal(fmt(r.rEff * 100, 2), "4,00");
});

test("Tomt skjema → null", () => {
  assert.equal(beregn(TOM), null);
});

test("Rente 0 % → rEff klemmes til 0,1 %", () => {
  const r = beregn(med({ rente: "0" }))!;
  assert.equal(r.rEff, 0.001);
  near(r.AF, 19.79153118732533);
  assert.equal(beregn(med({ rente: "0", energiprisvekst: "0" }))!.rEff, 0.001);
});

test("Negativ rente / ugyldige felt → null", () => {
  assert.equal(beregn(med({ rente: "-1" })), null);
  assert.equal(beregn(med({ rente: "" })), null);
  assert.equal(beregn(med({ investering: "0" })), null);
  assert.equal(beregn(med({ investering: "abc" })), null);
});

test("Levetid 0 → null, levetid 1 → AF = 1/1,04", () => {
  assert.equal(beregn(med({ periode: "0" })), null);
  const r = beregn(med({ periode: "1" }))!;
  near(r.AF, 1 / 1.04);
});

test("Negative besparelser → null; 0 besparelse → ingen tilbakebetaling", () => {
  assert.equal(beregn(med({ besparelse: "-100" })), null);
  const r = beregn(med({ besparelse: "0" }))!;
  assert.equal(r.NV_B, 0);
  assert.equal(r.tilbakebetalingstid, null);
});

test("Tomme valgfrie felt (V, RV) teller som 0; tom energiprisvekst gir ingen resultat", () => {
  const r = beregn(med({ vedlikehold: "", restverdi: "" }))!;
  assert.equal(r.NV_V, 0);
  assert.equal(r.NV_RV, 0);
  near(r.tilbakebetalingstid!, 80000 / 6000);
  assert.equal(beregn(med({ energiprisvekst: "" })), null);
});

test("Inndata-lesing for PDF (|| 0) og steg (rå)", () => {
  assert.deepEqual(lesInndataPDF(TOM), { I: 0, B: 0, r: 6, p: 2, n: 20, V: 0, RV: 0 });
  const s = lesInndataSteg(TOM);
  assert.ok(Number.isNaN(s.I));
  assert.equal(s.r, 6);
});

test("tom eller ugyldig energiprisvekst gir ingen resultat (ikke NaN)", () => {
  assert.equal(beregn({ ...EKSEMPEL, energiprisvekst: "" }), null);
  assert.equal(beregn({ ...EKSEMPEL, energiprisvekst: "abc" }), null);
  // 0 er gyldig og gir resultat
  const r = beregn({ ...EKSEMPEL, energiprisvekst: "0" });
  assert.ok(r && Number.isFinite(r.NNV));
});
