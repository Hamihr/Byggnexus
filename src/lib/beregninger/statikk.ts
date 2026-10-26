/**
 * Statikk for bjelker — opplagerreaksjoner, skjærkraft og bøyemoment (uavhengig av brukergrensesnittet).
 *
 * Grunnlag: SINTEF Byggforsk, Byggdetaljer 421.051 «Statikkformler for bjelker» (sept. 2019, v. 4.1).
 * Bare tilfeller der kilden gir reaksjoner, V(x) og M(x) er lagt inn:
 *   21 Fritt opplagt, jevnt fordelt last          22 Fritt opplagt, jevnt fordelt last på deler av bjelken
 *   24 Fritt opplagt, sentrisk punktlast           25 Fritt opplagt, vilkårlig plassert punktlast
 *   26 Fritt opplagt, to like symmetriske laster   27 Fritt opplagt, to ulike punktlaster
 *   31 Utkraget, jevnt fordelt last                32 Utkraget, punktlast ytterst
 *   33 Utkraget, vilkårlig plassert punktlast
 * Hvert tilfelle har bare inndataene og formlene i sin figur (f.eks. fig. 24: R = V = F/2, Mmaks = Fℓ/4).
 *
 * Enheter: formlene er dimensjonsmessig konsistente. Med enheter «N-mm» (brukes i kalkulatoren) er lengde mm,
 * linjelast N/mm, punktlast/reaksjon/skjærkraft N og moment Nmm; med «kN-m» m, kN/m, kN og kNm.
 * Fortegn: x måles fra venstre ende. V(x) = sum av krefter til venstre for snittet (opp positiv).
 * M(x) positivt gir strekk i underkant. For utkraget bjelke er venstre ende fri og høyre ende innspent,
 * som i 421.051 fig. 31–33; momentet blir da negativt (strekk i overkant).
 * Lasten virker nedover. Nedbøyning (krever E og I) er ikke med.
 */
import { fmt, type Utfall } from "./snolast.ts";

export const KILDE_421051 = "SINTEF Byggforsk, Byggdetaljer 421.051 Statikkformler for bjelker (2019, versjon 4.1)";

export type Modell = "fritt" | "utkraget";

export type Enheter = "kN-m" | "N-mm";
export const ENHETER: Record<Enheter, { lengde: string; kraft: string; moment: string; linjelast: string }> = {
  "kN-m": { lengde: "m", kraft: "kN", moment: "kNm", linjelast: "kN/m" },
  "N-mm": { lengde: "mm", kraft: "N", moment: "Nmm", linjelast: "N/mm" },
};
export type TilfelleId = "21" | "22" | "24" | "25" | "26" | "27" | "31" | "32" | "33";
export type Felt = "l" | "q" | "a" | "b" | "F" | "F1" | "F2";

export interface Tilfelle {
  id: TilfelleId;
  modell: Modell;
  navn: string;
  /** Lasttype for gruppering i brukergrensesnittet */
  last: "jevn" | "punkt";
  /** Inndata som kreves */
  felt: Felt[];
  /** Figur i 421.051 */
  figur: string;
}

export const MODELLER: { id: Modell; navn: string }[] = [
  { id: "fritt", navn: "Fritt opplagt" },
  { id: "utkraget", navn: "Utkraget" },
];

export const TILFELLER: Tilfelle[] = [
  { id: "21", modell: "fritt", navn: "Jevnt fordelt last", last: "jevn", felt: ["l", "q"], figur: "fig. 21" },
  { id: "22", modell: "fritt", navn: "Jevnt fordelt last på del av bjelken", last: "jevn", felt: ["l", "q", "a", "b"], figur: "fig. 22" },
  { id: "24", modell: "fritt", navn: "Sentrisk punktlast", last: "punkt", felt: ["l", "F"], figur: "fig. 24" },
  { id: "25", modell: "fritt", navn: "Vilkårlig plassert punktlast", last: "punkt", felt: ["l", "F", "a"], figur: "fig. 25" },
  { id: "26", modell: "fritt", navn: "To like punktlaster, symmetrisk", last: "punkt", felt: ["l", "F", "a"], figur: "fig. 26" },
  { id: "27", modell: "fritt", navn: "To ulike punktlaster", last: "punkt", felt: ["l", "F1", "F2", "a", "b"], figur: "fig. 27" },
  { id: "31", modell: "utkraget", navn: "Jevnt fordelt last", last: "jevn", felt: ["l", "q"], figur: "fig. 31" },
  { id: "32", modell: "utkraget", navn: "Punktlast ytterst", last: "punkt", felt: ["l", "F"], figur: "fig. 32" },
  { id: "33", modell: "utkraget", navn: "Vilkårlig plassert punktlast", last: "punkt", felt: ["l", "F", "a"], figur: "fig. 33" },
];

