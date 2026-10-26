/**
 * Snølast på tak og mark — beregningsmodul (uavhengig av brukergrensesnittet).
 *
 * Versjon 1 er en grunnstruktur. Bare rene geometriske sammenhenger og
 * summering av brukeroppgitte laster med samme enhet er implementert.
 * Alt som krever normative verdier (snølast på mark, formfaktorer,
 * eksponerings- og termisk faktor, lastkombinasjoner) har status
 * «avventer-grunnlag» til fagstoffet er gjennomgått og verifisert.
 *
 * Regler:
 * - Ingen skjulte standardverdier: manglende inndata gir status, aldri et tall.
 * - Laster med ulik fysisk betydning (areallast, linjelast, kraft) summeres aldri.
 * - Karakteristiske og dimensjonerende verdier holdes adskilt.
 */

/* ─── Enheter og lastverdier ─────────────────────────────── */

/** Enheter som brukes i kalkulatoren. */
export type Enhet = "kN/m²" | "kN/m" | "kN" | "kN/m³" | "m" | "mm" | "°";

/** Om en lastverdi er karakteristisk eller dimensjonerende (med lastfaktor). */
export type Lastnivå = "karakteristisk" | "dimensjonerende";

/** En fysisk størrelse med enhet. */
export interface Storrelse<E extends Enhet = Enhet> {
  verdi: number;
  enhet: E;
}

/** Areallast (kN/m²) med angitt lastnivå. */
export interface Areallast extends Storrelse<"kN/m²"> {
  nivå: Lastnivå;
}

/* ─── Beregningsstatus ────────────────────────────────────── */

/**
 * - beregnet: formel er implementert og inndata er gyldige
 * - avventer-grunnlag: beregningsregel/verdier er ikke verifisert ennå
 * - mangler-inndata: nødvendige verdier er ikke fylt ut
 * - ugyldig: inndata er utenfor gyldig område
 */
export type Status = "beregnet" | "avventer-grunnlag" | "mangler-inndata" | "ugyldig";

export interface Utfall<T> {
  status: Status;
  /** Satt bare når status er «beregnet». */
  verdi?: T;
  meldinger: string[];
}

const beregnet = <T>(verdi: T, meldinger: string[] = []): Utfall<T> => ({ status: "beregnet", verdi, meldinger });
const uten = <T>(status: Exclude<Status, "beregnet">, meldinger: string[]): Utfall<T> => ({ status, meldinger });

/** Tolker et skjemafelt. Tom streng eller ugyldig tall gir null (aldri 0). Godtar komma som desimalskille. */
export function lesTall(tekst: string | number | null | undefined): number | null {
  if (typeof tekst === "number") return Number.isFinite(tekst) ? tekst : null;
  if (tekst == null) return null;
  const t = tekst.trim().replace(/\s/g, "").replace(",", ".");
  if (t === "") return null;
  const n = Number(t);
  return Number.isFinite(n) ? n : null;
}

/* ─── Parametre (metadata til skjema og rapport) ──────────── */

export type Parameterstatus = "dokumentert" | "avventer";

export interface Parameter {
  id: string;
  symbol: string;
  navn: string;
  enhet: Enhet | "–";
  hjelp: string;
  kilde?: string;
  status: Parameterstatus;
}

const KILDE_TABELL3 =
  "Byggforsk-anvisning «Snølast på tak. Dimensjonerende laster», tabell 3 (oppgitt «Fra NS 3491-3»). Gyldigheten mot gjeldende NS-EN 1991-1-3 med nasjonalt tillegg er ikke kontrollert.";

/**
 * Kolonnene i tabell 3 (kommunevise grunnlagsverdier). Bare symbol og enhet er
 * hentet fra tabellhodet; definisjoner og bruk venter på metodebeskrivelsen.
 */
