/**
 * Dimensjonerende laster og lastkombinasjoner for tak — beregningsmodul (uavhengig av brukergrensesnittet).
 *
 * Grunnlag: Konstruksjonsboka (Byggesaken AS, utgave 2022–2023), kap. 5 «Lastberegninger»,
 * som gjengir NS-EN 1990:2002+A1:2005+NA:2016 (tabellene er merket NA:2008 i boka):
 *  - Bruddgrense: tabell NA.A1.2(A) og NA.A1.2(B), kalt B1 og B2 i boka (s. 23).
 *  - Bruksgrense, karakteristisk kombinasjon: tabell A1.4 med NA.A1.1 (s. 24).
 *  - Reduksjonsfaktor K_FI = 0,9 i pålitelighetsklasse 1 (s. 23).
 *
 * Regler:
 * - Ingen skjulte standardverdier: en last som ikke er oppgitt, settes aldri til null.
 * - Faktorer som ikke finnes i kildene (K_FI for PK3/PK4, ψ1/ψ2) er ikke lagt inn.
 * - Registrerte avvik mellom kilder vises sammen med resultatet.
 *
 * Lastene er per m² horisontalprojeksjon, eller linjelast (kN/m) på en bjelke etter omregning
 * med lastbredde b = B/2 (tilLinjelaster). Positiv verdi virker nedover.
 */
import { fmt, type Status } from "./snolast.ts";

export const KILDE_KONSTRUKSJONSBOKA = "Konstruksjonsboka (Byggesaken AS, utgave 2022–2023), kap. 5 Lastberegninger, s. 22–37";
export const KILDE_NS_EN_1990 = "NS-EN 1990:2002+A1:2005+NA:2016, tabell NA.A1.2(A), NA.A1.2(B), A1.4 og NA.A1.1, slik de er gjengitt i Konstruksjonsboka (boka merker tabellene NA:2008)";

/* ─── Lastfaktorer ────────────────────────────────────────── */

export type Kombinasjonstype = "B1" | "B2" | "SLS";

export interface Lastfaktorer {
  id: Kombinasjonstype;
  navn: string;
  /** Ugunstig permanent last */
  gSup: number;
  /** Gunstig permanent last (stabiliserende) */
  gInf: number;
  /** Dominerende (ledende) variabel last — multipliseres med K_FI i bruddgrense */
  ledende: number;
  /** Andre (medvirkende) variable laster */
  andre: number;
  kilde: string;
}

/** Konstruksjonsboka s. 23 (NA.A1.2(A)/(B)) og s. 24 (tabell A1.4, kategori A–D). */
export const LASTFAKTORER: Record<Kombinasjonstype, Lastfaktorer> = {
  B1: { id: "B1", navn: "B1 (bruddgrense, ligning 6.10a)", gSup: 1.35, gInf: 1.0, ledende: 1.05, andre: 1.05, kilde: "Konstruksjonsboka s. 23, NS-EN 1990 tabell NA.A1.2(A)/(B)" },
  B2: { id: "B2", navn: "B2 (bruddgrense, ligning 6.10b)", gSup: 1.2, gInf: 1.0, ledende: 1.5, andre: 1.05, kilde: "Konstruksjonsboka s. 23, NS-EN 1990 tabell NA.A1.2(A)/(B)" },
  SLS: { id: "SLS", navn: "Karakteristisk (bruksgrense)", gSup: 1.0, gInf: 1.0, ledende: 1.0, andre: 0.7, kilde: "Konstruksjonsboka s. 24, NS-EN 1990 tabell A1.4 og NA.A1.1, kategori A–D" },
};

/* ─── Pålitelighetsklasse ─────────────────────────────────── */

export type Palitelighetsklasse = "PK1" | "PK2" | "PK3" | "PK4";

export const PALITELIGHETSKLASSER: { id: Palitelighetsklasse; navn: string; kfi: number | null; beskrivelse: string; kilde: string }[] = [
  { id: "PK1", navn: "Pålitelighetsklasse 1", kfi: 0.9, beskrivelse: "Liten bruddkonsekvens, f.eks. småhus, rekkehus, mindre lagerbygg, landbruksbygg, kaier og fortøyningsanlegg for sport og fritid.", kilde: "Konstruksjonsboka s. 23" },
  { id: "PK2", navn: "Pålitelighetsklasse 2", kfi: 1.0, beskrivelse: "Brukes i bokas eksempler uten reduksjon (K_FI = 1,0).", kilde: "Konstruksjonsboka, eksempler i kap. 5" },
  { id: "PK3", navn: "Pålitelighetsklasse 3", kfi: null, beskrivelse: "K_FI er ikke oppgitt i kildegrunnlaget.", kilde: "Ikke i kildegrunnlaget" },
  { id: "PK4", navn: "Pålitelighetsklasse 4", kfi: null, beskrivelse: "K_FI er ikke oppgitt i kildegrunnlaget.", kilde: "Ikke i kildegrunnlaget" },
];

