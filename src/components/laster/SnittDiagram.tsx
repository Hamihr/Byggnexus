/**
 * Skjærkraft- og momentdiagram (SVG). Samme x-skala som bjelkeskissen.
 * V tegnes positiv opp. M tegnes som i 421.051: positivt moment (strekk i underkant) nedover.
 * Fargene er satt direkte, slik at diagrammet blir likt på skjerm og i PDF.
 */
import { fmt } from "@/lib/beregninger/snolast";
import type { Snittpunkt } from "@/lib/beregninger/statikk";
import { FARGE } from "./BjelkeSkisse";

const W = 640;
const X0 = 70, X1 = 570;

export default function SnittDiagram({
  punkter, l, type, maks, tekstSkala = 1, visVerdier = true, merker, stotter = [],
}: {
  punkter: Snittpunkt[];
  l: number;
  type: "V" | "M";
  /** Verdi og plassering som merkes i diagrammet */
  maks: { verdi: number; x: number };
  /** > 1 gir større tekst når diagrammet vises smalt (mobil) */
  tekstSkala?: number;
  /** false: merker bare maks med navn (tallene står i resultattabellen) */
  visVerdier?: boolean;
  /** Ekstremverdier som merkes i stedet for maks (f.eks. feltmoment og støttemoment) */
  merker?: { verdi: number; x: number; navn: string }[];
  /** Opplagernes plassering (stiplet linje), i tillegg til endene */
  stotter?: number[];
}) {
  const k = tekstSkala;
  const H = 130 + (k - 1) * 40, y0 = H / 2;
  // Steg 4 bruker N og Nmm; x er i mm
  const enhet = type === "V" ? "N" : "Nmm";
  const farge = type === "V" ? FARGE.blaa : FARGE.oransje;
  const storst = Math.max(...punkter.map((p) => Math.abs(p[type])), 1e-9);
  const skala = (H / 2 - 10 - 9 * k) / storst;
  const sx = (x: number) => X0 + ((X1 - X0) * x) / l;
  // V: positiv opp. M: positiv ned (strekksiden), som i 421.051
  const sy = (v: number) => (type === "V" ? y0 - v * skala : y0 + v * skala);
  const linje = punkter.map((p) => `${sx(p.x).toFixed(2)},${sy(p[type]).toFixed(2)}`).join(" ");
  const flate = `${sx(punkter[0].x).toFixed(2)},${y0} ${linje} ${sx(punkter[punkter.length - 1].x).toFixed(2)},${y0}`;

  // Verdier ved endene (V) eller ved maks
  const etiketter: { x: number; v: number; navn: string }[] = merker?.length
    ? merker.map((m) => ({ x: m.x, v: m.verdi, navn: m.navn }))
    : [{ x: maks.x, v: maks.verdi, navn: type === "V" ? "V maks" : "M maks" }];
  if (type === "V" && visVerdier) {
    const forste = punkter[0], siste = punkter[punkter.length - 1];
    for (const p of [forste, siste]) if (Math.abs(p.V) > 1e-9 && !etiketter.some((e) => Math.abs(e.x - p.x) < 1e-6 && Math.abs(e.v - p.V) < 1e-6)) etiketter.push({ x: p.x, v: p.V, navn: "" });
  }
  const tittel = type === "V" ? "Skjærkraft V" : "Bøyemoment M";

  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-auto" role="img"
      aria-label={`${tittel}. Største verdi ${fmt(maks.verdi, 0)} ${enhet} ved x = ${fmt(maks.x, 0)} millimeter.`}>
      <text x={8} y={18} fontSize={12 * k} fontWeight={600} fill={FARGE.navy}>{type === "V" ? "V" : "M"}</text>
      <text x={8} y={18 + 14 * k} fontSize={11 * k} fill={FARGE.staal}>[{enhet}]</text>
      {type === "M" && <text x={8} y={H - 8} fontSize={10 * k} fill={FARGE.staal}>+ ned</text>}
      <polygon points={flate} fill={farge} fillOpacity={0.14} />
      <polyline points={linje} fill="none" stroke={farge} strokeWidth={1.8} strokeLinejoin="round" />
      <line x1={X0} y1={y0} x2={X1} y2={y0} stroke={FARGE.navy} strokeWidth={1.4} />
      <line x1={X0} y1={8} x2={X0} y2={H - 8} stroke={FARGE.linje} strokeDasharray="3 3" />
      <line x1={X1} y1={8} x2={X1} y2={H - 8} stroke={FARGE.linje} strokeDasharray="3 3" />
      {stotter.filter((x) => x > 1e-9 && x < l - 1e-9).map((x) => <line key={x} x1={sx(x)} y1={8} x2={sx(x)} y2={H - 8} stroke={FARGE.linje} strokeDasharray="3 3" />)}
      {etiketter.map((e, i) => {
        const x = sx(e.x), y = sy(e.v);
        const over = type === "V" ? e.v >= 0 : e.v < 0;
        const anker = x < X0 + 40 ? "start" : x > X1 - 40 ? "end" : "middle";
        return (
          <g key={i}>
            <circle cx={x} cy={y} r={2.8} fill={farge} />
            <text x={x} y={over ? y - 6 : y + 4 + 11 * k} textAnchor={anker} fontSize={12 * k} fontWeight={600} fill={FARGE.navy} fontFamily="Inter, Arial, sans-serif" style={{ fontVariantNumeric: "tabular-nums" }}>
              {visVerdier ? fmt(e.v, 0) : e.navn}
            </text>
          </g>
        );
      })}
      {visVerdier && type === "M" && !merker?.length && Math.abs(maks.verdi) > 1e-9 && maks.x > 1e-9 && maks.x < l - 1e-9 && (
        <text x={sx(maks.x)} y={y0 - 6} textAnchor="middle" fontSize={10.5 * k} fill={FARGE.staal} fontFamily="Inter, Arial, sans-serif" style={{ fontVariantNumeric: "tabular-nums" }}>x = {fmt(maks.x, 0)} mm</text>
      )}
    </svg>
  );
}