export const MARK_PARAMETRE: Parameter[] = [
  { id: "sk0",    symbol: "s_k,0",   navn: "Grunnverdi for snølast på mark", enhet: "kN/m²", status: "avventer", kilde: KILDE_TABELL3,
    hjelp: "Kolonne s_k,0 i tabell 3 for kommunen. Definisjon og bruk avventer metodebeskrivelsen." },
  { id: "Hu",     symbol: "H_u",     navn: "Høyde",                          enhet: "m",     status: "avventer", kilde: KILDE_TABELL3,
    hjelp: "Kolonne H_u i tabell 3. Betydningen av H_u er ikke avklart ennå." },
  { id: "Hg",     symbol: "H_g",     navn: "Høyde",                          enhet: "m",     status: "avventer", kilde: KILDE_TABELL3,
    hjelp: "Kolonne H_g i tabell 3. Definisjon og bruk avventer metodebeskrivelsen." },
  { id: "dsk",    symbol: "Δs_k",    navn: "Tillegg",                        enhet: "kN/m²", status: "avventer", kilde: KILDE_TABELL3,
    hjelp: "Kolonne Δs_k i tabell 3. Hvordan tillegget brukes avventer metodebeskrivelsen." },
  { id: "skmaks", symbol: "s_k,maks", navn: "Øvre grense",                   enhet: "kN/m²", status: "avventer", kilde: KILDE_TABELL3,
    hjelp: "Kolonne s_k,maks i tabell 3 («–» i tabellen betyr ingen verdi oppgitt). Bruk avventer metodebeskrivelsen." },
];

/** Faktorer fra snølast på mark til snølast på tak. Ingen verdier før fagstoffet er gjennomgått. */
export const TAK_PARAMETRE: Parameter[] = [
  { id: "mu", symbol: "μ",   navn: "Formfaktor for snølast",  enhet: "–", status: "avventer", hjelp: "Avhenger av takform og takvinkel. Verdier og regler avventer faglig grunnlag." },
  { id: "Ce", symbol: "C_e", navn: "Eksponeringsfaktor",      enhet: "–", status: "avventer", hjelp: "Avhenger av vindeksponering. Verdier avventer faglig grunnlag." },
  { id: "Ct", symbol: "C_t", navn: "Termisk faktor",          enhet: "–", status: "avventer", hjelp: "Avhenger av varmetap gjennom taket. Verdier avventer faglig grunnlag." },
];

/* ─── A/B: Sted og snølast på mark ───────────────────────── */

export interface MarkInndata {
  /** Byggestedets høyde over havet, m */
  hoh: number | null;
  sk0: number | null;
  Hu: number | null;
  Hg: number | null;
  dsk: number | null;
  /** null = ikke oppgitt i tabellen («–») */
  skmaks: number | null;
}

/** Kontrollerer at oppgitte tabellverdier er fysisk mulige. Endrer ingen verdier. */
export function validerMark(inn: MarkInndata): string[] {
  const feil: string[] = [];
  if (inn.hoh !== null && inn.hoh < 0) feil.push("Høyde over havet kan ikke være negativ.");
  for (const [k, navn] of [["sk0", "s_k,0"], ["dsk", "Δs_k"], ["skmaks", "s_k,maks"]] as const) {
    const v = inn[k];
    if (v !== null && v < 0) feil.push(`${navn} kan ikke være negativ.`);
  }
  for (const [k, navn] of [["Hu", "H_u"], ["Hg", "H_g"]] as const) {
    const v = inn[k];
    if (v !== null && v < 0) feil.push(`${navn} kan ikke være negativ.`);
  }
  return feil;
}

/**
 * Karakteristisk snølast på mark s_k.
 * Metoden for å gå fra tabellverdiene til s_k er ikke dokumentert i materialet
 * som er gjennomgått, så funksjonen returnerer aldri et tall i denne versjonen.
 */
export function snolastPaMark(inn: MarkInndata): Utfall<Areallast> {
  const feil = validerMark(inn);
  if (feil.length) return uten("ugyldig", feil);
  return uten("avventer-grunnlag", [
    "Beregningsregelen for s_k ut fra tabell 3 (bruk av høyde over havet, H_g, Δs_k og s_k,maks) er ikke gjennomgått ennå.",
  ]);
}

/* ─── C: Takgeometri (ren geometri) ──────────────────────── */

export type Takform = "flatt" | "pulttak" | "saltak";

export const TAKFORMER: { id: Takform; navn: string; beskrivelse: string }[] = [
  { id: "flatt",   navn: "Flatt tak", beskrivelse: "Takflate uten fall i beregningen." },
  { id: "pulttak", navn: "Pulttak",   beskrivelse: "Ett takfall over hele bredden b." },
  { id: "saltak",  navn: "Saltak",    beskrivelse: "To like takfall som møtes i mønet midt på bredden." },
];

