import { test } from "node:test";
import assert from "node:assert/strict";
import {
  AIR_R, RSI_RSE_DEFAULTS, TEK17_GRENSER, TEK17_WALL, TEK17_TAK, TEK17_GULV, PASSIVHUS_WALL,
  beregnLagR, beregnRTot, beregnU, beregnUKorr, finnUgyldigeLag, tek17Kontroll, isolasjonsTips,
  oppdaterLag, beregnTverrsnitt, lambdaForMaterial, type Layer, type Tek17Type,
} from "../src/lib/beregninger/uverdi.ts";

const near = (a: number, b: number, eps = 1e-9) => assert.ok(Math.abs(a - b) < eps, `${a} ≉ ${b}`);
const lag = (ls: Omit<Layer, "id">[]): Layer[] => ls.map((l, i) => ({ ...l, id: i + 1 }));

function kjør(ls: Omit<Layer, "id">[], type: Tek17Type, du: number) {
  const { rsi, rse } = RSI_RSE_DEFAULTS[type];
  const layers = lag(ls);
  const r = beregnLagR(layers);
  const rTot = beregnRTot(rsi, rse, r);
  const u = beregnU(rTot);
  const uKorr = beregnUKorr(u, du);
  const k = tek17Kontroll(uKorr, type);
  return { layers, r, rTot, u, uKorr, ...k, tips: isolasjonsTips(k.tek17Status, layers, k.grense, du, rTot) };
}

// Forventede verdier regnet uavhengig i Python:
// vegg: 0.013/0.25 + 0.198/0.036 + 0.012/0.13 + 0.003/0.35 + 0.023/0.13 + 0.13 + 0.04
test("TEK17 yttervegg-eksempel (ΔU 0,05) → kun minstekrav, tips 61 mm", () => {
  const e = kjør(TEK17_WALL, "yttervegg", 0.05);
  near(e.r[0], 0.052); near(e.r[1], 5.5); near(e.r[3], 0.003 / 0.35);
  near(e.rTot, 5.9998021978021985);
  near(e.u, 0.16667216135330468);
  near(e.uKorr, 0.2166721613533047);
  assert.equal(e.u.toFixed(3), "0.167");
  assert.equal(e.uKorr.toFixed(3), "0.217");
  assert.equal(e.tek17Status, "minstekrav");
  // (1/(0.18-0.05) - 5.99980) * 0.036 * 1000 = 60.93 → ceil 61
  assert.deepEqual(e.tips, { mm: 61, material: "Mineralull (standard)" });
});

test("TEK17 tak-eksempel → Rtot 10,0527, U 0,0995, minstekrav", () => {
  const e = kjør(TEK17_TAK, "tak", 0.05);
  near(e.rTot, 10.052683760683761);
  near(e.uKorr, 0.14947592342564472);
  assert.equal(e.tek17Status, "minstekrav");
});

test("TEK17 gulv mot grunn (Rse 0, ΔU 0,03) → minstekrav", () => {
  const e = kjør(TEK17_GULV, "gulv-grunn", 0.03);
  near(e.rTot, 6.843065015479876);
  near(e.uKorr, 0.17613334781094053);
  assert.equal(e.tek17Status, "minstekrav");
  assert.equal(e.tips?.material, "EPS");
});

test("Passivhus-vegg (ΔU 0,02) → tiltaksmodell, ingen tips", () => {
  const e = kjør(PASSIVHUS_WALL, "yttervegg", 0.02);
  near(e.rTot, 8.824564102564102);
  near(e.uKorr, 0.13332004486311522);
  assert.equal(e.tek17Status, "tiltaks");
  assert.equal(e.tips, null);
});

test("TEK17-grenser: eksakt grense godkjennes (≤), like over gjør ikke", () => {
  assert.equal(tek17Kontroll(0.18, "yttervegg").tek17Status, "tiltaks");
  assert.equal(tek17Kontroll(0.18000001, "yttervegg").tek17Status, "minstekrav");
  assert.equal(tek17Kontroll(0.22, "yttervegg").tek17Status, "minstekrav");
  assert.equal(tek17Kontroll(0.22000001, "yttervegg").tek17Status, "ingen");
  assert.equal(tek17Kontroll(0.18, "tak").tek17Status, "minstekrav");
  assert.equal(tek17Kontroll(0.13, "tak").tek17Status, "tiltaks");
  assert.equal(tek17Kontroll(0.10, "gulv-grunn").tek17Status, "tiltaks");
  assert.equal(tek17Kontroll(0.80, "vindu").tek17Status, "tiltaks");
  assert.equal(tek17Kontroll(1.2000001, "vindu").tek17Status, "ingen");
  assert.equal(TEK17_GRENSER["gulv-fri"].tiltaksmodell, 0.13);
  const k = tek17Kontroll(0.2, "yttervegg");
  assert.equal(k.passesMinstekrav, true);
  assert.equal(k.passesTiltaksmodell, false);
});

