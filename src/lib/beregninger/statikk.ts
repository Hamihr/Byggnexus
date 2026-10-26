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
 *   51 Fritt opplagt med utkragning, jevnt fordelt last   52 Fritt opplagt med utkragning, jevn last på utkragningen
 *   71–74 Kontinuerlig bjelke med to like spenn (jevn last, jevn last i ett felt, vilkårlig punktlast, punktlast midt i hvert spenn)
 *   81–82 Kontinuerlig bjelke med to ulike spenn (jevn last, punktlast midt i hvert spenn)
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

export type Modell = "fritt" | "utkragning" | "utkraget" | "kontinuerlig";

export type Enheter = "kN-m" | "N-mm";
export const ENHETER: Record<Enheter, { lengde: string; kraft: string; moment: string; linjelast: string }> = {
  "kN-m": { lengde: "m", kraft: "kN", moment: "kNm", linjelast: "kN/m" },
  "N-mm": { lengde: "mm", kraft: "N", moment: "Nmm", linjelast: "N/mm" },
};
export type TilfelleId = "21" | "22" | "24" | "25" | "26" | "27" | "31" | "32" | "33" | "51" | "52" | "71" | "72" | "73" | "74" | "81" | "82";
export type Felt = "l" | "l2" | "q" | "a" | "b" | "F" | "F1" | "F2";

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
  /** Navn på inndata der de avviker fra standard (f.eks. ℓ₁ for kontinuerlig bjelke med ulike spenn) */
  etiketter?: Partial<Record<Felt, string>>;
}

export const MODELLER: { id: Modell; navn: string; opplager: string; kapittel: string }[] = [
  { id: "fritt", navn: "Fritt opplagt", opplager: "Ledd i den ene enden, rulle i den andre.", kapittel: "kap. 2" },
  { id: "utkragning", navn: "Med utkragning", opplager: "To opplager. Bjelken stikker ut forbi det ene.", kapittel: "kap. 5" },
  { id: "utkraget", navn: "Konsoll (utkraget)", opplager: "Innspent i én ende, fri i den andre.", kapittel: "kap. 3" },
  { id: "kontinuerlig", navn: "Kontinuerlig, to spenn", opplager: "Tre opplager. Bjelken går ubrutt over midtopplageret.", kapittel: "kap. 7–8" },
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
  { id: "51", modell: "utkragning", navn: "Jevnt fordelt last", last: "jevn", felt: ["l", "a", "q"], figur: "fig. 51", etiketter: { a: "Utkragning a" } },
  { id: "52", modell: "utkragning", navn: "Jevnt fordelt last på utkragningen", last: "jevn", felt: ["l", "a", "q"], figur: "fig. 52", etiketter: { a: "Utkragning a" } },
  { id: "71", modell: "kontinuerlig", navn: "Jevnt fordelt last, to like spenn", last: "jevn", felt: ["l", "q"], figur: "fig. 71", etiketter: { l: "Spennvidde per felt ℓ" } },
  { id: "72", modell: "kontinuerlig", navn: "Jevnt fordelt last i ett felt, to like spenn", last: "jevn", felt: ["l", "q"], figur: "fig. 72", etiketter: { l: "Spennvidde per felt ℓ" } },
  { id: "73", modell: "kontinuerlig", navn: "Vilkårlig plassert punktlast, to like spenn", last: "punkt", felt: ["l", "F", "a"], figur: "fig. 73", etiketter: { l: "Spennvidde per felt ℓ" } },
  { id: "74", modell: "kontinuerlig", navn: "Punktlast midt i hvert spenn, to like spenn", last: "punkt", felt: ["l", "F"], figur: "fig. 74", etiketter: { l: "Spennvidde per felt ℓ" } },
  { id: "81", modell: "kontinuerlig", navn: "Jevnt fordelt last, to ulike spenn", last: "jevn", felt: ["l", "l2", "q"], figur: "fig. 81", etiketter: { l: "Spennvidde ℓ₁" } },
  { id: "82", modell: "kontinuerlig", navn: "Punktlast midt i hvert spenn, to ulike spenn", last: "punkt", felt: ["l", "l2", "F1", "F2"], figur: "fig. 82", etiketter: { l: "Spennvidde ℓ₁" } },
];

export const finnTilfelle = (id: TilfelleId) => TILFELLER.find((t) => t.id === id)!;

