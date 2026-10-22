/* Overvann – rasjonell metode, Manning rørdimensjonering og Kirpich Tc.
 * Flyttet ordrett fra OvervannKalkulator.tsx (ren logikk, ingen React). */

/* ── Types ── */
export interface Surface {
  id: number;
  type: string;
  c: number;
  areal: number; // m²
}

/* ── Surface presets ── */
export const SURFACE_TYPES: { label: string; c: number }[] = [
  { label: "Tak",        c: 0.90 },
  { label: "Asfalt",     c: 0.85 },
  { label: "Gategrunn",  c: 0.70 },
  { label: "Grus",       c: 0.40 },
  { label: "Plen",       c: 0.25 },
  { label: "Skog",       c: 0.15 },
];

export function cForType(name: string): number {
  const found = SURFACE_TYPES.find((s) => s.label === name);
  return found ? found.c : 0.5;
}

/* ── IVF table — Norwegian typical values ── */
export const IVF: Record<number, number> = {
  2:   70,
  5:   100,
  10:  130,
  20:  160,
  50:  200,
  100: 240,
};

/* ── Manning roughness ── */
export const PIPE_TYPES = [
  { label: "Betong", n: 0.013 },
  { label: "PVC",    n: 0.011 },
  { label: "PE",     n: 0.010 },
];

/* ── Standard pipe diameters (mm) ── */
export const STD_DIAMETERS = [100, 125, 150, 200, 250, 315, 400, 500];
/** roundUpDiameter faller tilbake til største dimensjon; da er røret underdimensjonert og brukeren må varsles. */
export const overStorsteDimensjon = (dCalc: number) => dCalc > STD_DIAMETERS[STD_DIAMETERS.length - 1];

/* ── Default state ── */
export const DEFAULT_SURFACES: Omit<Surface, "id">[] = [
  { type: "Tak",    c: 0.90, areal: 500 },
  { type: "Asfalt", c: 0.85, areal: 800 },
];

export const PARKING_EXAMPLE: Omit<Surface, "id">[] = [
  { type: "Asfalt", c: 0.85, areal: 2000 },
  { type: "Tak",    c: 0.90, areal: 500  },
];

/* ── Manning: solve for D, return in mm ── */
export function manningDiameter(Q_ls: number, n: number, S_promille: number): number {
  // Q in m³/s
  const Q = Q_ls / 1000;
  const S = S_promille / 1000;
  if (Q <= 0 || S <= 0) return 0;
  // Full-pipe: Q = (1/n) * (pi/4 * D^2) * (D/4)^(2/3) * sqrt(S)
  // => Q = (1/n) * (pi/4) * D^2 * D^(2/3) / 4^(2/3) * sqrt(S)
  // => Q = (1/n) * (pi/4) / 4^(2/3) * D^(8/3) * sqrt(S)
  // => D^(8/3) = Q * n * 4^(2/3) * 4 / (pi * sqrt(S))
  const coeff = (n * Math.pow(4, 2 / 3) * 4) / (Math.PI * Math.sqrt(S));
  const D = Math.pow(Q * coeff, 3 / 8);
  return D * 1000; // mm
}

export function roundUpDiameter(d_mm: number): number {
  for (const std of STD_DIAMETERS) {
    if (std >= d_mm) return std;
  }
  return STD_DIAMETERS[STD_DIAMETERS.length - 1];
}

/* ── Kirpich Tc ── */
export function kirpichTc(L_m: number, H_m: number): number {
  // Tc [min] = 0.0195 * L^0.77 * S^-0.385 where S = H/L (dimensionless)
  if (L_m <= 0 || H_m <= 0) return 0;
  const S = H_m / L_m;
  return 0.0195 * Math.pow(L_m, 0.77) * Math.pow(S, -0.385);
}

/* ── Calculations (tidligere i komponentens kropp/useMemo, samme uttrykk) ── */
export function beregnOvervann(input: {
  gjentaks: number;
  klimafaktor: number;
  surfaces: Surface[];
  ledningsfall: number;
  pipeType: string;
  tcL: number;
  tcH: number;
}) {
  const { gjentaks, klimafaktor, surfaces, ledningsfall, pipeType, tcL, tcH } = input;

  const I_base = IVF[gjentaks] ?? 130; // l/(s·ha)
  const I_design = I_base * klimafaktor;

  const surfaceContribs = surfaces.map((s) => ({
    ...s,
    q: (s.c * I_design * s.areal) / 10000, // l/s
  }));

  const totalAreal = surfaces.reduce((a, s) => a + s.areal, 0);

  let compositeC: number;
  if (totalAreal === 0) compositeC = 0;
  else {
    const num = surfaces.reduce((a, s) => a + s.c * s.areal, 0);
    compositeC = num / totalAreal;
  }

  const qTotal = (compositeC * I_design * totalAreal) / 10000;

  const manningN = PIPE_TYPES.find((p) => p.label === pipeType)?.n ?? 0.011;
  const dCalc = manningDiameter(qTotal, manningN, ledningsfall);
  const dStd = roundUpDiameter(dCalc);

  /* Tc */
  const tcMin = kirpichTc(tcL, tcH);
  const tcS = tcH / tcL;

  return { I_base, I_design, surfaceContribs, totalAreal, compositeC, qTotal, manningN, dCalc, dStd, tcMin, tcS };
}
