// Regelbasert logikk for SHA-plan-generatoren (Byggherreforskriften 2009).
// Flyttet uendret fra SHAPlanGenerator.tsx — ren TypeScript, ingen React.

// ─── Types ────────────────────────────────────────────────────────────────────

export interface SHAProsjekt {
  prosjektnavn: string;
  adresse: string;
  byggherre: string;
  byggherreOrgnr: string;
  byggherreKontakt: string;
  byggherreEpost: string;
  shaKoordProsjektering: string;
  shaKoordProsjekteringTlf: string;
  shaKoordProsjekteringEpost: string;
  shaKoordUtforelse: string;
  shaKoordUtforelseTlf: string;
  shaKoordUtforeseEpost: string;
  oppstart: string;
  ferdigstillelse: string;
  kontrakttype: string;
  prosjektbeskrivelse: string;
  utarbeidetAv: string;
  utarbeidetDato: string;
}

export interface SHARisiko {
  id: string;
  arbeidsfase: string;
  farekilder: string;
  risikobeskrivelse: string;
  s: number;   // Sannsynlighet 1-5
  k: number;   // Konsekvens 1-5
  tiltak: string;
  ansvarlig: string;
  frist: string;
  status: "åpen" | "pågår" | "lukket";
}

export interface SHAFremdrift {
  id: string;
  arbeidsfase: string;
  startdato: string;
  sluttdato: string;
  ansvarlig: string;
  notat: string;
}

export const STORAGE_KEY = "sha-plan-v1";

export const DEFAULT_PROSJEKT: SHAProsjekt = {
  prosjektnavn: "",
  adresse: "",
  byggherre: "",
  byggherreOrgnr: "",
  byggherreKontakt: "",
  byggherreEpost: "",
  shaKoordProsjektering: "",
  shaKoordProsjekteringTlf: "",
  shaKoordProsjekteringEpost: "",
  shaKoordUtforelse: "",
  shaKoordUtforelseTlf: "",
  shaKoordUtforeseEpost: "",
  oppstart: "",
  ferdigstillelse: "",
  kontrakttype: "",
  prosjektbeskrivelse: "",
  utarbeidetAv: "",
  utarbeidetDato: new Date().toLocaleDateString("sv-SE") /* lokal dato ÅÅÅÅ-MM-DD (toISOString gir UTC) */,
};

// ─── Helpers ─────────────────────────────────────────────────────────────────

export const uid = () => Math.random().toString(36).slice(2, 9);

export function riskLabel(r: number): string {
  if (r <= 5) return "Lav";
  if (r <= 14) return "Moderat";
  return "Høy";
}

export function newRisiko(): SHARisiko {
  return { id: uid(), arbeidsfase: "", farekilder: "", risikobeskrivelse: "", s: 3, k: 3, tiltak: "", ansvarlig: "", frist: "", status: "åpen" };
}

export function newFremdrift(): SHAFremdrift {
  return { id: uid(), arbeidsfase: "", startdato: "", sluttdato: "", ansvarlig: "", notat: "" };
}

// ─── Validering ──────────────────────────────────────────────────────────────

/** Fase 1 er gyldig når prosjektnavn, adresse og SHA-koordinator (utførelse) er fylt ut. */
export function erFase1Gyldig(prosjekt: SHAProsjekt): boolean {
  return !!(prosjekt.prosjektnavn && prosjekt.adresse && prosjekt.shaKoordUtforelse);
}

/** Høyeste fase som kan åpnes. */
export function maksApenFase(fase1Gyldig: boolean): number {
  return fase1Gyldig ? 4 : 1;
}

/** Antall risikoer med R ≥ 15 (høyrisiko). */
export function antallHoyrisiko(risikoer: SHARisiko[]): number {
  return risikoer.filter((r) => r.s * r.k >= 15).length;
}

// ─── Import fra Risikovurdering (sessionStorage "skaderisiko-v3") ────────────

export const SKADERISIKO_KEY = "skaderisiko-v3";

export type ImportResultat =
  | { ok: true; importerte: SHARisiko[]; melding: string }
  | { ok: false; melding: string };

