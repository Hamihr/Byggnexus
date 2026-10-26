import { test } from "node:test";
import assert from "node:assert/strict";
import { beregnStatikk, utenSpennvidde, tilLinjelast, tilLinjelastNmm, medEnhet, type StatikkInndata, type Statikkresultat } from "../src/lib/beregninger/statikk.ts";

/* Referanser:
 *  - Formlene i Byggforsk 421.051 (fig. 21–33), regnet for hånd med tallene i hver test.
 *  - Konstruksjonsboka (Byggesaken AS): limtredrager q_d = 18,89 kN/m, ℓ = 6,0 m → Q_d = qℓ/2 = 56,67 kN (s. 35);
 *    sperre q_d = 9,87 kN/m, ℓ = 5 m → Q_d = 24,68 kN, M_f = qℓ²/8 = 30,84 kNm (s. 28);
 *    takbjelke q = 29,67 kN/m, ℓ = 12 m → Q_d = 178,02 kN, M_f = 534,06 kNm (s. 29). */
const nær = (a: number, b: number, tol = 1e-6) => assert.ok(Math.abs(a - b) <= tol, `${a} ≠ ${b}`);
const ber = (inn: StatikkInndata): Statikkresultat => {
  const r = beregnStatikk(inn);
  assert.equal(r.status, "beregnet", r.meldinger.join(" "));
  return r.verdi!;
};
const R = (r: Statikkresultat, i: number) => r.opplagere[i].R;
/** Summen av reaksjonene skal være lik summen av lastene (likevekt). */
const likevekt = (r: Statikkresultat) => nær(r.opplagere.reduce((s, o) => s + o.R, 0), r.sumLast, 1e-9);
/** M ved begge ender: 0 for fritt opplagt; ved fri ende 0 for utkraget. */
const verdiVed = (r: Statikkresultat, x: number, k: "V" | "M") => {
  const p = r.punkter.reduce((m, p) => (Math.abs(p.x - x) < Math.abs(m.x - x) ? p : m));
  return p[k];
};
/** dM/dx = V mellom punktene (sentral differanse innenfor hvert segment). */
const dMdxErV = (r: Statikkresultat, tol = 1e-6) => {
  for (let i = 1; i < r.punkter.length - 1; i++) {
    const [p0, p1, p2] = [r.punkter[i - 1], r.punkter[i], r.punkter[i + 1]];
    if (p2.x - p0.x < 1e-9 || p1.x === p0.x || p2.x === p1.x) continue;
    if (Math.abs(p0.V - p1.V) > 1e-9 && Math.abs(p1.V - p2.V) > 1e-9) continue;
    const helning = (p2.M - p0.M) / (p2.x - p0.x);
    // For lineær V er sentral differanse eksakt for kvadratisk M
    nær(helning, p1.V, tol);
  }
};

test("fig. 21: q = 5 kN/m, ℓ = 6 m → R = 15 kN, Mmaks = 22,5 kNm på midten", () => {
  const r = ber({ tilfelle: "21", l: 6, q: 5 });
  nær(R(r, 0), 15); nær(R(r, 1), 15);
  nær(r.Mmaks.verdi, 22.5); nær(r.Mmaks.x, 3);
  nær(r.Vmaks.verdi, 15);
  nær(verdiVed(r, 3, "V"), 0, 1e-9);
  nær(verdiVed(r, 0, "M"), 0); nær(verdiVed(r, 6, "M"), 0);
  likevekt(r); dMdxErV(r);
});

test("fig. 21 mot Konstruksjonsboka: limtredrager, sperre og takbjelke", () => {
  nær(R(ber({ tilfelle: "21", l: 6, q: 18.89 }), 0), 56.67);
  const sperre = ber({ tilfelle: "21", l: 5, q: 9.87 });
  nær(R(sperre, 0), 24.675); // boka: 24,68
  nær(sperre.Mmaks.verdi, 30.84375); // boka: 30,84
  const tak = ber({ tilfelle: "21", l: 12, q: 29.67 });
  nær(R(tak, 0), 178.02);
  nær(tak.Mmaks.verdi, 534.06);
});

test("fig. 21: endret spennvidde og null last", () => {
  const r1 = ber({ tilfelle: "21", l: 4, q: 5 });
  const r2 = ber({ tilfelle: "21", l: 8, q: 5 });
  nær(r2.Mmaks.verdi / r1.Mmaks.verdi, 4); // M ∝ ℓ²
  nær(R(r2, 0) / R(r1, 0), 2); // R ∝ ℓ
  const null0 = ber({ tilfelle: "21", l: 6, q: 0 });
  nær(R(null0, 0), 0); nær(null0.Mmaks.verdi, 0);
  const liten = ber({ tilfelle: "21", l: 6, q: 1e-6 });
  nær(liten.Mmaks.verdi, 4.5e-6, 1e-12);
});