export const finnTilfelle = (id: TilfelleId) => TILFELLER.find((t) => t.id === id)!;

export interface StatikkInndata {
  tilfelle: TilfelleId;
  /** Spennvidde ℓ, m */
  l: number | null;
  /** Jevnt fordelt last, kN/m */
  q?: number | null;
  /** Avstand a, m (betydning avhenger av tilfellet, se FELT_TEKST) */
  a?: number | null;
  /** Avstand/lengde b, m */
  b?: number | null;
  /** Punktlaster, kN */
  F?: number | null;
  F1?: number | null;
  F2?: number | null;
  /** Enhetssystem for inndata og resultat (standard kN-m) */
  enheter?: Enheter;
}

/** Hva a og b betyr i hvert tilfelle (som i figurene i 421.051). */
export const FELT_TEKST: Record<TilfelleId, Partial<Record<Felt, string>>> = {
  "21": {},
  "22": { a: "Avstand fra venstre opplager til lasten", b: "Lengde av lasten" },
  "24": {},
  "25": { a: "Avstand fra venstre opplager til F" },
  "26": { a: "Avstand fra hvert opplager til nærmeste last" },
  "27": { a: "Avstand fra venstre opplager til F₁", b: "Avstand fra høyre opplager til F₂" },
  "31": {},
  "32": {},
  "33": { a: "Avstand fra fri ende til F" },
};

export interface Opplager {
  navn: string;
  /** Plassering, m fra venstre ende */
  x: number;
  /** Vertikal reaksjon, kN (positiv oppover) */
  R: number;
  /** Innspenningsmoment, kNm (bare innspent ende) */
  M?: number;
  type: "ledd" | "rulle" | "innspent";
}

export interface Snittpunkt { x: number; V: number; M: number }

export interface Formel {
  navn: string;
  /** Formel som i 421.051, f.eks. «qℓ/2» */
  formel: string;
  /** Innsatt, f.eks. «5,00 · 6,00 / 2» */
  innsatt: string;
  verdi: number;
  enhet: string;
}

export interface Statikkresultat {
  tilfelle: Tilfelle;
  l: number;
  opplagere: Opplager[];
  Vmaks: { verdi: number; x: number };
  Mmaks: { verdi: number; x: number };
  /** Punkter for diagrammene (dobbelt x ved sprang i V) */
  punkter: Snittpunkt[];
  formler: Formel[];
  /** Sum av påførte vertikale laster, kN */
  sumLast: number;
  merknader: string[];
  kilde: string;
  enheter: (typeof ENHETER)[Enheter];
}


/** Én del av bjelken med lineært/kvadratisk forløp. */
interface Segment { x0: number; x1: number; V: (x: number) => number; M: (x: number) => number }

function samplePunkter(segmenter: Segment[], l: number): Snittpunkt[] {
  const punkter: Snittpunkt[] = [];
  for (const s of segmenter) {
    if (s.x1 - s.x0 <= 1e-12) continue;
    const n = Math.max(2, Math.ceil(((s.x1 - s.x0) / l) * 60));
    for (let i = 0; i <= n; i++) {
      const x = s.x0 + ((s.x1 - s.x0) * i) / n;
      punkter.push({ x, V: s.V(x), M: s.M(x) });
    }
  }
  return punkter;
}