/**
 * Kalkulatorens gyldighetsområde: pålitelighetsklasse 1 (småhus, rekkehus, carport, mindre lager-
 * og landbruksbygg), K_FI = 0,9 (Konstruksjonsboka s. 23). Alle takeksemplene i boka (Røa,
 * Stavanger, carport, limtredrager) er i denne klassen. Klassen er ikke et brukervalg; for bygg
 * i høyere klasse må K_FI kontrolleres særskilt.
 */
export const KALKULATOR_PK: Palitelighetsklasse = "PK1";
export const KFI_GYLDIGHET = "Gjelder pålitelighetsklasse 1 (småhus, rekkehus, carport, mindre lager- og landbruksbygg): K_FI = 0,9 (Konstruksjonsboka s. 23). Andre bygg: kontroller K_FI.";

/* ─── Vindlast ────────────────────────────────────────────── */

export type Vindvurdering = "ikke-vurdert" | "oppgitt" | "ikke-aktuell";

export interface Vind {
  vurdering: Vindvurdering;
  /** Vindtrykk (nedadrettet), kN/m² horisontalprojeksjon, oppgitt som positiv størrelse */
  trykk: number | null;
  /** Vindsug (oppadrettet), kN/m² horisontalprojeksjon, oppgitt som positiv størrelse */
  sug: number | null;
  /** Begrunnelse når vind er vurdert som ikke aktuell */
  begrunnelse?: string;
}

/**
 * Vindlast normalt på takflaten regnet om til ekvivalent last på horisontalprojeksjon:
 *   w_h = w / cos² α
 * Gir samme lastkomponent normalt på en skrå takbjelke som en vertikal last w_h per m horisontalt
 * (brukt i Konstruksjonsboka kap. 5, eksempel med takbjelke). Gjelder bøyning normalt på bjelken.
 */
export function vindTilHorisontal(w: number, alfa: number | null): { status: Status; verdi?: number; meldinger: string[] } {
  if (alfa === null) return { status: "mangler-inndata", meldinger: ["Takvinkel α mangler for omregning av vindlasten."] };
  if (alfa < 0 || alfa >= 90) return { status: "ugyldig", meldinger: ["Takvinkelen må være mellom 0° og 90°."] };
  const c = Math.cos((alfa * Math.PI) / 180);
  return { status: "beregnet", verdi: w / (c * c), meldinger: [] };
}

/* ─── Lastbredde: flatelast → linjelast på bjelke ─────────── */

export type Enhet = "kN/m²" | "kN/m";

export interface Linjelastinndata {
  /** Egenlast på horisontalprojeksjon, kN/m² */
  g: number | null;
  /** Snølast på tak, kN/m² */
  s: number | null;
  /** Vindtrykk og vindsug på horisontalprojeksjon, kN/m² (null = ikke oppgitt) */
  wTrykk: number | null;
  wSug: number | null;
  /** Husets (innvendige) bredde på tvers av mønet, m */
  husbredde: number | null;
  /** Egenvekt av bjelken/drageren selv, kN/m (null = ikke med) */
  egenvektBjelke: number | null;
}

export interface Omregningstrinn {
  navn: string;
  /** f.eks. «1,14 kN/m² · 3,60 m» */
  uttrykk: string;
  verdi: number;
}

export interface Linjelaster {
  status: Status;
  /** b = B/2, m */
  lastbredde?: number;
  /** Permanent linjelast inkl. egenvekt av bjelken, kN/m */
  g?: number;
  s?: number;
  wTrykk: number | null;
  wSug: number | null;
  trinn: Omregningstrinn[];
  meldinger: string[];
  /** Forhold som ikke er med (f.eks. egenvekt av bjelken) */
  ikkeMed: string[];
}

/**
 * Regner flatelaster om til jevnt fordelt linjelast på en bjelke som bærer halve husbredden,
 * slik som limtredrageren (s. 33–34) og stålbjelken (s. 36–37) i Konstruksjonsboka:
 *   b = B / 2,   q = q_flate · b,   g = g_h · b + g_bjelke
 * Hver flatelast ganges med b én gang. Egenvekten av bjelken er allerede kN/m og ganges ikke.
 */