export interface StatikkInndata {
  tilfelle: TilfelleId;
  /** Spennvidde ℓ, m */
  l: number | null;
  /** Jevnt fordelt last, kN/m */
  q?: number | null;
  /** Spennvidde ℓ₂ (kontinuerlig bjelke med ulike spenn) */
  l2?: number | null;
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
  "51": { a: "Lengden bjelken stikker ut forbi høyre opplager", l: "Avstand mellom opplagerne" },
  "52": { a: "Lengden bjelken stikker ut forbi høyre opplager. Lasten virker bare her.", l: "Avstand mellom opplagerne" },
  "71": { l: "Hvert av de to feltene er ℓ langt" },
  "72": { l: "Hvert av de to feltene er ℓ langt. Lasten virker i venstre felt." },
  "73": { l: "Hvert av de to feltene er ℓ langt", a: "Avstand fra venstre opplager til F (lasten står i venstre felt)" },
  "74": { l: "Hvert av de to feltene er ℓ langt. F står midt i hvert felt." },
  "81": { l: "Venstre felt", l2: "Høyre felt" },
  "82": { l: "Venstre felt. F₁ står midt i dette feltet.", l2: "Høyre felt. F₂ står midt i dette feltet." },
};

/** Navn på et inndatafelt i et tilfelle (f.eks. «Spennvidde ℓ₁»). */
export function feltnavn(t: Tilfelle, f: Felt): string {
  const std: Record<Felt, string> = { l: "Spennvidde ℓ", l2: "Spennvidde ℓ₂", q: "Last q", a: "Avstand a", b: "Avstand b", F: "Punktlast F", F1: "Punktlast F₁", F2: "Punktlast F₂" };
  return t.etiketter?.[f] ?? std[f];
}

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

/** Bjelkens lengde og opplagernes plassering, kjent før beregningen (brukes av skissen). */
export interface Geometri {
  /** Total bjelkelengde (x fra venstre ende) */
  L: number;
  opplagere: { navn: string; x: number; type: Opplager["type"] }[];
  /** Mål som tegnes: fra–til og tekst */
  maal: { x0: number; x1: number; navn: string }[];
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
  /** Største moment i tallverdi (med fortegn) */
  Mmaks: { verdi: number; x: number };
  /** Største positive moment (strekk i underkant), null hvis ingen */
  Mfelt: { verdi: number; x: number } | null;
  /** Største negative moment (strekk i overkant, over støtte/innspenning), null hvis ingen */
  Mstotte: { verdi: number; x: number } | null;
  geometri: Geometri;
  /** Eksakt V og M i snitt x (høyre side av et sprang i V). Samme funksjoner som diagrampunktene. */
  snitt: (x: number) => { V: number; M: number };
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
    if (s.x1 - s.x0 <= 1e-12 * l) continue;
    const n = Math.max(2, Math.ceil(((s.x1 - s.x0) / l) * 60));
    const xs = Array.from({ length: n + 1 }, (_, i) => s.x0 + ((s.x1 - s.x0) * i) / n);
    // V er lineær innenfor et segment: der V skifter fortegn har M toppunkt, og punktet tas med eksakt
    const V0 = s.V(s.x0), V1 = s.V(s.x1);
    if (V0 * V1 < 0) xs.push(s.x0 + ((s.x1 - s.x0) * V0) / (V0 - V1));
    xs.sort((a, b) => a - b);
    for (const x of xs) punkter.push({ x, V: s.V(x), M: s.M(x) });
  }
  return punkter;
}

/** Punktkraft på bjelken: P positiv oppover (reaksjon), negativ nedover (punktlast). */
interface Kraft { x: number; P: number }
/** Jevnt fordelt last q (nedover) fra x0 til x1. */
interface Fordelt { x0: number; x1: number; q: number }

/**
 * V(x) og M(x) av likevekt for den delen av bjelken som ligger til venstre for snittet,
 * når alle reaksjonene er kjent (fra formlene i 421.051):
 *   V(x) = Σ P (til venstre) − Σ q · belastet lengde,   M(x) = Σ P · (x − xP) − Σ q · d · (x − tyngdepunkt).
 * Brukes for kap. 5, 7 og 8; testene kontrollerer at resultatet stemmer med bokas Mx, Mfelt og M₂.
 */