const absMaks = (punkter: Snittpunkt[], k: "V" | "M") =>
  punkter.reduce((m, p) => (Math.abs(p[k]) > Math.abs(m.verdi) + 1e-12 ? { verdi: p[k], x: p.x } : m), { verdi: 0, x: 0 });

const feil = (status: "mangler-inndata" | "ugyldig", m: string[]): Utfall<Statikkresultat> => ({ status, meldinger: m });

/** Beregner reaksjoner, V(x) og M(x) for et støttet tilfelle i 421.051. */
export function beregnStatikk(inn: StatikkInndata): Utfall<Statikkresultat> {
  const tilfelle = finnTilfelle(inn.tilfelle);
  const navn: Record<Felt, string> = { l: "Spennvidde ℓ", q: "Last q", a: "Avstand a", b: "Avstand b", F: "Punktlast F", F1: "Punktlast F₁", F2: "Punktlast F₂" };
  const mangler = tilfelle.felt.filter((f) => inn[f] === null || inn[f] === undefined).map((f) => `${navn[f]} mangler.`);
  if (mangler.length) return feil("mangler-inndata", mangler);
  const l = inn.l as number;
  const v = (f: Felt) => inn[f] as number;
  const ugyldig: string[] = [];
  if (l <= 0) ugyldig.push("Spennvidden må være større enn 0.");
  for (const f of ["q", "F", "F1", "F2"] as const) {
    if (tilfelle.felt.includes(f) && v(f) < 0) ugyldig.push(`${navn[f]} kan ikke være negativ. Oppadrettet last er ikke dekket av 421.051.`);
  }
  for (const f of ["a", "b"] as const) if (tilfelle.felt.includes(f) && v(f) < 0) ugyldig.push(`${navn[f]} kan ikke være negativ.`);
  if (ugyldig.length) return feil("ugyldig", ugyldig);

  const E = ENHETER[inn.enheter ?? "kN-m"];
  const mm = E.lengde === "mm";
  /** Tallformat: mm og N uten desimaler, ellers to desimaler */
  const fl = (v: number) => fmt(v, mm ? 0 : 2);
  const fq = (v: number) => fmt(v, 2);
  const fF = (v: number) => fmt(v, mm ? 0 : 2);
  const formler: Formel[] = [];
  const merknader: string[] = [];
  const F = (navn: string, formel: string, innsatt: string, verdi: number, enhet: Formel["enhet"]) => formler.push({ navn, formel, innsatt, verdi, enhet });
  let opplagere: Opplager[];
  let segmenter: Segment[];
  let sumLast: number;
  let Mmaks: { verdi: number; x: number } | null = null;

  switch (tilfelle.id) {
    case "21": {
      // Fig. 21: R = V = qℓ/2, Vx = q(ℓ/2 − x), Mmaks = qℓ²/8 (midten), Mx = qx/2 · (ℓ − x)
      const q = v("q");
      const R = (q * l) / 2;
      opplagere = [{ navn: "R₁", x: 0, R, type: "ledd" }, { navn: "R₂", x: l, R, type: "rulle" }];
      segmenter = [{ x0: 0, x1: l, V: (x) => q * (l / 2 - x), M: (x) => ((q * x) / 2) * (l - x) }];
      sumLast = q * l;
      F("R₁ = R₂ = V", "qℓ / 2", `${fq(q)} · ${fl(l)} / 2`, R, E.kraft);
      Mmaks = { verdi: (q * l * l) / 8, x: l / 2 };
      F("Mmaks (på midten)", "qℓ² / 8", `${fq(q)} · ${fl(l)}² / 8`, Mmaks.verdi, E.moment);
      break;
    }
    case "22": {
      // Fig. 22: R₁ = qb(2c + b)/(2ℓ), R₂ = qb(2a + b)/(2ℓ), Mmaks = R₁(a + R₁/(2q)) ved x = a + R₁/q
      const q = v("q"), a = v("a"), b = v("b");
      const c = l - a - b;
      if (b <= 0) return feil("ugyldig", ["Lengden b av lasten må være større enn 0."]);
      if (c < -1e-9) return feil("ugyldig", ["Lasten går utenfor bjelken: a + b kan ikke være større enn ℓ."]);
      const R1 = (q * b * (2 * c + b)) / (2 * l);
      const R2 = (q * b * (2 * a + b)) / (2 * l);
      opplagere = [{ navn: "R₁", x: 0, R: R1, type: "ledd" }, { navn: "R₂", x: l, R: R2, type: "rulle" }];
      segmenter = [
        { x0: 0, x1: a, V: () => R1, M: (x) => R1 * x },
        { x0: a, x1: a + b, V: (x) => R1 - q * (x - a), M: (x) => R1 * x - (q / 2) * (x - a) ** 2 },
        { x0: a + b, x1: l, V: () => -R2, M: (x) => R2 * (l - x) },
      ];
      sumLast = q * b;
      F("c = ℓ − a − b", "ℓ − a − b", `${fl(l)} − ${fl(a)} − ${fl(b)}`, c, E.lengde);
      F("R₁ = V₁", "qb(2c + b) / (2ℓ)", `${fq(q)} · ${fl(b)} · (2 · ${fl(c)} + ${fl(b)}) / (2 · ${fl(l)})`, R1, E.kraft);
      F("R₂ = V₂", "qb(2a + b) / (2ℓ)", `${fq(q)} · ${fl(b)} · (2 · ${fl(a)} + ${fl(b)}) / (2 · ${fl(l)})`, R2, E.kraft);
      if (q > 0) {
        const xm = a + R1 / q;
        Mmaks = { verdi: R1 * (a + R1 / (2 * q)), x: xm };
        F("x for Mmaks", "a + R₁ / q", `${fl(a)} + ${fF(R1)} / ${fq(q)}`, xm, E.lengde);
        F("Mmaks", "R₁(a + R₁ / (2q))", `${fF(R1)} · (${fl(a)} + ${fF(R1)} / (2 · ${fq(q)}))`, Mmaks.verdi, E.moment);
      }
      break;
    }
    case "24": {
      // Fig. 24: R = V = F/2, Mmaks = Fℓ/4 (under punktlast), Mx = Fx/2 (x < ℓ/2)
      const P = v("F");
      const R = P / 2;
      opplagere = [{ navn: "R₁", x: 0, R, type: "ledd" }, { navn: "R₂", x: l, R, type: "rulle" }];
      segmenter = [
        { x0: 0, x1: l / 2, V: () => R, M: (x) => (P * x) / 2 },
        { x0: l / 2, x1: l, V: () => -R, M: (x) => (P * (l - x)) / 2 },
      ];
      sumLast = P;
      F("R₁ = R₂ = V", "F / 2", `${fF(P)} / 2`, R, E.kraft);
      Mmaks = { verdi: (P * l) / 4, x: l / 2 };
      F("Mmaks (under punktlast)", "Fℓ / 4", `${fF(P)} · ${fl(l)} / 4`, Mmaks.verdi, E.moment);
      break;
    }
    case "25": {
      // Fig. 25: R₁ = Fb/ℓ, R₂ = Fa/ℓ, Mmaks = Fab/ℓ (under punktlast), Mx = Fbx/ℓ (x < a)
      const P = v("F"), a = v("a");
      const b = l - a;
      if (b < -1e-9) return feil("ugyldig", ["Punktlasten ligger utenfor bjelken: a kan ikke være større enn ℓ."]);
      const R1 = (P * b) / l, R2 = (P * a) / l;
      opplagere = [{ navn: "R₁", x: 0, R: R1, type: "ledd" }, { navn: "R₂", x: l, R: R2, type: "rulle" }];
      segmenter = [
        { x0: 0, x1: a, V: () => R1, M: (x) => R1 * x },
        { x0: a, x1: l, V: () => -R2, M: (x) => R2 * (l - x) },
      ];
      sumLast = P;
      F("b = ℓ − a", "ℓ − a", `${fl(l)} − ${fl(a)}`, b, E.lengde);
      F("R₁ = V₁", "Fb / ℓ", `${fF(P)} · ${fl(b)} / ${fl(l)}`, R1, E.kraft);
      F("R₂ = V₂", "Fa / ℓ", `${fF(P)} · ${fl(a)} / ${fl(l)}`, R2, E.kraft);
      Mmaks = { verdi: (P * a * b) / l, x: a };
      F("Mmaks (under punktlast)", "Fab / ℓ", `${fF(P)} · ${fl(a)} · ${fl(b)} / ${fl(l)}`, Mmaks.verdi, E.moment);
      if (Math.abs(a - l / 2) < 1e-9) merknader.push("Lasten står midt på: samme svar som sentrisk punktlast (fig. 24), R = F/2 og Mmaks = Fℓ/4.");
      break;
    }
    case "26": {
      // Fig. 26: R = V = F, Mmaks = Fa (mellom lastene), Mx = Fx (x < a)
      const P = v("F"), a = v("a");
      if (2 * a > l + 1e-9) return feil("ugyldig", ["Lastene står utenfor bjelken eller bytter side: 2a kan ikke være større enn ℓ."]);
      opplagere = [{ navn: "R₁", x: 0, R: P, type: "ledd" }, { navn: "R₂", x: l, R: P, type: "rulle" }];
      segmenter = [
        { x0: 0, x1: a, V: () => P, M: (x) => P * x },
        { x0: a, x1: l - a, V: () => 0, M: () => P * a },
        { x0: l - a, x1: l, V: () => -P, M: (x) => P * (l - x) },
      ];
      sumLast = 2 * P;
      F("R₁ = R₂ = V", "F", fF(P), P, E.kraft);
      Mmaks = { verdi: P * a, x: l / 2 };
      F("Mmaks (mellom lastene)", "Fa", `${fF(P)} · ${fl(a)}`, Mmaks.verdi, E.moment);
      break;
    }
    case "27": {
      // Fig. 27: R₁ = [F₁(ℓ − a) + F₂b]/ℓ, R₂ = [F₁a + F₂(ℓ − b)]/ℓ, M₁ = R₁a, M₂ = R₂b, Mx = R₁x − F₁(x − a)
      const F1 = v("F1"), F2 = v("F2"), a = v("a"), b = v("b");
      const x2 = l - b;
      if (a > x2 + 1e-9) return feil("ugyldig", ["F₁ må ligge til venstre for F₂: a + b kan ikke være større enn ℓ."]);
      const R1 = (F1 * (l - a) + F2 * b) / l;
      const R2 = (F1 * a + F2 * (l - b)) / l;
      opplagere = [{ navn: "R₁", x: 0, R: R1, type: "ledd" }, { navn: "R₂", x: l, R: R2, type: "rulle" }];
      segmenter = [
        { x0: 0, x1: a, V: () => R1, M: (x) => R1 * x },
        { x0: a, x1: x2, V: () => R1 - F1, M: (x) => R1 * x - F1 * (x - a) },
        { x0: x2, x1: l, V: () => -R2, M: (x) => R2 * (l - x) },
      ];
      sumLast = F1 + F2;
      F("R₁ = V₁", "[F₁(ℓ − a) + F₂b] / ℓ", `[${fF(F1)} · (${fl(l)} − ${fl(a)}) + ${fF(F2)} · ${fl(b)}] / ${fl(l)}`, R1, E.kraft);
      F("R₂ = V₂", "[F₁a + F₂(ℓ − b)] / ℓ", `[${fF(F1)} · ${fl(a)} + ${fF(F2)} · (${fl(l)} − ${fl(b)})] / ${fl(l)}`, R2, E.kraft);
      const M1 = R1 * a, M2 = R2 * b;
      F("M₁ (under F₁)", "R₁a", `${fF(R1)} · ${fl(a)}`, M1, E.moment);
      F("M₂ (under F₂)", "R₂b", `${fF(R2)} · ${fl(b)}`, M2, E.moment);
      Mmaks = M1 >= M2 ? { verdi: M1, x: a } : { verdi: M2, x: x2 };
      if (Math.abs(F1 - F2) < 1e-9 && Math.abs(a - b) < 1e-9) merknader.push("Like laster plassert symmetrisk: samme svar som fig. 26, R = F og Mmaks = Fa.");
      break;
    }
    case "31": {
      // Fig. 31: R = V = qℓ, Vx = qx, Mmaks = qℓ²/2 (innspent ende), Mx = qx²/2 — x fra fri ende
      const q = v("q");
      const R = q * l;
      const Mi = (q * l * l) / 2;
      opplagere = [{ navn: "R", x: l, R, M: Mi, type: "innspent" }];
      segmenter = [{ x0: 0, x1: l, V: (x) => -q * x, M: (x) => -(q * x * x) / 2 }];
      sumLast = q * l;
      F("R = V", "qℓ", `${fq(q)} · ${fl(l)}`, R, E.kraft);
      Mmaks = { verdi: -Mi, x: l };
      F("Mmaks (ved innspent ende)", "qℓ² / 2", `${fq(q)} · ${fl(l)}² / 2`, Mi, E.moment);
      merknader.push("Utkraget bjelke: momentet gir strekk i overkant.");
      break;
    }
    case "32": {
      // Fig. 32: R = V = F, Mmaks = Fℓ (innspent ende), Mx = Fx — x fra fri ende
      const P = v("F");
      opplagere = [{ navn: "R", x: l, R: P, M: P * l, type: "innspent" }];
      segmenter = [{ x0: 0, x1: l, V: () => -P, M: (x) => -P * x }];
      sumLast = P;
      F("R = V", "F", fF(P), P, E.kraft);
      Mmaks = { verdi: -P * l, x: l };
      F("Mmaks (ved innspent ende)", "Fℓ", `${fF(P)} · ${fl(l)}`, P * l, E.moment);
      merknader.push("Utkraget bjelke: momentet gir strekk i overkant.");
      break;
    }
    case "33": {
      // Fig. 33: R = V = F, Mmaks = Fb (innspent ende), Mx = F(x − a) for x > a — x fra fri ende
      const P = v("F"), a = v("a");
      const b = l - a;
      if (b < -1e-9) return feil("ugyldig", ["Punktlasten ligger utenfor bjelken: a kan ikke være større enn ℓ."]);
      opplagere = [{ navn: "R", x: l, R: P, M: P * b, type: "innspent" }];
      segmenter = [
        { x0: 0, x1: a, V: () => 0, M: () => 0 },
        { x0: a, x1: l, V: () => -P, M: (x) => -P * (x - a) },
      ];
      sumLast = P;
      F("b = ℓ − a", "ℓ − a", `${fl(l)} − ${fl(a)}`, b, E.lengde);
      F("R = V", "F", fF(P), P, E.kraft);
      Mmaks = { verdi: -P * b, x: l };
      F("Mmaks (ved innspent ende)", "Fb", `${fF(P)} · ${fl(b)}`, P * b, E.moment);
      if (a === 0) merknader.push("Lasten står ytterst: samme svar som fig. 32, Mmaks = Fℓ.");
      merknader.push("Utkraget bjelke: momentet gir strekk i overkant.");
      break;
    }
  }

  const punkter = samplePunkter(segmenter, l);
  const Vmaks = absMaks(punkter, "V");
  return {
    status: "beregnet",
    meldinger: [],
    verdi: {
      tilfelle, l, opplagere, Vmaks, Mmaks: Mmaks ?? absMaks(punkter, "M"), punkter, formler, sumLast, merknader,
      kilde: `${KILDE_421051}, ${tilfelle.figur}`, enheter: E,
    },
  };
}

