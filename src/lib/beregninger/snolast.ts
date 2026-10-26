/**
 * Snølast på tak og mark — beregningsmodul (uavhengig av brukergrensesnittet).
 *
 * Grunnlag: SINTEF Byggforsk, Byggdetaljer 471.041 «Snølast på tak. Dimensjonerende
 * laster» (2003, versjon 2.2), som bygger på NS 3491-3 og NS 3490. 471.041 er merket
 * med at standardene er utgått; for prosjektering gjelder NS-EN 1991-1-3 med
 * nasjonalt tillegg. Egenlaster: Byggdetaljer 471.031.
 *
 * Regler:
 * - Ingen skjulte standardverdier: manglende inndata gir status, aldri et tall.
 * - Laster med ulik fysisk betydning summeres ikke.
 * - Karakteristiske og dimensjonerende verdier holdes adskilt.
 */
import { TABELL3, type Tabell3Rad } from "./snolastTabell.ts";

/* ─── Status ──────────────────────────────────────────────── */

/**
 * - beregnet: formel er implementert og inndata er gyldige
 * - avventer-grunnlag: beregningsregel/verdier er ikke dokumentert for tilfellet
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

export const STATUS_TEKST: Record<Status, string> = {
  "beregnet": "Beregnet",
  "avventer-grunnlag": "Avventer faglig grunnlag",
  "mangler-inndata": "Mangler inndata",
  "ugyldig": "Ugyldig inndata",
};

/** Tolker et skjemafelt. Tom streng eller ugyldig tall gir null (aldri 0). Godtar komma som desimalskille. */
export function lesTall(tekst: string | number | null | undefined): number | null {
  if (typeof tekst === "number") return Number.isFinite(tekst) ? tekst : null;
  if (tekst == null) return null;
  const t = tekst.trim().replace(/\s/g, "").replace(",", ".");
  if (t === "") return null;
  const n = Number(t);
  return Number.isFinite(n) ? n : null;
}

/** Norsk tallformat med fast antall desimaler. */
export function fmt(v: number, desimaler = 2): string {
  return v.toLocaleString("nb-NO", { minimumFractionDigits: desimaler, maximumFractionDigits: desimaler });
}

export const KILDE_471041 = "SINTEF Byggforsk, Byggdetaljer 471.041 Snølast på tak. Dimensjonerende laster (2003), tabell 3 fra NS 3491-3";

/* ─── Tabell 3: kommuner ──────────────────────────────────── */

export interface Grunnlag {
  sk0: number | null;
  Hu: number | null;
  Hg: number | null;
  dsk: number | null;
  skmaks: number | null;
}

export interface KommuneRad extends Grunnlag {
  fylke: string;
  kommune: string;
  /** Delområde i kommunen, eller null for kommunens hovedrad */
  variant: string | null;
}

const tilRad = ([fylke, kommune, variant, sk0, Hu, Hg, dsk, skmaks]: Tabell3Rad): KommuneRad =>
  ({ fylke, kommune, variant, sk0, Hu, Hg, dsk, skmaks });

export const KOMMUNERADER: KommuneRad[] = TABELL3.map(tilRad);

export interface Kommune {
  /** Unik nøkkel: «fylke|kommune» (noen kommunenavn finnes i flere fylker) */
  id: string;
  kommune: string;
  fylke: string;
  /** Visningsnavn, med fylke når navnet ikke er unikt */
  etikett: string;
  rader: KommuneRad[];
}

export const KOMMUNER: Kommune[] = (() => {
  const kart = new Map<string, Kommune>();
  for (const r of KOMMUNERADER) {
    const id = `${r.fylke}|${r.kommune}`;
    const k = kart.get(id) ?? { id, kommune: r.kommune, fylke: r.fylke, etikett: r.kommune, rader: [] };
    k.rader.push(r);
    kart.set(id, k);
  }
  const liste = [...kart.values()];
  const antall = new Map<string, number>();
  for (const k of liste) antall.set(k.kommune, (antall.get(k.kommune) ?? 0) + 1);
  for (const k of liste) if ((antall.get(k.kommune) ?? 0) > 1) k.etikett = `${k.kommune} (${k.fylke})`;
  return liste.sort((a, b) => a.etikett.localeCompare(b.etikett, "nb"));
})();