export interface GeometriInndata {
  form: Takform;
  /** Bredde på tvers av mønet (horisontalt), m */
  bredde: number | null;
  /** Lengde langs mønet, m */
  lengde: number | null;
  /** Høydeforskjell fra takfot til møne/høyeste punkt, m (ikke brukt for flatt tak) */
  hoyde: number | null;
}

export interface Geometri {
  /** Takvinkel α, grader */
  vinkel: number;
  /** Horisontal lengde for ett takfall, m */
  horisontalPerFall: number;
  /** Lengde langs takfallet (fra takfot til møne) for ett takfall, m */
  skraLengdePerFall: number;
  antallFall: 1 | 2;
  /** Takflate projisert på horisontalplanet, m² */
  projisertAreal: number;
  /** Takflate målt langs takfallene, m² */
  takflateAreal: number;
}

const tilGrader = (rad: number) => (rad * 180) / Math.PI;

/**
 * Takvinkel og flater ut fra bredde, lengde og høyde.
 * Pulttak: tan α = h / b.  Saltak: tan α = h / (b/2).  Flatt tak: α = 0.
 */
export function beregnGeometri(inn: GeometriInndata): Utfall<Geometri> {
  const mangler: string[] = [];
  if (inn.bredde === null) mangler.push("Bredde b mangler.");
  if (inn.lengde === null) mangler.push("Lengde L mangler.");
  if (inn.form !== "flatt" && inn.hoyde === null) mangler.push("Høyde h mangler.");
  if (mangler.length) return uten("mangler-inndata", mangler);

  const b = inn.bredde as number;
  const L = inn.lengde as number;
  const h = inn.form === "flatt" ? 0 : (inn.hoyde as number);

  const feil: string[] = [];
  if (b <= 0) feil.push("Bredde b må være større enn 0.");
  if (L <= 0) feil.push("Lengde L må være større enn 0.");
  if (h < 0) feil.push("Høyde h kan ikke være negativ.");
  if (feil.length) return uten("ugyldig", feil);

  const antallFall: 1 | 2 = inn.form === "saltak" ? 2 : 1;
  const horisontalPerFall = b / antallFall;
  const skraLengdePerFall = Math.hypot(horisontalPerFall, h);
  return beregnet({
    vinkel: tilGrader(Math.atan2(h, horisontalPerFall)),
    horisontalPerFall,
    skraLengdePerFall,
    antallFall,
    projisertAreal: b * L,
    takflateAreal: antallFall * skraLengdePerFall * L,
  });
}

/* ─── D: Snølast på tak ──────────────────────────────────── */

/**
 * Snølast på tak. Krever s_k og faktorene i TAK_PARAMETRE, som ikke er
 * verifisert ennå. Returnerer aldri et tall i denne versjonen.
 */
export function snolastPaTak(mark: Utfall<Areallast>, geometri: Utfall<Geometri>): Utfall<Areallast> {
  const meldinger: string[] = [];
  if (geometri.status !== "beregnet") meldinger.push("Takgeometrien er ikke fullstendig.");
  if (mark.status !== "beregnet") meldinger.push("Snølast på mark s_k er ikke beregnet.");
  meldinger.push("Regler for formfaktor μ, eksponeringsfaktor C_e og termisk faktor C_t avventer faglig grunnlag.");
  return uten("avventer-grunnlag", meldinger);
}

/* ─── E: Egenlast ─────────────────────────────────────────── */

export type EgenlastMetode = "direkte" | "tetthet";

export interface EgenlastLag {
  id: string;
  beskrivelse: string;
  metode: EgenlastMetode;
  /** Direkte oppgitt karakteristisk flatelast, kN/m² */
  flatelast: number | null;
  /** Tykkelse, mm */
  tykkelse: number | null;
  /** Tyngdetetthet, kN/m³ (oppgis av brukeren — ingen innebygde materialverdier) */
  tyngdetetthet: number | null;
}

/**
 * Karakteristisk flatelast for ett lag, kN/m².
 * Direkte: brukerens verdi.  Fra tetthet: g = γ · t, med t i meter (t[mm] / 1000).
 */