test("fig. 22: q = 4 kN/m på b = 3 m, a = 1 m, ℓ = 6 m → R₁ 7, R₂ 5, Mmaks 13,125 ved x = 2,75", () => {
  // c = 2; R₁ = 4·3·(2·2 + 3)/(2·6) = 7; R₂ = 4·3·(2·1 + 3)/12 = 5; x = 1 + 7/4; M = 7·(1 + 7/8)
  const r = ber({ tilfelle: "22", l: 6, q: 4, a: 1, b: 3 });
  nær(R(r, 0), 7); nær(R(r, 1), 5);
  nær(r.Mmaks.x, 2.75); nær(r.Mmaks.verdi, 13.125);
  nær(verdiVed(r, 1, "M"), 7); // Mx = R₁x for x < a
  nær(verdiVed(r, 5, "M"), 5 * (6 - 5)); // Mx = R₂(ℓ − x) for x > a + b
  likevekt(r); dMdxErV(r, 1e-6);
  // Hele bjelken lastet gir fig. 21
  const hel = ber({ tilfelle: "22", l: 6, q: 5, a: 0, b: 6 });
  nær(R(hel, 0), 15); nær(hel.Mmaks.verdi, 22.5);
});

test("fig. 25: F = 10 kN, a = 2 m, ℓ = 6 m → R₁ 6,667, R₂ 3,333, Mmaks 13,333 under lasten", () => {
  const r = ber({ tilfelle: "25", l: 6, F: 10, a: 2 });
  nær(R(r, 0), 20 / 3); nær(R(r, 1), 10 / 3);
  nær(r.Mmaks.verdi, 40 / 3); nær(r.Mmaks.x, 2);
  nær(r.Vmaks.verdi, 20 / 3);
  likevekt(r);
  // Sprang i V under lasten: fra R₁ til −R₂
  const vedLast = r.punkter.filter((p) => Math.abs(p.x - 2) < 1e-12).map((p) => p.V);
  assert.ok(vedLast.some((v) => Math.abs(v - 20 / 3) < 1e-9) && vedLast.some((v) => Math.abs(v + 10 / 3) < 1e-9));
});

test("fig. 24/25: sentrisk punktlast og lasten ved ulike posisjoner", () => {
  const s = ber({ tilfelle: "25", l: 6, F: 10, a: 3 });
  nær(R(s, 0), 5); nær(s.Mmaks.verdi, 10 * 6 / 4); // Fℓ/4
  for (const a of [0, 0.5, 1.5, 4, 5.9, 6]) {
    const r = ber({ tilfelle: "25", l: 6, F: 10, a });
    likevekt(r);
    nær(r.Mmaks.verdi, (10 * a * (6 - a)) / 6);
  }
  assert.equal(beregnStatikk({ tilfelle: "25", l: 6, F: 10, a: 7 }).status, "ugyldig");
});

test("fig. 27: F₁ = 10, F₂ = 6 kN, a = 1, b = 2, ℓ = 6 → R₁ 10,333, R₂ 5,667, M₂ 11,333", () => {
  // R₁ = (10·5 + 6·2)/6 = 62/6; R₂ = (10·1 + 6·4)/6 = 34/6; M₁ = R₁·1; M₂ = R₂·2
  const r = ber({ tilfelle: "27", l: 6, F1: 10, F2: 6, a: 1, b: 2 });
  nær(R(r, 0), 62 / 6); nær(R(r, 1), 34 / 6);
  nær(r.Mmaks.verdi, 68 / 6); nær(r.Mmaks.x, 4);
  nær(verdiVed(r, 2.5, "V"), 62 / 6 - 10); // Vx = R₁ − F₁ mellom lastene
  likevekt(r); dMdxErV(r);
});

test("fig. 26: to like, symmetriske punktlaster → R = F, Mmaks = Fa", () => {
  const r = ber({ tilfelle: "27", l: 6, F1: 8, F2: 8, a: 1.5, b: 1.5 });
  nær(R(r, 0), 8); nær(R(r, 1), 8);
  nær(r.Mmaks.verdi, 8 * 1.5);
  nær(verdiVed(r, 3, "V"), 0);
  assert.equal(beregnStatikk({ tilfelle: "27", l: 6, F1: 8, F2: 8, a: 4, b: 3 }).status, "ugyldig");
});

test("fig. 31: utkraget, q = 2 kN/m, ℓ = 3 m → R = 6 kN, M = 9 kNm ved innspenningen (strekk i overkant)", () => {
  const r = ber({ tilfelle: "31", l: 3, q: 2 });
  nær(R(r, 0), 6); nær(r.opplagere[0].M!, 9);
  nær(r.Mmaks.verdi, -9); nær(r.Mmaks.x, 3);
  nær(verdiVed(r, 0, "M"), 0); nær(verdiVed(r, 0, "V"), 0);
  nær(Math.abs(r.Vmaks.verdi), 6);
  likevekt(r); dMdxErV(r);
});

test("fig. 32/33: utkraget punktlast → R = F, Mmaks = Fb", () => {
  const r = ber({ tilfelle: "33", l: 4, F: 5, a: 1 });
  nær(R(r, 0), 5); nær(r.opplagere[0].M!, 15); nær(r.Mmaks.verdi, -15);
  nær(verdiVed(r, 0.5, "M"), 0); // ingen moment mellom fri ende og lasten
  likevekt(r);
  const ytterst = ber({ tilfelle: "33", l: 4, F: 5, a: 0 });
  nær(ytterst.opplagere[0].M!, 20); // Fℓ
});

