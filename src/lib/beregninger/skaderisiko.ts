/**
 * Risikovurdering (NS 5815:2006) — ren beregnings- og klassifiseringslogikk,
 * flyttet ordrett fra SkaderisikoKalkulator.tsx.
 * K = max(K-verdier), R = S × K. Terskler: Lav R ≤ 5, Moderat 6–14, Høy R ≥ 15.
 */

// ─── Types ────────────────────────────────────────────────────────────────────

export interface GrunnlagRad {
  id: string;
  kode: string;
  besk: string;
}

export interface Grunnlag {
  usikkerhetsTyper: GrunnlagRad[];
  konsekvensTyper: GrunnlagRad[];
  evalStrategier: GrunnlagRad[];
  aversjonNivaer: GrunnlagRad[];
}

export type GrunnlagKey = keyof Grunnlag;

export interface Hendelse {
  id: string;
  prosessNr: string;
  prosessNavn: string;
  hendelseNr: string;
  arsak: string;
  usikkerhetsTyper: string[];
  sannsynlighet: number;
  konsBesk: string;
  kVerdier: Record<string, number>;   // key = konsekvenstype kode, value = 0-5
  naermereBesk: string;
  tiltak: string;
  ansvarlig: string;
  frist: string;
  visUtregning: boolean;
}

export interface Fase3State {
  plotProsess: Record<string, boolean>;
  plotUsikkerhet: Record<string, boolean>;
  plotKonsekvens: Record<string, boolean>;
  evalueringValg: string;
  aversjonValg: string;
  begrunnelse: string;
}

export interface ProsjektInfo {
  navn: string;
  dato: string;
  utfortAv: string;
  prosjektNr: string;
  revisjon: string;
}

export interface Fase4Rad {
  hendelseId: string;  // links to Hendelse.id
  sEtter: number;      // 0 = not set, 1-5
  kEtterVerdier: Record<string, number>;  // key = konsekvenstype kode, value = 0-5
  kommentar: string;
}

export type CellLabels = Record<string, { h: Hendelse; label: string }[]>;

// ─── Helpers ──────────────────────────────────────────────────────────────────

export function genId(): string {
  return Date.now().toString(36) + Math.random().toString(36).slice(2);
}

export function cellColor(val: number): string {
  if (val === 0) return "transparent";
  if (val === 1) return "#c6efce";
  if (val === 2) return "#ffeb9c";
  if (val === 3) return "#ffcc00";
  if (val === 4) return "#ffa500";
  return "#ff6b6b";
}

// NS 5815:2006: R = S × K — fargekoding basert på produktet
export function riskSumColor(r: number): string {
  if (r <= 0) return "transparent";
  if (r <= 5) return "#00B050";   // Grønn — Lav
  if (r <= 14) return "#FFC000";  // Amber — Moderat
  return "#FF0000";               // Rød   — Høy
}

export function riskSumLabel(r: number): string {
  if (r <= 0) return "–";
  if (r <= 5) return "Lav risiko";
  if (r <= 14) return "Moderat";
  return "Høy risiko";
}

// Tekstfarge på risiko-bakgrunn
export function riskTextColor(r: number): string {
  return r > 5 && r <= 14 ? "#333" : "#fff";
}

// Returns K_max from a kVerdier record
export function kMax(kVerdier: Record<string, number>): number {
  const vals = Object.values(kVerdier);
  return vals.length > 0 ? Math.max(0, ...vals) : 0;
}

// Returns the kode with the highest value (for matrix label)
export function dominantKode(kVerdier: Record<string, number>): string {
  let best = "";
  let bestVal = 0;
  for (const [k, v] of Object.entries(kVerdier)) {
    if (v > bestVal) { bestVal = v; best = k; }
    else if (v === bestVal && v > 0) { best = best ? `${best}/${k}` : k; }
  }
  return best;
}

export const STORAGE_KEY = "skaderisiko-v3";

