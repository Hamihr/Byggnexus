import { test } from "node:test";
import assert from "node:assert/strict";
import {
  toRad, fromRad, normRad, normU, pN, f3, f4, ul,
  deriveRow, applyDerive, sourceForField,
  computeGauss, gaussRowsFor, isArealValid, computeArealResult, gaussCells, fDekar,
  mkRow, mkArealPunkt,
  type Row, type ArealPunkt, type Unit,
} from "../src/lib/beregninger/koordinat.ts";

// Forventede verdier er regnet uavhengig (for hånd / Python math.atan2, math.hypot, shoelace).
// Konvensjon: X = Nord, Y = Øst, ΔX = Lh·cos(rv), ΔY = Lh·sin(rv).

const row = (p: Partial<Row>): Row => ({ ...mkRow(1, "A"), ...p });
const pts = (xy: [string, string][]): ArealPunkt[] =>
  xy.map(([x, y], i) => ({ ...mkArealPunkt(i + 1), x, y }));

test("pN: parseFloat-semantikk, ugyldig → null", () => {
  assert.equal(pN("12.5"), 12.5);
  assert.equal(pN("-3"), -3);
  assert.equal(pN("0"), 0);
  assert.equal(pN("1e3"), 1000);
  assert.equal(pN(""), null);
  assert.equal(pN("abc"), null);
  assert.equal(pN("Infinity"), null);
  assert.equal(pN("12,5"), 12.5); // norsk desimalkomma
  assert.equal(pN("-0,25"), -0.25);
});

test("vinkelenheter: toRad/fromRad/normRad/normU/ul", () => {
  assert.equal(toRad(200, "gon"), Math.PI);
  assert.equal(toRad(180, "deg"), Math.PI);
  assert.equal(toRad(1.5, "rad"), 1.5);
  assert.equal(fromRad(Math.PI, "gon"), 200);
  assert.equal(fromRad(Math.PI, "deg"), 180);
  assert.equal(normRad(-Math.PI / 2), 1.5 * Math.PI);
  assert.equal(normRad(2 * Math.PI), 0);
  assert.equal(normU(-10, "gon"), 390);
  assert.equal(normU(400, "gon"), 0);
  assert.equal(normU(370, "deg"), 10);
  assert.deepEqual([ul("gon"), ul("deg"), ul("rad")], ["gon", "°", "rad"]);
  assert.equal(f3(1.23456), "1.235");
  assert.equal(f4(1.23456), "1.2346");
});

test("polar → rettvinklet: kvadrantgrenser 0/100/200/300/400 gon", () => {
  const d = (rv: string, lh: string) => deriveRow(row({ rv, lh, lastSource: "rv_lh" }), 100, 200, "gon");
  assert.deepEqual(d("0", "50"), { dx: "50.000", dy: "0.000", xb: "150.000", yb: "200.000" });
  // Kontrolltesten fra veiledningen: rv = 100 gon, Lh = 100 m → ΔX = 0.000, ΔY = 100.000
  assert.deepEqual(d("100", "100"), { dx: "0.000", dy: "100.000", xb: "100.000", yb: "300.000" });
  assert.deepEqual(d("200", "10"), { dx: "-10.000", dy: "0.000", xb: "90.000", yb: "200.000" });
  // cos(300 gon) ≈ -1.8e-16 → vises som "0.000", ikke "-0.000"
  assert.deepEqual(d("300", "10"), { dx: "0.000", dy: "-10.000", xb: "100.000", yb: "190.000" });
  assert.deepEqual(d("400", "50"), d("0", "50"));
  assert.deepEqual(d("-100", "10"), d("300", "10")); // negativ vinkel normaliseres
});

test("polar → rettvinklet: vilkårlige vinkler i gon/grad/rad", () => {
  // 50 gon, 100 m → 100·cos(45°) = 70.711
  assert.deepEqual(deriveRow(row({ rv: "50", lh: "100", lastSource: "rv_lh" }), 0, 0, "gon"),
    { dx: "70.711", dy: "70.711", xb: "70.711", yb: "70.711" });
  // 123.4567 gon, 87.654 m → ΔX = -31.571, ΔY = 81.771 (Python)
  assert.deepEqual(deriveRow(row({ rv: "123.4567", lh: "87.654", lastSource: "rv_lh" }), 1000, 2000, "gon"),
    { dx: "-31.571", dy: "81.771", xb: "968.429", yb: "2081.771" });
  // 33.3°, 25 m → 20.895 / 13.726
  assert.deepEqual(deriveRow(row({ rv: "33.3", lh: "25", lastSource: "rv_lh" }), 0, 0, "deg"),
    { dx: "20.895", dy: "13.726", xb: "20.895", yb: "13.726" });
  assert.deepEqual(deriveRow(row({ rv: "90", lh: "100", lastSource: "rv_lh" }), 0, 0, "deg"),
    { dx: "0.000", dy: "100.000", xb: "0.000", yb: "100.000" });
  assert.deepEqual(deriveRow(row({ rv: String(Math.PI), lh: "10", lastSource: "rv_lh" }), 0, 0, "rad"),
    { dx: "-10.000", dy: "0.000", xb: "-10.000", yb: "0.000" });
});