test("fig. 24: sentrisk punktlast → R = V = F/2, Mmaks = Fℓ/4, uten avstand a", () => {
  // F = 10 000 N, ℓ = 6 000 mm: R = 5 000 N, Mmaks = 10 000 · 6 000 / 4 = 15 000 000 Nmm (15 kNm)
  const r = ber({ tilfelle: "24", l: 6000, F: 10000, enheter: "N-mm" });
  nær(R(r, 0), 5000); nær(R(r, 1), 5000);
  nær(r.Mmaks.verdi, 15e6); nær(r.Mmaks.x, 3000);
  nær(verdiVed(r, 1000, "M"), 10000 * 1000 / 2); // Mx = Fx/2
  likevekt(r); dMdxErV(r);
  // Samme svar som fig. 25 med a = ℓ/2
  const f25 = ber({ tilfelle: "25", l: 6000, F: 10000, a: 3000, enheter: "N-mm" });
  nær(R(f25, 0), R(r, 0)); nær(f25.Mmaks.verdi, r.Mmaks.verdi);
});

test("fig. 26: to like symmetriske punktlaster → R = V = F, Mmaks = Fa (mellom lastene)", () => {
  const r = ber({ tilfelle: "26", l: 6000, F: 8000, a: 1500, enheter: "N-mm" });
  nær(R(r, 0), 8000); nær(R(r, 1), 8000);
  nær(r.Mmaks.verdi, 8000 * 1500);
  nær(verdiVed(r, 3000, "V"), 0); nær(verdiVed(r, 3000, "M"), 12e6);
  nær(verdiVed(r, 1000, "M"), 8000 * 1000); // Mx = Fx
  likevekt(r); dMdxErV(r);
  const f27 = ber({ tilfelle: "27", l: 6000, F1: 8000, F2: 8000, a: 1500, b: 1500, enheter: "N-mm" });
  nær(R(f27, 0), R(r, 0)); nær(f27.Mmaks.verdi, r.Mmaks.verdi);
  assert.equal(beregnStatikk({ tilfelle: "26", l: 6000, F: 8000, a: 3500 }).status, "ugyldig");
});

test("fig. 32: utkraget, punktlast ytterst → R = V = F, Mmaks = Fℓ", () => {
  const r = ber({ tilfelle: "32", l: 2000, F: 5000, enheter: "N-mm" });
  nær(R(r, 0), 5000); nær(r.opplagere[0].M!, 10e6);
  nær(Math.abs(r.Mmaks.verdi), 10e6); nær(r.Mmaks.x, 2000);
  nær(verdiVed(r, 500, "M"), -5000 * 500); // Mx = Fx (strekk i overkant)
  nær(Math.abs(verdiVed(r, 1000, "V")), 5000);
  likevekt(r);
  const f33 = ber({ tilfelle: "33", l: 2000, F: 5000, a: 0, enheter: "N-mm" });
  nær(f33.Mmaks.verdi, r.Mmaks.verdi);
});

test("svar uten spennvidde: R = F/2 (fig. 24), R = F og M = Fa (fig. 26), R = F (fig. 32 og 33)", () => {
  assert.equal(beregnStatikk({ tilfelle: "24", l: null, F: 10000, enheter: "N-mm" }).status, "mangler-inndata");
  const f24 = utenSpennvidde({ tilfelle: "24", l: null, F: 10000, enheter: "N-mm" });
  assert.equal(f24.length, 1); nær(f24[0].verdi, 5000); assert.equal(f24[0].formel, "F / 2");
  const f26 = utenSpennvidde({ tilfelle: "26", l: null, F: 8000, a: 1500, enheter: "N-mm" });
  nær(f26[0].verdi, 8000); nær(f26[1].verdi, 12e6); assert.equal(f26[1].enhet, "Nmm");
  nær(utenSpennvidde({ tilfelle: "32", l: null, F: 5000, enheter: "N-mm" })[0].verdi, 5000);
  nær(utenSpennvidde({ tilfelle: "33", l: null, F: 5000, a: 300, enheter: "N-mm" })[0].verdi, 5000);
  const f74 = utenSpennvidde({ tilfelle: "74", l: null, F: 16000, enheter: "N-mm" });
  nær(f74[0].verdi, 5000); nær(f74[1].verdi, 22000);
  // Tilfeller der R avhenger av ℓ gir ingenting, og manglende F gir ingenting
  assert.equal(utenSpennvidde({ tilfelle: "25", l: null, F: 10000, a: 2000 }).length, 0);
  assert.equal(utenSpennvidde({ tilfelle: "21", l: null, q: 5 }).length, 0);
  assert.equal(utenSpennvidde({ tilfelle: "24", l: null, F: null }).length, 0);
});