/**
 * Størrelser som kan regnes uten spennvidden (vises mens ℓ mangler):
 *   fig. 24: R = V = F/2 · fig. 26: R = V = F og Mmaks = Fa · fig. 32 og 33: R = V = F.
 * Resten (moment som avhenger av ℓ, diagrammer) krever ℓ.
 */
export function utenSpennvidde(inn: StatikkInndata): Formel[] {
  const E = ENHETER[inn.enheter ?? "kN-m"];
  const mm = E.lengde === "mm";
  const P = inn.F;
  if (P === null || P === undefined || P < 0) return [];
  const fF = (v: number) => fmt(v, mm ? 0 : 2);
  switch (inn.tilfelle) {
    case "24":
      return [{ navn: "R₁ = R₂ = V", formel: "F / 2", innsatt: `${fF(P)} / 2`, verdi: P / 2, enhet: E.kraft }];
    case "26": {
      const r: Formel[] = [{ navn: "R₁ = R₂ = V", formel: "F", innsatt: fF(P), verdi: P, enhet: E.kraft }];
      const a = inn.a;
      if (a !== null && a !== undefined && a >= 0) r.push({ navn: "Mmaks (mellom lastene)", formel: "Fa", innsatt: `${fF(P)} · ${fmt(a, mm ? 0 : 2)}`, verdi: P * a, enhet: E.moment });
      return r;
    }
    case "32":
    case "33":
      return [{ navn: "R = V", formel: "F", innsatt: fF(P), verdi: P, enhet: E.kraft }];
    default:
      return [];
  }
}

