/**
 * Felles modell for hero-illustrasjonen: et snitt av et tre-etasjers bygg med
 * etasjeskillere, søyler, en oppdelt yttervegg (lag for lag) og en fremhevet bjelke.
 * Brukes både av 3D-scenen (Three.js) og SVG-reserven, slik at de viser det samme.
 */

export type Materiale = "betong" | "soyle" | "gips" | "isolasjon" | "vindsperre" | "kledning" | "bjelke";

export interface Boks {
  /** Bredde (x), høyde (y), dybde (z) og senterposisjon */
  w: number; h: number; d: number;
  x: number; y: number; z: number;
  m: Materiale;
}

export const FARGE: Record<Materiale, string> = {
  betong: "#E9EEF5",
  soyle: "#FFFFFF",
  gips: "#FFFFFF",
  isolasjon: "#F7DCC6",
  vindsperre: "#C9D3E1",
  kledning: "#FFFFFF",
  bjelke: "#FF6500",
};

const B = 6;      // byggets bredde
const D = 4;      // dybde
const H = 1.6;    // etasjehøyde
const DEKKE = 0.22;

export const BOKSER: Boks[] = (() => {
  const b: Boks[] = [];
  for (let i = 0; i < 4; i++) b.push({ w: B, h: DEKKE, d: D, x: 0, y: i * H, z: 0, m: "betong" });
  const soyler: [number, number][] = [[-2.8, -1.8], [0, -1.8], [2.8, -1.8], [-2.8, 1.8], [0, 1.8]];
  for (let i = 0; i < 3; i++) {
    const y = i * H + H / 2;
    for (const [x, z] of soyler) b.push({ w: 0.2, h: H - DEKKE, d: 0.2, x, y, z, m: "soyle" });
    // Yttervegg i snitt: gips → isolasjon → vindsperre → kledning
    b.push({ w: 0.06, h: H - DEKKE, d: D, x: 3.0, y, z: 0, m: "gips" });
    b.push({ w: 0.3, h: H - DEKKE, d: D, x: 3.2, y, z: 0, m: "isolasjon" });
    b.push({ w: 0.05, h: H - DEKKE, d: D, x: 3.38, y, z: 0, m: "vindsperre" });
    b.push({ w: 0.07, h: H - DEKKE, d: D, x: 3.45, y, z: 0, m: "kledning" });
  }
  b.push({ w: B, h: 0.3, d: 0.26, x: 0, y: 3 * H - 0.27, z: 1.75, m: "bjelke" });
  return b;
})();

/** Merknader som følger modellen (punkt i modellens koordinater). Kun betegnelser, ingen tall. */
export const MERKNADER: { tekst: string; p: [number, number, number]; aksent?: boolean }[] = [
  { tekst: "Limtrebjelke", p: [-1.6, 3 * H - 0.1, 1.9], aksent: true },
  { tekst: "Isolasjonssjikt", p: [3.25, 1.5 * H, -1.2] },
  { tekst: "Etasjeskiller", p: [-2.6, H, 1.6] },
];

/** Målelinjer (linjestykker) — bredde langs fasaden og total høyde. */
export const MAALELINJER: [number, number, number][] = [
  [-3, 0, 2.7], [3.5, 0, 2.7],
  [-3, -0.15, 2.7], [-3, 0.15, 2.7],
  [3.5, -0.15, 2.7], [3.5, 0.15, 2.7],
  [-3.7, 0, 2], [-3.7, 3 * H, 2],
  [-3.85, 0, 2], [-3.55, 0, 2],
  [-3.85, 3 * H, 2], [-3.55, 3 * H, 2],
];