test("manglende og ugyldige inndata gir ingen resultat", () => {
  assert.equal(beregnStatikk({ tilfelle: "21", l: null, q: 5 }).status, "mangler-inndata");
  assert.equal(beregnStatikk({ tilfelle: "21", l: 6, q: null }).status, "mangler-inndata");
  assert.equal(beregnStatikk({ tilfelle: "21", l: 0, q: 5 }).status, "ugyldig");
  assert.equal(beregnStatikk({ tilfelle: "21", l: 6, q: -1 }).status, "ugyldig", "oppadrettet last er ikke dekket");
  assert.equal(beregnStatikk({ tilfelle: "22", l: 6, q: 4, a: 4, b: 3 }).status, "ugyldig");
  assert.equal(beregnStatikk({ tilfelle: "22", l: 6, q: 4, a: 1, b: 0 }).status, "ugyldig");
  assert.equal(beregnStatikk({ tilfelle: "27", l: 6, F1: 1, F2: 1, a: null, b: 1 }).status, "mangler-inndata");
});

test("areallast til linjelast: q = areallast · lastbredde (én gang)", () => {
  // Konstruksjonsboka s. 28: B2 per m² 4,937 kN/m² · c/c 2,0 m = 9,87 kN/m
  nær(tilLinjelast(4.937, 2.0).verdi!, 9.874, 1e-9);
  // Limtredrager s. 33: snø 2,8 kN/m² · 3,6 m = 10,08 kN/m
  nær(tilLinjelast(2.8, 3.6).verdi!, 10.08, 1e-9);
  assert.equal(tilLinjelast(2.8, null).status, "mangler-inndata");
  assert.equal(tilLinjelast(2.8, 0).status, "ugyldig");
});

/* ─── mm og N (brukes i kalkulatoren) ─────────────────────────
 * Konstruksjonsboka: limtredrager q_d = 18,89 kN/m = 18,89 N/mm, ℓ = 6000 mm → Q_d = 56 670 N (56,67 kN);
 * sperre q = 9,87 N/mm, ℓ = 5000 mm → R = 24 675 N (24,68 kN), M = 30 843 750 Nmm (30,84 kNm). */
test("mm og N: bokas limtredrager og sperre", () => {
  const limtre = ber({ tilfelle: "21", l: 6000, q: 18.89, enheter: "N-mm" });
  nær(R(limtre, 0), 56670, 1e-6);
  assert.equal(limtre.enheter.kraft, "N");
  assert.equal(limtre.enheter.moment, "Nmm");
  const sperre = ber({ tilfelle: "21", l: 5000, q: 9.87, enheter: "N-mm" });
  nær(R(sperre, 0), 24675, 1e-6);
  nær(sperre.Mmaks.verdi, 30843750, 1e-3);
  nær(sperre.Mmaks.x, 2500);
  const f = sperre.formler.find((x) => x.navn.startsWith("Mmaks"))!;
  assert.equal(f.enhet, "Nmm");
  // nb-NO bruker hardt mellomrom som tusenskille
  const mellomrom = (t: string) => t.replace(/\u00a0|\u202f/g, " ");
  assert.equal(mellomrom(f.innsatt), "9,87 · 5 000² / 8");
  assert.equal(mellomrom(medEnhet(f.verdi, f.enhet)), "30 843 750 Nmm");
});

test("mm og N gir 1000 × kraft og 10⁶ × moment i forhold til kN og m, for alle tilfeller", () => {
  const tilfeller: StatikkInndata[] = [
    { tilfelle: "21", l: 6, q: 5 },
    { tilfelle: "22", l: 6, q: 4, a: 1, b: 3 },
    { tilfelle: "24", l: 6, F: 10 },
    { tilfelle: "25", l: 6, F: 10, a: 2 },
    { tilfelle: "26", l: 6, F: 8, a: 1.5 },
    { tilfelle: "27", l: 6, F1: 10, F2: 6, a: 1, b: 2 },
    { tilfelle: "31", l: 3, q: 2 },
    { tilfelle: "32", l: 2, F: 5 },
    { tilfelle: "33", l: 4, F: 5, a: 1 },
  ];
  for (const kn of tilfeller) {
    // kN/m = N/mm (q uendret), m → mm og kN → N (× 1000)
    const k = (v?: number | null) => (v === undefined || v === null ? v : v * 1000);
    const nmm = ber({ ...kn, l: k(kn.l)!, a: k(kn.a), b: k(kn.b), F: k(kn.F), F1: k(kn.F1), F2: k(kn.F2), enheter: "N-mm" });
    const r = ber(kn);
    r.opplagere.forEach((o, i) => {
      nær(nmm.opplagere[i].R, o.R * 1000, 1e-6);
      if (o.M !== undefined) nær(nmm.opplagere[i].M!, o.M * 1e6, 1e-3);
    });
    nær(nmm.Mmaks.verdi, r.Mmaks.verdi * 1e6, 1e-3);
    nær(nmm.Mmaks.x, r.Mmaks.x * 1000, 1e-6);
    nær(Math.abs(nmm.Vmaks.verdi), Math.abs(r.Vmaks.verdi) * 1000, 1e-6);
    likevekt(nmm);
  }
});

test("areallast kN/m² og lastbredde i mm → linjelast i N/mm", () => {
  // 1 kN/m² = 0,001 N/mm²: 4,937 kN/m² × 2000 mm / 1000 = 9,874 N/mm (Konstruksjonsboka s. 28: 9,87 kN/m)
  nær(tilLinjelastNmm(4.937, 2000).verdi!, 9.874, 1e-9);
  nær(tilLinjelastNmm(2.8, 3600).verdi!, 10.08, 1e-9);
  assert.equal(tilLinjelastNmm(2.8, 0).status, "ugyldig");
});