/** Forutsetninger som vises sammen med resultatet (skjerm og PDF). */
export function statikkForutsetninger(sperre: boolean): string[] {
  return [
    "Statisk modell og formler etter Byggforsk 421.051. Lasten virker vertikalt nedover.",
    "Egenvekten av bjelken er bare med hvis den er tatt med i lasten.",
    ...(sperre ? ["Sperre: horisontal spennvidde og laster per horisontalprojeksjon. Komponenter normalt på og langs sperren er ikke beregnet."] : []),
    "Nedbøyning er ikke beregnet (krever E og I).",
    "Ikke kapasitetskontroll: bjelken er ikke dimensjonert eller godkjent.",
  ];
}

/* ─── Lastoverføring: areallast → linjelast ───────────────── */

/**
 * Jevnt fordelt linjelast på bjelken fra en areallast og bjelkens lastbredde (tributære bredde):
 *   q [kN/m] = areallast [kN/m²] · lastbredde [m]
 * Eksempel i Konstruksjonsboka s. 28: sperrer c/c 2,0 m → q = 4,94 kN/m² · 2,0 m = 9,87 kN/m.
 */
export function tilLinjelast(areallast: number | null, lastbredde: number | null): Utfall<number> {
  if (areallast === null) return { status: "mangler-inndata", meldinger: ["Areallasten mangler."] };
  if (lastbredde === null) return { status: "mangler-inndata", meldinger: ["Lastbredde mangler."] };
  if (lastbredde <= 0) return { status: "ugyldig", meldinger: ["Lastbredden må være større enn 0."] };
  if (areallast < 0) return { status: "ugyldig", meldinger: ["Areallasten kan ikke være negativ."] };
  return { status: "beregnet", verdi: areallast * lastbredde, meldinger: [] };
}

/**
 * Som tilLinjelast, men med lastbredde i mm og resultat i N/mm:
 *   q [N/mm] = areallast [kN/m²] · lastbredde [mm] / 1000   (1 kN/m² = 0,001 N/mm², og kN/m = N/mm)
 */
export function tilLinjelastNmm(areallast: number | null, lastbreddeMm: number | null): Utfall<number> {
  const r = tilLinjelast(areallast, lastbreddeMm);
  return r.status === "beregnet" ? { ...r, verdi: (r.verdi as number) / 1000 } : r;
}

/** Tall med enhet: mm, N og Nmm uten desimaler, øvrige (N/mm, kN, kNm, m) med to. */
export function medEnhet(v: number, enhet: string): string {
  return `${fmt(v, ["mm", "N", "Nmm"].includes(enhet) ? 0 : 2)} ${enhet}`;
}

/** Moment i Nmm med kNm i parentes: «83 462 803 Nmm (= 83,46 kNm)». */
export function momentTekst(nmm: number): string {
  return `${fmt(nmm, 0)} Nmm (= ${fmt(nmm / 1e6, 2)} kNm)`;
}