/** Finner kommune på visningsnavn eller kommunenavn (uten hensyn til store/små bokstaver). */
export function finnKommune(tekst: string): Kommune | undefined {
  const t = tekst.trim().toLocaleLowerCase("nb");
  if (!t) return undefined;
  const eksakt = KOMMUNER.find((k) => k.etikett.toLocaleLowerCase("nb") === t);
  if (eksakt) return eksakt;
  const navn = KOMMUNER.filter((k) => k.kommune.toLocaleLowerCase("nb") === t);
  return navn.length === 1 ? navn[0] : undefined;
}

/* ─── Snølast på mark (471.041 pkt. 3) ────────────────────── */

export interface MarkResultat {
  sk: number;
  /** Antall påbegynte 100 m over H_g */
  n: number;
  /** s_k,0 + n·Δs_k før begrensning */
  ubegrenset: number;
  /** true når s_k,maks begrenser verdien */
  begrenset: boolean;
}

/**
 * Karakteristisk snølast på mark:
 *   s_k = s_k,0 + n · Δs_k ≤ s_k,maks,   n = (H − H_g)/100 rundet opp til nærmeste heltall.
 * For H ≤ H_g gjelder grunnverdien (n = 0).
 */
export function snolastPaMark(g: Grunnlag, H: number | null): Utfall<MarkResultat> {
  if (g.sk0 === null) {
    return uten("avventer-grunnlag", ["Tabell 3 oppgir ingen grunnverdi s_k,0 for dette området. Snølasten må vurderes særskilt."]);
  }
  if (H !== null && H < 0) return uten("ugyldig", ["Høyde over havet kan ikke være negativ."]);
  for (const [v, navn] of [[g.sk0, "s_k,0"], [g.dsk, "Δs_k"], [g.skmaks, "s_k,maks"], [g.Hg, "H_g"]] as const) {
    if (v !== null && v < 0) return uten("ugyldig", [`${navn} kan ikke være negativ.`]);
  }

  // Ingen høydegrense eller tillegg i tabellen: grunnverdien gjelder uten høydetillegg
  if (g.Hg === null || g.dsk === null) {
    return beregnet(
      { sk: g.sk0, n: 0, ubegrenset: g.sk0, begrenset: false },
      ["Tabellen oppgir ingen høydegrense H_g eller tillegg Δs_k. Grunnverdien er brukt uten høydetillegg. For spesielt høye strøk bør snølasten vurderes særskilt."],
    );
  }
  if (H === null) return uten("mangler-inndata", ["Byggestedets høyde over havet H mangler."]);

  // Liten toleranse så f.eks. (350 − 250)/100 ikke rundes opp av flyttallsfeil
  const n = H > g.Hg ? Math.ceil((H - g.Hg) / 100 - 1e-9) : 0;
  const ubegrenset = g.sk0 + n * g.dsk;
  const begrenset = g.skmaks !== null && ubegrenset > g.skmaks;
  const meldinger = n > 0 && g.skmaks === null
    ? ["Tabellen har ingen øvre grense s_k,maks her. For spesielt høye strøk bør snølasten vurderes særskilt i samråd med de lokale bygningsmyndighetene (471.041 pkt. 3)."]
    : [];
  return beregnet({ sk: begrenset ? (g.skmaks as number) : ubegrenset, n, ubegrenset, begrenset }, meldinger);
}

/** Egne verdier: H_g og Δs_k må oppgis sammen, ellers blir høydetillegget stille utelatt. */
export function kontrollerEgneVerdier(g: Grunnlag): string[] {
  const m: string[] = [];
  if (g.sk0 === null) m.push("Grunnverdi s_k,0 mangler.");
  if ((g.Hg === null) !== (g.dsk === null)) m.push("Oppgi både H_g og Δs_k, eller ingen av dem (ingen høydetillegg).");
  return m;
}