/* ─── Kap. 5 og 7–8: utkragning og kontinuerlig bjelke ───────────────────────────────
 * Tallene er regnet for hånd med formlene i 421.051. For de statisk ubestemte tilfellene kontrolleres
 * i tillegg uavhengig av boka: M₂ med Clapeyrons tremomentligning, og at nedbøyningen ved midtopplageret
 * er null (virtuelt arbeid: ∫ M · m dx = 0, m = moment av enhetslast ved R₂ på bjelken R₁–R₃). */
const Mved = (r: Statikkresultat, x: number) => r.snitt(x).M;
/** ∫ M · m dx / ∫ |M · m| dx, der m er momentet fra en enhetslast ved x = c på fritt opplagt bjelke 0–L */
const forskyvningVedStotte = (r: Statikkresultat, c: number) => {
  const L = r.l;
  const m = (x: number) => (x <= c ? (x * (L - c)) / L : (c * (L - x)) / L);
  let sum = 0, abs = 0;
  for (let i = 1; i < r.punkter.length; i++) {
    const p0 = r.punkter[i - 1], p1 = r.punkter[i];
    const dx = p1.x - p0.x;
    if (dx <= 0) continue;
    // Simpson på hvert delintervall (M er høyst kvadratisk og m lineær innenfor intervallet)
    const xm = (p0.x + p1.x) / 2;
    const Mm = r.snitt(xm).M;
    const f0 = p0.M * m(p0.x), f1 = p1.M * m(p1.x), fm = Mm * m(xm);
    sum += (dx / 6) * (f0 + 4 * fm + f1);
    abs += (dx / 6) * (Math.abs(f0) + 4 * Math.abs(fm) + Math.abs(f1));
  }
  return abs === 0 ? 0 : sum / abs; // last rett over opplager: M = 0 overalt
};

test("fig. 51: utkragning, q = 4, ℓ = 6, a = 2 → R₁ 10,667, R₂ 21,333, Mfelt 14,222 ved 2,667, M₂ −8", () => {
  // R₁ = 4(36 − 4)/12; R₂ = 4 · 8²/12; Mfelt = 4 · 8² · 4²/(8 · 36); x = 3(1 − 4/36); M₂ = 4 · 2²/2
  const r = ber({ tilfelle: "51", l: 6, a: 2, q: 4 });
  nær(R(r, 0), 32 / 3); nær(R(r, 1), 64 / 3);
  assert.equal(r.l, 8); // bjelkelengde ℓ + a
  nær(r.Mfelt!.verdi, 4096 / 288, 1e-9); nær(r.Mfelt!.x, 8 / 3, 1e-9);
  nær(r.Mstotte!.verdi, -8); nær(r.Mstotte!.x, 6);
  nær(Mved(r, 8), 0); nær(verdiVed(r, 8, "V"), 0); // fri ende
  nær(Mved(r, 7), -(4 / 2) * (2 - 1) ** 2); // My = q/2 (a − y)², y = 1 (strekk i overkant)
  nær(Mved(r, 2), (4 * 2 / 12) * (36 - 4 - 2 * 6)); // Mx = qx/(2ℓ)(ℓ² − a² − xℓ)
  likevekt(r); dMdxErV(r);
  assert.equal(beregnStatikk({ tilfelle: "51", l: 6, a: 0, q: 4 }).status, "ugyldig");
  assert.equal(beregnStatikk({ tilfelle: "51", l: 6, a: null, q: 4 }).status, "mangler-inndata");
});

test("fig. 52: last bare på utkragningen → R₁ virker nedover (−qa²/2ℓ), M₂ = −qa²/2", () => {
  const r = ber({ tilfelle: "52", l: 6, a: 2, q: 4 });
  nær(R(r, 0), -16 / 12); nær(R(r, 1), (4 * 2 * 14) / 12);
  nær(r.Mstotte!.verdi, -8); assert.equal(r.Mfelt, null);
  nær(Mved(r, 3), -(16 * 3) / 12); // Mx = qa²x/(2ℓ), strekk i overkant
  assert.ok(r.merknader.some((m) => m.startsWith("R₁ virker nedover")));
  likevekt(r); dMdxErV(r);
});

test("fig. 71: to like spenn, q = 5, ℓ = 4 → R 7,5 / 25 / 7,5, M₂ −10, Mfelt 5,625 ved 1,5", () => {
  const r = ber({ tilfelle: "71", l: 4, q: 5 });
  nær(R(r, 0), 7.5); nær(R(r, 1), 25); nær(R(r, 2), 7.5);
  nær(Mved(r, 4), -10); nær(r.Mstotte!.verdi, -10);
  nær(r.Mfelt!.verdi, 5.625, 1e-9); nær(r.Mfelt!.x, 1.5, 1e-9);
  nær(Math.abs(r.Vmaks.verdi), 12.5); // V₂ = 5qℓ/8
  likevekt(r); dMdxErV(r);
  assert.ok(Math.abs(forskyvningVedStotte(r, 4)) < 1e-6);
});

