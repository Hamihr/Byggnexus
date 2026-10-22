// Koordinatberegning — ren beregningslogikk flyttet ordrett fra KoordinatKalkulator.tsx.
// Konvensjon: X = Nord, Y = Øst. rv måles fra X-aksen (Nord) mot Y (Øst).

// ─── Types ────────────────────────────────────────────────────────────────────
export type Unit = "gon" | "deg" | "rad";
export type Source = "rv_lh" | "xb_yb" | "dx_dy" | null;

export interface Station { id: string; x: string; y: string; }

export interface Row {
  uid: number; name: string; stnId: string;
  rv: string; lh: string; xb: string; yb: string; dx: string; dy: string;
  lastSource: Source;
}

export interface ArealPunkt { uid: number; name: string; x: string; y: string; }

// ─── Polar Math ───────────────────────────────────────────────────────────────
export const TWOPI = 2 * Math.PI;
export const toRad = (v: number, u: Unit) =>
  u === "gon" ? v * Math.PI / 200 : u === "deg" ? v * Math.PI / 180 : v;
export const fromRad = (r: number, u: Unit) =>
  u === "gon" ? r * 200 / Math.PI : u === "deg" ? r * 180 / Math.PI : r;
export const normRad = (r: number) => ((r % TWOPI) + TWOPI) % TWOPI;
export const normU = (v: number, u: Unit) => {
  const f = u === "gon" ? 400 : u === "deg" ? 360 : TWOPI;
  return ((v % f) + f) % f;
};
export const pN = (s: string): number | null => {
  // Norsk desimalkomma godtas («12,5» → 12.5); før ble alt etter kommaet stille kuttet bort
  const n = parseFloat(s.replace(",", "."));
  return isNaN(n) || !isFinite(n) ? null : n;
};
// Flyttallsrester under visningspresisjonen skal ikke gi «-0.000»
const utenMinusNull = (s: string) => (/^-0\.0+$/.test(s) ? s.slice(1) : s);
export const f4 = (v: number) => utenMinusNull(v.toFixed(4));
export const f3 = (v: number) => utenMinusNull(v.toFixed(3));
/** Retningsvinkel med 4 desimaler; en verdi som runder til full sirkel (400 gon / 360° / 2π) vises som 0. */
export const fVinkel = (v: number, u: Unit) => {
  const full = u === "gon" ? 400 : u === "deg" ? 360 : TWOPI;
  return Math.abs(parseFloat(v.toFixed(4)) - parseFloat(full.toFixed(4))) < 1e-9 ? (0).toFixed(4) : f4(v);
};
export const ul = (u: Unit) => u === "gon" ? "gon" : u === "deg" ? "°" : "rad";

export interface Derived { rv: string; lh: string; xb: string; yb: string; dx: string; dy: string; }

export function deriveRow(row: Row, XA: number, YA: number, u: Unit): Partial<Derived> {
  if (row.lastSource === "rv_lh") {
    const rv = pN(row.rv), lh = pN(row.lh);
    if (rv === null || lh === null) return {};
    const phi = normRad(toRad(rv, u));
    const dx = lh * Math.cos(phi);
    const dy = lh * Math.sin(phi);
    return { dx: f3(dx), dy: f3(dy), xb: f3(XA + dx), yb: f3(YA + dy) };
  }
  if (row.lastSource === "xb_yb") {
    const xb = pN(row.xb), yb = pN(row.yb);
    if (xb === null || yb === null) return {};
    const dx = xb - XA, dy = yb - YA;
    const lh = Math.sqrt(dx * dx + dy * dy);
    const rv = normU(fromRad(normRad(Math.atan2(dy, dx)), u), u);
    return { dx: f3(dx), dy: f3(dy), lh: f3(lh), rv: fVinkel(rv, u) };
  }
  if (row.lastSource === "dx_dy") {
    const dx = pN(row.dx), dy = pN(row.dy);
    if (dx === null || dy === null) return {};
    const lh = Math.sqrt(dx * dx + dy * dy);
    const rv = normU(fromRad(normRad(Math.atan2(dy, dx)), u), u);
    return { lh: f3(lh), rv: fVinkel(rv, u), xb: f3(XA + dx), yb: f3(YA + dy) };
  }
  return {};
}