// ─── NS 5815:2006 Standardmal ─────────────────────────────────────────────────
export const NS5815_MAL: Grunnlag = {
  usikkerhetsTyper: [
    { id: "mal-u1", kode: "T", besk: "Teknisk svikt" },
    { id: "mal-u2", kode: "O", besk: "Operasjonell feil" },
    { id: "mal-u3", kode: "H", besk: "Menneskelig feil" },
    { id: "mal-u4", kode: "E", besk: "Eksterne hendelser" },
    { id: "mal-u5", kode: "Y", besk: "Ytre miljøpåvirkning" },
  ],
  konsekvensTyper: [
    { id: "mal-k1", kode: "P", besk: "Personskade / HMS" },
    { id: "mal-k2", kode: "M", besk: "Materielle skader" },
    { id: "mal-k3", kode: "Ø", besk: "Økonomi / kostnad" },
    { id: "mal-k4", kode: "YM", besk: "Ytre miljø" },
  ],
  evalStrategier: [
    { id: "mal-e1", kode: "A", besk: "Unngå — eliminer risikoen" },
    { id: "mal-e2", kode: "R", besk: "Reduser sannsynlighet" },
    { id: "mal-e3", kode: "K", besk: "Reduser konsekvens" },
    { id: "mal-e4", kode: "O", besk: "Overfør — forsikring / kontrakt" },
    { id: "mal-e5", kode: "AK", besk: "Aksepter — dokumenter begrunnelse" },
  ],
  aversjonNivaer: [
    { id: "mal-a1", kode: "L", besk: "Lav — R ≤ 5, akseptabelt" },
    { id: "mal-a2", kode: "M", besk: "Moderat — R 6–14, ALARP-vurdering" },
    { id: "mal-a3", kode: "H", besk: "Høy — R ≥ 15, uakseptabelt, tiltak påkrevd" },
  ],
};

// ─── Referansetabeller (Fase 2) ───────────────────────────────────────────────
export const SANNSYNLIGHET_KLASSER: [number, string][] = [
  [1, "< 0,1% per år"],
  [2, "0,1–1% per år"],
  [3, "1–3% per år"],
  [4, "3–10% per år"],
  [5, "> 10% per år"],
];

export const KONSEKVENS_KLASSER: [number, string, string, string][] = [
  [1, "Skader uten fravær", "Små miljøskader", "K1 = Ufarlig"],
  [2, "Fravær < 10 dager", "Miljøskader. Rest tid < 1 år", "K2 = Farlig"],
  [3, "Fravær > 10 dager", "Betydelig. Rest tid 1–3 år", "K3 = Kritisk"],
  [4, "Alvorlige skader", "Alvorlig. Rest tid 3–10 år", "K4 = Meget kritisk"],
  [5, "Dødsfall", "Rest tid > 10 år", "K5 = Katastrofal"],
];

// Legende — NS 5815:2006
export const RISIKO_LEGENDE = [
  { col: "#00B050", label: "Lav  R ≤ 5" },
  { col: "#FFC000", label: "Moderat  R 6–14" },
  { col: "#FF0000", label: "Høy  R ≥ 15" },
];

// ─── Standardverdier ──────────────────────────────────────────────────────────
export function tomtGrunnlag(): Grunnlag {
  return { usikkerhetsTyper: [], konsekvensTyper: [], evalStrategier: [], aversjonNivaer: [] };
}

export function tomFase3(): Fase3State {
  return { plotProsess: {}, plotUsikkerhet: {}, plotKonsekvens: {}, evalueringValg: "", aversjonValg: "", begrunnelse: "" };
}

export function tomProsjektInfo(): ProsjektInfo {
  return { navn: "", dato: new Date().toLocaleDateString("sv-SE") /* lokal dato ÅÅÅÅ-MM-DD (toISOString gir UTC) */, utfortAv: "", prosjektNr: "", revisjon: "A" };
}

// ─── Utvalg av gyldige typer ──────────────────────────────────────────────────
/** Konsekvenstyper med både kode og beskrivelse (trimmet) — styrer K-kolonnene. */
export function gyldigeKonsekvensTyper(grunnlag: Grunnlag): GrunnlagRad[] {
  return grunnlag.konsekvensTyper.filter(r => r.kode.trim() && r.besk.trim());
}

/** Usikkerhetstyper med kode og beskrivelse (ikke trimmet, som i originalen). */
export function gyldigeUsikkerhetsTyper(grunnlag: Grunnlag): GrunnlagRad[] {
  return grunnlag.usikkerhetsTyper.filter((r) => r.kode && r.besk);
}

