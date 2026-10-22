import { test } from "node:test";
import assert from "node:assert/strict";
import {
  SURFACE_TYPES, IVF, PIPE_TYPES, STD_DIAMETERS, DEFAULT_SURFACES, PARKING_EXAMPLE,
  cForType, manningDiameter, roundUpDiameter, kirpichTc, beregnOvervann,
  type Surface,
  overStorsteDimensjon,
} from "../src/lib/beregninger/overvann.ts";

/* Forventede verdier regnet uavhengig i Python:
 *  - Q = sum(C·A)·I/10000 for hånd
 *  - D ved bisection på Manning-formen Q = (1/n)(πD²/4)(D/4)^(2/3)√S (ikke den omskrevne lukkede formen)
 *  - Qfull(D) = (1/n)(πD²/4)(D/4)^(2/3)√S
 *  - Kirpich 0.0195·L^0.77·(H/L)^-0.385 */
const close = (a: number, b: number, tol = 1e-6) =>
  assert.ok(Math.abs(a - b) <= tol, `${a} != ${b} (tol ${tol})`);

const withIds = (arr: Omit<Surface, "id">[]): Surface[] => arr.map((s, i) => ({ ...s, id: i + 1 }));

test("tabeller er uendret", () => {
  assert.deepEqual(SURFACE_TYPES.map((s) => [s.label, s.c]), [
    ["Tak", 0.9], ["Asfalt", 0.85], ["Gategrunn", 0.7], ["Grus", 0.4], ["Plen", 0.25], ["Skog", 0.15],
  ]);
  assert.deepEqual(IVF, { 2: 70, 5: 100, 10: 130, 20: 160, 50: 200, 100: 240 });
  assert.deepEqual(PIPE_TYPES.map((p) => [p.label, p.n]), [["Betong", 0.013], ["PVC", 0.011], ["PE", 0.01]]);
  assert.deepEqual(STD_DIAMETERS, [100, 125, 150, 200, 250, 315, 400, 500]);
});

test("cForType: kjent type og ukjent faller tilbake til 0.5", () => {
  assert.equal(cForType("Plen"), 0.25);
  assert.equal(cForType("Ukjent"), 0.5);
});

const base = { gjentaks: 10, klimafaktor: 1.25, ledningsfall: 5, pipeType: "PVC", tcL: 200, tcH: 10 };

test("standarddata: Tak 500 + Asfalt 800, 10 år, kf 1.25, PVC 5‰", () => {
  const r = beregnOvervann({ ...base, surfaces: withIds(DEFAULT_SURFACES) });
  assert.equal(r.I_base, 130);
  close(r.I_design, 162.5);
  assert.equal(r.totalAreal, 1300);
  close(r.compositeC, 0.8692307692307693);
  close(r.qTotal, 18.3625);
  close(r.surfaceContribs[0].q, 7.3125); // 0.9·162.5·500/10000
  close(r.surfaceContribs[1].q, 11.05); // 0.85·162.5·800/10000
  assert.equal(r.manningN, 0.011);
  close(r.dCalc, 172.10603593235044, 1e-6);
  assert.equal(r.dStd, 200);
  close(r.tcMin, 3.653627406703357, 1e-9);
  close(r.tcS, 0.05);
  // visningsformat
  assert.equal(r.qTotal.toFixed(2), "18.36");
  assert.equal(r.compositeC.toFixed(3), "0.869");
  assert.equal(r.dCalc.toFixed(1), "172.1");
});

test("eksempel Parkeringsplass: 20 år, Asfalt 2000 + Tak 500, L=300, H=8", () => {
  const r = beregnOvervann({ ...base, gjentaks: 20, surfaces: withIds(PARKING_EXAMPLE), tcL: 300, tcH: 8 });
  close(r.I_design, 200);
  assert.equal(r.totalAreal, 2500);
  close(r.compositeC, 0.86);
  close(r.qTotal, 43);
  close(r.dCalc, 236.79489989306626, 1e-6);
  assert.equal(r.dStd, 250);
  close(r.tcMin, 6.359456713316026, 1e-9);
});

test("Betong, 10‰, ukjent gjentaksintervall faller tilbake til I=130", () => {
  const r = beregnOvervann({ ...base, gjentaks: 7, klimafaktor: 1, pipeType: "Betong", ledningsfall: 10,
    surfaces: [{ id: 1, type: "Asfalt", c: 0.5, areal: 7692.307692307692 }] }); // Q = 0.5·130·A/1e4 = 50
  assert.equal(r.I_base, 130);
  close(r.qTotal, 50, 1e-9);
  close(r.dCalc, 234.26035714524636, 1e-6);
  assert.equal(r.dStd, 250);
  // ukjent rørtype → n = 0.011
  assert.equal(beregnOvervann({ ...base, pipeType: "X", surfaces: [] }).manningN, 0.011);
});

test("0 areal / ingen flater: C=0, Q=0, D=0 → minste rør DN 100", () => {
  for (const surfaces of [[], [{ id: 1, type: "Tak", c: 0.9, areal: 0 }]]) {
    const r = beregnOvervann({ ...base, surfaces });
    assert.equal(r.totalAreal, 0);
    assert.equal(r.compositeC, 0);
    assert.equal(r.qTotal, 0);
    assert.equal(r.dCalc, 0);
    assert.equal(r.dStd, 100);
  }
});

test("manningDiameter: Q≤0 eller S≤0 gir 0", () => {
  assert.equal(manningDiameter(0, 0.011, 5), 0);
  assert.equal(manningDiameter(-3, 0.011, 5), 0);
  assert.equal(manningDiameter(10, 0.011, 0), 0);
  assert.equal(manningDiameter(10, 0.011, -1), 0);
});

test("eksakt rørkapasitet: Qfull(DN) gir D = DN", () => {
  close(manningDiameter(27.40872662683184, 0.011, 5), 200, 1e-6); // Qfull DN200 PVC 5‰
  close(manningDiameter(4.316603953494943, 0.011, 5), 100, 1e-6);  // Qfull DN100
  close(manningDiameter(315.54566322147485, 0.011, 5), 500, 1e-6); // Qfull DN500
});

test("roundUpDiameter: grenser (std >= d), minste og største rør", () => {
  assert.equal(roundUpDiameter(0), 100);
  assert.equal(roundUpDiameter(100), 100);
  assert.equal(roundUpDiameter(100.0001), 125);
  assert.equal(roundUpDiameter(200), 200);
  assert.equal(roundUpDiameter(200.0001), 250);
  assert.equal(roundUpDiameter(315), 315);
  assert.equal(roundUpDiameter(500), 500);
  // Eksisterende oppførsel: over DN 500 returneres fortsatt 500 (ingen større dimensjon i tabellen)
  assert.equal(roundUpDiameter(500.1), 500);
  assert.equal(roundUpDiameter(900), 500);
});

test("kirpichTc: L eller H ≤ 0 gir 0", () => {
  assert.equal(kirpichTc(0, 10), 0);
  assert.equal(kirpichTc(200, 0), 0);
  assert.equal(kirpichTc(-5, 10), 0);
});

test("overStorsteDimensjon: varsel når beregnet D > DN 500", () => {
  assert.equal(overStorsteDimensjon(500), false);
  assert.equal(overStorsteDimensjon(500.01), true);
  assert.equal(overStorsteDimensjon(172.1), false);
  assert.equal(overStorsteDimensjon(0), false);
});
