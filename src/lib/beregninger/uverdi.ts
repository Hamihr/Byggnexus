/* U-verdi (NS-EN ISO 6946 / TEK17) – ren beregningslogikk flyttet uendret fra UVerdiKalkulator.tsx */

/* ── Types ── */
export type AirDirection = "horisontal" | "opp" | "ned";
export type Tek17Type = "yttervegg" | "tak" | "gulv-fri" | "gulv-grunn" | "vindu";
export type Tek17Status = "tiltaks" | "minstekrav" | "ingen";

export interface Layer {
  id: number;
  material: string;
  lambda: number;
  lambdaOverride: boolean;
  thickness: number; // mm
  airDirection?: AirDirection;
}

/* ── Materialbibliotek (Glava/Rockwool + NS-EN ISO 10456) ── */
export const MATERIALS: { label: string; lambda: number; gruppe: string }[] = [
  { label: "Mineralull (standard)",       lambda: 0.036, gruppe: "Isolasjon" },
  { label: "Mineralull (lav λ)",          lambda: 0.033, gruppe: "Isolasjon" },
  { label: "Steinull",                    lambda: 0.034, gruppe: "Isolasjon" },
  { label: "EPS",                         lambda: 0.038, gruppe: "Isolasjon" },
  { label: "XPS",                         lambda: 0.034, gruppe: "Isolasjon" },
  { label: "Polyuretan PUR/PIR",          lambda: 0.025, gruppe: "Isolasjon" },
  { label: "Trefiberisolasjon",           lambda: 0.040, gruppe: "Isolasjon" },
  { label: "Betong",                      lambda: 1.70,  gruppe: "Betong/Murverk" },
  { label: "Lettbetong",                  lambda: 0.30,  gruppe: "Betong/Murverk" },
  { label: "Murverk",                     lambda: 0.79,  gruppe: "Betong/Murverk" },
  { label: "Teglstein",                   lambda: 0.60,  gruppe: "Betong/Murverk" },
  { label: "Kalk/sementpuss",             lambda: 0.87,  gruppe: "Betong/Murverk" },
  { label: "Treverk/Konstruksjonsvirke",  lambda: 0.13,  gruppe: "Tre/Plater" },
  { label: "Gipsplate",                   lambda: 0.25,  gruppe: "Tre/Plater" },
  { label: "Trefiberpanel",               lambda: 0.13,  gruppe: "Tre/Plater" },
  { label: "Kryssfinér",                  lambda: 0.14,  gruppe: "Tre/Plater" },
  { label: "OSB-plate",                   lambda: 0.13,  gruppe: "Tre/Plater" },
  { label: "Luft",                        lambda: 0,     gruppe: "" },
  { label: "Annet",                       lambda: 0,     gruppe: "" },
];

export function lambdaForMaterial(name: string): number {
  return MATERIALS.find((m) => m.label === name)?.lambda ?? 0;
}

/* ── Luftlag: fast R per NS-EN ISO 6946:2017 Tabell 2 ── */
export const AIR_R: Record<AirDirection, number> = { horisontal: 0.18, opp: 0.13, ned: 0.22 };
export const AIR_DIR_LABELS: Record<AirDirection, string> = {
  horisontal: "Horisontal varmestrøm (vegg) — R = 0,18",
  opp:        "Oppadgående varmestrøm (tak) — R = 0,13",
  ned:        "Nedadgående varmestrøm (gulv) — R = 0,22",
};

/* ── ΔU_tb forhåndsvalg per NS-EN ISO 14683 ── */
export const DELTA_PRESETS = [
  { value: 0.02, label: "0,02 W/m²K — Detaljerte kuldebroberegninger utført" },
  { value: 0.05, label: "0,05 W/m²K — Standard (NS-EN ISO 14683)" },
  { value: 0.10, label: "0,10 W/m²K — Forenklet / eldre konstruksjon" },
];
export const DELTA_PRESET_VALUES = DELTA_PRESETS.map((p) => p.value);

