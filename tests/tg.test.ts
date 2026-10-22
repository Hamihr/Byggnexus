import { test } from "node:test";
import assert from "node:assert/strict";
import {
  TG_LABEL, BYGNINGSDELER, TG_REF_TEKST, filtrerDeler, antallJa, tgFraAvvik, rapportTekst,
  Ug, Uf, ψg, TEK17_KRAV, SKALA_MAKS, STANDARD_MÅL, beregnUw, uldalMålFeil, skalaProsent, TEK17_MARKØR_PROSENT,
  SJEKKPUNKTER, STANDARD_TG_SVAR, samletTG, SAMLET_TEKST,
} from "../src/lib/beregninger/tg.ts";

const nær = (a: number, b: number, tol = 1e-9) => assert.ok(Math.abs(a - b) < tol, `${a} ≠ ${b}`);

test("konstanter og tabeller", () => {
  assert.equal(Ug, 0.5);
  assert.equal(Uf, 1.1);
  assert.equal(ψg, 0.04);
  assert.equal(TEK17_KRAV, 0.8);
  assert.equal(SKALA_MAKS, 1.6);
  assert.deepEqual(STANDARD_MÅL, { bredde: 1.2, høyde: 1.4, karmBredde: 0.1 });
  assert.deepEqual(STANDARD_TG_SVAR, { beslag: 0, tetthet: 0, overflate: 0 });
  assert.deepEqual(SJEKKPUNKTER.map((s) => s.id), ["beslag", "tetthet", "overflate"]);
  assert.equal(TG_LABEL[0], "TG0 — Ingen avvik");
  assert.equal(TG_LABEL[3], "TG3 — Store/alvorlige avvik");
  assert.deepEqual(BYGNINGSDELER.map((d) => d.id), ["vinduer", "yttervegg", "tak", "grunnmur"]);
  for (const d of BYGNINGSDELER) {
    assert.deepEqual(d.kriterier.map((k) => k.tg), [0, 1, 2, 3]);
    assert.equal(d.vurderingsspørsmål.length, 5);
  }
  for (const tg of [0, 1, 2, 3] as const) {
    assert.ok(TG_REF_TEKST[tg].length > 0);
    assert.ok(SAMLET_TEKST[tg].length > 0);
  }
});

test("filtrerDeler: navnesøk uten hensyn til store/små bokstaver", () => {
  assert.equal(filtrerDeler("").length, 4);
  assert.deepEqual(filtrerDeler("TAK").map((d) => d.id), ["tak"]);
  assert.deepEqual(filtrerDeler("grunn").map((d) => d.id), ["grunnmur"]);
  // "er" finnes i «Vinduer» og «Yttervegger»
  assert.deepEqual(filtrerDeler("er").map((d) => d.id), ["vinduer", "yttervegg"]);
  assert.deepEqual(filtrerDeler("xyz"), []);
});

test("stepper: antall avvik → TG (0→0, 1→1, 2–3→2, ≥4→3)", () => {
  assert.equal(antallJa([null, null, null, null, null]), 0);
  assert.equal(antallJa([true, false, null, true, false]), 2);
  assert.deepEqual([0, 1, 2, 3, 4, 5].map(tgFraAvvik), [0, 1, 2, 2, 3, 3]);
});

test("rapportTekst", () => {
  const vindu = BYGNINGSDELER[0];
  assert.equal(
    rapportTekst(vindu, 0, 0),
    "Vinduer vurderes til TG0 grunnet ingen observerte avvik. Ingen skader, fullgod funksjon, tett og uten råte. Beslag og hengsler fungerer optimalt. Utarbeidet iht. metodikk i NS 3424.",
  );
  assert.equal(
    rapportTekst(vindu, 2, 3),
    "Vinduer vurderes til TG2 grunnet 3 identifiserte avvik ved inspeksjon. Morkne tetningslister, fukt ved karm, rustne beslag. Redusert termisk og lydmessig funksjon. Utarbeidet iht. metodikk i NS 3424.",
  );
});