/** Konsekvenstyper for filtertabellen i Fase 3 (ikke trimmet, som i originalen). */
export function konsekvensTyperForFilter(grunnlag: Grunnlag): GrunnlagRad[] {
  return grunnlag.konsekvensTyper.filter((r) => r.kode && r.besk);
}

// ─── Fase 1: validering og filter ─────────────────────────────────────────────
export const FASE1_FEILMELDING =
  "Du må ha minst én Usikkerhetstype og én Konsekvenstype med både kode og beskrivelse.";

export function grunnlagErGyldig(grunnlag: Grunnlag): boolean {
  const hasU = grunnlag.usikkerhetsTyper.some((r) => r.kode.trim() && r.besk.trim());
  const hasK = grunnlag.konsekvensTyper.some((r) => r.kode.trim() && r.besk.trim());
  return !(!hasU || !hasK);
}

/** Initialiserer filtertilstanden — alle true. */
export function initFilter(grunnlag: Grunnlag, hendelser: Hendelse[]): Pick<Fase3State, "plotProsess" | "plotUsikkerhet" | "plotKonsekvens"> {
  const plotProsess: Record<string, boolean> = {};
  const uniqueProc = Array.from(new Set(hendelser.map((h) => h.prosessNavn)));
  uniqueProc.forEach((p) => { plotProsess[p] = true; });

  const plotUsikkerhet: Record<string, boolean> = {};
  grunnlag.usikkerhetsTyper.forEach((r) => { if (r.kode) plotUsikkerhet[r.kode] = true; });

  const plotKonsekvens: Record<string, boolean> = {};
  grunnlag.konsekvensTyper.forEach((r) => { if (r.kode) plotKonsekvens[r.kode] = true; });

  return { plotProsess, plotUsikkerhet, plotKonsekvens };
}

/** «Synkroniser filter»: legger nye prosesser/koder til filteret (true) uten å endre eksisterende valg. */
export function synkroniserFilter(f: Fase3State, hendelser: Hendelse[], grunnlag: Grunnlag): Fase3State {
  const uniqueProc = Array.from(new Set(hendelser.map((h) => h.prosessNavn)));
  const plotProsess = { ...f.plotProsess };
  uniqueProc.forEach((p) => { if (plotProsess[p] === undefined) plotProsess[p] = true; });
  const plotUsikkerhet = { ...f.plotUsikkerhet };
  grunnlag.usikkerhetsTyper.forEach((r) => {
    if (r.kode && plotUsikkerhet[r.kode] === undefined) plotUsikkerhet[r.kode] = true;
  });
  const plotKonsekvens = { ...f.plotKonsekvens };
  grunnlag.konsekvensTyper.forEach((r) => {
    if (r.kode && plotKonsekvens[r.kode] === undefined) plotKonsekvens[r.kode] = true;
  });
  return { ...f, plotProsess, plotUsikkerhet, plotKonsekvens };
}

// ─── Kaskadesletting av koder (Fase 1 → Fase 2/4) ─────────────────────────────
export function fjernKonsekvensKodeFraHendelser(hs: Hendelse[], kode: string): Hendelse[] {
  return hs.map((h) => ({
    ...h,
    kVerdier: Object.fromEntries(Object.entries(h.kVerdier).filter(([k]) => k !== kode)),
  }));
}

export function fjernKonsekvensKodeFraFase4(prev: Record<string, Fase4Rad>, kode: string): Record<string, Fase4Rad> {
  const result: Record<string, Fase4Rad> = {};
  for (const [hId, row] of Object.entries(prev)) {
    result[hId] = {
      ...row,
      kEtterVerdier: Object.fromEntries(Object.entries(row.kEtterVerdier).filter(([k]) => k !== kode)),
    };
  }
  return result;
}

export function fjernUsikkerhetsKodeFraHendelser(hs: Hendelse[], kode: string): Hendelse[] {
  return hs.map((h) => ({
    ...h,
    usikkerhetsTyper: h.usikkerhetsTyper.filter((k) => k !== kode),
  }));
}