export function tilLinjelaster(inn: Linjelastinndata): Linjelaster {
  const tom = { wTrykk: null, wSug: null, trinn: [], ikkeMed: [] };
  if (inn.husbredde === null) return { status: "mangler-inndata", ...tom, meldinger: ["Husets bredde B mangler."] };
  if (inn.husbredde <= 0) return { status: "ugyldig", ...tom, meldinger: ["Husets bredde må være større enn 0."] };
  if (inn.egenvektBjelke !== null && inn.egenvektBjelke < 0) return { status: "ugyldig", ...tom, meldinger: ["Egenvekt av bjelken kan ikke være negativ."] };
  if (inn.g === null || inn.s === null) return { status: "mangler-inndata", ...tom, meldinger: [] };
  const b = inn.husbredde / 2;
  const m = (v: number) => fmt(v, 2);
  const trinn: Omregningstrinn[] = [{ navn: "Lastbredde b = B / 2", uttrykk: `${m(inn.husbredde)} m / 2`, verdi: b }];
  const gTak = inn.g * b;
  trinn.push({ navn: "Egenlast fra taket", uttrykk: `${m(inn.g)} kN/m² · ${m(b)} m`, verdi: gTak });
  const ikkeMed: string[] = [];
  let g = gTak;
  if (inn.egenvektBjelke !== null) {
    g += inn.egenvektBjelke;
    trinn.push({ navn: "Egenvekt av bjelken", uttrykk: `${m(inn.egenvektBjelke)} kN/m`, verdi: inn.egenvektBjelke });
    trinn.push({ navn: "Permanent last G", uttrykk: `${m(gTak)} + ${m(inn.egenvektBjelke)}`, verdi: g });
  } else {
    ikkeMed.push("Egenvekt av bjelken (ikke oppgitt).");
  }
  const s = inn.s * b;
  trinn.push({ navn: "Snølast S", uttrykk: `${m(inn.s)} kN/m² · ${m(b)} m`, verdi: s });
  const wTrykk = inn.wTrykk !== null ? inn.wTrykk * b : null;
  const wSug = inn.wSug !== null ? inn.wSug * b : null;
  if (wTrykk !== null) trinn.push({ navn: "Vindtrykk W", uttrykk: `${m(inn.wTrykk!)} kN/m² · ${m(b)} m`, verdi: wTrykk });
  if (wSug !== null) trinn.push({ navn: "Vindsug W", uttrykk: `${m(inn.wSug!)} kN/m² · ${m(b)} m`, verdi: wSug });
  return { status: "beregnet", lastbredde: b, g, s, wTrykk, wSug, trinn, meldinger: [], ikkeMed };
}

/* ─── Lastkombinasjoner ───────────────────────────────────── */

export type Lastsymbol = "G" | "S" | "W";
export type Grensetilstand = "Bruddgrense (ULS)" | "Bruksgrense (SLS)";

export interface Ledd {
  last: Lastsymbol;
  navn: string;
  rolle: "permanent, ugunstig" | "permanent, gunstig" | "ledende variabel" | "medvirkende variabel";
  /** Karakteristisk verdi med fortegn (positiv nedover), kN/m² */
  karakteristisk: number;
  /** Samlet faktor (inkl. K_FI) */
  faktor: number;
  /** Faktor som tekst, f.eks. «1,5 · 0,9» */
  faktorTekst: string;
  bidrag: number;
}

export interface Kombinasjon {
  id: string;
  type: Kombinasjonstype;
  grensetilstand: Grensetilstand;
  retning: "nedover" | "oppløft";
  ledende: Lastsymbol;
  navn: string;
  ledd: Ledd[];
  /** f.eks. «1,35 · 1,14 + 1,05 · 0,9 · 2,80» */
  uttrykk: string;
  sum: number;
  merknader: string[];
}

export type Samlestatus = "fullstendig" | "begrenset" | "forelopig" | "ikke-beregnet";

export const SAMLESTATUS_TEKST: Record<Samlestatus, string> = {
  "fullstendig": "Fullstendig",
  "begrenset": "Begrenset",
  "forelopig": "Foreløpig",
  "ikke-beregnet": "Ikke beregnet",
};