export function applyDerive(row: Row, stn: Station | undefined, u: Unit): Row {
  const XA = pN(stn?.x ?? "") ?? 0;
  const YA = pN(stn?.y ?? "") ?? 0;
  const d = deriveRow(row, XA, YA, u);
  return { ...row, ...d };
}

/** Hvilken kildegruppe et felt tilhører (fra changeField/numInput). */
export function sourceForField(field: keyof Row, current: Source): Source {
  return field === "rv" || field === "lh" ? "rv_lh" :
    field === "xb" || field === "yb" ? "xb_yb" :
    field === "dx" || field === "dy" ? "dx_dy" :
    current;
}

// ─── Gauss Arealformel ────────────────────────────────────────────────────────
export interface GaussRow {
  n: number;
  name: string;
  xn: number | null;
  diff: number | null;  // Y(n+1) - Y(n-1)
  product: number | null; // Xn * diff
}

export function computeGauss(punkter: ArealPunkt[]): GaussRow[] {
  const N = punkter.length;
  return punkter.map((pt, i) => {
    const xn = pN(pt.x);
    const yn1 = pN(punkter[(i + 1) % N].y);
    const yn_1 = pN(punkter[(i - 1 + N) % N].y);
    const diff = yn1 !== null && yn_1 !== null ? yn1 - yn_1 : null;
    const product = xn !== null && diff !== null ? xn * diff : null;
    return { n: i + 1, name: pt.name || `P${i + 1}`, xn, diff, product };
  });
}

/** Tidligere useMemo `gaussRows`. */
export function gaussRowsFor(punkter: ArealPunkt[]): GaussRow[] {
  if (punkter.length < 3) return [];
  return computeGauss(punkter);
}

/** Tidligere useMemo `allArealValid`. */
export function isArealValid(punkter: ArealPunkt[]): boolean {
  return punkter.length >= 3 && punkter.every(p => pN(p.x) !== null && pN(p.y) !== null);
}

export interface ArealResult { sumP: number; sumQ: number; sumDiffPos: number; sumDiffNeg: number; areal: number; }

/** Tidligere useMemo `arealResult`. */
export function computeArealResult(gaussRows: GaussRow[], allArealValid: boolean): ArealResult | null {
  if (!allArealValid) return null;
  let sumP = 0, sumQ = 0, sumDiffPos = 0, sumDiffNeg = 0;
  gaussRows.forEach(r => {
    if (r.product !== null) {
      if (r.product >= 0) sumP += r.product;
      else sumQ += Math.abs(r.product);
    }
    if (r.diff !== null) {
      if (r.diff >= 0) sumDiffPos += r.diff;
      else sumDiffNeg += Math.abs(r.diff);
    }
  });
  return { sumP, sumQ, sumDiffPos, sumDiffNeg, areal: 0.5 * Math.abs(sumP - sumQ) };
}

/** Celleformatering i Gauss-tabellen (skjerm og PDF): fortegnsdelte kolonner. */
export function gaussCells(row: GaussRow) {
  return {
    dPos: row.diff !== null && row.diff >= 0 ? f3(row.diff) : null,
    dNeg: row.diff !== null && row.diff < 0 ? f3(Math.abs(row.diff)) : null,
    pVal: row.product !== null && row.product >= 0 ? f3(row.product) : null,
    qVal: row.product !== null && row.product < 0 ? f3(Math.abs(row.product)) : null,
  };
}

/** m² → dekar, 3 desimaler. */
export const fDekar = (areal: number) => (areal / 1000).toFixed(3);

// ─── Helpers ──────────────────────────────────────────────────────────────────
export const mkRow = (uid: number, stnId = ""): Row => ({
  uid, name: "", stnId,
  rv: "", lh: "", xb: "", yb: "", dx: "", dy: "",
  lastSource: null,
});
export const mkArealPunkt = (uid: number): ArealPunkt => ({ uid, name: "", x: "", y: "" });