/* ── TEK17 §14-3 minstekrav + §14-2(2) tiltaksmodellen (boliger) ── */
export const TEK17_GRENSER: Record<Tek17Type, { minstekrav: number; tiltaksmodell: number; label: string }> = {
  yttervegg:    { minstekrav: 0.22, tiltaksmodell: 0.18, label: "Yttervegg" },
  tak:          { minstekrav: 0.18, tiltaksmodell: 0.13, label: "Tak/loft" },
  "gulv-fri":   { minstekrav: 0.18, tiltaksmodell: 0.13, label: "Gulv mot det fri" },
  "gulv-grunn": { minstekrav: 0.18, tiltaksmodell: 0.10, label: "Gulv mot grunn/kjeller" },
  vindu:        { minstekrav: 1.20, tiltaksmodell: 0.80, label: "Vindu/glassdør (inkl. karm)" },
};

/* ── Auto Rsi/Rse per konstruksjonstype (ISO 6946 Tabell 1) ── */
export const RSI_RSE_DEFAULTS: Record<Tek17Type, { rsi: number; rse: number }> = {
  yttervegg:    { rsi: 0.13, rse: 0.04 },
  tak:          { rsi: 0.10, rse: 0.04 },
  "gulv-fri":   { rsi: 0.13, rse: 0.04 },
  "gulv-grunn": { rsi: 0.17, rse: 0.00 },
  vindu:        { rsi: 0.13, rse: 0.04 },
};

/* ── SVG lag-farger ── */
export const LAYER_COLORS = [
  "#c8e6c9", "#ffe082", "#b3e5fc", "#f8bbd0",
  "#d1c4e9", "#ffccbc", "#b2dfdb", "#fce4ec",
  "#e8f5e9", "#fff9c4",
];

/* ── Eksempel-konstruksjoner ── */
export const TEK17_WALL: Omit<Layer, "id">[] = [
  { material: "Gipsplate",                 lambda: 0.25,  lambdaOverride: false, thickness: 13  },
  { material: "Mineralull (standard)",     lambda: 0.036, lambdaOverride: false, thickness: 198 },
  { material: "OSB-plate",                 lambda: 0.13,  lambdaOverride: false, thickness: 12  },
  { material: "Annet",                     lambda: 0.35,  lambdaOverride: true,  thickness: 3   },
  { material: "Treverk/Konstruksjonsvirke", lambda: 0.13, lambdaOverride: false, thickness: 23  },
];
export const TEK17_TAK: Omit<Layer, "id">[] = [
  { material: "Gipsplate",             lambda: 0.25,  lambdaOverride: false, thickness: 13  },
  { material: "Mineralull (standard)", lambda: 0.036, lambdaOverride: false, thickness: 350 },
  { material: "OSB-plate",             lambda: 0.13,  lambdaOverride: false, thickness: 18  },
];
export const TEK17_GULV: Omit<Layer, "id">[] = [
  { material: "Betong", lambda: 1.70,  lambdaOverride: false, thickness: 100 },
  { material: "EPS",    lambda: 0.038, lambdaOverride: false, thickness: 250 },
  { material: "Betong", lambda: 1.70,  lambdaOverride: false, thickness: 60  },
];
// NS 3700 passivhus yttervegg — U ≈ 0,11 W/m²K
export const PASSIVHUS_WALL: Omit<Layer, "id">[] = [
  { material: "Gipsplate",                  lambda: 0.25,  lambdaOverride: false, thickness: 13  },
  { material: "Mineralull (standard)",      lambda: 0.036, lambdaOverride: false, thickness: 300 },
  { material: "OSB-plate",                  lambda: 0.13,  lambdaOverride: false, thickness: 12  },
  { material: "Treverk/Konstruksjonsvirke", lambda: 0.13,  lambdaOverride: false, thickness: 23  },
];

/* ── Beregninger ── */
export function beregnLagR(layers: Layer[]): number[] {
  return layers.map((l) =>
    l.material === "Luft"
      ? AIR_R[l.airDirection ?? "horisontal"]
      : l.lambda > 0 && !isNaN(l.lambda) ? (l.thickness / 1000) / l.lambda : 0
  );
}