export const SAMLESTATUS_FORKLARING: Record<Samlestatus, string> = {
  "fullstendig": "Alle laster er vurdert, ingen registrerte avvik i faktorene.",
  "begrenset": "Beregnet med begrensninger (se merknader).",
  "forelopig": "Vind er ikke vurdert. Ikke grunnlag for dimensjonering.",
  "ikke-beregnet": "Inndata mangler eller er ugyldige.",
};

export interface Kombinasjonsinndata {
  /** Egenlast på horisontalprojeksjon g_h, kN/m² */
  g: number | null;
  /** Snølast på tak s, kN/m² */
  s: number | null;
  vind: Vind;
  pk: Palitelighetsklasse | null;
  /** Enhet for lastene (standard kN/m²) */
  enhet?: Enhet;
}

export interface Delresultat {
  status: Status;
  /** Dimensjonerende kombinasjon (størst nedover / størst oppløft) */
  ned?: Kombinasjon;
  opp?: Kombinasjon;
  meldinger: string[];
}

export interface Kombinasjonsresultat {
  status: Samlestatus;
  enhet: Enhet;
  /** Hvorfor statusen er som den er */
  grunner: string[];
  kfi: number | null;
  kombinasjoner: Kombinasjon[];
  uls: Delresultat;
  sls: Delresultat;
  /** Manglende eller ugyldige inndata */
  mangler: string[];
  /** Laster og kontroller som ikke er med */
  ikkeMed: string[];
  forutsetninger: string[];
}

const NAVN: Record<Lastsymbol, string> = { G: "Egenlast", S: "Snølast", W: "Vindlast" };

/** Merknad når vind er medvirkende last: boka bruker 1,05 for alle «andre variable laster». */
export const VIND_MEDVIRKENDE_AVVIK =
  "Vind som medvirkende: boka bruker 1,05 / 0,7; sekundærkilder oppgir ψ₀ = 0,6 for vind (→ 0,9 / 0,6). Bokas verdi er brukt (størst last). Uavklart mot NS-EN 1990 NA.";

const t = (v: number) => fmt(v, 2);
const f = (v: number) => v.toLocaleString("nb-NO", { minimumFractionDigits: 1, maximumFractionDigits: 3 });

interface Variabel { last: Lastsymbol; verdi: number }

function lagKombinasjon(
  type: Kombinasjonstype, retning: "nedover" | "oppløft", g: number, ledende: Variabel, andre: Variabel[], kfi: number,
): Kombinasjon {
  const lf = LASTFAKTORER[type];
  const uls = type !== "SLS";
  const ledd: Ledd[] = [];
  const gFaktor = retning === "nedover" ? lf.gSup : lf.gInf;
  ledd.push({ last: "G", navn: NAVN.G, rolle: retning === "nedover" ? "permanent, ugunstig" : "permanent, gunstig", karakteristisk: g, faktor: gFaktor, faktorTekst: f(gFaktor), bidrag: gFaktor * g });
  const lFaktor = uls ? lf.ledende * kfi : lf.ledende;
  ledd.push({
    last: ledende.last, navn: NAVN[ledende.last], rolle: "ledende variabel", karakteristisk: ledende.verdi,
    faktor: lFaktor, faktorTekst: uls ? `${f(lf.ledende)} · ${f(kfi)}` : f(lf.ledende), bidrag: lFaktor * ledende.verdi,
  });
  for (const a of andre) {
    ledd.push({ last: a.last, navn: NAVN[a.last], rolle: "medvirkende variabel", karakteristisk: a.verdi, faktor: lf.andre, faktorTekst: f(lf.andre), bidrag: lf.andre * a.verdi });
  }
  const uttrykk = ledd
    .map((l, i) => {
      const verdi = l.karakteristisk < 0 ? `(−${t(-l.karakteristisk)})` : t(l.karakteristisk);
      return `${i === 0 ? "" : " + "}${l.faktorTekst} · ${verdi}`;
    })
    .join("");
  const sum = ledd.reduce((a, l) => a + l.bidrag, 0);
  const merknader: string[] = [];
  if (andre.some((a) => a.last === "W")) merknader.push(VIND_MEDVIRKENDE_AVVIK);
  const ledTekst = `${NAVN[ledende.last].toLowerCase()} ledende`;
  return {
    id: `${type}-${retning}-${ledende.last}`,
    type,
    grensetilstand: uls ? "Bruddgrense (ULS)" : "Bruksgrense (SLS)",
    retning,
    ledende: ledende.last,
    navn: `${type === "SLS" ? "Karakteristisk" : type}, ${retning === "oppløft" ? "oppløft, " : ""}${ledTekst}`,
    ledd,
    uttrykk,
    sum,
    merknader,
  };
}