test("fig. 72: last i ett felt → R₃ = −qℓ/16 (nedover), Mfelt 49qℓ²/512 ved 7ℓ/16, M₂ −qℓ²/16", () => {
  const r = ber({ tilfelle: "72", l: 4, q: 8 });
  nær(R(r, 0), 14); nær(R(r, 1), 20); nær(R(r, 2), -2);
  nær(r.Mfelt!.verdi, 12.25, 1e-9); nær(r.Mfelt!.x, 1.75, 1e-9);
  nær(Mved(r, 4), -8);
  nær(Mved(r, 1), (8 * 1 / 16) * (28 - 8)); // Mx = qx/16 (7ℓ − 8x)
  likevekt(r); dMdxErV(r);
  assert.ok(Math.abs(forskyvningVedStotte(r, 4)) < 1e-6);
});

test("fig. 73: punktlast F = 16, a = 1, ℓ = 4 → R 11,0625 / 5,875 / −0,9375, Mfelt 11,0625, M₂ −3,75", () => {
  const r = ber({ tilfelle: "73", l: 4, F: 16, a: 1 });
  nær(R(r, 0), 11.0625); nær(R(r, 1), 5.875); nær(R(r, 2), -0.9375);
  nær(r.Mfelt!.verdi, 11.0625); nær(r.Mfelt!.x, 1);
  nær(Mved(r, 4), -3.75);
  // Clapeyron: 2M₂(ℓ + ℓ) = −Fa(ℓ² − a²)/ℓ  →  M₂ = −16 · 1 · 15 / (4 · 16)
  nær(Mved(r, 4), -(16 * 1 * (16 - 1)) / 4 / (4 * 4));
  likevekt(r); dMdxErV(r);
  assert.ok(Math.abs(forskyvningVedStotte(r, 4)) < 1e-6);
  for (const a of [0.2, 2, 3.5, 4]) {
    const ri = ber({ tilfelle: "73", l: 4, F: 16, a });
    likevekt(ri);
    assert.ok(Math.abs(forskyvningVedStotte(ri, 4)) < 1e-6, `a = ${a}`);
  }
  assert.equal(beregnStatikk({ tilfelle: "73", l: 4, F: 16, a: 5 }).status, "ugyldig");
});

test("fig. 74: F midt i hvert spenn, F = 16, ℓ = 4 → R 5 / 22 / 5, M₂ −12, Mfelt 10", () => {
  const r = ber({ tilfelle: "74", l: 4, F: 16 });
  nær(R(r, 0), 5); nær(R(r, 1), 22); nær(R(r, 2), 5);
  nær(Mved(r, 4), -12); nær(r.Mfelt!.verdi, 10); nær(Mved(r, 2), 10);
  nær(Math.abs(r.Vmaks.verdi), 11); // V₂ = 11F/16
  likevekt(r); dMdxErV(r);
  assert.ok(Math.abs(forskyvningVedStotte(r, 4)) < 1e-6);
});

test("fig. 81: ulike spenn, q = 2, ℓ₁ = 4, ℓ₂ = 6 → M₂ −7, R 2,25 / 12,917 / 4,833", () => {
  // Clapeyron: 2M₂(ℓ₁ + ℓ₂) = −q(ℓ₁³ + ℓ₂³)/4 → M₂ = −2 · 280 / 80 = −7
  const r = ber({ tilfelle: "81", l: 4, l2: 6, q: 2 });
  nær(Mved(r, 4), -7);
  nær(R(r, 0), 2.25); nær(R(r, 2), 29 / 6); nær(R(r, 1), 20 - 2.25 - 29 / 6);
  nær(r.Mfelt!.verdi, (29 / 6) ** 2 / 4, 1e-9); nær(r.Mfelt!.x, 10 - 29 / 12, 1e-9); // høyre felt er størst
  likevekt(r); dMdxErV(r);
  assert.ok(Math.abs(forskyvningVedStotte(r, 4)) < 1e-6);
  // Like spenn gir fig. 71
  const lik = ber({ tilfelle: "81", l: 4, l2: 4, q: 5 }), f71 = ber({ tilfelle: "71", l: 4, q: 5 });
  lik.opplagere.forEach((o, i) => nær(o.R, f71.opplagere[i].R));
  nær(lik.Mstotte!.verdi, f71.Mstotte!.verdi);
  assert.equal(beregnStatikk({ tilfelle: "81", l: 4, l2: 0, q: 2 }).status, "ugyldig");
  assert.equal(beregnStatikk({ tilfelle: "81", l: 4, l2: null, q: 2 }).status, "mangler-inndata");
});

test("fig. 82: F₁ = 10, F₂ = 20 midt i ℓ₁ = 4 og ℓ₂ = 6 → M₂ −16,5, R 0,875 / 21,875 / 7,25", () => {
  // Clapeyron: 2M₂(ℓ₁ + ℓ₂) = −3/8 (F₁ℓ₁² + F₂ℓ₂²) → M₂ = −3 · 880 / 160
  const r = ber({ tilfelle: "82", l: 4, l2: 6, F1: 10, F2: 20 });
  nær(Mved(r, 4), -16.5);
  nær(R(r, 0), 0.875); nær(R(r, 1), 21.875); nær(R(r, 2), 7.25);
  nær(Mved(r, 2), 1.75); nær(Mved(r, 7), 21.75); nær(r.Mfelt!.verdi, 21.75);
  likevekt(r); dMdxErV(r);
  assert.ok(Math.abs(forskyvningVedStotte(r, 4)) < 1e-6);
  const lik = ber({ tilfelle: "82", l: 4, l2: 4, F1: 16, F2: 16 }), f74 = ber({ tilfelle: "74", l: 4, F: 16 });
  lik.opplagere.forEach((o, i) => nær(o.R, f74.opplagere[i].R));
});