test("beregnUw: standardvindu 1,2 × 1,4 m, karm 0,1 m", () => {
  // lys 1,0 × 1,2 → Ag = 1,2; Aw = 1,68; Af = 0,48; lg = 2(1,0+1,2) = 4,4
  // Uw = (0,5·1,2 + 1,1·0,48 + 0,04·4,4)/1,68 = (0,6+0,528+0,176)/1,68 = 1,304/1,68 = 0,776190…
  const r = beregnUw(1.2, 1.4, 0.1);
  nær(r.Ag, 1.2); nær(r.Af, 0.48); nær(r.lg, 4.4); nær(r.Aw, 1.68);
  nær(r.Uw, 1.304 / 1.68);
  assert.equal(r.Uw.toFixed(3), "0.776");
  assert.equal(r.oppfyllerTEK17, true);
  nær(r.prosentAvKrav, (1.304 / 1.68 / 0.8) * 100); // ≈ 97,02 %
  nær(skalaProsent(r.Uw), (1.304 / 1.68 / 1.6) * 100); // ≈ 48,51 %
});

test("beregnUw: lite vindu overstiger TEK17, stort oppfyller", () => {
  // 0,6 × 0,6, karm 0,1: Ag = 0,16, Aw = 0,36, Af = 0,2, lg = 1,6 → (0,08+0,22+0,064)/0,36 = 1,01111
  const lite = beregnUw(0.6, 0.6, 0.1);
  nær(lite.Uw, 0.364 / 0.36);
  assert.equal(lite.Uw.toFixed(3), "1.011");
  assert.equal(lite.oppfyllerTEK17, false);
  // 2 × 2, karm 0,1: Ag = 3,24, Aw = 4, Af = 0,76, lg = 7,2 → (1,62+0,836+0,288)/4 = 0,686
  const stort = beregnUw(2, 2, 0.1);
  assert.equal(stort.Uw.toFixed(3), "0.686");
  assert.equal(stort.oppfyllerTEK17, true);
});

test("beregnUw: grensetilfeller (karm ≥ halv bredde, null, negative lysmål)", () => {
  // 0,2 × 1,0, karm 0,1: lys_b = 0 → Ag = 0, Af = 0,2, lg = 2(0+0,8) = 1,6 → (0,22+0,064)/0,2 = 1,42
  const smal = beregnUw(0.2, 1.0, 0.1);
  nær(smal.Ag, 0);
  nær(smal.Uw, 1.42);
  // Alle mål 0 (tomt felt → Number("") = 0): 0/0 = NaN, NaN <= 0,8 er false
  const null0 = beregnUw(0, 0, 0);
  assert.ok(Number.isNaN(null0.Uw));
  assert.equal(null0.oppfyllerTEK17, false);
  // Eksisterende svakhet: begge lysmål negative gir positivt Ag og negativ lg
  // 0,1 × 0,1, karm 0,1: lys −0,1 × −0,1 → Ag = 0,01, Af = 0, lg = −0,4, Aw = 0,01
  // Uw = (0,005 + 0 − 0,016)/0,01 = −1,1
  const neg = beregnUw(0.1, 0.1, 0.1);
  nær(neg.Ag, 0.01);
  nær(neg.Uw, -1.1);
});

test("TEK17-grense: Uw ≤ 0,8 oppfyller (via prosent og skala)", () => {
  // Skala: 0,8/1,6 = 50 %, tak på 100 %
  assert.equal(TEK17_MARKØR_PROSENT, 50);
  assert.equal(skalaProsent(0.8), 50);
  assert.equal(skalaProsent(1.6), 100);
  assert.equal(skalaProsent(2.4), 100);
  assert.equal(skalaProsent(0), 0);
});

test("samletTG = høyeste TG blant sjekkpunktene", () => {
  assert.equal(samletTG(STANDARD_TG_SVAR), 0);
  assert.equal(samletTG({ beslag: 0, tetthet: 2, overflate: 1 }), 2);
  assert.equal(samletTG({ beslag: 3, tetthet: 0, overflate: 0 }), 3);
  assert.equal(samletTG({ beslag: 1, tetthet: 1, overflate: 1 }), 1);
});

test("uldalMålFeil: umulige mål gir melding, gyldige gir null", () => {
  assert.equal(uldalMålFeil(1.2, 1.4, 0.1), null);
  assert.equal(uldalMålFeil(0.6, 0.6, 0.1), null);
  assert.match(uldalMålFeil(0, 1.4, 0.1) ?? "", /større enn 0/);      // tomt felt → Number("") = 0
  assert.match(uldalMålFeil(1.2, 1.4, -0.1) ?? "", /negativ/);
  assert.match(uldalMålFeil(0.1, 0.1, 0.1) ?? "", /for stor/);        // ga Uw = −1,1 før
  assert.match(uldalMålFeil(1.2, 0.2, 0.1) ?? "", /for stor/);        // 2·karm = høyde → ingen glass
  assert.equal(uldalMålFeil(1.2, 0.21, 0.1), null);                  // så vidt glass igjen
});