test("rettvinklet (XB/YB) → polar: kvadranter og negative ΔX/ΔY", () => {
  const d = (xb: string, yb: string, u: Unit = "gon") =>
    deriveRow(row({ xb, yb, lastSource: "xb_yb" }), 100, 100, u);
  assert.deepEqual(d("110", "100"), { dx: "10.000", dy: "0.000", lh: "10.000", rv: "0.0000" });
  assert.deepEqual(d("100", "110"), { dx: "0.000", dy: "10.000", lh: "10.000", rv: "100.0000" });
  assert.deepEqual(d("90", "100"), { dx: "-10.000", dy: "0.000", lh: "10.000", rv: "200.0000" });
  assert.deepEqual(d("100", "90"), { dx: "0.000", dy: "-10.000", lh: "10.000", rv: "300.0000" });
  // ΔX = ΔY = -10 → 250 gon / 225° / 3.9270 rad, Lh = 14.142
  assert.deepEqual(d("90", "90"), { dx: "-10.000", dy: "-10.000", lh: "14.142", rv: "250.0000" });
  assert.equal(d("90", "90", "deg").rv, "225.0000");
  assert.equal(d("90", "90", "rad").rv, "3.9270");
  // Sammenfallende punkt (stasjon = målepunkt): atan2(0,0) = 0
  assert.deepEqual(d("100", "100"), { dx: "0.000", dy: "0.000", lh: "0.000", rv: "0.0000" });
});

test("ΔX/ΔY → polar og koordinater", () => {
  // ΔX = -30, ΔY = 40 → Lh = 50, rv = 140.9666 gon (Python atan2)
  assert.deepEqual(deriveRow(row({ dx: "-30", dy: "40", lastSource: "dx_dy" }), 1000, 2000, "gon"),
    { lh: "50.000", rv: "140.9666", xb: "970.000", yb: "2040.000" });
  assert.equal(deriveRow(row({ dx: "-30", dy: "40", lastSource: "dx_dy" }), 0, 0, "deg").rv, "126.8699");
  assert.equal(deriveRow(row({ dx: "-30", dy: "40", lastSource: "dx_dy" }), 0, 0, "rad").rv, "2.2143");
  // Liten negativ ΔY gir 399.99999… gon → runder til full sirkel og vises som 0.0000
  assert.equal(deriveRow(row({ dx: "100", dy: "-0.00001", lastSource: "dx_dy" }), 0, 0, "gon").rv, "0.0000");
  // Like under full sirkel som ikke runder til 400, beholdes
  assert.equal(deriveRow(row({ dx: "100", dy: "-0.1", lastSource: "dx_dy" }), 0, 0, "gon").rv, "399.9363");
});

test("ufullstendige/ugyldige rader gir ingen avledning", () => {
  assert.deepEqual(deriveRow(row({ rv: "100", lh: "", lastSource: "rv_lh" }), 0, 0, "gon"), {});
  assert.deepEqual(deriveRow(row({ xb: "abc", yb: "1", lastSource: "xb_yb" }), 0, 0, "gon"), {});
  assert.deepEqual(deriveRow(row({ dx: "1", dy: "", lastSource: "dx_dy" }), 0, 0, "gon"), {});
  assert.deepEqual(deriveRow(row({ rv: "1", lh: "1", lastSource: null }), 0, 0, "gon"), {});
});

test("applyDerive: manglende stasjon/tomme koordinater → (0,0)", () => {
  const r = row({ rv: "0", lh: "5", lastSource: "rv_lh" });
  assert.equal(applyDerive(r, undefined, "gon").xb, "5.000");
  assert.equal(applyDerive(r, { id: "A", x: "", y: "" }, "gon").yb, "0.000");
  const out = applyDerive(r, { id: "A", x: "6650000", y: "600000" }, "gon");
  assert.equal(out.xb, "6650005.000");
  assert.equal(out.yb, "600000.000");
  assert.equal(out.rv, "0"); // kildefelt beholdes urørt
  assert.equal(out.uid, 1);
});

test("sourceForField", () => {
  assert.equal(sourceForField("rv", null), "rv_lh");
  assert.equal(sourceForField("lh", "xb_yb"), "rv_lh");
  assert.equal(sourceForField("yb", null), "xb_yb");
  assert.equal(sourceForField("dx", null), "dx_dy");
  assert.equal(sourceForField("name", "xb_yb"), "xb_yb");
});

