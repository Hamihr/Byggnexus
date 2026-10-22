/**
 * Visningsstil for materialer i U-verdi-snittet (2D og 3D). Kun presentasjon —
 * λ-verdier og beregning ligger i src/lib/beregninger/uverdi.ts.
 */
export type Klasse = "myk-isolasjon" | "hard-isolasjon" | "betong" | "mur" | "tre" | "gips" | "plate" | "luft" | "annet";

const KART: Record<string, Klasse> = {
  "Mineralull (standard)": "myk-isolasjon",
  "Mineralull (lav λ)": "myk-isolasjon",
  "Steinull": "myk-isolasjon",
  "Trefiberisolasjon": "myk-isolasjon",
  "EPS": "hard-isolasjon",
  "XPS": "hard-isolasjon",
  "Polyuretan PUR/PIR": "hard-isolasjon",
  "Betong": "betong",
  "Lettbetong": "betong",
  "Murverk": "mur",
  "Teglstein": "mur",
  "Kalk/sementpuss": "mur",
  "Treverk/Konstruksjonsvirke": "tre",
  "Gipsplate": "gips",
  "Trefiberpanel": "plate",
  "Kryssfinér": "plate",
  "OSB-plate": "plate",
  "Luft": "luft",
};

export function materialKlasse(material: string): Klasse {
  return KART[material] ?? "annet";
}

/** Fyllfarge (dempet, slik at skravuren leses) og navn på snittsymbolet. */
export const KLASSE_STIL: Record<Klasse, { fyll: string; fyll3d: string; symbol: string }> = {
  "myk-isolasjon": { fyll: "#FBE3CB", fyll3d: "#F6C59B", symbol: "Myk isolasjon" },
  "hard-isolasjon": { fyll: "#E1EBF4", fyll3d: "#BFD4E8", symbol: "Isolasjonsplate" },
  betong: { fyll: "#E6E9ED", fyll3d: "#CDD3DA", symbol: "Betong" },
  mur: { fyll: "#F1DDD1", fyll3d: "#DDB59E", symbol: "Murverk/puss" },
  tre: { fyll: "#F2E6D1", fyll3d: "#E2C79D", symbol: "Treverk" },
  gips: { fyll: "#FBFBF9", fyll3d: "#F4F4F0", symbol: "Gips" },
  plate: { fyll: "#F1E8D8", fyll3d: "#E6D3B3", symbol: "Plate" },
  luft: { fyll: "#FFFFFF", fyll3d: "#DCEAF6", symbol: "Luftlag" },
  annet: { fyll: "#EEF1F4", fyll3d: "#D9DFE6", symbol: "Annet" },
};