test("alle tilfeller: likevekt, M = 0 ved fri ende og endeopplager, ingen NaN, og mm/N = 1000 × kN/m", () => {
  const alle: StatikkInndata[] = [
    { tilfelle: "21", l: 6, q: 5 }, { tilfelle: "22", l: 6, q: 4, a: 1, b: 3 }, { tilfelle: "24", l: 6, F: 10 },
    { tilfelle: "25", l: 6, F: 10, a: 2 }, { tilfelle: "26", l: 6, F: 8, a: 1.5 }, { tilfelle: "27", l: 6, F1: 10, F2: 6, a: 1, b: 2 },
    { tilfelle: "31", l: 3, q: 2 }, { tilfelle: "32", l: 2, F: 5 }, { tilfelle: "33", l: 4, F: 5, a: 1 },
    { tilfelle: "51", l: 6, a: 2, q: 4 }, { tilfelle: "52", l: 6, a: 2, q: 4 }, { tilfelle: "71", l: 4, q: 5 },
    { tilfelle: "72", l: 4, q: 8 }, { tilfelle: "73", l: 4, F: 16, a: 1 }, { tilfelle: "74", l: 4, F: 16 },
    { tilfelle: "81", l: 4, l2: 6, q: 2 }, { tilfelle: "82", l: 4, l2: 6, F1: 10, F2: 20 },
  ];
  for (const inn of alle) {
    const r = ber(inn);
    likevekt(r);
    assert.ok(r.punkter.every((p) => Number.isFinite(p.V) && Number.isFinite(p.M)), inn.tilfelle);
    nær(r.punkter[0].M, 0, 1e-9); // venstre ende: opplager eller fri ende
    if (r.tilfelle.modell !== "utkraget") nær(r.punkter[r.punkter.length - 1].M, 0, 1e-9);
    // Mmaks er det største momentet i tallverdi, og felt-/støttemoment har riktig fortegn
    const storst = Math.max(...r.punkter.map((p) => Math.abs(p.M)));
    nær(Math.abs(r.Mmaks.verdi), storst, 1e-9 * Math.max(1, storst));
    if (r.Mfelt) assert.ok(r.Mfelt.verdi > 0);
    if (r.Mstotte) assert.ok(r.Mstotte.verdi < 0);
    const k = (v?: number | null) => (v === undefined || v === null ? v : v * 1000);
    const nmm = ber({ ...inn, l: k(inn.l)!, l2: k(inn.l2), a: k(inn.a), b: k(inn.b), F: k(inn.F), F1: k(inn.F1), F2: k(inn.F2), enheter: "N-mm" });
    r.opplagere.forEach((o, i) => nær(nmm.opplagere[i].R, o.R * 1000, 1e-6));
    nær(nmm.Mmaks.verdi, r.Mmaks.verdi * 1e6, 1e-3);
  }
});

test("null last gir null overalt; svært stor last gir endelige tall", () => {
  for (const inn of [{ tilfelle: "71", l: 4, q: 0 }, { tilfelle: "51", l: 6, a: 2, q: 0 }, { tilfelle: "82", l: 4, l2: 6, F1: 0, F2: 0 }] as StatikkInndata[]) {
    const r = ber(inn);
    r.opplagere.forEach((o) => nær(o.R, 0));
    assert.ok(r.punkter.every((p) => Math.abs(p.M) < 1e-12 && Math.abs(p.V) < 1e-12));
    assert.equal(r.Mfelt, null); assert.equal(r.Mstotte, null);
  }
  const stor = ber({ tilfelle: "81", l: 30000, l2: 12000, q: 1e4, enheter: "N-mm" });
  assert.ok(Number.isFinite(stor.Mmaks.verdi)); likevekt(stor);
});

/* ─── Lastoverføring fra steg 1–3 og PDF ─────────────────────────────────────────── */