// ─── Fase 2: nye/kopierte hendelser ───────────────────────────────────────────
/** Ny hendelse: arver prosess fra siste rad, hendelseNr = siste i samme prosess + 1. */
export function nyHendelse(hendelser: Hendelse[], id: string): Hendelse {
  const last = hendelser[hendelser.length - 1];
  const sameProsessHendelser = last
    ? hendelser.filter((h) => h.prosessNavn === last.prosessNavn)
    : [];
  const lastHendelseNr = sameProsessHendelser.length > 0
    ? parseInt(sameProsessHendelser[sameProsessHendelser.length - 1].hendelseNr || "0", 10)
    : 0;

  return {
    id,
    prosessNr: last?.prosessNr ?? "1",
    prosessNavn: last?.prosessNavn ?? "",
    hendelseNr: String(lastHendelseNr + 1),
    arsak: "",
    usikkerhetsTyper: [],
    sannsynlighet: 0,
    konsBesk: "",
    kVerdier: {},
    naermereBesk: "",
    tiltak: "",
    ansvarlig: "",
    frist: "",
    visUtregning: false,
  };
}

/** Setter inn en kopi rett etter originalen med hendelseNr + 1. */
export function dupliserHendelse(hs: Hendelse[], id: string, nyId: string): Hendelse[] {
  const idx = hs.findIndex((h) => h.id === id);
  if (idx < 0) return hs;
  const orig = hs[idx];
  const kopi: Hendelse = { ...orig, id: nyId, hendelseNr: String(parseInt(orig.hendelseNr || "0", 10) + 1), visUtregning: false };
  return [...hs.slice(0, idx + 1), kopi, ...hs.slice(idx + 1)];
}

// ─── Lagring: migrering av gammelt format ─────────────────────────────────────
export function migrerHendelser(hendelser: (Hendelse & { kHelse?: number; kPerson?: number })[]): Hendelse[] {
  return hendelser.map((h) => {
    // Migrate old format
    const kVerdier: Record<string, number> = h.kVerdier ?? {};
    if (!h.kVerdier) {
      if (h.kHelse) kVerdier["H"] = h.kHelse;
      if (h.kPerson) kVerdier["S"] = h.kPerson;
    }
    return { ...h, kVerdier, visUtregning: false, ansvarlig: h.ansvarlig ?? "", frist: h.frist ?? "" };
  });
}

export function migrerFase4Data(fase4Data: Record<string, Fase4Rad & { khEtter?: number; kpEtter?: number }>): Record<string, Fase4Rad> {
  const migrated: Record<string, Fase4Rad> = {};
  for (const [id, row] of Object.entries(fase4Data)) {
    const kEtterVerdier: Record<string, number> = row.kEtterVerdier ?? {};
    if (!row.kEtterVerdier) {
      if (row.khEtter) kEtterVerdier["H"] = row.khEtter;
      if (row.kpEtter) kEtterVerdier["S"] = row.kpEtter;
    }
    migrated[id] = { ...row, kEtterVerdier };
  }
  return migrated;
}

/** JSON-import: hendelser normaliseres (utregning lukket, manglende ansvarlig/frist = ""). */
export function normaliserImporterteHendelser(hendelser: Hendelse[]): Hendelse[] {
  return hendelser.map((h: Hendelse) => ({ ...h, visUtregning: false, ansvarlig: h.ansvarlig ?? "", frist: h.frist ?? "" }));
}

// ─── Fase 2: risikoscore og utregning ─────────────────────────────────────────
/** R = S × K_max, 0 når S eller K mangler. */
export function risikoScore(h: Hendelse): number {
  const kMaxVal = kMax(h.kVerdier);
  return h.sannsynlighet > 0 && kMaxVal > 0 ? h.sannsynlighet * kMaxVal : 0;
}

