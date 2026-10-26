import { test } from "node:test";
import assert from "node:assert/strict";
import {
  lesTall, beregnGeometri, flatelastForLag, summerEgenlast, snolastPaMark, snolastPaTak,
  validerVariabelLast, lastkombinasjoner, MARK_PARAMETRE, TAK_PARAMETRE,
  type EgenlastLag, type MarkInndata,
} from "../src/lib/beregninger/snolast.ts";

/* Fasit regnet for hånd:
 *  - saltak b = 10, h = 2,5:  α = atan(2,5/5) = 26,5651°, takfall = √(5² + 2,5²) = 5,59017 m
 *  - pulttak b = 6, h = 1:    α = atan(1/6) = 9,46232°, takfall = √(36 + 1) = 6,08276 m
 *  - g = γ · t:  5 kN/m³ · 0,036 m = 0,18 kN/m² */
const nær = (a: number, b: number, tol = 1e-4) => assert.ok(Math.abs(a - b) <= tol, `${a} ≠ ${b}`);

const tomMark: MarkInndata = { hoh: null, sk0: null, Hu: null, Hg: null, dsk: null, skmaks: null };
const lag = (p: Partial<EgenlastLag>): EgenlastLag =>
  ({ id: "x", beskrivelse: "Lag", metode: "direkte", flatelast: null, tykkelse: null, tyngdetetthet: null, ...p });

test("lesTall: komma, mellomrom, tomt felt og ugyldig tekst", () => {
  assert.equal(lesTall("2,5"), 2.5);
  assert.equal(lesTall(" 1 200 "), 1200);
  assert.equal(lesTall(""), null);
  assert.equal(lesTall("abc"), null);
  assert.equal(lesTall(null), null);
  assert.equal(lesTall(Number.NaN), null);
  assert.equal(lesTall("0"), 0);
});

test("geometri: saltak", () => {
  const r = beregnGeometri({ form: "saltak", bredde: 10, lengde: 12, hoyde: 2.5 });
  assert.equal(r.status, "beregnet");
  const g = r.verdi!;
  nær(g.vinkel, 26.56505);
  nær(g.skraLengdePerFall, 5.59017);
  assert.equal(g.antallFall, 2);
  nær(g.projisertAreal, 120);
  nær(g.takflateAreal, 2 * 5.590170 * 12, 1e-3);
});

test("geometri: pulttak", () => {
  const g = beregnGeometri({ form: "pulttak", bredde: 6, lengde: 10, hoyde: 1 }).verdi!;
  nær(g.vinkel, 9.46232);
  nær(g.skraLengdePerFall, 6.08276);
  assert.equal(g.antallFall, 1);
});

test("geometri: flatt tak ignorerer høyde og gir 0°", () => {
  const r = beregnGeometri({ form: "flatt", bredde: 8, lengde: 5, hoyde: null });
  assert.equal(r.status, "beregnet");
  assert.equal(r.verdi!.vinkel, 0);
  assert.equal(r.verdi!.takflateAreal, 40);
});

test("geometri: manglende og ugyldige verdier gir ingen tall", () => {
  const m = beregnGeometri({ form: "saltak", bredde: 10, lengde: null, hoyde: null });
  assert.equal(m.status, "mangler-inndata");
  assert.equal(m.verdi, undefined);
  assert.equal(m.meldinger.length, 2);
  const u = beregnGeometri({ form: "pulttak", bredde: 0, lengde: 5, hoyde: -1 });
  assert.equal(u.status, "ugyldig");
  assert.equal(u.verdi, undefined);
});

test("egenlast: direkte og fra tyngdetetthet", () => {
  assert.equal(flatelastForLag(lag({ flatelast: 0.5 })).verdi, 0.5);
  nær(flatelastForLag(lag({ metode: "tetthet", tykkelse: 36, tyngdetetthet: 5 })).verdi!, 0.18);
  assert.equal(flatelastForLag(lag({ metode: "tetthet", tykkelse: 36 })).status, "mangler-inndata");
  assert.equal(flatelastForLag(lag({ flatelast: -1 })).status, "ugyldig");
});

test("egenlast: sum bare når alle lag er gyldige", () => {
  const ok = summerEgenlast([lag({ id: "a", flatelast: 0.5 }), lag({ id: "b", metode: "tetthet", tykkelse: 36, tyngdetetthet: 5 })]);
  assert.equal(ok.status, "beregnet");
  nær(ok.verdi!.gk.verdi, 0.68);
  assert.equal(ok.verdi!.gk.enhet, "kN/m²");
  assert.equal(ok.verdi!.gk.nivå, "karakteristisk");

  const delvis = summerEgenlast([lag({ id: "a", flatelast: 0.5 }), lag({ id: "b" })]);
  assert.equal(delvis.status, "mangler-inndata");
  assert.equal(delvis.verdi, undefined);

  assert.equal(summerEgenlast([]).status, "mangler-inndata");
});

test("snølast på mark: gir aldri tall før metoden er verifisert", () => {
  const r = snolastPaMark({ hoh: 120, sk0: 3.5, Hu: 125, Hg: 250, dsk: 1, skmaks: 6.5 });
  assert.equal(r.status, "avventer-grunnlag");
  assert.equal(r.verdi, undefined);
  assert.equal(snolastPaMark({ ...tomMark, sk0: -1 }).status, "ugyldig");
});

test("snølast på tak og lastkombinasjoner avventer faglig grunnlag", () => {
  const geo = beregnGeometri({ form: "saltak", bredde: 10, lengde: 12, hoyde: 2.5 });
  const tak = snolastPaTak(snolastPaMark(tomMark), geo);
  assert.equal(tak.status, "avventer-grunnlag");
  assert.equal(tak.verdi, undefined);
  assert.equal(lastkombinasjoner().status, "avventer-grunnlag");
});

test("variable laster beholder sin egen enhet", () => {
  const r = validerVariabelLast({ id: "v", beskrivelse: "Vind", type: "vindlast", verdi: 2, enhet: "kN/m" });
  assert.deepEqual(r.verdi, { verdi: 2, enhet: "kN/m" });
  assert.equal(validerVariabelLast({ id: "v", beskrivelse: "", type: "annen", verdi: null, enhet: "kN" }).status, "mangler-inndata");
});

test("parametre uten verifisert grunnlag er merket «avventer»", () => {
  for (const p of [...MARK_PARAMETRE, ...TAK_PARAMETRE]) assert.equal(p.status, "avventer", p.symbol);
});
