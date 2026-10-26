import { test } from "node:test";
import assert from "node:assert/strict";
import {
  beregnKombinasjoner, vindTilHorisontal, linjelastHalvBredde, formel, tallformel, LASTFAKTORER, PALITELIGHETSKLASSER, KALKULATOR_PK,
  type Kombinasjonsinndata, type Vind,
} from "../src/lib/beregninger/lastkombinasjoner.ts";
import { formfaktor, snolastPaTak, tilHorisontal, snolastPaMark, osloIntervall, finnKommune } from "../src/lib/beregninger/snolast.ts";

/* Fasit fra Konstruksjonsboka kap. 5 (kN/m² horisontalprojeksjon):
 *  - Røa 29°, PK1: g = 1,0/cos 29° = 1,14; s = 3,5 · 0,8 = 2,80 → B1 4,19 · B2 5,15 · SLS 3,94 (s. 30)
 *  - Røa 35°, PK1: g = 1,22; s = 2,35 → B1 3,87 · B2 4,64 (s. 31)
 *  - Stavanger 29°, PK1: g = 1,14; s = 1,20 → B1 2,67 · B2 2,99 · SLS 2,34 (s. 32)
 *  - Carport PK1: g = 1,0; s = 2,8 → B1 4,00 · B2 4,98 (boka skriver 5,00, men 1,2 + 3,78 = 4,98);
 *    med g = 1,0/cos 20°: B2 5,06 (s. 27)
 *  - Eksempel 1, PK1, sperre c/c 2,0 m: g = 0,8/cos 40°, s = 2,0, vind 0,55 normalt på taket → w/cos² 40°
 *    → B1 8,57 · B2 9,87 kN/m (s. 28)
 *  - Eksempel 2, PK2: oppløft 1,0 · 3,6/cos 15° − 1,5 · 4,5/cos² 15° = −3,50 kN/m (s. 29)
 *  - Limtredrager (linjelast, samme faktorer): g = 4,40; s = 10,08 kN/m → B1 15,47 · B2 18,89 · SLS 14,48 (s. 33–34) */
const nær = (a: number, b: number, tol = 0.005) => assert.ok(Math.abs(a - b) <= tol, `${a} ≠ ${b}`);
const uvurdert: Vind = { vurdering: "ikke-vurdert", trykk: null, sug: null };
const inn = (p: Partial<Kombinasjonsinndata>): Kombinasjonsinndata => ({ g: null, s: null, vind: uvurdert, pk: "PK1", ...p });
const finn = (r: ReturnType<typeof beregnKombinasjoner>, id: string) => {
  const k = r.kombinasjoner.find((x) => x.id === id);
  assert.ok(k, `fant ikke ${id}`);
  return k!;
};

test("lastfaktorer og K_FI som i Konstruksjonsboka s. 23–24", () => {
  assert.deepEqual([LASTFAKTORER.B1.gSup, LASTFAKTORER.B1.ledende, LASTFAKTORER.B1.andre], [1.35, 1.05, 1.05]);
  assert.deepEqual([LASTFAKTORER.B2.gSup, LASTFAKTORER.B2.ledende, LASTFAKTORER.B2.andre], [1.2, 1.5, 1.05]);
  assert.deepEqual([LASTFAKTORER.SLS.gSup, LASTFAKTORER.SLS.ledende, LASTFAKTORER.SLS.andre], [1.0, 1.0, 0.7]);
  assert.equal(LASTFAKTORER.B1.gInf, 1.0);
  assert.equal(PALITELIGHETSKLASSER.find((p) => p.id === "PK1")!.kfi, 0.9);
  assert.equal(PALITELIGHETSKLASSER.find((p) => p.id === "PK3")!.kfi, null, "ingen oppdiktet K_FI");
});