export function flatelastForLag(lag: EgenlastLag): Utfall<number> {
  if (lag.metode === "direkte") {
    if (lag.flatelast === null) return uten("mangler-inndata", ["Flatelast mangler."]);
    if (lag.flatelast < 0) return uten("ugyldig", ["Flatelast kan ikke være negativ."]);
    return beregnet(lag.flatelast);
  }
  const mangler: string[] = [];
  if (lag.tykkelse === null) mangler.push("Tykkelse mangler.");
  if (lag.tyngdetetthet === null) mangler.push("Tyngdetetthet mangler.");
  if (mangler.length) return uten("mangler-inndata", mangler);
  const feil: string[] = [];
  if ((lag.tykkelse as number) < 0) feil.push("Tykkelse kan ikke være negativ.");
  if ((lag.tyngdetetthet as number) < 0) feil.push("Tyngdetetthet kan ikke være negativ.");
  if (feil.length) return uten("ugyldig", feil);
  return beregnet(((lag.tyngdetetthet as number) * (lag.tykkelse as number)) / 1000);
}

export interface EgenlastSum {
  /** Sum karakteristisk egenlast, kN/m² takflate */
  gk: Areallast;
  perLag: { id: string; beskrivelse: string; gk: number }[];
}

/**
 * Summerer karakteristisk egenlast (kN/m² takflate). Summen vises bare når
 * alle lag er gyldige, slik at et ufullstendig lag ikke gir en for lav sum.
 */
export function summerEgenlast(lag: EgenlastLag[]): Utfall<EgenlastSum> {
  if (lag.length === 0) return uten("mangler-inndata", ["Ingen lag er lagt inn."]);
  const resultater = lag.map((l) => ({ l, r: flatelastForLag(l) }));
  const ugyldige = resultater.filter((x) => x.r.status === "ugyldig");
  if (ugyldige.length) return uten("ugyldig", ugyldige.map((x) => `${x.l.beskrivelse || "Lag uten navn"}: ${x.r.meldinger.join(" ")}`));
  const mangler = resultater.filter((x) => x.r.status !== "beregnet");
  if (mangler.length) return uten("mangler-inndata", mangler.map((x) => `${x.l.beskrivelse || "Lag uten navn"}: ${x.r.meldinger.join(" ")}`));
  const perLag = resultater.map((x) => ({ id: x.l.id, beskrivelse: x.l.beskrivelse, gk: x.r.verdi as number }));
  const sum = perLag.reduce((s, x) => s + x.gk, 0);
  return beregnet({ gk: { verdi: sum, enhet: "kN/m²", nivå: "karakteristisk" }, perLag });
}

/* ─── F: Variable laster ──────────────────────────────────── */

export type VariabelLasttype = "nyttelast" | "vindlast" | "annen";

export const VARIABLE_LASTTYPER: { id: VariabelLasttype; navn: string }[] = [
  { id: "nyttelast", navn: "Nyttelast" },
  { id: "vindlast",  navn: "Vindlast" },
  { id: "annen",     navn: "Annen variabel last" },
];

export interface VariabelLast {
  id: string;
  beskrivelse: string;
  type: VariabelLasttype;
  /** Karakteristisk verdi */
  verdi: number | null;
  enhet: "kN/m²" | "kN/m" | "kN";
}

/** Kontrollerer en variabel last. Variable laster summeres ikke — kombinasjon avventer faglig grunnlag. */
export function validerVariabelLast(last: VariabelLast): Utfall<Storrelse> {
  if (last.verdi === null) return uten("mangler-inndata", ["Verdi mangler."]);
  return beregnet({ verdi: last.verdi, enhet: last.enhet });
}

/** Lastkombinasjoner (bruddgrense/bruksgrense). Ikke implementert før metoden er fastlagt. */
export function lastkombinasjoner(): Utfall<never> {
  return uten("avventer-grunnlag", [
    "Lastkombinasjoner, lastfaktorer og kombinasjonsfaktorer avventer faglig grunnlag. Variable laster summeres ikke.",
  ]);
}

/* ─── Formatering ─────────────────────────────────────────── */

/** Norsk tallformat med fast antall desimaler (komma som desimalskille). */
export function fmt(v: number, desimaler = 2): string {
  return v.toLocaleString("nb-NO", { minimumFractionDigits: desimaler, maximumFractionDigits: desimaler });
}

export const STATUS_TEKST: Record<Status, string> = {
  "beregnet": "Beregnet",
  "avventer-grunnlag": "Avventer faglig grunnlag",
  "mangler-inndata": "Mangler inndata",
  "ugyldig": "Ugyldig inndata",
};