test("Gauss: 3-punkts areal (trekant 0,0 / 0,10 / 10,0) = 50 m²", () => {
  const p = pts([["0", "0"], ["0", "10"], ["10", "0"]]);
  const g = computeGauss(p);
  assert.deepEqual(g.map(r => r.diff), [10, 0, -10]);
  assert.deepEqual(g.map(r => r.product), [0, 0, -100]);
  assert.deepEqual(g.map(r => r.name), ["P1", "P2", "P3"]);
  const res = computeArealResult(g, isArealValid(p));
  assert.deepEqual(res, { sumP: 0, sumQ: 100, sumDiffPos: 10, sumDiffNeg: 10, areal: 50 });
});

test("Gauss: kvadrat 100×100 med og mot klokka = 10000 m² = 10.000 dekar", () => {
  const cw = pts([["0", "0"], ["100", "0"], ["100", "100"], ["0", "100"]]);
  const ccw = [...cw].reverse();
  const a = computeArealResult(gaussRowsFor(cw), isArealValid(cw))!;
  const b = computeArealResult(gaussRowsFor(ccw), isArealValid(ccw))!;
  assert.equal(a.areal, 10000);
  assert.equal(b.areal, 10000);
  assert.equal(a.sumP, 20000);
  assert.equal(b.sumQ, 20000);
  assert.equal(f3(a.areal), "10000.000");
  assert.equal(fDekar(a.areal), "10.000");
});

test("Gauss: uregelmessig firkant (shoelace i Python = 610.21875)", () => {
  const p = pts([["12.5", "3.25"], ["40.75", "8.0"], ["35.0", "30.5"], ["10.0", "25.0"]]);
  const g = gaussRowsFor(p);
  assert.deepEqual(g.map(r => r.diff), [-17, 27.25, 17, -27.25]);
  assert.deepEqual(g.map(r => r.product), [-212.5, 1110.4375, 595, -272.5]);
  const res = computeArealResult(g, true)!;
  assert.equal(res.sumP, 1705.4375);
  assert.equal(res.sumQ, 485);
  assert.equal(res.sumDiffPos, 44.25);
  assert.equal(res.sumDiffNeg, 44.25);
  assert.equal(f3(res.areal), "610.219");
  assert.equal(fDekar(res.areal), "0.610");
  assert.deepEqual(gaussCells(g[0]), { dPos: null, dNeg: "17.000", pVal: null, qVal: "212.500" });
  assert.deepEqual(gaussCells(g[1]), { dPos: "27.250", dNeg: null, pVal: "1110.438", qVal: null });
});

test("Gauss: store UTM-koordinater (trekant 30×40) = 600 m²", () => {
  const p = pts([["6650000", "600000"], ["6650030", "600000"], ["6650000", "600040"]]);
  const res = computeArealResult(gaussRowsFor(p), isArealValid(p))!;
  assert.equal(res.sumP, 266001200);
  assert.equal(res.sumQ, 266000000);
  assert.equal(res.areal, 600);
});

test("Gauss: sammenfallende punkter", () => {
  const alle = pts([["5", "5"], ["5", "5"], ["5", "5"]]);
  assert.equal(computeArealResult(gaussRowsFor(alle), isArealValid(alle))!.areal, 0);
  // Dobbelt hjørne i kvadratet endrer ikke arealet
  const dup = pts([["0", "0"], ["100", "0"], ["100", "0"], ["100", "100"], ["0", "100"]]);
  assert.equal(computeArealResult(gaussRowsFor(dup), isArealValid(dup))!.areal, 10000);
});

test("Gauss: < 3 punkter, tomme og ugyldige felt", () => {
  const to = pts([["0", "0"], ["1", "1"]]);
  assert.deepEqual(gaussRowsFor(to), []);
  assert.equal(isArealValid(to), false);
  assert.equal(computeArealResult([], false), null);

  const tom = pts([["0", "0"], ["", "10"], ["10", "x"]]);
  assert.equal(isArealValid(tom), false);
  const g = gaussRowsFor(tom);
  assert.equal(g[1].xn, null);
  assert.equal(g[1].product, null);
  assert.equal(g[0].diff, null); // Y3 ugyldig
  assert.equal(computeArealResult(g, isArealValid(tom)), null);
  assert.deepEqual(gaussCells(g[1]), { dPos: null, dNeg: null, pVal: null, qVal: null });

  const named = pts([["0", "0"], ["0", "1"], ["1", "0"]]);
  named[1].name = "Grense B";
  assert.equal(computeGauss(named)[1].name, "Grense B");
  // diff = 0 og produkt = -0 vises som positive nuller
  assert.deepEqual(gaussCells({ n: 1, name: "P1", xn: 0, diff: 0, product: -0 }),
    { dPos: "0.000", dNeg: null, pVal: "0.000", qVal: null });
});

test("mkRow/mkArealPunkt standardverdier", () => {
  assert.deepEqual(mkRow(4, "A"), { uid: 4, name: "", stnId: "A", rv: "", lh: "", xb: "", yb: "", dx: "", dy: "", lastSource: null });
  assert.equal(mkRow(1).stnId, "");
  assert.deepEqual(mkArealPunkt(2), { uid: 2, name: "", x: "", y: "" });
});