/**
 * Oslo har bare høydeintervaller i tabell 3 (0–150, 151–250, 251–350, > 351 m.o.h.).
 * Intervallene tolkes som H ≤ 150, ≤ 250, ≤ 350 og > 350 m.
 */
export function osloIntervall(rader: KommuneRad[], H: number | null): Utfall<KommuneRad> {
  if (H === null) return uten("mangler-inndata", ["Byggestedets høyde over havet H mangler."]);
  if (H < 0) return uten("ugyldig", ["Høyde over havet kan ikke være negativ."]);
  const indeks = H <= 150 ? 0 : H <= 250 ? 1 : H <= 350 ? 2 : 3;
  const rad = rader[indeks];
  return rad ? beregnet(rad) : uten("avventer-grunnlag", ["Fant ikke høydeintervallet i tabellen."]);
}

/* ─── Formfaktor (471.041 pkt. 23) ────────────────────────── */

export type Takform = "flatt" | "pulttak" | "saltak";

export const TAKFORMER: { id: Takform; navn: string; beskrivelse: string }[] = [
  { id: "flatt",   navn: "Flatt tak", beskrivelse: "Formfaktoren er alltid μ = 0,8." },
  { id: "pulttak", navn: "Pulttak",   beskrivelse: "Ett takfall. μ₁ avhenger av takvinkelen." },
  { id: "saltak",  navn: "Saltak",    beskrivelse: "To takfall. μ₁ avhenger av takvinkelen; skjev last kontrolleres i tillegg." },
];

export interface Formfaktor {
  mu: number;
  /** Hvilken regel i pkt. 23 som er brukt */
  regel: string;
}

/**
 * Formfaktor μ₁ for saltak og pulttak (fig. 23 a), og μ for flatt tak:
 *   α ≤ 30° eller snøfangere: 0,8 · 30° < α < 60°: 0,8 · (60 − α)/30 · α ≥ 60°: 0 · flatt tak: 0,8
 */
export function formfaktor(form: Takform, alfa: number | null, snofangere: boolean): Utfall<Formfaktor> {
  if (form === "flatt") return beregnet({ mu: 0.8, regel: "Flatt tak: μ = 0,8." });
  if (alfa === null) return uten("mangler-inndata", ["Takvinkel α mangler."]);
  if (alfa < 0 || alfa >= 90) return uten("ugyldig", ["Takvinkelen må være mellom 0° og 90°."]);
  if (snofangere) return beregnet({ mu: 0.8, regel: "Tak med snøfangere: μ₁ = 0,8." });
  if (alfa <= 30) return beregnet({ mu: 0.8, regel: "α ≤ 30°: μ₁ = 0,8." });
  if (alfa >= 60) return beregnet({ mu: 0, regel: "α ≥ 60°: all snø regnes å rase av, μ₁ = 0." });
  return beregnet({ mu: (0.8 * (60 - alfa)) / 30, regel: "30° < α < 60°: μ₁ = 0,8 · (60 − α) / 30 (lineært etter fig. 23 a)." });
}

/* ─── Snølast på tak (471.041 pkt. 22 og 132) ─────────────── */

export interface TakInndata {
  mu: number;
  Ce: number | null;
  Ct: number | null;
  sk: number;
}

/**
 * Karakteristisk snølast på tak, s = μ · C_e · C_t · s_k (kN/m² horisontalprojeksjon).
 * Dimensjonerende verdier (lastfaktorer og lastkombinasjoner) er ikke implementert.
 *  - C_e = 1,0 med mindre annen verdi kan dokumenteres (471.041 pkt. 22) → varsel ved avvik.
 *  - C_t tar hensyn til snøsmelting og kan bare redusere lasten → C_t > 1,0 avvises.
 */