test("Røa 29°: hele kjeden fra kommune til B1/B2/SLS", () => {
  const oslo = finnKommune("Oslo")!;
  const rad = osloIntervall(oslo.rader, 105).verdi!;
  const sk = snolastPaMark({ ...rad, Hg: null, dsk: null }, 105).verdi!.sk;
  assert.equal(sk, 3.5);
  const mu = formfaktor("saltak", 29, false).verdi!.mu;
  const s = snolastPaTak({ mu, Ce: 1, Ct: 1, sk }).verdi!.s;
  nær(s, 2.8);
  const g = tilHorisontal(1.0, 29).verdi!;
  nær(g, 1.14);
  const r = beregnKombinasjoner(inn({ g, s }));
  nær(finn(r, "B1-nedover-S").sum, 4.19);
  nær(finn(r, "B2-nedover-S").sum, 5.15);
  nær(finn(r, "SLS-nedover-S").sum, 3.94);
  assert.equal(r.uls.ned!.id, "B2-nedover-S", "B2 er størst for trekonstruksjoner");
  assert.equal(r.sls.ned!.id, "SLS-nedover-S");
});

test("Røa 35° og Stavanger 29° med bokas avrundede laster", () => {
  const r35 = beregnKombinasjoner(inn({ g: 1.22, s: 2.35 }));
  nær(finn(r35, "B1-nedover-S").sum, 3.87);
  nær(finn(r35, "B2-nedover-S").sum, 4.64);
  const st = beregnKombinasjoner(inn({ g: 1.14, s: 1.2 }));
  nær(finn(st, "B1-nedover-S").sum, 2.67);
  nær(finn(st, "B2-nedover-S").sum, 2.99);
  nær(finn(st, "SLS-nedover-S").sum, 2.34);
});

test("carport og limtredrager", () => {
  const c = beregnKombinasjoner(inn({ g: 1.0, s: 2.8 }));
  nær(finn(c, "B1-nedover-S").sum, 4.0);
  nær(finn(c, "B2-nedover-S").sum, 4.98);
  const c20 = beregnKombinasjoner(inn({ g: tilHorisontal(1.0, 20).verdi!, s: 2.8 }));
  nær(finn(c20, "B2-nedover-S").sum, 5.06);
  const l = beregnKombinasjoner(inn({ g: 4.4, s: 10.08 }));
  nær(finn(l, "B1-nedover-S").sum, 15.47);
  nær(finn(l, "B2-nedover-S").sum, 18.89);
  nær(finn(l, "SLS-nedover-S").sum, 14.48);
});

test("eksempel 1: snø, egenlast og vind normalt på taket (PK1)", () => {
  const c = 2.0; // senteravstand, m
  const g = tilHorisontal(0.8, 40).verdi!;
  const w = vindTilHorisontal(0.55, 40).verdi!;
  nær(g * c, 2.09);
  nær(w * c, 1.87);
  const r = beregnKombinasjoner(inn({ g, s: 2.0, vind: { vurdering: "oppgitt", trykk: w, sug: null } }));
  nær(finn(r, "B1-nedover-S").sum * c, 8.57);
  nær(finn(r, "B2-nedover-S").sum * c, 9.87);
  assert.equal(r.uls.ned!.id, "B2-nedover-S", "snø ledende gir størst last");
});

test("eksempel 2: oppløft med egenlast som gunstig last (PK2)", () => {
  const r = beregnKombinasjoner(inn({
    g: tilHorisontal(3.6, 15).verdi!, s: 16.8, pk: "PK2",
    vind: { vurdering: "oppgitt", trykk: null, sug: vindTilHorisontal(4.5, 15).verdi! },
  }));
  nær(finn(r, "B2-nedover-S").sum, 29.67);
  nær(r.uls.opp!.sum, -3.5, 0.01); // boka avrunder mellomverdiene: 3,73 − 7,23
  assert.equal(r.uls.opp!.id, "B2-oppløft-W");
});

test("uttrykk og ledd viser faktorene som er brukt", () => {
  const r = beregnKombinasjoner(inn({ g: 1.14, s: 2.8 }));
  const b2 = finn(r, "B2-nedover-S");
  assert.equal(b2.uttrykk, "1,2 · 1,14 + 1,5 · 0,9 · 2,80");
  assert.equal(b2.ledd[1].rolle, "ledende variabel");
  nær(b2.ledd[1].faktor, 1.35);
});