test("steg 1–3 → bjelke: Røa 29° (B2 = 5,15 kN/m²) × lastbredde 3 600 mm → q = 18,54 N/mm → R og M", async () => {
  const { beregnKombinasjoner } = await import("../src/lib/beregninger/lastkombinasjoner.ts");
  const { tilHorisontal } = await import("../src/lib/beregninger/snolast.ts");
  const g = tilHorisontal(1.0, 29).verdi!; // 1,0/cos 29° = 1,14 kN/m² (Konstruksjonsboka s. 30)
  const komb = beregnKombinasjoner({ g, s: 2.8, vind: { vurdering: "ikke-vurdert", trykk: null, sug: null }, pk: "PK1" });
  const qd = komb.uls.ned!;
  assert.equal(qd.type, "B2");
  nær(qd.sum, 1.2 * g + 1.5 * 0.9 * 2.8, 1e-12); // 5,15 kN/m²
  // Areallast → linjelast én gang: q [N/mm] = kN/m² × mm / 1000
  const q = tilLinjelastNmm(qd.sum, 3600);
  assert.equal(q.status, "beregnet");
  nær(q.verdi!, qd.sum * 3.6, 1e-12);
  const r = ber({ tilfelle: "21", l: 6000, q: q.verdi!, enheter: "N-mm" });
  nær(R(r, 0), (q.verdi! * 6000) / 2, 1e-9);
  nær(r.Mmaks.verdi, (q.verdi! * 6000 ** 2) / 8, 1e-6);
  assert.equal(Math.round(R(r, 0)), 55642);
  // Ulik lastbredde gir proporsjonal last, og B/2 brukes bare når brukeren velger den
  const q2 = tilLinjelastNmm(qd.sum, 1200).verdi!;
  nær(R(ber({ tilfelle: "21", l: 6000, q: q2, enheter: "N-mm" }), 0) * 3, R(r, 0), 1e-6);
});

test("Konstruksjonsboka limtredrager: g = 4,40, s = 10,08 kN/m → B2 18,89 N/mm → Q_d = 56,67 kN (s. 33–35)", async () => {
  const { beregnKombinasjoner } = await import("../src/lib/beregninger/lastkombinasjoner.ts");
  const komb = beregnKombinasjoner({ g: 4.4, s: 10.08, vind: { vurdering: "ikke-vurdert", trykk: null, sug: null }, pk: "PK1", enhet: "kN/m" });
  nær(komb.uls.ned!.sum, 18.89, 0.005);
  const r = ber({ tilfelle: "21", l: 6000, q: komb.uls.ned!.sum, enheter: "N-mm" }); // kN/m = N/mm
  nær(R(r, 0), 56670, 15);
});

test("PDF-rapporten bruker samme resultat som skjermen og har ingen tomme lastseksjoner", async () => {
  const { rapportStatikk } = await import("../src/lib/rapporter/statikkrapport.ts");
  const ingen = { skisse: null, vDiagram: null, mDiagram: null };
  const base = { prosjekt: "Test", konstruksjon: "Bjelke", modell: "", lasttype: "Oppgitt last", lastTekst: "Oppgitt", qFlate: null, lastbredde: null, q: null, forelopig: false, sperre: false, inndata: [] };
  // Punktlast: ingen areallast-, lastbredde- eller kombinasjonsrader
  const p = ber({ tilfelle: "24", l: 6000, F: 10000, enheter: "N-mm" });
  const cfgP = rapportStatikk({ ...base, jevnLast: false }, p, ingen);
  const tekstP = JSON.stringify(cfgP);
  assert.ok(!tekstP.includes("Areallast") && !tekstP.includes("Lastbredde"));
  assert.equal(cfgP.hovedresultat!.verdi.replace(/ | /g, " "), "15 000 000");
  assert.ok(cfgP.hovedresultat!.label.includes("15,00 kNm"));
  // Kontinuerlig bjelke, last i ett felt: R₃ nedover, felt- og støttemoment, kombinasjon fra steg 3
  const k = ber({ tilfelle: "72", l: 4000, q: 5, enheter: "N-mm" });
  const cfgK = rapportStatikk({ ...base, jevnLast: true, q: 5, qFlate: 5.15, lastbredde: 971, kombinasjon: { navn: "B2", formel: "g × 1,2 + s × 1,5 × 0,9", tall: "(1,14 kN/m² × 1,2) + (2,80 kN/m² × 1,5 × 0,9)", sum: 5.15 } }, k, ingen);
  const tabell = cfgK.seksjoner.find((s) => s.type === "tabell" && s.tittel.startsWith("Opplagerreaksjoner"));
  assert.ok(tabell && tabell.type === "tabell");
  const rader = tabell.rader.map((r) => r.join(" ").replace(/ | /g, " "));
  assert.ok(rader.some((r) => r.startsWith("Opplagerreaksjon R3 (virker nedover)") && /[−-]1 250 N/.test(r)), rader.join("\n"));
  assert.ok(rader.some((r) => r.startsWith("Feltmoment") && r.includes("7 656 250 Nmm (= 7,66 kNm)")));
  assert.ok(rader.some((r) => r.startsWith("Støttemoment") && r.includes("5 000 000 Nmm (= 5,00 kNm)")));
  const geo = cfgK.seksjoner.find((s) => s.type === "tabell" && s.tittel === "Geometri og last");
  assert.ok(geo && geo.type === "tabell" && geo.rader.some((r) => r[0].startsWith("B2:")));
  assert.equal(cfgK.meta!.find((m) => m.label === "Lengder")!.verdi.replace(/ | /g, " "), "ℓ = 4 000 mm, ℓ = 4 000 mm");
  assert.ok(cfgK.forutsetninger!.some((f) => f.includes("statisk ubestemt")));
  // Resultatene i PDF-en er de samme objektene som på skjermen (ingen egen beregning)
  assert.ok(JSON.stringify(cfgK).includes("12 500".replace(" ", " ")) || JSON.stringify(cfgK).includes("12 500"));
});