/** Tolker rådata fra Risikovurdering-verktøyet til SHA-risikoer. */
export function tolkSkaderisikoImport(raw: string | null): ImportResultat {
  try {
    if (!raw) return { ok: false, melding: "Ingen data funnet i Risikovurdering-verktøyet. Fyll ut Risikovurdering først." };
    const data = JSON.parse(raw);
    const hendelser = data?.hendelser ?? data;
    if (!Array.isArray(hendelser) || hendelser.length === 0) {
      return { ok: false, melding: "Ingen hendelser funnet i Risikovurdering-data." };
    }
    // Feltene slik Risikovurdering (SkaderisikoKalkulator) faktisk lagrer dem; eldre navn beholdes som reserve.
    const importerte: SHARisiko[] = hendelser.map((h: {
      prosessNavn?: string; arsak?: string; konsBesk?: string; naermereBesk?: string; tiltak?: string;
      sannsynlighet?: number; kVerdier?: Record<string, number> | number[];
      type?: string; beskrivelse?: string; sVerdi?: number;
      ansvarlig?: string; frist?: string;
    }) => {
      const sRå = h.sannsynlighet ?? h.sVerdi;
      const s = typeof sRå === "number" && sRå > 0 ? sRå : 3;
      const kListe = (h.kVerdier ? Object.values(h.kVerdier) : []).filter((x) => typeof x === "number" && x > 0);
      const k = kListe.length > 0 ? Math.max(...kListe) : 3;
      return {
        id: uid(),
        arbeidsfase: h.prosessNavn ?? h.type ?? "",
        farekilder: h.arsak ?? "",
        risikobeskrivelse: h.konsBesk || h.naermereBesk || h.beskrivelse || "",
        s, k,
        tiltak: h.tiltak ?? "",
        ansvarlig: h.ansvarlig ?? "",
        frist: h.frist ?? "",
        status: "åpen" as const,
      };
    });
    return {
      ok: true,
      importerte,
      melding: `✓ Importerte ${importerte.length} hendelse${importerte.length !== 1 ? "r" : ""} fra Risikovurdering.`,
    };
  } catch {
    return { ok: false, melding: "Feil ved import — kontroller at data er gyldig JSON." };
  }
}

/** Beholder eksisterende rader med arbeidsfase eller beskrivelse, og legger importerte til. */
export function slaSammenImport(prev: SHARisiko[], importerte: SHARisiko[]): SHARisiko[] {
  return [...prev.filter((r) => r.arbeidsfase || r.risikobeskrivelse), ...importerte];
}

// ─── PDF-innhold ─────────────────────────────────────────────────────────────

export function pdfInfoRader(prosjekt: SHAProsjekt): [string, string][] {
  return [
    ["Prosjektnavn", prosjekt.prosjektnavn],
    ["Adresse", prosjekt.adresse],
    ["Byggherre", prosjekt.byggherre + (prosjekt.byggherreOrgnr ? ` (org.nr: ${prosjekt.byggherreOrgnr})` : "")],
    ["Byggherre kontakt", `${prosjekt.byggherreKontakt}${prosjekt.byggherreEpost ? " · " + prosjekt.byggherreEpost : ""}`],
    ["SHA-koordinator (prosjektering)", `${prosjekt.shaKoordProsjektering}${prosjekt.shaKoordProsjekteringTlf ? " · " + prosjekt.shaKoordProsjekteringTlf : ""}`],
    ["SHA-koordinator (utførelse)", `${prosjekt.shaKoordUtforelse}${prosjekt.shaKoordUtforelseTlf ? " · " + prosjekt.shaKoordUtforelseTlf : ""}`],
    ["Planlagt oppstart", prosjekt.oppstart],
    ["Planlagt ferdigstillelse", prosjekt.ferdigstillelse],
    ["Kontrakttype", prosjekt.kontrakttype],
    ["Utarbeidet av", prosjekt.utarbeidetAv],
    ["Dato", prosjekt.utarbeidetDato],
  ];
}

export function pdfRisikoRader(risikoer: SHARisiko[]): string[][] {
  return risikoer.map((r) => {
    const prod = r.s * r.k;
    return [r.arbeidsfase, r.farekilder, r.risikobeskrivelse, String(r.s), String(r.k), String(prod), riskLabel(prod)];
  });
}

export function pdfTiltakRader(risikoer: SHARisiko[]): string[][] {
  return risikoer.map((r) => [r.risikobeskrivelse, r.tiltak, r.ansvarlig, r.frist, r.status]);
}

export function pdfFremdriftRader(fremdrift: SHAFremdrift[]): string[][] {
  return fremdrift.map((f) => [f.arbeidsfase, f.startdato, f.sluttdato, f.ansvarlig, f.notat]);
}

/** Uthevingsnivå for R-kolonnen i PDF: ≥ 15 rød, ≥ 6 brun, ellers ingen. */
export function pdfProduktUtheving(prod: number): "høy" | "moderat" | null {
  if (prod >= 15) return "høy";
  if (prod >= 6) return "moderat";
  return null;
}

export function pdfFilnavn(prosjektnavn: string): string {
  return `sha-plan-${(prosjektnavn || "ukjent").replace(/\s+/g, "-").toLowerCase()}.pdf`;
}
