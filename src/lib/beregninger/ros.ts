/**
 * ROS-analyse — ren beregnings- og klassifiseringslogikk (flyttet ordrett fra ROSAnalyse.tsx).
 * R = S × K. Terskler: HØY R ≥ 15, MIDDELS 8 ≤ R < 15, LAV R < 8.
 */

/* ─── Typer ──────────────────────────────────────────────────────────────── */
export type StatusType = "planlagt" | "pågår" | "gjennomført";
export type FilterType  = "alle" | "høy" | "middels" | "lav";

export interface ROSRad {
  id: string;
  aktivitet: string;
  faremoment: string;
  s: number;
  k: number;
  tiltak: string;
  ansvarlig: string;
  frist: string;
  status: StatusType;
  s_ny: number;
  k_ny: number;
}

/* ─── Hjelpere ───────────────────────────────────────────────────────────── */
export function lagId() { return Math.random().toString(36).slice(2, 9); }

export function lagRad(overrides?: Partial<ROSRad>): ROSRad {
  return {
    id: lagId(), aktivitet: "", faremoment: "",
    s: 1, k: 1, tiltak: "", ansvarlig: "",
    frist: "", status: "planlagt", s_ny: 1, k_ny: 1,
    ...overrides,
  };
}

/** Migrer gamle rader (uten nye felt) til ny struktur — brukes for både Firestore-kladd og sessionStorage. */
export function migrerRader(rader: Partial<ROSRad>[]): ROSRad[] {
  return rader.map(r => ({ ...lagRad(), ...r }));
}

export function risikofarge(r: number): { bg: string; text: string } {
  if (r >= 15) return { bg: "#fee2e2", text: "#dc2626" };
  if (r >= 8)  return { bg: "#fef3c7", text: "#d97706" };
  return             { bg: "#dcfce7", text: "#16a34a" };
}
export function risikoLabel(r: number): string {
  if (r >= 15) return "HØY";
  if (r >= 8)  return "MIDDELS";
  return "LAV";
}
export function statusFarge(s: StatusType): { bg: string; text: string; border: string } {
  if (s === "gjennomført") return { bg: "#dcfce7", text: "#16a34a", border: "#86efac" };
  if (s === "pågår")       return { bg: "#fef3c7", text: "#d97706", border: "#fde68a" };
  return                          { bg: "#eff6ff", text: "#1d4ed8", border: "#bfdbfe" };
}
export function statusLabel(s: StatusType): string {
  if (s === "gjennomført") return "Gjennomført";
  if (s === "pågår")       return "Pågår";
  return "Planlagt";
}
export function hexToRgb(hex: string): [number, number, number] {
  return [parseInt(hex.slice(1,3),16), parseInt(hex.slice(3,5),16), parseInt(hex.slice(5,7),16)];
}

/** Risikotall før og etter tiltak for én rad. */
export function radRisiko(r: ROSRad): { risk: number; riskNy: number } {
  const risk   = r.s   * r.k;
  const riskNy = r.s_ny * r.k_ny;
  return { risk, riskNy };
}

/* ─── Standardrad ────────────────────────────────────────────────────────── */
export const STANDARD_RAD = lagRad({
  aktivitet: "Arbeid i høyden", faremoment: "Fall fra stillas",
  s: 2, k: 5, tiltak: "Fallsikring, sikkerhetsnett, verneutstyr",
  ansvarlig: "Arbeidsleder", status: "planlagt", s_ny: 1, k_ny: 2,
});

/* ─── Statistikk ─────────────────────────────────────────────────────────── */
export function risikoStatistikk(rader: ROSRad[]) {
  const høyRisiko    = rader.filter(r => r.s * r.k >= 15).length;
  const middelRisiko = rader.filter(r => { const v = r.s * r.k; return v >= 8 && v < 15; }).length;
  const lavRisiko    = rader.filter(r => r.s * r.k < 8).length;
  const gjennomført  = rader.filter(r => r.status === "gjennomført").length;
  return { høyRisiko, middelRisiko, lavRisiko, gjennomført };
}

export function lagPieData(høyRisiko: number, middelRisiko: number, lavRisiko: number) {
  return [
    { name: "HØY",    value: høyRisiko },
    { name: "MIDDELS", value: middelRisiko },
    { name: "LAV",    value: lavRisiko },
  ].filter(d => d.value > 0);
}

/* ─── Filtrerte rader ────────────────────────────────────────────────────── */
export function filtrerRader(rader: ROSRad[], filter: FilterType): ROSRad[] {
  if (filter === "alle")    return rader;
  if (filter === "høy")     return rader.filter(r => r.s * r.k >= 15);
  if (filter === "middels") return rader.filter(r => { const v = r.s * r.k; return v >= 8 && v < 15; });
  return rader.filter(r => r.s * r.k < 8);
}

/* ─── Matrise-teller: antall risikoer per (s, k) ─────────────────────────── */
export function tellMatrise(rader: ROSRad[]): Record<string, number> {
  const m: Record<string, number> = {};
  rader.forEach(r => {
    const key = `${r.s}-${r.k}`;
    m[key] = (m[key] ?? 0) + 1;
  });
  return m;
}

/* ─── Tiltaksstatus ──────────────────────────────────────────────────────── */
export function statusAndel(rader: ROSRad[], s: StatusType): { count: number; pct: number } {
  const count = rader.filter(r => r.status === s).length;
  const pct   = rader.length > 0 ? Math.round(count / rader.length * 100) : 0;
  return { count, pct };
}

/** HØY risiko (før tiltak) der tiltaket ikke er gjennomført. */
export function høyRisikoIkkeGjennomført(rader: ROSRad[]): ROSRad[] {
  return rader.filter(r => r.s * r.k >= 15 && r.status !== "gjennomført");
}

/* ─── PDF-data ───────────────────────────────────────────────────────────── */
export function pdfDato(prosjektDato: string): string {
  return prosjektDato
    ? prosjektDato.split("-").reverse().join(".")
    : new Date().toLocaleDateString("nb-NO");
}

/** Nøkkeltall-bokser i PDF (verdier). Fargene settes av komponenten. */
export function pdfNøkkeltall(rader: ROSRad[]): { label: string; value: number }[] {
  return [
    { label: "Totalt", value: rader.length },
    { label: "HØY risiko", value: rader.filter(r => r.s * r.k >= 15).length },
    { label: "MIDDELS", value: rader.filter(r => { const v=r.s*r.k; return v>=8&&v<15; }).length },
    { label: "LAV risiko", value: rader.filter(r => r.s * r.k < 8).length },
    { label: "Gjennomført", value: rader.filter(r => r.status === "gjennomført").length },
  ];
}

export function pdfTabellRader(rader: ROSRad[]): (string | number)[][] {
  return rader.map((r, i) => {
    const risk   = r.s   * r.k;
    const riskNy = r.s_ny * r.k_ny;
    return [
      i + 1,
      r.aktivitet  || "—",
      r.faremoment || "—",
      r.s, r.k, risk,
      r.tiltak    || "—",
      r.ansvarlig || "—",
      r.frist     || "—",
      statusLabel(r.status),
      r.s_ny, r.k_ny, riskNy,
    ];
  });
}

export function pdfFilnavn(prosjektNavn: string, datoDisplay: string): string {
  const safe = (s: string) => s.replace(/[^a-zA-Z0-9æøåÆØÅ]/g, "_").slice(0, 30);
  return `ByggNexus_ROS_${safe(prosjektNavn || "Ukjent")}_${datoDisplay.replace(/\./g, "-")}.pdf`;
}