function likevektSegmenter(L: number, krefter: Kraft[], fordelt: Fordelt[]): Segment[] {
  const eps = L * 1e-9;
  const brudd = [0, L, ...krefter.map((k) => k.x), ...fordelt.flatMap((f) => [f.x0, f.x1])]
    .filter((x) => x >= -eps && x <= L + eps)
    .sort((a, b) => a - b)
    .filter((x, i, arr) => i === 0 || x - arr[i - 1] > eps);
  const belastet = (f: Fordelt, x: number) => Math.min(Math.max(x - f.x0, 0), f.x1 - f.x0);
  const segmenter: Segment[] = [];
  for (let i = 0; i < brudd.length - 1; i++) {
    const s0 = brudd[i];
    // Krefter i starten av segmentet regnes til venstre for snittet (sprang i V skjer der)
    const venstre = krefter.filter((k) => k.x <= s0 + eps);
    segmenter.push({
      x0: s0, x1: brudd[i + 1],
      V: (x) => venstre.reduce((s, k) => s + k.P, 0) - fordelt.reduce((s, f) => s + f.q * belastet(f, x), 0),
      M: (x) => venstre.reduce((s, k) => s + k.P * (x - k.x), 0)
        - fordelt.reduce((s, f) => { const d = belastet(f, x); return s + f.q * d * (x - f.x0 - d / 2); }, 0),
    });
  }
  return segmenter;
}

/** Største positive eller negative moment blant punktene. */
function ekstremM(punkter: Snittpunkt[], fortegn: 1 | -1): { verdi: number; x: number } | null {
  const grense = 1e-9 * Math.max(1e-12, ...punkter.map((p) => Math.abs(p.M)));
  let best: Snittpunkt | null = null;
  for (const p of punkter) if (fortegn * p.M > grense && (!best || fortegn * p.M > fortegn * best.M + 1e-12)) best = p;
  return best ? { verdi: best.M, x: best.x } : null;
}

/**
 * Bjelkelengde, opplagere og mål for et tilfelle. Null hvis nødvendige lengder mangler.
 * x måles fra venstre ende; for utkraget bjelke er venstre ende fri (som i fig. 31–33).
 */
export function geometri(inn: Pick<StatikkInndata, "tilfelle" | "l" | "l2" | "a">): Geometri | null {
  const t = finnTilfelle(inn.tilfelle);
  const l = inn.l;
  if (l === null || l === undefined || l <= 0) return null;
  switch (t.modell) {
    case "fritt":
      return { L: l, opplagere: [{ navn: "R₁", x: 0, type: "ledd" }, { navn: "R₂", x: l, type: "rulle" }], maal: [{ x0: 0, x1: l, navn: "ℓ" }] };
    case "utkraget":
      return { L: l, opplagere: [{ navn: "R", x: l, type: "innspent" }], maal: [{ x0: 0, x1: l, navn: "ℓ" }] };
    case "utkragning": {
      const a = inn.a;
      if (a === null || a === undefined || a <= 0) return null;
      return { L: l + a, opplagere: [{ navn: "R₁", x: 0, type: "ledd" }, { navn: "R₂", x: l, type: "rulle" }], maal: [{ x0: 0, x1: l, navn: "ℓ" }, { x0: l, x1: l + a, navn: "a" }] };
    }
    case "kontinuerlig": {
      const ulike = t.felt.includes("l2");
      const l2 = ulike ? inn.l2 : l;
      if (l2 === null || l2 === undefined || l2 <= 0) return null;
      return {
        L: l + l2,
        opplagere: [{ navn: "R₁", x: 0, type: "ledd" }, { navn: "R₂", x: l, type: "rulle" }, { navn: "R₃", x: l + l2, type: "rulle" }],
        maal: [{ x0: 0, x1: l, navn: ulike ? "ℓ₁" : "ℓ" }, { x0: l, x1: l + l2, navn: ulike ? "ℓ₂" : "ℓ" }],
      };
    }
  }
}

const absMaks = (punkter: Snittpunkt[], k: "V" | "M") =>
  punkter.reduce((m, p) => (Math.abs(p[k]) > Math.abs(m.verdi) + 1e-12 ? { verdi: p[k], x: p.x } : m), { verdi: 0, x: 0 });

const feil = (status: "mangler-inndata" | "ugyldig", m: string[]): Utfall<Statikkresultat> => ({ status, meldinger: m });