/** Verdier og KaTeX-uttrykk for utregningspanelet under en hendelse i Fase 2. */
export function fase2Utregning(h: Hendelse, gyldigeKTyper: GrunnlagRad[]) {
  const kMaxVal = kMax(h.kVerdier);
  const s = h.sannsynlighet || 0;
  const r = s > 0 && kMaxVal > 0 ? s * kMaxVal : 0;
  // Klassifiseres på R (som risikotabellen), ikke på S + K
  const color = r > 0 ? riskSumColor(r) : "#eee";
  const label = r > 0 ? riskSumLabel(r) : "–";

  const kValuesStr = gyldigeKTyper.map(kt => `K_{${kt.kode}} = ${h.kVerdier[kt.kode] || 0}`).join(", ");
  const kMaxFormula = `K = \\max(${gyldigeKTyper.map(kt => h.kVerdier[kt.kode] || 0).join(",\\,")})`;

  return {
    kMaxVal, s, r, color, label, kValuesStr,
    steg1: `${kMaxFormula} = ${kMaxVal}`,
    steg2: `R = S \\times K = ${s} \\times ${kMaxVal} = ${r}`,
    steg3: `R = ${r} \\Rightarrow \\text{${label}}`,
    textColor: riskTextColor(r),
  };
}

// ─── Fase 3: matrise ──────────────────────────────────────────────────────────
export function unikeProsesser(hendelser: Hendelse[]): string[] {
  return Array.from(new Set(hendelser.map((h) => h.prosessNavn))).filter(Boolean);
}

export function visteProsesserTekst(uniqueProsesser: string[], fase3: Fase3State): string {
  const activeProc = uniqueProsesser.filter((p) => fase3.plotProsess[p] !== false);
  return `Viser ${activeProc.length} av ${uniqueProsesser.length} prosesser`;
}

// Build cell labels for Fase 2 (original) data
export function byggFase2CellLabels(hendelser: Hendelse[], fase3: Fase3State, gyldigeKTyper: GrunnlagRad[]): CellLabels {
  const cellLabels: CellLabels = {};
  hendelser.forEach((h) => {
    if (fase3.plotProsess[h.prosessNavn] === false) return;
    const hasU =
      h.usikkerhetsTyper.length === 0 ||
      h.usikkerhetsTyper.some((k) => fase3.plotUsikkerhet[k] !== false);
    if (!hasU) return;
    const kMaxVal = kMax(h.kVerdier);
    if (!h.sannsynlighet || !kMaxVal) return;

    // konsPass: at least one of the hendelse's K types is checked
    let konsPass = false;
    for (const [kode, val] of Object.entries(h.kVerdier)) {
      if (val > 0 && fase3.plotKonsekvens[kode] !== false) {
        konsPass = true;
        break;
      }
    }
    if (gyldigeKTyper.length === 0) konsPass = true;
    if (!konsPass) return;

    const domKode = dominantKode(h.kVerdier);
    const label = `${h.prosessNr}:${h.hendelseNr}${domKode ? "-" + domKode : ""}`;
    const key = `${h.sannsynlighet}-${kMaxVal}`;
    if (!cellLabels[key]) cellLabels[key] = [];
    cellLabels[key].push({ h, label });
  });
  return cellLabels;
}

// Build cell labels for Fase 4 (after measures) data
export function byggFase4CellLabels(
  hendelser: Hendelse[],
  fase3: Fase3State,
  fase4Data: Record<string, Fase4Rad>,
  gyldigeKTyper: GrunnlagRad[]
): CellLabels {
  const cellLabels: CellLabels = {};
  hendelser.forEach((h) => {
    if (fase3.plotProsess[h.prosessNavn] === false) return;
    const hasU =
      h.usikkerhetsTyper.length === 0 ||
      h.usikkerhetsTyper.some((k) => fase3.plotUsikkerhet[k] !== false);
    if (!hasU) return;

    // f4 konsPass
    let konsPassEtter = false;
    const f4 = fase4Data[h.id];
    if (!f4 || f4.sEtter === 0) return;

    for (const [kode, val] of Object.entries(f4.kEtterVerdier)) {
      if (val > 0 && fase3.plotKonsekvens[kode] !== false) {
        konsPassEtter = true;
        break;
      }
    }
    if (gyldigeKTyper.length === 0) konsPassEtter = true;
    if (!konsPassEtter) return;

    const kMaxEtterVal = kMax(f4.kEtterVerdier);
    if (!kMaxEtterVal) return;
    const domKodeEtter = dominantKode(f4.kEtterVerdier);
    const label = `${h.prosessNr}:${h.hendelseNr}${domKodeEtter ? "-" + domKodeEtter : ""}'`;
    const key = `${f4.sEtter}-${kMaxEtterVal}`;
    if (!cellLabels[key]) cellLabels[key] = [];
    cellLabels[key].push({ h, label });
  });
  return cellLabels;
}