export function snolastPaTak(inn: TakInndata): Utfall<{ s: number }> {
  const mangler: string[] = [];
  if (inn.Ce === null) mangler.push("Eksponeringsfaktor C_e mangler.");
  if (inn.Ct === null) mangler.push("Termisk faktor C_t mangler.");
  if (mangler.length) return uten("mangler-inndata", mangler);
  const Ce = inn.Ce as number, Ct = inn.Ct as number;
  const feil: string[] = [];
  if (Ce <= 0) feil.push("C_e må være større enn 0.");
  if (Ct <= 0) feil.push("C_t må være større enn 0.");
  if (Ct > 1) feil.push("C_t kan ikke være større enn 1,0 — faktoren tar bare hensyn til redusert snølast på grunn av varmetap.");
  if (feil.length) return uten("ugyldig", feil);
  const meldinger: string[] = [];
  if (Ce !== 1) meldinger.push("C_e avviker fra 1,0. Ifølge 471.041 pkt. 22 skal annen verdi enn 1,0 kunne dokumenteres.");
  if (Ct !== 1) meldinger.push("C_t er mindre enn 1,0. Redusert snølast er i praksis bare aktuelt for glasstak (Byggdetaljer 471.051).");
  return beregnet({ s: inn.mu * Ce * Ct * inn.sk }, meldinger);
}

/** Skjev last på saltak: 0,5 · μ₁ på den ene siden og full formfaktor på den andre (471.041 pkt. 23). */
export function skjevLastSaltak(s: number): { redusertSide: number; fullSide: number } {
  return { redusertSide: 0.5 * s, fullSide: s };
}

/* ─── Egenlast (471.031) ──────────────────────────────────── */

export type EgenlastMetode = "direkte" | "tetthet";

export interface EgenlastLag {
  id: string;
  beskrivelse: string;
  metode: EgenlastMetode;
  /** Direkte oppgitt karakteristisk flatelast, kN/m² */
  flatelast: number | null;
  /** Tykkelse, mm */
  tykkelse: number | null;
  /** Tyngdetetthet, kN/m³ */
  tyngdetetthet: number | null;
}

/** Flatelast for ett lag, kN/m². Fra tetthet: g = γ · t, med t i meter (471.031 pkt. 31). */
export function flatelastForLag(lag: EgenlastLag): Utfall<number> {
  if (lag.metode === "direkte") {
    if (lag.flatelast === null) return uten("mangler-inndata", ["Egenlast mangler."]);
    if (lag.flatelast < 0) return uten("ugyldig", ["Egenlast kan ikke være negativ."]);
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

/** Summerer lagene. Summen vises bare når alle lag er gyldige, så et ufullstendig lag ikke gir for lav sum. */
export function summerEgenlast(lag: EgenlastLag[]): Utfall<number> {
  if (lag.length === 0) return uten("mangler-inndata", ["Ingen lag er lagt inn."]);
  const r = lag.map((l) => ({ l, u: flatelastForLag(l) }));
  const navn = (l: EgenlastLag, i: number) => l.beskrivelse || `Lag ${i + 1}`;
  const ugyldige = r.filter((x) => x.u.status === "ugyldig");
  if (ugyldige.length) return uten("ugyldig", ugyldige.map((x) => `${navn(x.l, r.indexOf(x))}: ${x.u.meldinger.join(" ")}`));
  const mangler = r.filter((x) => x.u.status !== "beregnet");
  if (mangler.length) return uten("mangler-inndata", mangler.map((x) => `${navn(x.l, r.indexOf(x))}: ${x.u.meldinger.join(" ")}`));
  return beregnet(r.reduce((s, x) => s + (x.u.verdi as number), 0));
}

/**
 * Egenlast angitt for skrå takflate regnet om til horisontalprojeksjon:
 *   g_h = g / cos α   (471.031 pkt. 41)
 */
export function tilHorisontal(g: number, alfa: number | null): Utfall<number> {
  if (alfa === null) return uten("mangler-inndata", ["Takvinkel α mangler for omregning til horisontalprojeksjon."]);
  if (alfa < 0 || alfa >= 90) return uten("ugyldig", ["Takvinkelen må være mellom 0° og 90°."]);
  return beregnet(g / Math.cos((alfa * Math.PI) / 180));
}