/** Velger største nedadrettede og største oppløft (minste sum) blant kombinasjonene. */
function dimensjonerende(liste: Kombinasjon[]): { ned?: Kombinasjon; opp?: Kombinasjon } {
  const ned = liste.filter((k) => k.retning === "nedover").reduce<Kombinasjon | undefined>((m, k) => (!m || k.sum > m.sum ? k : m), undefined);
  const opp = liste.filter((k) => k.retning === "oppløft").reduce<Kombinasjon | undefined>((m, k) => (!m || k.sum < m.sum ? k : m), undefined);
  return { ned, opp };
}

/**
 * Setter sammen dimensjonerende lastkombinasjoner for tak med egenlast G, snølast S og vindlast W.
 *  - Bruddgrense B1: 1,35·G + 1,05·K_FI·Q_ledende + 1,05·Q_andre
 *  - Bruddgrense B2: 1,2·G + 1,5·K_FI·Q_ledende + 1,05·Q_andre
 *  - Oppløft (vindsug ledende): 1,0·G − faktor·K_FI·W; snølast virker gunstig og tas ikke med.
 *  - Bruksgrense, karakteristisk: 1,0·G + 1,0·Q_ledende + 0,7·Q_andre
 * Hver variabel last prøves som ledende; den mest ugunstige kombinasjonen er dimensjonerende.
 */