test("vind skal aldri regnes som null: ikke vurdert gir foreløpig status", () => {
  const r = beregnKombinasjoner(inn({ g: 1.14, s: 2.8 }));
  assert.equal(r.status, "forelopig");
  assert.ok(r.ikkeMed.some((x) => x.startsWith("Vindlast")));
  assert.ok(r.kombinasjoner.every((k) => k.ledd.every((l) => l.last !== "W")));
});

test("vindtrykk: hver last prøves som ledende, vind som medvirkende har merknad", () => {
  const r = beregnKombinasjoner(inn({ g: 1.0, s: 2.8, pk: "PK2", vind: { vurdering: "oppgitt", trykk: 0.5, sug: 0.8 } }));
  // B2, snø ledende: 1,2 · 1,0 + 1,5 · 1,0 · 2,8 + 1,05 · 0,5 = 5,925
  nær(finn(r, "B2-nedover-S").sum, 5.925, 1e-9);
  // B2, vind ledende: 1,2 + 1,5 · 0,5 + 1,05 · 2,8 = 4,89
  nær(finn(r, "B2-nedover-W").sum, 4.89, 1e-9);
  // SLS, snø ledende: 1,0 + 2,8 + 0,7 · 0,5 = 4,15
  nær(finn(r, "SLS-nedover-S").sum, 4.15, 1e-9);
  assert.equal(r.uls.ned!.id, "B2-nedover-S");
  assert.ok(finn(r, "B2-nedover-S").merknader.some((m) => m.includes("ψ₀")));
  assert.equal(r.status, "begrenset", "registrert avvik for vind som medvirkende");
});

test("oppløft: 1,0 · G − 1,5 · K_FI · W, snø tas ikke med (eksempel 2, PK2)", () => {
  const r = beregnKombinasjoner(inn({ g: 0.5, s: 2.8, pk: "PK2", vind: { vurdering: "oppgitt", trykk: null, sug: 1.0 } }));
  const opp = finn(r, "B2-oppløft-W");
  nær(opp.sum, 0.5 - 1.5, 1e-9);
  assert.ok(opp.ledd.every((l) => l.last !== "S"));
  assert.equal(r.uls.opp!.id, "B2-oppløft-W");
  assert.equal(r.status, "begrenset", "vindtrykk mangler");
  const ingen = beregnKombinasjoner(inn({ g: 2.0, s: 2.8, pk: "PK2", vind: { vurdering: "oppgitt", trykk: null, sug: 1.0 } }));
  assert.ok(ingen.uls.opp!.merknader.some((m) => m.includes("ingen netto oppløft")));
});

test("pålitelighetsklasse 3 gir ingen bruddgrense, men bruksgrense beregnes", () => {
  const r = beregnKombinasjoner(inn({ g: 1.0, s: 2.0, pk: "PK3", vind: { vurdering: "ikke-aktuell", trykk: null, sug: null, begrunnelse: "Innebygd tak" } }));
  assert.equal(r.uls.status, "avventer-grunnlag");
  assert.equal(r.uls.ned, undefined);
  assert.equal(r.sls.status, "beregnet");
  nær(r.sls.ned!.sum, 3.0);
  assert.equal(r.status, "begrenset");
});

test("manglende og ugyldige inndata", () => {
  const r = beregnKombinasjoner(inn({ g: null, s: 2.0 }));
  assert.equal(r.status, "ikke-beregnet");
  assert.equal(r.kombinasjoner.length, 0);
  assert.ok(r.mangler.some((m) => m.includes("Egenlast")));
  assert.equal(beregnKombinasjoner(inn({ g: -1, s: 2 })).uls.status, "ugyldig");
  const tom = beregnKombinasjoner(inn({ g: 1, s: 2, vind: { vurdering: "oppgitt", trykk: null, sug: null } }));
  assert.equal(tom.status, "forelopig");
  const ubegrunnet = beregnKombinasjoner(inn({ g: 1, s: 2, vind: { vurdering: "ikke-aktuell", trykk: null, sug: null, begrunnelse: " " } }));
  assert.equal(ubegrunnet.status, "forelopig");
  const utenPk = beregnKombinasjoner(inn({ g: 1, s: 2, pk: null, vind: { vurdering: "ikke-aktuell", trykk: null, sug: null, begrunnelse: "Skjermet" } }));
  assert.equal(utenPk.uls.status, "mangler-inndata");
  assert.equal(utenPk.status, "forelopig");
});