/** Beregner reaksjoner, V(x) og M(x) for et støttet tilfelle i 421.051. */
export function beregnStatikk(inn: StatikkInndata): Utfall<Statikkresultat> {
  const tilfelle = finnTilfelle(inn.tilfelle);
  const navn = Object.fromEntries((["l", "l2", "q", "a", "b", "F", "F1", "F2"] as Felt[]).map((f) => [f, feltnavn(tilfelle, f)])) as Record<Felt, string>;
  const mangler = tilfelle.felt.filter((f) => inn[f] === null || inn[f] === undefined).map((f) => `${navn[f]} mangler.`);
  if (mangler.length) return feil("mangler-inndata", mangler);
  const l = inn.l as number;
  const v = (f: Felt) => inn[f] as number;
  const ugyldig: string[] = [];
  if (l <= 0) ugyldig.push(`${navn.l} må være større enn 0.`);
  if (tilfelle.felt.includes("l2") && v("l2") <= 0) ugyldig.push(`${navn.l2} må være større enn 0.`);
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
  const geo = geometri(inn);
  /** Reaksjon som virker nedover: forklaring til brukeren */
  const nedover = (n: string) => merknader.push(`${n} virker nedover (negativ): bjelken løfter seg ved dette opplageret og må holdes ned/forankres.`);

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
    case "51": {
      // Fig. 51: R₁ = q(ℓ² − a²)/(2ℓ), R₂ = q(ℓ + a)²/(2ℓ), V₂ = q(ℓ² + a²)/(2ℓ), V₃ = qa,
      // Mfelt = q(ℓ + a)²(ℓ − a)²/(8ℓ²) ved x = ℓ/2 · (1 − a²/ℓ²), M₂ = qa²/2 (ved R₂, strekk i overkant)
      const q = v("q"), a = v("a");
      if (a <= 0) return feil("ugyldig", [`${navn.a} må være større enn 0 (uten utkragning: velg fritt opplagt bjelke).`]);
      const R1 = (q * (l * l - a * a)) / (2 * l), R2 = (q * (l + a) ** 2) / (2 * l);
      opplagere = [{ navn: "R₁", x: 0, R: R1, type: "ledd" }, { navn: "R₂", x: l, R: R2, type: "rulle" }];
      segmenter = likevektSegmenter(l + a, [{ x: 0, P: R1 }, { x: l, P: R2 }], [{ x0: 0, x1: l + a, q }]);
      sumLast = q * (l + a);
      F("R₁ = V₁", "q(ℓ² − a²) / (2ℓ)", `${fq(q)} · (${fl(l)}² − ${fl(a)}²) / (2 · ${fl(l)})`, R1, E.kraft);
      F("R₂ = V₂ + V₃", "q(ℓ + a)² / (2ℓ)", `${fq(q)} · (${fl(l)} + ${fl(a)})² / (2 · ${fl(l)})`, R2, E.kraft);
      F("V₂", "q(ℓ² + a²) / (2ℓ)", `${fq(q)} · (${fl(l)}² + ${fl(a)}²) / (2 · ${fl(l)})`, (q * (l * l + a * a)) / (2 * l), E.kraft);
      F("V₃", "qa", `${fq(q)} · ${fl(a)}`, q * a, E.kraft);
      if (a < l) {
        const xm = (l / 2) * (1 - (a * a) / (l * l));
        F("x for Mfelt", "ℓ/2 · (1 − a²/ℓ²)", `${fl(l)} / 2 · (1 − ${fl(a)}² / ${fl(l)}²)`, xm, E.lengde);
        F("Mfelt", "q(ℓ + a)²(ℓ − a)² / (8ℓ²)", `${fq(q)} · (${fl(l)} + ${fl(a)})² · (${fl(l)} − ${fl(a)})² / (8 · ${fl(l)}²)`, (q * (l + a) ** 2 * (l - a) ** 2) / (8 * l * l), E.moment);
      }
      F("M₂ (ved R₂, strekk i overkant)", "qa² / 2", `${fq(q)} · ${fl(a)}² / 2`, (q * a * a) / 2, E.moment);
      if (R1 < 0) nedover("R₁");
      break;
    }
    case "52": {
      // Fig. 52: R₁ = qa²/(2ℓ) (virker nedover), R₂ = qa(2ℓ + a)/(2ℓ), V₂ = qa, Mmaks = qa²/2 ved R₂
      const q = v("q"), a = v("a");
      if (a <= 0) return feil("ugyldig", [`${navn.a} må være større enn 0.`]);
      const R1 = -(q * a * a) / (2 * l), R2 = (q * a * (2 * l + a)) / (2 * l);
      opplagere = [{ navn: "R₁", x: 0, R: R1, type: "ledd" }, { navn: "R₂", x: l, R: R2, type: "rulle" }];
      segmenter = likevektSegmenter(l + a, [{ x: 0, P: R1 }, { x: l, P: R2 }], [{ x0: l, x1: l + a, q }]);
      sumLast = q * a;
      F("R₁ = V₁ (nedover)", "qa² / (2ℓ)", `${fq(q)} · ${fl(a)}² / (2 · ${fl(l)})`, R1, E.kraft);
      F("R₂ = V₁ + V₂", "qa(2ℓ + a) / (2ℓ)", `${fq(q)} · ${fl(a)} · (2 · ${fl(l)} + ${fl(a)}) / (2 · ${fl(l)})`, R2, E.kraft);
      F("V₂", "qa", `${fq(q)} · ${fl(a)}`, q * a, E.kraft);
      F("Mmaks (ved R₂, strekk i overkant)", "qa² / 2", `${fq(q)} · ${fl(a)}² / 2`, (q * a * a) / 2, E.moment);
      if (q > 0) nedover("R₁");
      break;
    }
    case "71": {
      // Fig. 71: R₁ = R₃ = 3qℓ/8, R₂ = 10qℓ/8, V₂ = 5qℓ/8, M₂ = qℓ²/8, Mfelt = 9qℓ²/128 ved x = 3ℓ/8
      const q = v("q");
      const R1 = (3 * q * l) / 8, R2 = (10 * q * l) / 8;
      opplagere = [{ navn: "R₁", x: 0, R: R1, type: "ledd" }, { navn: "R₂", x: l, R: R2, type: "rulle" }, { navn: "R₃", x: 2 * l, R: R1, type: "rulle" }];
      segmenter = likevektSegmenter(2 * l, [{ x: 0, P: R1 }, { x: l, P: R2 }, { x: 2 * l, P: R1 }], [{ x0: 0, x1: 2 * l, q }]);
      sumLast = 2 * q * l;
      F("R₁ = R₃ = V₁ = V₃", "3qℓ / 8", `3 · ${fq(q)} · ${fl(l)} / 8`, R1, E.kraft);
      F("R₂ = 2V₂", "10qℓ / 8", `10 · ${fq(q)} · ${fl(l)} / 8`, R2, E.kraft);
      F("V₂ = Vmaks", "5qℓ / 8", `5 · ${fq(q)} · ${fl(l)} / 8`, (5 * q * l) / 8, E.kraft);
      F("M₂ (over midtopplager, strekk i overkant)", "qℓ² / 8", `${fq(q)} · ${fl(l)}² / 8`, (q * l * l) / 8, E.moment);
      F("Mfelt (ved x = 3ℓ/8)", "9qℓ² / 128", `9 · ${fq(q)} · ${fl(l)}² / 128`, (9 * q * l * l) / 128, E.moment);
      break;
    }
    case "72": {
      // Fig. 72: last i venstre felt. R₁ = 7qℓ/16, R₂ = 5qℓ/8, R₃ = qℓ/16 (nedover), V₂ = 9qℓ/16,
      // Mfelt = 49qℓ²/512 ved x = 7ℓ/16, M₂ = qℓ²/16
      const q = v("q");
      const R1 = (7 * q * l) / 16, R2 = (5 * q * l) / 8, R3 = -(q * l) / 16;
      opplagere = [{ navn: "R₁", x: 0, R: R1, type: "ledd" }, { navn: "R₂", x: l, R: R2, type: "rulle" }, { navn: "R₃", x: 2 * l, R: R3, type: "rulle" }];
      segmenter = likevektSegmenter(2 * l, [{ x: 0, P: R1 }, { x: l, P: R2 }, { x: 2 * l, P: R3 }], [{ x0: 0, x1: l, q }]);
      sumLast = q * l;
      F("R₁ = V₁", "7qℓ / 16", `7 · ${fq(q)} · ${fl(l)} / 16`, R1, E.kraft);
      F("V₂", "9qℓ / 16", `9 · ${fq(q)} · ${fl(l)} / 16`, (9 * q * l) / 16, E.kraft);
      F("R₂ = V₂ + V₃", "5qℓ / 8", `5 · ${fq(q)} · ${fl(l)} / 8`, R2, E.kraft);
      F("R₃ = V₃ (nedover)", "qℓ / 16", `${fq(q)} · ${fl(l)} / 16`, R3, E.kraft);
      F("Mfelt = Mmaks (ved x = 7ℓ/16)", "49qℓ² / 512", `49 · ${fq(q)} · ${fl(l)}² / 512`, (49 * q * l * l) / 512, E.moment);
      F("M₂ (over midtopplager, strekk i overkant)", "qℓ² / 16", `${fq(q)} · ${fl(l)}² / 16`, (q * l * l) / 16, E.moment);
      if (q > 0) nedover("R₃");
      break;
    }
    case "73": {
      // Fig. 73: F i venstre felt, a fra R₁, b = ℓ − a. R₁ = Fb(4ℓ² − a(ℓ + a))/(4ℓ³), R₂ = Fa(2ℓ² + b(ℓ + a))/(2ℓ³),
      // R₃ = Fab(ℓ + a)/(4ℓ³) (nedover), Mfelt = R₁a, M₂ = Fab(ℓ + a)/(4ℓ²)
      const P = v("F"), a = v("a");
      const b = l - a;
      if (b < -1e-9 * l) return feil("ugyldig", ["Punktlasten må stå i venstre felt: a kan ikke være større enn ℓ."]);
      const R1 = (P * b * (4 * l * l - a * (l + a))) / (4 * l ** 3);
      const R2 = (P * a * (2 * l * l + b * (l + a))) / (2 * l ** 3);
      const R3 = -(P * a * b * (l + a)) / (4 * l ** 3);
      opplagere = [{ navn: "R₁", x: 0, R: R1, type: "ledd" }, { navn: "R₂", x: l, R: R2, type: "rulle" }, { navn: "R₃", x: 2 * l, R: R3, type: "rulle" }];
      segmenter = likevektSegmenter(2 * l, [{ x: 0, P: R1 }, { x: a, P: -P }, { x: l, P: R2 }, { x: 2 * l, P: R3 }], []);
      sumLast = P;
      F("b = ℓ − a", "ℓ − a", `${fl(l)} − ${fl(a)}`, b, E.lengde);
      F("R₁ = V₁", "Fb(4ℓ² − a(ℓ + a)) / (4ℓ³)", `${fF(P)} · ${fl(b)} · (4 · ${fl(l)}² − ${fl(a)} · (${fl(l)} + ${fl(a)})) / (4 · ${fl(l)}³)`, R1, E.kraft);
      F("R₂ = V₂ + V₃", "Fa(2ℓ² + b(ℓ + a)) / (2ℓ³)", `${fF(P)} · ${fl(a)} · (2 · ${fl(l)}² + ${fl(b)} · (${fl(l)} + ${fl(a)})) / (2 · ${fl(l)}³)`, R2, E.kraft);
      F("R₃ = V₃ (nedover)", "Fab(ℓ + a) / (4ℓ³)", `${fF(P)} · ${fl(a)} · ${fl(b)} · (${fl(l)} + ${fl(a)}) / (4 · ${fl(l)}³)`, R3, E.kraft);
      F("Mfelt = Mmaks (under F)", "Fab(4ℓ² − a(ℓ + a)) / (4ℓ³)", `${fF(P)} · ${fl(a)} · ${fl(b)} · (4 · ${fl(l)}² − ${fl(a)} · (${fl(l)} + ${fl(a)})) / (4 · ${fl(l)}³)`, R1 * a, E.moment);
      F("M₂ (over midtopplager, strekk i overkant)", "Fab(ℓ + a) / (4ℓ²)", `${fF(P)} · ${fl(a)} · ${fl(b)} · (${fl(l)} + ${fl(a)}) / (4 · ${fl(l)}²)`, (P * a * b * (l + a)) / (4 * l * l), E.moment);
      if (R3 < 0) nedover("R₃");
      break;
    }
    case "74": {
      // Fig. 74: F midt i hvert felt. R₁ = R₃ = 5F/16, R₂ = 11F/8, V₂ = 11F/16, M₂ = 3Fℓ/16, Mfelt = 5Fℓ/32
      const P = v("F");
      const R1 = (5 * P) / 16, R2 = (11 * P) / 8;
      opplagere = [{ navn: "R₁", x: 0, R: R1, type: "ledd" }, { navn: "R₂", x: l, R: R2, type: "rulle" }, { navn: "R₃", x: 2 * l, R: R1, type: "rulle" }];
      segmenter = likevektSegmenter(2 * l, [{ x: 0, P: R1 }, { x: l / 2, P: -P }, { x: l, P: R2 }, { x: 1.5 * l, P: -P }, { x: 2 * l, P: R1 }], []);
      sumLast = 2 * P;
      F("R₁ = R₃ = V₁ = V₃", "5F / 16", `5 · ${fF(P)} / 16`, R1, E.kraft);
      F("R₂ = 2V₂", "11F / 8", `11 · ${fF(P)} / 8`, R2, E.kraft);
      F("V₂ = F − R₁ = Vmaks", "11F / 16", `11 · ${fF(P)} / 16`, (11 * P) / 16, E.kraft);
      F("M₂ (over midtopplager, strekk i overkant)", "3Fℓ / 16", `3 · ${fF(P)} · ${fl(l)} / 16`, (3 * P * l) / 16, E.moment);
      F("Mfelt (under F)", "5Fℓ / 32", `5 · ${fF(P)} · ${fl(l)} / 32`, (5 * P * l) / 32, E.moment);
      break;
    }
    case "81": {
      // Fig. 81: M₂ = q(ℓ₂³ + ℓ₁³)/(8(ℓ₁ + ℓ₂)), R₁ = −M₂/ℓ₁ + qℓ₁/2, R₃ = −M₂/ℓ₂ + qℓ₂/2, R₂ = qℓ₁ + qℓ₂ − R₁ − R₃,
      // Mx1 maks = R₁x₁ − qx₁²/2 ved x₁ = R₁/q (x₂ måles fra høyre ende)
      const q = v("q"), l1 = l, l2 = v("l2");
      const M2 = (q * (l2 ** 3 + l1 ** 3)) / (8 * (l1 + l2));
      const R1 = -M2 / l1 + (q * l1) / 2, R3 = -M2 / l2 + (q * l2) / 2;
      const R2 = q * l1 + q * l2 - R1 - R3;
      opplagere = [{ navn: "R₁", x: 0, R: R1, type: "ledd" }, { navn: "R₂", x: l1, R: R2, type: "rulle" }, { navn: "R₃", x: l1 + l2, R: R3, type: "rulle" }];
      segmenter = likevektSegmenter(l1 + l2, [{ x: 0, P: R1 }, { x: l1, P: R2 }, { x: l1 + l2, P: R3 }], [{ x0: 0, x1: l1 + l2, q }]);
      sumLast = q * (l1 + l2);
      F("M₂ (over midtopplager, strekk i overkant)", "q(ℓ₂³ + ℓ₁³) / (8(ℓ₁ + ℓ₂))", `${fq(q)} · (${fl(l2)}³ + ${fl(l1)}³) / (8 · (${fl(l1)} + ${fl(l2)}))`, M2, E.moment);
      F("R₁ = V₁", "−M₂/ℓ₁ + qℓ₁/2", `−${fF(M2)} / ${fl(l1)} + ${fq(q)} · ${fl(l1)} / 2`, R1, E.kraft);
      F("R₃ = V₄", "−M₂/ℓ₂ + qℓ₂/2", `−${fF(M2)} / ${fl(l2)} + ${fq(q)} · ${fl(l2)} / 2`, R3, E.kraft);
      F("R₂", "qℓ₁ + qℓ₂ − R₁ − R₃", `${fq(q)} · ${fl(l1)} + ${fq(q)} · ${fl(l2)} − ${fF(R1)} − ${fF(R3)}`, R2, E.kraft);
      if (q > 0 && R1 > 0) F("Mx1 maks (ved x₁ = R₁/q)", "R₁x₁ − qx₁²/2", `${fF(R1)} · ${fl(R1 / q)} − ${fq(q)} · ${fl(R1 / q)}² / 2`, (R1 * R1) / (2 * q), E.moment);
      if (q > 0 && R3 > 0) F("Mx2 maks (ved x₂ = R₃/q fra høyre ende)", "R₃x₂ − qx₂²/2", `${fF(R3)} · ${fl(R3 / q)} − ${fq(q)} · ${fl(R3 / q)}² / 2`, (R3 * R3) / (2 * q), E.moment);
      if (R1 < 0) nedover("R₁");
      if (R3 < 0) nedover("R₃");
      break;
    }
    case "82": {
      // Fig. 82: F₁ midt i ℓ₁ (a = ℓ₁/2), F₂ midt i ℓ₂ (b = ℓ₂/2). M₂ = 3/16 · (F₁ℓ₁² + F₂ℓ₂²)/(ℓ₁ + ℓ₂),
      // R₁ = −M₂/ℓ₁ + F₁/2, R₃ = −M₂/ℓ₂ + F₂/2, R₂ = F₁ + F₂ − R₁ − R₃, Mfelt,a = R₁a, Mfelt,b = R₃b
      const F1 = v("F1"), F2 = v("F2"), l1 = l, l2 = v("l2");
      const a = l1 / 2, b = l2 / 2;
      const M2 = (3 / 16) * ((F1 * l1 * l1 + F2 * l2 * l2) / (l1 + l2));
      const R1 = -M2 / l1 + F1 / 2, R3 = -M2 / l2 + F2 / 2;
      const R2 = F1 + F2 - R1 - R3;
      opplagere = [{ navn: "R₁", x: 0, R: R1, type: "ledd" }, { navn: "R₂", x: l1, R: R2, type: "rulle" }, { navn: "R₃", x: l1 + l2, R: R3, type: "rulle" }];
      segmenter = likevektSegmenter(l1 + l2, [{ x: 0, P: R1 }, { x: a, P: -F1 }, { x: l1, P: R2 }, { x: l1 + b, P: -F2 }, { x: l1 + l2, P: R3 }], []);
      sumLast = F1 + F2;
      F("M₂ (over midtopplager, strekk i overkant)", "3/16 · (F₁ℓ₁² + F₂ℓ₂²) / (ℓ₁ + ℓ₂)", `3/16 · (${fF(F1)} · ${fl(l1)}² + ${fF(F2)} · ${fl(l2)}²) / (${fl(l1)} + ${fl(l2)})`, M2, E.moment);
      F("R₁ = V₁", "−M₂/ℓ₁ + F₁/2", `−${fF(M2)} / ${fl(l1)} + ${fF(F1)} / 2`, R1, E.kraft);
      F("R₃ = V₄", "−M₂/ℓ₂ + F₂/2", `−${fF(M2)} / ${fl(l2)} + ${fF(F2)} / 2`, R3, E.kraft);
      F("R₂", "F₁ + F₂ − R₁ − R₃", `${fF(F1)} + ${fF(F2)} − ${fF(R1)} − ${fF(R3)}`, R2, E.kraft);
      F("Mfelt,a (under F₁, a = ℓ₁/2)", "R₁a", `${fF(R1)} · ${fl(a)}`, R1 * a, E.moment);
      F("Mfelt,b (under F₂, b = ℓ₂/2)", "R₃b", `${fF(R3)} · ${fl(b)}`, R3 * b, E.moment);
      if (R1 < 0) nedover("R₁");
      if (R3 < 0) nedover("R₃");
      break;
    }
  }

  const G = geo!;
  const punkter = samplePunkter(segmenter, G.L);
  const aktive = segmenter.filter((sg) => sg.x1 - sg.x0 > 1e-12 * G.L);
  const snitt = (x: number) => {
    const sg = aktive.find((sg) => x >= sg.x0 && x < sg.x1) ?? aktive[aktive.length - 1];
    return { V: sg.V(x), M: sg.M(x) };
  };
  const Vmaks = absMaks(punkter, "V");
  return {
    status: "beregnet",
    meldinger: [],
    verdi: {
      tilfelle, l: G.L, opplagere, Vmaks, Mmaks: Mmaks ?? absMaks(punkter, "M"),
      Mfelt: ekstremM(punkter, 1), Mstotte: ekstremM(punkter, -1), geometri: G, snitt, punkter, formler, sumLast, merknader,
      kilde: `${KILDE_421051}, ${tilfelle.figur}`, enheter: E,
    },
  };
}