export function harFase4Data(fase4Data: Record<string, Fase4Rad>): boolean {
  return Object.values(fase4Data).some((r) => r.sEtter > 0);
}

// ─── Fase 4: restrisiko ───────────────────────────────────────────────────────
export function tomFase4Rad(hendelseId: string): Fase4Rad {
  return { hendelseId, sEtter: 0, kEtterVerdier: {}, kommentar: "" };
}

/** Telling per fargenivå og ΔR-totaler (samme uttrykk brukes på siden og i PDF-en). */
export function fase4Oppsummering(hendelser: Hendelse[], fase4Data: Record<string, Fase4Rad>) {
  const f4Rows = hendelser.map((h) => fase4Data[h.id]).filter(Boolean) as Fase4Rad[];
  const greenCount = f4Rows.filter(
    (r) => r.sEtter > 0 && r.sEtter * kMax(r.kEtterVerdier) <= 5
  ).length;
  const yellowCount = f4Rows.filter((r) => {
    const rP = r.sEtter * kMax(r.kEtterVerdier);
    return r.sEtter > 0 && rP >= 6 && rP <= 14;
  }).length;
  const redCount = f4Rows.filter(
    (r) => r.sEtter > 0 && r.sEtter * kMax(r.kEtterVerdier) >= 15
  ).length;

  // Delta-oversikt totals
  const sigmaRFor = hendelser.reduce((sum, h) => sum + h.sannsynlighet * kMax(h.kVerdier), 0);
  const sigmaREtter = hendelser.reduce((sum, h) => {
    const f4 = fase4Data[h.id];
    return sum + (f4?.sEtter ? f4.sEtter * kMax(f4.kEtterVerdier) : 0);
  }, 0);
  const deltaTotal = sigmaRFor - sigmaREtter;
  const pctTotalRed = sigmaRFor > 0 ? (deltaTotal / sigmaRFor) * 100 : 0;
  const kritiskEtterCount = hendelser.filter((h) => {
    const f4 = fase4Data[h.id];
    return f4?.sEtter && f4.sEtter * kMax(f4.kEtterVerdier) >= 15;
  }).length;

  return { greenCount, yellowCount, redCount, sigmaRFor, sigmaREtter, deltaTotal, pctTotalRed, kritiskEtterCount };
}

/** Verdier for én rad i Fase 4-tabellen. */
export function fase4RadVerdier(h: Hendelse, f4: Fase4Rad | undefined) {
  const kMaxFor = kMax(h.kVerdier);
  const rFor = h.sannsynlighet * kMaxFor;
  const kMaxEtter = kMax(f4?.kEtterVerdier ?? {});
  const rEtter = (f4?.sEtter || 0) * kMaxEtter;
  const deltaR = f4?.sEtter ? rFor - rEtter : null;
  const pctRed = deltaR !== null && rFor > 0 ? (deltaR / rFor) * 100 : null;
  const statusLabel = f4?.sEtter ? riskSumLabel(rEtter) : "–";
  const statusColor = f4?.sEtter ? riskSumColor(rEtter) : "#eee";
  const isKritisk = !!(f4?.sEtter && rEtter >= 15);
  return { kMaxFor, rFor, kMaxEtter, rEtter, deltaR, pctRed, statusLabel, statusColor, isKritisk };
}

export function deltaRTekst(deltaR: number | null): string {
  return deltaR === null ? "–" : deltaR > 0 ? `↓ ${deltaR}` : deltaR < 0 ? `↑ ${Math.abs(deltaR)}` : "0";
}

export function pctRedTekst(pctRed: number | null): string {
  return pctRed === null ? "–" : `${pctRed.toFixed(0)}%`;
}