test("fullstendig når vind er vurdert uten registrerte avvik", () => {
  const r = beregnKombinasjoner(inn({ g: 1, s: 2, vind: { vurdering: "oppgitt", trykk: 0, sug: null } }));
  assert.notEqual(r.status, "fullstendig", "vindsug mangler");
  // Bare vindsug: ingen medvirkende vind, oppløft kontrollert, men vindtrykk mangler → begrenset
  const s = beregnKombinasjoner(inn({ g: 1, s: 2, vind: { vurdering: "oppgitt", trykk: null, sug: 0.4 } }));
  assert.equal(s.status, "begrenset");
});

test("vind normalt på takflaten: w / cos² α", () => {
  nær(vindTilHorisontal(1.0, 0).verdi!, 1.0, 1e-12);
  nær(vindTilHorisontal(1.0, 30).verdi!, 1 / 0.75, 1e-9);
  assert.equal(vindTilHorisontal(1.0, null).status, "mangler-inndata");
  assert.equal(vindTilHorisontal(1.0, 95).status, "ugyldig");
});

/* ─── B1/B2 slik brukeren fører dem, uten K_FI ───────────────
 * Brukerens egen beregning (Standard Norge 2016): g = 1,14 kN/m², s = 3,6 kN/m²
 *   B1 = g × 1,35 + s × 1,05 = (1,14 × 1,35) + (3,6 × 1,05) = 5,32 kN/m²
 *   B2 = g × 1,2 + s × 1,5 = (1,14 × 1,2) + (3,6 × 1,5) = 6,77 kN/m² = q_d */
const uten = (g: number, s: number, vind: Vind = uvurdert) =>
  beregnKombinasjoner({ g, s, vind, pk: KALKULATOR_PK, utenKfi: true });

test("uten K_FI: brukerens B1 5,32 og B2 6,77 kN/m², B2 er q_d", () => {
  const r = uten(1.14, 3.6);
  nær(finn(r, "B1-nedover-S").sum, 5.32);
  nær(finn(r, "B2-nedover-S").sum, 6.77);
  assert.equal(r.uls.ned!.id, "B2-nedover-S");
  assert.equal(r.kfi, 1);
});

test("formel og tallformel i brukerens skrivemåte", () => {
  const r = uten(1.14, 3.6);
  assert.equal(formel(finn(r, "B1-nedover-S")), "g × 1,35 + s × 1,05");
  assert.equal(formel(finn(r, "B2-nedover-S")), "g × 1,2 + s × 1,5");
  assert.equal(tallformel(finn(r, "B1-nedover-S")), "(1,14 kN/m² × 1,35) + (3,60 kN/m² × 1,05)");
  const med = beregnKombinasjoner(inn({ g: 1.14, s: 2.8 }));
  assert.equal(formel(finn(med, "B2-nedover-S")), "g × 1,2 + s × 1,5 × 0,9");
  assert.equal(formel(finn(r, "SLS-nedover-S")), "g + s");
  assert.equal(tallformel(finn(r, "SLS-nedover-S")), "1,14 kN/m² + 3,60 kN/m²");
});

test("med og uten K_FI: bare ledende variabel last endres", () => {
  const med = beregnKombinasjoner(inn({ g: 1.14, s: 2.8 }));
  const u = uten(1.14, 2.8);
  // Røa 29° (boka, PK1): B2 5,15. Uten K_FI: 1,2 · 1,14 + 1,5 · 2,8 = 5,57
  nær(finn(med, "B2-nedover-S").sum, 5.15);
  nær(finn(u, "B2-nedover-S").sum, 5.568, 0.005);
  nær(finn(u, "SLS-nedover-S").sum, finn(med, "SLS-nedover-S").sum, 1e-12);
});

