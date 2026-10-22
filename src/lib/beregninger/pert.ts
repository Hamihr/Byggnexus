// Trippelanslag (PERT) – ren beregningslogikk, flyttet ordrett fra
// StandardPERTKalkulator.tsx og AvansertPERTKalkulator.tsx (felles bortsett fra tₑ-formelen).

export interface Rad {
  id: string;
  tiltak: string;
  L: string;
  T: string;
  H: string;
}

// ── Hjelpere ───────────────────────────────────────────────────────────────────
export function parseN(s: string): number | null {
  const n = parseFloat(s.replace(",", "."));
  return isFinite(n) && n >= 0 ? n : null;
}

/** Standard PERT (L = P10, H = P90). */
export function beregnTeStandard(L: number, T: number, H: number): number {
  return (L + 4 * T + H) / 6;
}

/** Avansert P₁/P₉₉. */
export function beregnTeAvansert(L: number, T: number, H: number): number {
  return (L + 2.9 * T + H) / 4.9;
}

export function beregnSigma(L: number, H: number): number {
  return (H - L) / 6;
}

export function fmt2(n: number | null): string {
  if (n === null) return "—";
  return n.toLocaleString("nb-NO", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

export function fmt0(n: number | null): string {
  if (n === null) return "—";
  return n.toLocaleString("nb-NO", { maximumFractionDigits: 0 });
}

// ── Standard startrader ────────────────────────────────────────────────────────
export const DEFAULT_RADER: Rad[] = [
  { id: "r1", tiltak: "", L: "", T: "", H: "" },
  { id: "r2", tiltak: "", L: "", T: "", H: "" },
  { id: "r3", tiltak: "", L: "", T: "", H: "" },
];

// ── Beregninger (tidligere useMemo-blokker) ───────────────────────────────────
export function beregnRader(rader: Rad[], beregnTe: (L: number, T: number, H: number) => number) {
  return rader.map((r) => {
    const lv = parseN(r.L), tv = parseN(r.T), hv = parseN(r.H);
    const ok = lv !== null && tv !== null && hv !== null && lv <= tv && tv <= hv;
    const Te    = ok ? beregnTe(lv!, tv!, hv!) : null;
    const sigma = ok ? beregnSigma(lv!, hv!)   : null;
    const diff  = Te !== null && tv !== null ? Te - tv : null;
    return { ...r, lv, tv, hv, Te, sigma, diff };
  });
}

export type BeregnetRad = ReturnType<typeof beregnRader>[number];

export function beregnTotaler(beregnet: BeregnetRad[]) {
  const harData   = beregnet.some((r) => r.Te !== null);
  const sumTe     = beregnet.reduce((s, r) => s + (r.Te  ?? 0), 0);
  const sumT      = beregnet.reduce((s, r) => s + (r.tv  ?? 0), 0);
  const varSum    = beregnet.reduce((s, r) => s + ((r.sigma ?? 0) ** 2), 0);
  const sigmaTot  = Math.sqrt(varSum);
  const p85       = sumTe > 0 ? sumTe + 1.04 * sigmaTot : 0;
  const risikoAvs = p85 - sumTe;
  return { harData, sumTe, sumT, sigmaTot, p85, risikoAvs };
}

/** Rad med alle tre verdier, men som bryter L ≤ T ≤ H. */
export function erUlogisk(r: BeregnetRad): boolean {
  return r.lv !== null && r.tv !== null && r.hv !== null &&
    (r.lv > r.tv || r.tv > r.hv);
}

/** Klassifisering + tekst for Tₑ − T-cellen (tidligere DiffCell). */
export function diffVisning(diff: number | null): { tone: "tom" | "null" | "over" | "under"; tekst: string } {
  if (diff === null) return { tone: "tom", tekst: "—" };
  if (Math.abs(diff) < 0.005) return { tone: "null", tekst: "0,00" };
  if (diff > 0) return { tone: "over", tekst: `+${fmt2(diff)}` };
  return { tone: "under", tekst: fmt2(diff) };
}

/** Totalradens avvik: vises bare når ΣTₑ − ΣT > 0,005. */
export function totalDiff(sumTe: number, sumT: number): number | null {
  return sumTe - sumT > 0.005 ? sumTe - sumT : null;
}

/** PDF-tabellens rader (kun rader med beregnet Tₑ). */
export function pdfRader(beregnet: BeregnetRad[]): string[][] {
  return beregnet
    .filter((r) => r.Te !== null)
    .map((r) => [
      r.tiltak || "—",
      r.lv !== null ? fmt2(r.lv) : "—",
      r.tv !== null ? fmt2(r.tv) : "—",
      r.hv !== null ? fmt2(r.hv) : "—",
      fmt2(r.Te),
      r.diff !== null
        ? r.diff > 0.005 ? `+${fmt2(r.diff)}` : fmt2(r.diff)
        : "—",
    ]);
}

// ── Normalfordeling (aggregert, CLT) – geometri for SVG-grafen ────────────────
export const SVG_W = 560, SVG_H = 160;
export const PAD = { l: 16, r: 16, t: 28, b: 36 };
export const INNER_W = SVG_W - PAD.l - PAD.r;
export const INNER_H = SVG_H - PAD.t - PAD.b;

export function normalPDF(x: number, mu: number, sigma: number): number {
  if (sigma <= 0) return 0;
  const z = (x - mu) / sigma;
  return Math.exp(-0.5 * z * z) / (sigma * Math.sqrt(2 * Math.PI));
}

export function normalKurve(mu: number, sigma: number) {
  if (sigma <= 0 || mu <= 0) return null;

  const lo = mu - 3.5 * sigma;
  const hi = mu + 3.5 * sigma;
  const p85 = mu + 1.04 * sigma;
  const range = hi - lo;
  const POINTS = 120;

  const ys: number[] = [];
  for (let i = 0; i <= POINTS; i++) {
    const x = lo + (i / POINTS) * range;
    ys.push(normalPDF(x, mu, sigma));
  }
  const maxY = Math.max(...ys);

  function toSVG(xVal: number, yVal: number) {
    const px = PAD.l + ((xVal - lo) / range) * INNER_W;
    const py = PAD.t + INNER_H - (yVal / maxY) * INNER_H;
    return { px, py };
  }

  const pathPts = ys.map((y, i) => {
    const xVal = lo + (i / POINTS) * range;
    const { px, py } = toSVG(xVal, y);
    return `${i === 0 ? "M" : "L"}${px.toFixed(1)},${py.toFixed(1)}`;
  });
  const firstPt = toSVG(lo, 0);
  const lastPt = toSVG(hi, 0);
  const fillPath = pathPts.join(" ") + ` L${lastPt.px},${lastPt.py} L${firstPt.px},${firstPt.py} Z`;

  const sigLow = mu - sigma;
  const sigHigh = mu + sigma;
  const sigmaZonePts: string[] = [];
  for (let i = 0; i <= POINTS; i++) {
    const xVal = lo + (i / POINTS) * range;
    if (xVal < sigLow || xVal > sigHigh) continue;
    const { px, py } = toSVG(xVal, ys[i]);
    sigmaZonePts.push(`${sigmaZonePts.length === 0 ? "M" : "L"}${px.toFixed(1)},${py.toFixed(1)}`);
  }
  const sigLowPx = toSVG(sigLow, 0);
  const sigHighPx = toSVG(sigHigh, 0);
  const sigmaFill =
    sigmaZonePts.length > 1
      ? sigmaZonePts.join(" ") + ` L${sigHighPx.px},${sigHighPx.py} L${sigLowPx.px},${sigLowPx.py} Z`
      : "";

  const xPos = (val: number) => PAD.l + ((val - lo) / range) * INNER_W;
  const xAxisVals = [mu - 2 * sigma, mu - sigma, mu, mu + sigma, mu + 2 * sigma];

  return { lo, hi, p85, range, linePath: pathPts.join(" "), fillPath, sigmaFill, xPos, xAxisVals };
}