export function beregnRTot(rsi: number, rse: number, layerR: number[]): number {
  return rsi + layerR.reduce((a, b) => a + b, 0) + rse;
}

export function beregnU(rTot: number): number {
  return rTot > 0 ? 1 / rTot : 0;
}

export function beregnUKorr(uValue: number, deltaUTb: number): number {
  return uValue + deltaUTb;
}

export function finnUgyldigeLag(layers: Layer[]): Layer[] {
  return layers.filter((l) =>
    l.material !== "Luft" && l.material !== "Annet" &&
    (l.thickness <= 0 || l.lambda <= 0 || isNaN(l.lambda))
  );
}

/* TEK17 tre-nivå sjekk */
export function tek17Kontroll(uKorr: number, tek17Type: Tek17Type) {
  const grense = TEK17_GRENSER[tek17Type];
  const passesTiltaksmodell = uKorr <= grense.tiltaksmodell;
  const passesMinstekrav    = uKorr <= grense.minstekrav;
  const tek17Status: Tek17Status = passesTiltaksmodell ? "tiltaks" : passesMinstekrav ? "minstekrav" : "ingen";
  return { grense, passesTiltaksmodell, passesMinstekrav, tek17Status };
}

/* Isolasjonstips — mangler X mm for tiltaksmodellen */
export function isolasjonsTips(
  tek17Status: Tek17Status,
  layers: Layer[],
  grense: { tiltaksmodell: number },
  deltaUTb: number,
  rTot: number,
): { mm: number; material: string } | null {
  if (tek17Status === "tiltaks") return null;
  const isolasjonsLag = layers.filter((l) => MATERIALS.find((m) => m.label === l.material && m.gruppe === "Isolasjon"));
  if (isolasjonsLag.length === 0) return null;
  const lastIso = isolasjonsLag[isolasjonsLag.length - 1];
  const targetU = grense.tiltaksmodell - deltaUTb;
  if (targetU <= 0) return null;
  const targetRtot = 1 / targetU;
  const extraR = targetRtot - rTot;
  if (extraR <= 0) return null;
  const extraMm = Math.ceil(extraR * lastIso.lambda * 1000);
  return { mm: extraMm, material: lastIso.material };
}

/* Lag-oppdatering (fra updateLayer): materialbytte setter λ fra biblioteket */
export function oppdaterLag(l: Layer, field: keyof Layer, value: string | number | boolean): Layer {
  if (field === "material" && typeof value === "string") {
    if (value === "Luft")
      return { ...l, material: "Luft", lambda: 0, lambdaOverride: false, airDirection: l.airDirection ?? "horisontal" };
    const preset = lambdaForMaterial(value);
    return { ...l, material: value, lambda: preset > 0 ? preset : l.lambda, lambdaOverride: preset === 0, airDirection: undefined };
  }
  return { ...l, [field]: value };
}

/* ── SVG tverrsnitt (proporsjonal bredde) ── */
export const SVG_W = 500, AIR_SVG_W = 30;

export function beregnTverrsnitt(layers: Layer[]) {
  const airCount       = layers.filter((l) => l.material === "Luft").length;
  const solidThickness = layers.reduce((s, l) => l.material === "Luft" ? s : s + l.thickness, 0);
  const solidSVGW      = Math.max(SVG_W - airCount * AIR_SVG_W, 10);
  let x = 0;
  const svgLayers = layers.map((l, i) => {
    const isAir = l.material === "Luft";
    const w = isAir ? AIR_SVG_W : solidThickness > 0 ? (l.thickness / solidThickness) * solidSVGW : 0;
    const color = isAir ? "url(#airHatch)" : LAYER_COLORS[i % LAYER_COLORS.length];
    const rect = { x, w, color };
    x += w;
    return { ...l, ...rect, isAir };
  });
  return { airCount, solidThickness, solidSVGW, svgLayers };
}
