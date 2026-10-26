/**
 * Tolker tall skrevet på norsk eller engelsk måte: «2,5», «2.5», «1 200».
 * Tom tekst eller ugyldig tall gir null (aldri 0).
 */
export function lesTall(tekst: string | number | null | undefined): number | null {
  if (typeof tekst === "number") return Number.isFinite(tekst) ? tekst : null;
  if (tekst == null) return null;
  const t = tekst.trim().replace(/\s/g, "").replace(",", ".");
  if (t === "") return null;
  const n = Number(t);
  return Number.isFinite(n) ? n : null;
}

/** Tall som tekst med komma som desimalskille (uten avrunding). */
export function tallTilTekst(v: number | string | null | undefined): string {
  if (v == null) return "";
  if (typeof v === "number") return Number.isFinite(v) ? String(v).replace(".", ",") : "";
  return v.replace(".", ",");
}
