/**
 * SJA (sikker jobbanalyse) – ren logikk flyttet ordrett ut av SJAGenerator.tsx.
 * Ingen React, ingen `@/`-imports: kjøres direkte av `node --test`.
 */

export interface SJARad {
  id: string;
  operasjon: string;
  fare: string;
  s: number;
  k: number;
  tiltak: string;
  restS: number;
  restK: number;
  ansvarlig: string;
  nsRef: string;
}

export interface SJAHeader {
  prosjekt: string;
  dato: string;
  sted: string;
  ansvarlig: string;
  leder: string;
}

export type Mal = "tom" | "stilas" | "graving" | "elektro";

/* ─── Risiko ─────────────────────────────────────────────── */
export function risiko(s: number, k: number): number {
  return s * k;
}

export function riskLabel(r: number): string {
  if (r <= 5) return "Lav";
  if (r <= 12) return "Middels";
  return "Høy";
}

/** Restrisiko som ikke er akseptabel iht. ALARP. */
export function alarpBrudd(rr: number): boolean {
  return rr >= 15;
}

export function harAlarpAdvarsel(rader: SJARad[]): boolean {
  return rader.some((r) => r.restS * r.restK >= 15);
}

/** Nøkkeltall over tabellen (antall, ikke nye beregninger av risiko). */
export function oppsummering(rader: SJARad[]) {
  return {
    antall: rader.length,
    hoyInitial: rader.filter((r) => riskLabel(r.s * r.k) === "Høy").length,
    maksRest: rader.length ? Math.max(...rader.map((r) => r.restS * r.restK)) : null,
    alarp: rader.filter((r) => alarpBrudd(r.restS * r.restK)).length,
  };
}

/* ─── Mal-data ───────────────────────────────────────────── */
export const MAL_DATA: Record<Mal, Partial<SJARad>[]> = {
  tom: [],
  stilas: [
    { operasjon: "Montere stilas", fare: "Fall fra høyde", s: 3, k: 5, tiltak: "Sikkerhetsele og fallsikring", restS: 2, restK: 3, ansvarlig: "Arbeidsleder", nsRef: "AML §4-4" },
    { operasjon: "Kontroll av rød lapp", fare: "Bruk av godkjent stilas", s: 2, k: 4, tiltak: "Visuell kontroll og sjekkliste", restS: 1, restK: 2, ansvarlig: "HMS-ansvarlig", nsRef: "NS 5814" },
    { operasjon: "Sikring av verktøy", fare: "Fallende gjenstander", s: 3, k: 4, tiltak: "Verktøynett og sikkerhetsline", restS: 1, restK: 3, ansvarlig: "Arbeidstaker", nsRef: "AML §4-4" },
  ],
  graving: [
    { operasjon: "Grøftegraving", fare: "Rasefare – ras av grøftekanter", s: 4, k: 5, tiltak: "Spunt eller skråing iht. NGF-norm", restS: 2, restK: 3, ansvarlig: "Maskinfører", nsRef: "Byggherreforskriften §17" },
    { operasjon: "Kabelpåvisning", fare: "Skade på kabler og ledninger", s: 4, k: 4, tiltak: "Innhent kart fra Geomatikk, manuell avsøking", restS: 1, restK: 3, ansvarlig: "Arbeidsleder", nsRef: "Graveforskriften" },
    { operasjon: "Adgangskontroll til grøft", fare: "Uvedkommende i faresone", s: 2, k: 5, tiltak: "Gjerde og skilting av arbeidsone", restS: 1, restK: 2, ansvarlig: "HMS-ansvarlig", nsRef: "AML §4-1" },
  ],
  elektro: [
    { operasjon: "Spenningstesting", fare: "Elektrisk støt", s: 4, k: 5, tiltak: "Bruk av spenningsdetektor og verneutstyr", restS: 2, restK: 3, ansvarlig: "Elinstallatør", nsRef: "NEK 400" },
    { operasjon: "Låsing av tavle (LOTO)", fare: "Uventet spenningssetting", s: 4, k: 5, tiltak: "Lås og merk prosedyre (LMKB)", restS: 1, restK: 2, ansvarlig: "Fagleder elektro", nsRef: "FSE §11" },
    { operasjon: "Sluttkontroll etter arbeid", fare: "Feil i anlegg etter kopling", s: 3, k: 4, tiltak: "Funksjonstest og dokumentasjon iht. NEK 405", restS: 1, restK: 2, ansvarlig: "Elinstallatør", nsRef: "NEK 405" },
  ],
};

export function lagRad(partial: Partial<SJARad> = {}): SJARad {
  return {
    id: Math.random().toString(36).slice(2),
    operasjon: "", fare: "", s: 3, k: 3,
    tiltak: "", restS: 1, restK: 2,
    ansvarlig: "", nsRef: "NS 5814",
    ...partial,
  };
}

/** Rader for valgt mal; tom mal gir tre blanke rader. */
export function raderForMal(mal: Mal): SJARad[] {
  const malRader = MAL_DATA[mal].map((r) => lagRad(r));
  if (malRader.length === 0) malRader.push(lagRad(), lagRad(), lagRad());
  return malRader;
}

export function standardHeader(): SJAHeader {
  return {
    prosjekt: "", dato: new Date().toLocaleDateString("sv-SE") /* lokal dato ÅÅÅÅ-MM-DD (toISOString gir UTC) */,
    sted: "", ansvarlig: "Hamim Ihrari", leder: "",
  };
}

/* ─── PDF-innhold ────────────────────────────────────────── */
export function dokumentId(dato: string): string {
  return `BN-SJA-${dato.replace(/-/g, "")}`;
}

export function pdfMeta(header: SJAHeader): string[][] {
  return [
    ["Prosjekt:", header.prosjekt || "—", "Dato:", header.dato],
    ["Sted:", header.sted || "—", "Ansvarlig:", header.ansvarlig],
    ["Arbeidsleder:", header.leder || "—", "", ""],
  ];
}

export function pdfTabellRad(r: SJARad): (string | number)[] {
  const ri = r.s * r.k;
  const rr = r.restS * r.restK;
  return [
    r.operasjon, r.fare,
    r.s, r.k, ri,
    r.tiltak,
    r.restS, r.restK, rr,
    r.ansvarlig, r.nsRef,
  ];
}

/** Tekstfarge for R/Rest-R i PDF-tabellen (semantisk grønn/gul/rød). */
export function pdfRisikoFarge(val: number): [number, number, number] {
  if (val >= 15) return [220, 38, 38];
  else if (val >= 6) return [217, 119, 6];
  else return [22, 163, 74];
}

export function pdfFilnavn(header: SJAHeader): string {
  return `SJA_${header.prosjekt || "ByggNexus"}_${header.dato}.pdf`;
}
