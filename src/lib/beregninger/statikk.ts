/**
 * Statikk for bjelker — opplagerreaksjoner, skjærkraft og bøyemoment (uavhengig av brukergrensesnittet).
 *
 * Grunnlag: SINTEF Byggforsk, Byggdetaljer 421.051 «Statikkformler for bjelker» (sept. 2019, v. 4.1).
 * Bare tilfeller der kilden gir reaksjoner, V(x) og M(x) er lagt inn:
 *   21 Fritt opplagt, jevnt fordelt last          22 Fritt opplagt, jevnt fordelt last på deler av bjelken
 *   25 Fritt opplagt, vilkårlig plassert punktlast (24 sentrisk: a = ℓ/2)
 *   27 Fritt opplagt, to punktlaster (26 like og symmetriske: F₁ = F₂, a = b)
 *   31 Utkraget, jevnt fordelt last                33 Utkraget, vilkårlig plassert punktlast (32 ytterst: a = 0)
 *
 * Enheter: lengde m, linjelast kN/m, punktlast og reaksjon kN, skjærkraft kN, moment kNm.
 * Fortegn: x måles fra venstre ende. V(x) = sum av krefter til venstre for snittet (opp positiv).
 * M(x) positivt gir strekk i underkant. For utkraget bjelke er venstre ende fri og høyre ende innspent,
 * som i 421.051 fig. 31–33; momentet blir da negativt (strekk i overkant).
 * Lasten virker nedover. Nedbøyning (krever E og I) er ikke med.
 */
import { fmt, type Utfall } from "./snolast.ts";

export const KILDE_421051 = "SINTEF Byggforsk, Byggdetaljer 421.051 Statikkformler for bjelker (2019, versjon 4.1)";

export type Modell = "fritt" | "utkraget";
export type TilfelleId = "21" | "22" | "25" | "27" | "31" | "33";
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
  { id: "25", modell: "fritt", navn: "Én punktlast", last: "punkt", felt: ["l", "F", "a"], figur: "fig. 24–25" },
  { id: "27", modell: "fritt", navn: "To punktlaster", last: "punkt", felt: ["l", "F1", "F2", "a", "b"], figur: "fig. 26–27" },
  { id: "31", modell: "utkraget", navn: "Jevnt fordelt last", last: "jevn", felt: ["l", "q"], figur: "fig. 31" },
  { id: "33", modell: "utkraget", navn: "Én punktlast", last: "punkt", felt: ["l", "F", "a"], figur: "fig. 32–33" },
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
}

/** Hva a og b betyr i hvert tilfelle (som i figurene i 421.051). */
export const FELT_TEKST: Record<TilfelleId, Partial<Record<Felt, string>>> = {
  "21": {},
  "22": { a: "Avstand fra venstre opplager til lasten", b: "Lengde av lasten" },
  "25": { a: "Avstand fra venstre opplager til F" },
  "27": { a: "Avstand fra venstre opplager til F₁", b: "Avstand fra høyre opplager til F₂" },
  "31": {},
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
  enhet: "kN" | "kNm" | "m";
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
}

const t = (v: number) => fmt(v, 2);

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
      F("R₁ = R₂ = V", "qℓ / 2", `${t(q)} · ${t(l)} / 2`, R, "kN");
      Mmaks = { verdi: (q * l * l) / 8, x: l / 2 };
      F("Mmaks (på midten)", "qℓ² / 8", `${t(q)} · ${t(l)}² / 8`, Mmaks.verdi, "kNm");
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
      F("c = ℓ − a − b", "ℓ − a − b", `${t(l)} − ${t(a)} − ${t(b)}`, c, "m");
      F("R₁ = V₁", "qb(2c + b) / (2ℓ)", `${t(q)} · ${t(b)} · (2 · ${t(c)} + ${t(b)}) / (2 · ${t(l)})`, R1, "kN");
      F("R₂ = V₂", "qb(2a + b) / (2ℓ)", `${t(q)} · ${t(b)} · (2 · ${t(a)} + ${t(b)}) / (2 · ${t(l)})`, R2, "kN");
      if (q > 0) {
        const xm = a + R1 / q;
        Mmaks = { verdi: R1 * (a + R1 / (2 * q)), x: xm };
        F("x for Mmaks", "a + R₁ / q", `${t(a)} + ${t(R1)} / ${t(q)}`, xm, "m");
        F("Mmaks", "R₁(a + R₁ / (2q))", `${t(R1)} · (${t(a)} + ${t(R1)} / (2 · ${t(q)}))`, Mmaks.verdi, "kNm");
      }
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
      F("b = ℓ − a", "ℓ − a", `${t(l)} − ${t(a)}`, b, "m");
      F("R₁ = V₁", "Fb / ℓ", `${t(P)} · ${t(b)} / ${t(l)}`, R1, "kN");
      F("R₂ = V₂", "Fa / ℓ", `${t(P)} · ${t(a)} / ${t(l)}`, R2, "kN");
      Mmaks = { verdi: (P * a * b) / l, x: a };
      F("Mmaks (under punktlast)", "Fab / ℓ", `${t(P)} · ${t(a)} · ${t(b)} / ${t(l)}`, Mmaks.verdi, "kNm");
      if (Math.abs(a - l / 2) < 1e-9) merknader.push("Sentrisk punktlast (fig. 24): R = F/2, Mmaks = Fℓ/4.");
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
      F("R₁ = V₁", "[F₁(ℓ − a) + F₂b] / ℓ", `[${t(F1)} · (${t(l)} − ${t(a)}) + ${t(F2)} · ${t(b)}] / ${t(l)}`, R1, "kN");
      F("R₂ = V₂", "[F₁a + F₂(ℓ − b)] / ℓ", `[${t(F1)} · ${t(a)} + ${t(F2)} · (${t(l)} − ${t(b)})] / ${t(l)}`, R2, "kN");
      const M1 = R1 * a, M2 = R2 * b;
      F("M₁ (under F₁)", "R₁a", `${t(R1)} · ${t(a)}`, M1, "kNm");
      F("M₂ (under F₂)", "R₂b", `${t(R2)} · ${t(b)}`, M2, "kNm");
      Mmaks = M1 >= M2 ? { verdi: M1, x: a } : { verdi: M2, x: x2 };
      if (Math.abs(F1 - F2) < 1e-9 && Math.abs(a - b) < 1e-9) merknader.push("To like, symmetriske punktlaster (fig. 26): R = F, Mmaks = Fa.");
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
      F("R = V", "qℓ", `${t(q)} · ${t(l)}`, R, "kN");
      Mmaks = { verdi: -Mi, x: l };
      F("Mmaks (ved innspent ende)", "qℓ² / 2", `${t(q)} · ${t(l)}² / 2`, Mi, "kNm");
      merknader.push("Utkraget bjelke: momentet gir strekk i overkant (negativt fortegn).");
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
      F("b = ℓ − a", "ℓ − a", `${t(l)} − ${t(a)}`, b, "m");
      F("R = V", "F", t(P), P, "kN");
      Mmaks = { verdi: -P * b, x: l };
      F("Mmaks (ved innspent ende)", "Fb", `${t(P)} · ${t(b)}`, P * b, "kNm");
      if (a === 0) merknader.push("Punktlast ytterst (fig. 32): Mmaks = Fℓ.");
      merknader.push("Utkraget bjelke: momentet gir strekk i overkant (negativt fortegn).");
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
      kilde: `${KILDE_421051}, ${tilfelle.figur}`,
    },
  };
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
