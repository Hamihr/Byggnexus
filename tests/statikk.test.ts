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