/** KaTeX-uttrykk for utregningspanelet i Fase 4. */
export function fase4Formler(
  gyldigeKTyper: GrunnlagRad[],
  f4: Fase4Rad,
  v: { kMaxEtter: number; rFor: number; rEtter: number; pctRed: number | null }
) {
  return {
    k: `K' = \\max(${gyldigeKTyper.map(kt => f4.kEtterVerdier[kt.kode] ?? 0).join(",\\,")}) = ${v.kMaxEtter}`,
    r: `R' = ${f4.sEtter} \\times ${v.kMaxEtter} = ${v.rEtter}`,
    delta: `\\Delta R = ${v.rFor} - ${v.rEtter} = ${v.rFor - v.rEtter}`,
    pct: v.pctRed !== null ? `\\frac{\\Delta R}{R} = ${v.pctRed.toFixed(1)}\\%` : null,
  };
}

// ─── PDF-innhold ──────────────────────────────────────────────────────────────
export function pdfFotTekst(prosjektInfo: ProsjektInfo, pageNum: number, total: number): string {
  return `Side ${pageNum} av ${total}${prosjektInfo.prosjektNr ? ` | ProsjektNr: ${prosjektInfo.prosjektNr}` : ""}${prosjektInfo.revisjon ? ` | Rev.: ${prosjektInfo.revisjon}` : ""}`;
}

export function fase2PdfHode(kTyper: GrunnlagRad[]): string[] {
  return ["PNr", "Prosess", "HNr", "Årsak", "Usikkerhetstype", "S",
    ...kTyper.map(kt => `K: ${kt.kode}`),
    "K'", "R", "Tiltak", "Ansvarlig", "Frist"];
}

export function fase2PdfRader(hendelser: Hendelse[], kTyper: GrunnlagRad[]): (string | number)[][] {
  return hendelser.map((h) => {
    const kMaxVal = kMax(h.kVerdier);
    const r = h.sannsynlighet > 0 && kMaxVal > 0 ? h.sannsynlighet * kMaxVal : 0;
    return [
      h.prosessNr,
      h.prosessNavn,
      h.hendelseNr,
      h.arsak,
      h.usikkerhetsTyper.join(", "),
      h.sannsynlighet || "–",
      ...kTyper.map(kt => String(h.kVerdier[kt.kode] || "–")),
      String(kMaxVal || "–"),
      String(r || "–"),
      h.tiltak,
      h.ansvarlig || "–",
      h.frist || "–",
    ];
  });
}

export function fase2PdfRKolonne(kTyper: GrunnlagRad[]): number {
  return 6 + kTyper.length + 1; // S col=5, then k cols, then K', then R
}

/** Fyll-/tekstfarge for R-cellen i Fase 2-tabellen i PDF-en (null = ingen farge). */
export function fase2PdfRCelle(h: Hendelse): { fillColor: string; textColor: string } | null {
  const kMaxVal = kMax(h.kVerdier);
  const rVal = h.sannsynlighet * kMaxVal;
  if (rVal > 0) {
    const col = riskSumColor(rVal);
    return { fillColor: col, textColor: rVal <= 14 && rVal > 5 ? "#000000" : "#ffffff" };
  }
  return null;
}

export function hexTilRgb(col: string): [number, number, number] {
  const r = parseInt(col.slice(1, 3), 16);
  const g = parseInt(col.slice(3, 5), 16);
  const b = parseInt(col.slice(5, 7), 16);
  return [r, g, b];
}

/** Etiketter «PNr:HNr» per celle «S-K» i matrisen før tiltak (PDF). */
export function pdfCellLabels(hendelser: Hendelse[]): Record<string, string[]> {
  const cellLabels: Record<string, string[]> = {};
  hendelser.forEach((h) => {
    const kMaxVal = kMax(h.kVerdier);
    if (!h.sannsynlighet || !kMaxVal) return;
    const cellKey = `${h.sannsynlighet}-${kMaxVal}`;
    const label = `${h.prosessNr}:${h.hendelseNr}`;
    if (!cellLabels[cellKey]) cellLabels[cellKey] = [];
    cellLabels[cellKey].push(label);
  });
  return cellLabels;
}

