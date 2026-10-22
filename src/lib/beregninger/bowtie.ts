/**
 * Bow tie-analyse – ren logikk flyttet ordrett ut av BowTieAnalyse.tsx.
 * Ingen React, ingen `@/`-imports: kjøres direkte av `node --test`.
 */

export interface BTNode {
  id: string;
  tekst: string;
}

export interface BowTieState {
  topphendelse: string;
  trusler: BTNode[];
  forebyggende: BTNode[];
  reaktive: BTNode[];
  konsekvenser: BTNode[];
}

export function lagId() {
  return Math.random().toString(36).slice(2, 9);
}
export function lagNode(tekst = "", id: string = lagId()): BTNode {
  return { id, tekst };
}

// Faste id-er for standardinnholdet: server og nettleser må rendre samme HTML (ellers hydreringsfeil)
export const STANDARD_STATE: BowTieState = {
  topphendelse: "Kran mister last",
  trusler: [lagNode("Defekt løfteutstyr", "std-t1"), lagNode("Sterk vind", "std-t2")],
  forebyggende: [lagNode("Sertifisering og sjekkliste", "std-f1"), lagNode("Vindmåler med stopp-grense", "std-f2")],
  reaktive: [lagNode("Avsperret løftesone", "std-r1"), lagNode("Bruk av hjelm og verneutstyr", "std-r2")],
  konsekvenser: [lagNode("Alvorlig personskade", "std-k1"), lagNode("Materiell skade", "std-k2")],
};

/** Kubisk bezier-path */
export function pilPath(x1: number, y1: number, x2: number, y2: number) {
  const cx = (x1 + x2) / 2;
  return `M${x1},${y1} C${cx},${y1} ${cx},${y2} ${x2},${y2}`;
}

/** Filnavn-trygg tekst for PDF-navnet */
export const safe = (s: string) => s.replace(/[^a-zA-Z0-9æøåÆØÅ]/g, "_").slice(0, 30);

/** Tabellrader til PDF (Navn, Kategori, Type) */
export function pdfNodeRader(state: BowTieState): (string | number)[][] {
  return [
    ...state.trusler.map((n) => [n.tekst, "Trussel", "Venstre side"]),
    ...state.forebyggende.map((n) => [n.tekst, "Barriere", "Forebyggende"]),
    [state.topphendelse, "Topphendelse", "Sentral"],
    ...state.reaktive.map((n) => [n.tekst, "Barriere", "Reaktiv"]),
    ...state.konsekvenser.map((n) => [n.tekst, "Konsekvens", "Høyre side"]),
  ];
}