export function beregnKombinasjoner(inn: Kombinasjonsinndata): Kombinasjonsresultat {
  const mangler: string[] = [];
  const grunner: string[] = [];
  const enhet: Enhet = inn.enhet ?? "kN/m²";
  const ikkeMed: string[] = [
    "Nyttelast på tak.",
    "Skjev snølast, snøfonner, takutstikk og snøfangere.",
    "Hyppig og tilnærmet permanent kombinasjon (ψ₁/ψ₂ uavklart).",
    "Oppløft i bruksgrense.",
    "Dimensjonering av bjelker, søyler og forbindelser.",
  ];
  const forutsetninger: string[] = [
    enhet === "kN/m" ? "Linjelast på bjelke som bærer halve husbredden (b = B/2)." : "Laster per m² horisontalprojeksjon.",
    "Hver variabel last er prøvd som ledende; største B1/B2 er dimensjonerende (Konstruksjonsboka s. 23).",
    "K_FI brukes bare på ledende variabel last (s. 23).",
    "Stabiliserende egenlast: faktor 1,0. Snø regnes ikke med når den virker gunstig.",
  ];

  // Inndata
  const { g, s, vind, pk } = inn;
  if (g === null) mangler.push("Egenlast g_h mangler.");
  else if (g < 0) mangler.push("Egenlast g_h kan ikke være negativ.");
  if (s === null) mangler.push("Snølast på tak s mangler.");
  else if (s < 0) mangler.push("Snølast s kan ikke være negativ.");

  let trykk: number | null = null;
  let sug: number | null = null;
  if (vind.vurdering === "oppgitt") {
    if (vind.trykk === null && vind.sug === null) mangler.push("Vindlast er valgt, men verken vindtrykk eller vindsug er oppgitt.");
    if (vind.trykk !== null && vind.trykk < 0) mangler.push("Vindtrykk oppgis som positiv størrelse.");
    if (vind.sug !== null && vind.sug < 0) mangler.push("Vindsug oppgis som positiv størrelse.");
    trykk = vind.trykk !== null && vind.trykk >= 0 ? vind.trykk : null;
    sug = vind.sug !== null && vind.sug >= 0 ? vind.sug : null;
  }
  if (vind.vurdering === "ikke-aktuell" && !vind.begrunnelse?.trim()) mangler.push("Begrunn hvorfor vindlast ikke er aktuell.");

  const pkInfo = PALITELIGHETSKLASSER.find((p) => p.id === pk);
  const kfi = pkInfo?.kfi ?? null;
  const ulsMeldinger: string[] = [];
  if (!pk) ulsMeldinger.push("Velg pålitelighetsklasse (gir K_FI).");
  else if (kfi === null) ulsMeldinger.push(`K_FI for ${pkInfo?.navn.toLowerCase()} er ikke oppgitt i kildegrunnlaget. Bruddgrense er ikke beregnet.`);

  const ugyldigLast = (g !== null && g < 0) || (s !== null && s < 0);
  if (g === null || s === null || ugyldigLast) {
    const status: Status = ugyldigLast ? "ugyldig" : "mangler-inndata";
    return {
      status: "ikke-beregnet", enhet, grunner: ["Egenlast og snølast må være beregnet før lastene kan kombineres."], kfi,
      kombinasjoner: [], uls: { status, meldinger: [...mangler, ...ulsMeldinger] }, sls: { status, meldinger: [...mangler] },
      mangler: [...mangler, ...ulsMeldinger], ikkeMed, forutsetninger,
    };
  }

  // Kombinasjoner
  const nedover: Variabel[] = [{ last: "S", verdi: s }];
  if (trykk !== null) nedover.push({ last: "W", verdi: trykk });
  const kombinasjoner: Kombinasjon[] = [];
  const typer: Kombinasjonstype[] = kfi !== null ? ["B1", "B2", "SLS"] : ["SLS"];
  for (const type of typer) {
    for (const led of nedover) {
      kombinasjoner.push(lagKombinasjon(type, "nedover", g, led, nedover.filter((x) => x !== led), kfi ?? 1));
    }
    if (type !== "SLS" && sug !== null) {
      kombinasjoner.push(lagKombinasjon(type, "oppløft", g, { last: "W", verdi: -sug }, [], kfi ?? 1));
    }
  }

  const ulsListe = kombinasjoner.filter((k) => k.type !== "SLS");
  const slsListe = kombinasjoner.filter((k) => k.type === "SLS");
  const uls: Delresultat = kfi !== null
    ? { status: "beregnet", ...dimensjonerende(ulsListe), meldinger: [] }
    : { status: pk ? "avventer-grunnlag" : "mangler-inndata", meldinger: ulsMeldinger };
  if (uls.opp && uls.opp.sum >= 0) uls.opp.merknader.push("Egenlasten er større enn dimensjonerende vindsug — ingen netto oppløft.");
  const sls: Delresultat = { status: "beregnet", ...dimensjonerende(slsListe), meldinger: [] };

  // Samlet status
  let status: Samlestatus = "fullstendig";
  const nedgrader = (ny: Samlestatus) => {
    const rang: Samlestatus[] = ["fullstendig", "begrenset", "forelopig", "ikke-beregnet"];
    if (rang.indexOf(ny) > rang.indexOf(status)) status = ny;
  };
  if (vind.vurdering === "ikke-vurdert") {
    nedgrader("forelopig");
    grunner.push("Vind er ikke vurdert — kombinasjonene er uten vind.");
    ikkeMed.unshift("Vindlast (ikke vurdert).");
  } else if (vind.vurdering === "ikke-aktuell") {
    if (vind.begrunnelse?.trim()) {
      nedgrader("begrenset");
      grunner.push(`Vind vurdert som ikke aktuell: «${vind.begrunnelse.trim()}».`);
    } else {
      nedgrader("forelopig");
      grunner.push("Vind er markert som ikke aktuell uten begrunnelse.");
    }
    ikkeMed.unshift("Vindlast (vurdert som ikke aktuell).");
  } else {
    if (trykk === null && sug === null) {
      nedgrader("forelopig");
      grunner.push("Vindlast er valgt, men ingen verdi er oppgitt.");
    } else {
      if (trykk === null) { nedgrader("begrenset"); grunner.push("Vindtrykk ikke oppgitt — kombinasjoner nedover er uten vind."); ikkeMed.unshift("Vindtrykk (nedadrettet)."); }
      if (sug === null) { nedgrader("begrenset"); grunner.push("Vindsug ikke oppgitt — oppløft er ikke kontrollert."); ikkeMed.unshift("Vindsug og oppløft."); }
      if (trykk !== null) { nedgrader("begrenset"); grunner.push("Faktor for vind som medvirkende last er uavklart (1,05 i boka, 0,9 etter sekundærkilder)."); }
    }
  }
  if (kfi === null) {
    nedgrader(pk ? "begrenset" : "forelopig");
    grunner.push(pk ? "Bruddgrense er ikke beregnet: K_FI for valgt pålitelighetsklasse finnes ikke i kildegrunnlaget." : "Pålitelighetsklasse er ikke valgt. Bruddgrense er ikke beregnet.");
  }
  if (mangler.length) nedgrader("forelopig");
  if (status === "fullstendig") grunner.push(SAMLESTATUS_FORKLARING.fullstendig);

  return { status, enhet, grunner, kfi, kombinasjoner, uls, sls, mangler: [...mangler, ...ulsMeldinger], ikkeMed, forutsetninger };
}