test("Luftlag: fast R etter retning, standard horisontal", () => {
  const ls = lag([
    { material: "Luft", lambda: 0, lambdaOverride: false, thickness: 50, airDirection: "opp" },
    { material: "Luft", lambda: 0, lambdaOverride: false, thickness: 0, airDirection: "ned" },
    { material: "Luft", lambda: 0, lambdaOverride: false, thickness: 0 },
  ]);
  assert.deepEqual(beregnLagR(ls), [0.13, 0.22, 0.18]);
  assert.deepEqual(AIR_R, { horisontal: 0.18, opp: 0.13, ned: 0.22 });
});

test("Ugyldige lag: λ 0/NaN/negativ → R 0; tykkelse 0 flagges; Annet/Luft flagges ikke", () => {
  const ls = lag([
    { material: "Betong", lambda: 0, lambdaOverride: true, thickness: 100 },
    { material: "Betong", lambda: NaN, lambdaOverride: true, thickness: 100 },
    { material: "EPS", lambda: -0.1, lambdaOverride: true, thickness: 100 },
    { material: "EPS", lambda: 0.038, lambdaOverride: false, thickness: 0 },
    { material: "Annet", lambda: 0, lambdaOverride: true, thickness: 10 },
  ]);
  assert.deepEqual(beregnLagR(ls), [0, 0, 0, 0, 0]);
  assert.deepEqual(finnUgyldigeLag(ls).map((l) => l.id), [1, 2, 3, 4]);
  // negativ tykkelse gir negativ R (eksisterende oppførsel)
  near(beregnLagR(lag([{ material: "EPS", lambda: 0.038, lambdaOverride: false, thickness: -38 }]))[0], -1);
});

test("Rtot 0 eller negativ → U 0", () => {
  assert.equal(beregnRTot(0, 0, []), 0);
  assert.equal(beregnU(0), 0);
  assert.equal(beregnU(-1), 0);
  assert.equal(beregnUKorr(0, 0.05), 0.05);
});

test("Isolasjonstips: null uten isolasjonslag, ved målU ≤ 0, og ved oppfylt krav", () => {
  const g = TEK17_GRENSER.yttervegg;
  const betong = lag([{ material: "Betong", lambda: 1.7, lambdaOverride: false, thickness: 200 }]);
  assert.equal(isolasjonsTips("ingen", betong, g, 0.05, 1), null);
  const eps = lag([{ material: "EPS", lambda: 0.038, lambdaOverride: false, thickness: 50 }]);
  assert.equal(isolasjonsTips("ingen", eps, g, 0.18, 1), null);
  assert.equal(isolasjonsTips("tiltaks", eps, g, 0.05, 1), null);
  // mål 1/(0.18-0.05)=7.6923; ekstra 6.6923 * 0.038 * 1000 = 254.3 → 255
  assert.deepEqual(isolasjonsTips("ingen", eps, g, 0.05, 1), { mm: 255, material: "EPS" });
});

test("Materialbytte: λ fra bibliotek, Luft/Annet", () => {
  const l: Layer = { id: 1, material: "EPS", lambda: 0.038, lambdaOverride: false, thickness: 100 };
  assert.deepEqual(oppdaterLag(l, "material", "Betong"), { ...l, material: "Betong", lambda: 1.7, lambdaOverride: false, airDirection: undefined });
  assert.deepEqual(oppdaterLag(l, "material", "Annet"), { ...l, material: "Annet", lambda: 0.038, lambdaOverride: true, airDirection: undefined });
  assert.deepEqual(oppdaterLag(l, "material", "Luft"), { ...l, material: "Luft", lambda: 0, lambdaOverride: false, airDirection: "horisontal" });
  assert.equal(oppdaterLag(l, "thickness", 50).thickness, 50);
  assert.equal(lambdaForMaterial("Ukjent"), 0);
});

test("Tverrsnitt: proporsjonale bredder, luft fast 30", () => {
  const t = beregnTverrsnitt(lag([
    { material: "EPS", lambda: 0.038, lambdaOverride: false, thickness: 100 },
    { material: "Luft", lambda: 0, lambdaOverride: false, thickness: 0 },
    { material: "Betong", lambda: 1.7, lambdaOverride: false, thickness: 300 },
  ]));
  assert.equal(t.solidSVGW, 470);
  assert.deepEqual(t.svgLayers.map((l) => [l.x, l.w]), [[0, 117.5], [117.5, 30], [147.5, 352.5]]);
  assert.equal(beregnTverrsnitt([]).solidThickness, 0);
});