test("halv husbredde: bokas linjelaster g·b = 4,12 og s·b = 10,08 kN/m (B = 7,2 m)", () => {
  const g = linjelastHalvBredde(tilHorisontal(1.0, 29).verdi!, 7.2);
  const s = linjelastHalvBredde(2.8, 7.2);
  nær(g.verdi!.b, 3.6, 1e-12);
  nær(g.verdi!.q, 4.12);
  nær(s.verdi!.q, 10.08, 1e-9);
  // q_d × B/2 med brukerens q_d: 6,768 × 3,6 = 24,36 kN/m
  nær(linjelastHalvBredde(uten(1.14, 3.6).uls.ned!.sum, 7.2).verdi!.q, 24.36, 0.01);
  // ulike bredder: b = B/2 brukes én gang
  for (const B of [4.8, 6.0, 9.0]) nær(linjelastHalvBredde(5.0, B).verdi!.q, 5.0 * B / 2, 1e-12);
  assert.equal(linjelastHalvBredde(5, null).status, "mangler-inndata");
  assert.equal(linjelastHalvBredde(5, 0).status, "ugyldig");
});

test("uten vindsug: oppløft er ikke med, men vindtrykk alene gjør ikke beregningen ufullstendig", () => {
  const r = uten(1.14, 3.6, { vurdering: "oppgitt", trykk: 0.5, sug: null });
  assert.ok(!r.grunner.some((g) => g.includes("Vindsug")));
  assert.equal(r.uls.opp, undefined);
  assert.ok(r.ikkeMed.some((m) => m.startsWith("Oppløft")));
  assert.equal(uten(1.14, 3.6).status, "forelopig", "vind ikke vurdert er ikke fullstendig");
});

test("PDF-rapporten viser de samme tallene og formlene som skjermen", async () => {
  const { rapportKombinasjoner } = await import("../src/lib/rapporter/lastrapport.ts");
  const r = uten(1.14, 3.6);
  const qdLinje = linjelastHalvBredde(r.uls.ned!.sum, 7.2);
  const d = {
    prosjekt: "Test", lasterKilde: "egne" as const, gKomb: 1.14, sKomb: 3.6, husbredde: 7.2, brukKfi: false,
    vind: { vurdering: "ikke-vurdert" as const, flateTekst: "", trykk: null, begrunnelse: "" },
    mark: { grunnlagTekst: "", kommune: null, H: null, sk0: null, Hg: null, dsk: null, skmaks: null, n: null, sk: null, status: "mangler-inndata" as const, meldinger: [] },
    tak: { formNavn: "", flatt: false, alfa: null, snofangere: false, mu: null, Ce: null, Ct: null, s: null, skjevRedusert: null, status: "mangler-inndata" as const, meldinger: [] },
    egen: { grunnlagTekst: "", linjer: [], g: null, flateTekst: null, gH: null, status: "mangler-inndata" as const, meldinger: [] },
  };
  const cfg = rapportKombinasjoner(d, r, qdLinje);
  assert.equal(cfg.hovedresultat!.verdi, "6,77");
  const tekst = cfg.seksjoner.find((s) => s.type === "tekst" && s.tittel.startsWith("Bruddgrensetilstand"));
  assert.ok(tekst && tekst.type === "tekst");
  assert.ok(tekst.avsnitt.includes("B1 = (1,14 kN/m² × 1,35) + (3,60 kN/m² × 1,05) = 5,32 kN/m²"));
  assert.ok(tekst.avsnitt.includes("B2 = (1,14 kN/m² × 1,2) + (3,60 kN/m² × 1,5) = 6,77 kN/m²"));
  assert.ok(tekst.avsnitt.some((a) => a.includes("24,36 kN/m")));
  assert.ok(!cfg.seksjoner.some((s) => JSON.stringify(s).includes("oppløft,")), "ingen oppløftskombinasjon i rapporten");
});
