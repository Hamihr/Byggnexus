/* LCC (nåverdimetoden) – ren beregningslogikk flyttet uendret fra LCCKalkulator.tsx */

export interface Inputs {
  investering: string;     // I  [kr]
  besparelse: string;      // B  [kr/år]
  rente: string;           // r  [%]
  energiprisvekst: string; // p  [%]
  periode: string;         // n  [år]
  vedlikehold: string;     // V  [kr/år]
  restverdi: string;       // RV [kr]
}

export const EKSEMPEL: Inputs = {
  investering: "80000",
  besparelse: "6000",
  rente: "6",
  energiprisvekst: "2",
  periode: "20",
  vedlikehold: "500",
  restverdi: "5000",
};

export const TOM: Inputs = {
  investering: "",
  besparelse: "",
  rente: "6",
  energiprisvekst: "2",
  periode: "20",
  vedlikehold: "0",
  restverdi: "0",
};

// ─── Hjelpefunksjoner ─────────────────────────────────────────────────────────

export function fmt(v: number, desimaler = 0): string {
  return v.toLocaleString("nb-NO", {
    minimumFractionDigits: desimaler,
    maximumFractionDigits: desimaler,
  });
}

export function fmtKr(v: number): string {
  return fmt(v, 0) + " kr";
}

// ─── Beregningskjerne ─────────────────────────────────────────────────────────

export interface Resultat {
  rEff: number;
  AF: number;
  NV_B: number;
  NV_V: number;
  NV_RV: number;
  NNV: number;
  tilbakebetalingstid: number | null;
}

export function beregn(inp: Inputs): Resultat | null {
  const I  = parseFloat(inp.investering);
  const B  = parseFloat(inp.besparelse);
  const r  = parseFloat(inp.rente) / 100;
  const p  = parseFloat(inp.energiprisvekst) / 100;
  const n  = parseFloat(inp.periode);
  const V  = parseFloat(inp.vedlikehold) || 0;
  const RV = parseFloat(inp.restverdi) || 0;

  if ([I, B, r, p, n].some(isNaN) || I <= 0 || B < 0 || n <= 0 || r < 0) return null;

  const rEff = Math.max(r - p, 0.001); // minst 0,1 % for å unngå div-0

  // Annuitetsfaktor
  const AF = ((Math.pow(1 + rEff, n) - 1) / (rEff * Math.pow(1 + rEff, n)));

  const NV_B  = B * AF;
  const NV_V  = V * AF;
  const NV_RV = RV / Math.pow(1 + rEff, n);
  const NNV   = NV_B - I - NV_V + NV_RV;

  // Enkel tilbakebetalingstid (nominell, uten diskontering)
  const nettoPerÅr = B - V;
  const tilbakebetalingstid = nettoPerÅr > 0 ? I / nettoPerÅr : null;

  return { rEff, AF, NV_B, NV_V, NV_RV, NNV, tilbakebetalingstid };
}

/** Inndata slik PDF-eksporten leser dem (tomt/ugyldig → 0). */
export function lesInndataPDF(inp: Inputs) {
  const I  = parseFloat(inp.investering) || 0;
  const B  = parseFloat(inp.besparelse)  || 0;
  const r  = parseFloat(inp.rente)       || 0;
  const p  = parseFloat(inp.energiprisvekst) || 0;
  const n  = parseFloat(inp.periode)     || 0;
  const V  = parseFloat(inp.vedlikehold) || 0;
  const RV = parseFloat(inp.restverdi)   || 0;
  return { I, B, r, p, n, V, RV };
}

/** Inndata slik beregningsgangen (steg for steg) leser dem. */
export function lesInndataSteg(inp: Inputs) {
  const I  = parseFloat(inp.investering);
  const B  = parseFloat(inp.besparelse);
  const r  = parseFloat(inp.rente);
  const p  = parseFloat(inp.energiprisvekst);
  const n  = parseFloat(inp.periode);
  const V  = parseFloat(inp.vedlikehold) || 0;
  const RV = parseFloat(inp.restverdi)   || 0;
  return { I, B, r, p, n, V, RV };
}