/** Etiketter per celle «S'-K'» i restrisikomatrisen (PDF). */
export function pdfRestCellLabels(hendelser: Hendelse[], fase4Data: Record<string, Fase4Rad>): Record<string, string[]> {
  const restCellLabels: Record<string, string[]> = {};
  hendelser.forEach((h) => {
    const f4 = fase4Data[h.id];
    if (!f4?.sEtter) return;
    const kMaxEtter = kMax(f4.kEtterVerdier);
    if (!kMaxEtter) return;
    const cellKey = `${f4.sEtter}-${kMaxEtter}`;
    const label = `${h.prosessNr}:${h.hendelseNr}`;
    if (!restCellLabels[cellKey]) restCellLabels[cellKey] = [];
    restCellLabels[cellKey].push(label);
  });
  return restCellLabels;
}

export function pdfEvalueringTekster(grunnlag: Grunnlag, fase3: Fase3State) {
  const evalRow = grunnlag.evalStrategier.find((r) => r.kode === fase3.evalueringValg);
  const aversRow = grunnlag.aversjonNivaer.find((r) => r.kode === fase3.aversjonValg);
  return {
    evaluering: `Evalueringsstrategi: ${evalRow ? `${evalRow.kode} – ${evalRow.besk}` : "Ikke valgt"}`,
    aversjon: `Risikoaversjon: ${aversRow ? `${aversRow.kode} – ${aversRow.besk}` : "Ikke valgt"}`,
    begrunnelse: fase3.begrunnelse ? `Begrunnelse: ${fase3.begrunnelse}` : null,
  };
}

export function fase4PdfHode(kTyper: GrunnlagRad[]): string[] {
  return ["Nr", "Prosess", "Hendelse", "S'",
    ...kTyper.map(kt => `K': ${kt.kode}`),
    "K'", "R'", "ΔR", "%Red", "Status", "Kommentar"];
}

export function fase4PdfRader(hendelser: Hendelse[], fase4Data: Record<string, Fase4Rad>, kTyper: GrunnlagRad[]): string[][] {
  return hendelser.map((h) => {
    const f4 = fase4Data[h.id];
    const kMaxFor = kMax(h.kVerdier);
    const rFor = h.sannsynlighet * kMaxFor;
    if (!f4 || f4.sEtter === 0) return [
      `${h.prosessNr}:${h.hendelseNr}`, h.prosessNavn, h.arsak.slice(0, 40),
      "–",
      ...kTyper.map(() => "–"),
      "–", "–", "–", "–", "Ikke vurdert", f4?.kommentar || "",
    ];
    const kMaxEtter = kMax(f4.kEtterVerdier);
    const rEtter = f4.sEtter * kMaxEtter;
    const deltaR = rFor - rEtter;
    const pct = rFor > 0 ? ((deltaR / rFor) * 100).toFixed(0) + "%" : "–";
    return [
      `${h.prosessNr}:${h.hendelseNr}`, h.prosessNavn, h.arsak.slice(0, 40),
      String(f4.sEtter),
      ...kTyper.map(kt => String(f4.kEtterVerdier[kt.kode] || "–")),
      String(kMaxEtter), String(rEtter),
      deltaR > 0 ? `- ${deltaR}` : deltaR < 0 ? `+ ${Math.abs(deltaR)}` : "0",
      pct, riskSumLabel(rEtter), f4.kommentar,
    ];
  });
}

export function fase4PdfRKolonne(kTyper: GrunnlagRad[]): number {
  return 4 + kTyper.length + 1; // Nr,Prosess,Hendelse,S' = 4 base cols, then k cols, then K', then R'
}

/** Farge for R'-cellen i Fase 4-tabellen i PDF-en, lest fra radens S'- og K'-tekst (null = ingen farge). */
export function fase4PdfRFarge(rowData: string[], kTyper: GrunnlagRad[]): number[] | null {
  const s = parseFloat(rowData[3] as string);
  const kIdx = 4 + kTyper.length;
  const k = parseFloat(rowData[kIdx] as string);
  if (!isNaN(s) && !isNaN(k) && s > 0) {
    const rProd = s * k;
    const color = rProd <= 5 ? [0, 176, 80] : rProd <= 14 ? [255, 192, 0] : [255, 0, 0];
    return color;
  }
  return null;
}