/**
 * Størrelser som kan regnes uten spennvidden (vises mens ℓ mangler):
 *   fig. 24: R = V = F/2 · fig. 26: R = V = F og Mmaks = Fa · fig. 32 og 33: R = V = F · fig. 74: R₁ = R₃ = 5F/16, R₂ = 11F/8.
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
    case "74":
      return [
        { navn: "R₁ = R₃", formel: "5F / 16", innsatt: `5 · ${fF(P)} / 16`, verdi: (5 * P) / 16, enhet: E.kraft },
        { navn: "R₂", formel: "11F / 8", innsatt: `11 · ${fF(P)} / 8`, verdi: (11 * P) / 8, enhet: E.kraft },
      ];
    default:
      return [];
  }
}

/** Forutsetninger som vises sammen med resultatet (skjerm og PDF). */
export function statikkForutsetninger(sperre: boolean, modell?: Modell): string[] {
  return [
    "Statisk modell og formler etter Byggforsk 421.051. Lasten virker vertikalt nedover.",
    "Egenvekten av bjelken er bare med hvis den er tatt med i lasten.",
    ...(sperre ? ["Sperre: horisontal spennvidde og laster per horisontalprojeksjon. Komponenter normalt på og langs sperren er ikke beregnet."] : []),
    ...(modell === "kontinuerlig" ? [
      "Kontinuerlig bjelke er statisk ubestemt. Formlene forutsetter konstant bøyestivhet EI i begge felt og opplager i samme høyde uten setning (vanlig forutsetning for slike tabeller; ikke uttalt i 421.051).",
      "Variabel last (f.eks. snø) i bare ett felt kan gi større feltmoment enn last i begge felt: fig. 72 gir 49qℓ²/512 ≈ 0,096qℓ², fig. 71 gir 9qℓ²/128 ≈ 0,070qℓ². Kontroller begge.",
    ] : []),
    ...(modell === "utkragning" ? ["Utkragningen kan gi løft ved det andre opplageret (negativ reaksjon). Last bare på utkragningen (fig. 52) gir størst løft."] : []),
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
