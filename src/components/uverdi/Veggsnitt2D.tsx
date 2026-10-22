import type { Layer } from "@/lib/beregninger/uverdi";
import { KLASSE_STIL, materialKlasse, type Klasse } from "./materialstil";

/**
 * Målsatt snitt av konstruksjonen (innside → utside) med standard snittskravur,
 * lagnummer, tykkelser og hvert lags andel av R_tot. Brukes på siden og i PDF-rapporten.
 * Viser kun verdier som allerede er beregnet (lagR, rTot).
 */
export const SNITT_B = 640;
export const SNITT_H = 290;
const PX = 56;              // marg venstre/høyre
const BR = SNITT_B - 2 * PX; // tegnebredde
const Y0 = 46, HS = 140;    // snittets topp og høyde
const LUFT_B = 22;

function kortNavn(m: string) {
  const n = m.replace(/\s*\(.*\)/, "").replace("Treverk/Konstruksjonsvirke", "Treverk").replace("Polyuretan PUR/PIR", "PUR/PIR");
  return n.length > 16 ? n.slice(0, 15) + "…" : n;
}

const tall = (v: number, d: number) => v.toFixed(d).replace(".", ",");

export function beregnBredder(lag: Layer[]): number[] {
  const luft = lag.filter((l) => l.material === "Luft").length;
  const tykk = lag.reduce((s, l) => (l.material === "Luft" ? s : s + Math.max(0, l.thickness)), 0);
  const tilgjengelig = Math.max(BR - luft * LUFT_B, 10);
  const raa = lag.map((l) => (l.material === "Luft" ? LUFT_B : Math.max(5, tykk > 0 ? (Math.max(0, l.thickness) / tykk) * tilgjengelig : tilgjengelig / Math.max(1, lag.length))));
  const sumFast = raa.reduce((s, w, i) => (lag[i].material === "Luft" ? s + w : s), 0);
  const sumVar = raa.reduce((s, w, i) => (lag[i].material === "Luft" ? s : s + w), 0);
  const k = sumVar > 0 ? (BR - sumFast) / sumVar : 1;
  return raa.map((w, i) => (lag[i].material === "Luft" ? w : w * k));
}

function Monstre({ p }: { p: string }) {
  return (
    <defs>
      <pattern id={`${p}-myk-isolasjon`} width="10" height="14" patternUnits="userSpaceOnUse">
        <path d="M5 0C9.5 3.5 9.5 3.5 5 7S.5 10.5 5 14" fill="none" stroke="#B87A42" strokeWidth="0.7" />
      </pattern>
      <pattern id={`${p}-hard-isolasjon`} width="8" height="8" patternUnits="userSpaceOnUse">
        <path d="M0 0L8 8M8 0L0 8" stroke="#6A8BAE" strokeWidth="0.5" />
      </pattern>
      <pattern id={`${p}-betong`} width="18" height="18" patternUnits="userSpaceOnUse">
        <circle cx="3" cy="4" r="0.8" fill="#6B7787" /><circle cx="12" cy="10" r="0.7" fill="#6B7787" />
        <circle cx="6" cy="15" r="0.6" fill="#6B7787" /><path d="M12.5 2l2.6 4.2h-5.2z" fill="none" stroke="#6B7787" strokeWidth="0.6" />
      </pattern>
      <pattern id={`${p}-mur`} width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
        <line x1="0" y1="0" x2="0" y2="6" stroke="#A36A4C" strokeWidth="0.7" />
      </pattern>
      <pattern id={`${p}-gips`} width="6" height="6" patternUnits="userSpaceOnUse">
        <circle cx="1.5" cy="1.5" r="0.5" fill="#7D8898" /><circle cx="4.5" cy="4.5" r="0.5" fill="#7D8898" />
      </pattern>
      <pattern id={`${p}-plate`} width="9" height="9" patternUnits="userSpaceOnUse" patternTransform="rotate(-45)">
        <line x1="0" y1="0" x2="0" y2="9" stroke="#A6884F" strokeWidth="0.6" />
      </pattern>
    </defs>
  );
}

const MED_MONSTER: Klasse[] = ["myk-isolasjon", "hard-isolasjon", "betong", "mur", "gips", "plate"];

export default function Veggsnitt2D({
  lag, lagR, rsi, rse, rTot, aktiv = null, settAktiv, idPrefiks = "vs",
}: {
  lag: Layer[];
  lagR: number[];
  rsi: number;
  rse: number;
  rTot: number;
  aktiv?: number | null;
  settAktiv?: (id: number | null) => void;
  idPrefiks?: string;
}) {
  const bredder = beregnBredder(lag);
  const xs = bredder.reduce<number[]>((a, w, i) => [...a, (a[i] ?? PX) + w], [PX]);
  const totalMm = lag.reduce((s, l) => (l.material === "Luft" ? s : s + Math.max(0, l.thickness)), 0);
  const harLuft = lag.some((l) => l.material === "Luft");

  // R-andel: Rsi, lagene, Rse
  const rDeler = [{ id: -1, r: rsi, fyll: "#E3E8EE" }, ...lag.map((l, i) => ({ id: l.id, r: lagR[i] ?? 0, fyll: KLASSE_STIL[materialKlasse(l.material)].fyll3d })), { id: -2, r: rse, fyll: "#E3E8EE" }];
  let rx = PX;
  const yDim = Y0 + HS + 16, yTot = yDim + 26, yR = yTot + 30;

  return (
    <svg
      viewBox={`0 0 ${SNITT_B} ${SNITT_H}`}
      width="100%"
      role="img"
      aria-label={`Snitt fra innside til utside: ${lag.map((l, i) => `${i + 1}. ${l.material}${l.material === "Luft" ? "" : ` ${l.thickness} mm`}`).join(", ")}. Total tykkelse ${totalMm} mm.`}
      style={{ display: "block", fontFamily: "var(--font-sans), Inter, Arial, sans-serif" }}
      onMouseLeave={() => settAktiv?.(null)}
    >
      <Monstre p={idPrefiks} />

      {/* Inne / ute */}
      <text x={PX - 10} y={Y0 + HS / 2} textAnchor="end" fontSize="10" fontWeight="600" fill="#475569">INNE</text>
      <text x={PX - 10} y={Y0 + HS / 2 + 13} textAnchor="end" fontSize="9" fill="#64748B" fontFamily="var(--font-mono), monospace">Rsi {tall(rsi, 2)}</text>
      <text x={SNITT_B - PX + 10} y={Y0 + HS / 2} fontSize="10" fontWeight="600" fill="#475569">UTE</text>
      <text x={SNITT_B - PX + 10} y={Y0 + HS / 2 + 13} fontSize="9" fill="#64748B" fontFamily="var(--font-mono), monospace">Rse {tall(rse, 2)}</text>

      {lag.map((l, i) => {
        const k = materialKlasse(l.material);
        const x = xs[i], w = bredder[i];
        const erAktiv = aktiv === l.id;
        return (
          <g key={l.id} onMouseEnter={() => settAktiv?.(l.id)} style={{ cursor: settAktiv ? "pointer" : undefined }}>
            <rect x={x} y={Y0} width={w} height={HS} fill={KLASSE_STIL[k].fyll} />
            {MED_MONSTER.includes(k) && <rect x={x} y={Y0} width={w} height={HS} fill={`url(#${idPrefiks}-${k})`} />}
            {k === "tre" && (
              <path d={`M${x} ${Y0}L${x + w} ${Y0 + HS}M${x + w} ${Y0}L${x} ${Y0 + HS}`} stroke="#9C7A4A" strokeWidth="0.6" />
            )}
            {k === "luft" && (
              <text x={x + w / 2} y={Y0 + HS / 2} textAnchor="middle" dominantBaseline="middle" fontSize="8.5" fill="#64748B"
                transform={`rotate(-90 ${x + w / 2} ${Y0 + HS / 2})`}>luft</text>
            )}
            <rect x={x} y={Y0} width={w} height={HS} fill={erAktiv ? "rgba(255,101,0,0.10)" : "none"}
              stroke={erAktiv ? "#FF6500" : "#071B33"} strokeOpacity={erAktiv ? 1 : 0.7} strokeWidth={erAktiv ? 1.8 : 0.8} />
            {/* Materialnavn loddrett i brede lag */}
            {w >= 40 && k !== "luft" && (
              <text x={x + w / 2} y={Y0 + HS / 2} textAnchor="middle" dominantBaseline="middle" fontSize="10" fontWeight="600" fill="#071B33"
                transform={`rotate(-90 ${x + w / 2} ${Y0 + HS / 2})`} paintOrder="stroke" stroke="#FFFFFF" strokeWidth="3" strokeOpacity="0.85">
                {kortNavn(l.material)}
              </text>
            )}
            {/* Lagnummer */}
            <circle cx={x + w / 2} cy={Y0 - 16} r="8" fill={erAktiv ? "#FF6500" : "#FFFFFF"} stroke={erAktiv ? "#FF6500" : "#C3CDD8"} />
            <text x={x + w / 2} y={Y0 - 16} textAnchor="middle" dominantBaseline="central" fontSize="8.5" fontWeight="700" fill="#071B33">{i + 1}</text>
            <line x1={x + w / 2} y1={Y0 - 8} x2={x + w / 2} y2={Y0} stroke="#C3CDD8" strokeWidth="0.7" />
            {/* Målkjede */}
            <line x1={x} y1={yDim - 5} x2={x} y2={yDim + 5} stroke="#071B33" strokeWidth="0.7" />
            {w >= 24 && l.material !== "Luft" && (
              <text x={x + w / 2} y={yDim - 4} textAnchor="middle" fontSize="9" fill="#071B33" fontFamily="var(--font-mono), monospace">{l.thickness}</text>
            )}
          </g>
        );
      })}

      {/* Målkjede: linje og sluttmerke */}
      <line x1={PX} y1={yDim} x2={PX + BR} y2={yDim} stroke="#071B33" strokeWidth="0.7" />
      <line x1={PX + BR} y1={yDim - 5} x2={PX + BR} y2={yDim + 5} stroke="#071B33" strokeWidth="0.7" />
      {/* Totalmål */}
      <line x1={PX} y1={yTot} x2={PX + BR} y2={yTot} stroke="#3563F6" strokeWidth="0.8" />
      {[PX, PX + BR].map((x) => <line key={x} x1={x - 4} y1={yTot + 4} x2={x + 4} y2={yTot - 4} stroke="#3563F6" strokeWidth="1" />)}
      <text x={PX + BR / 2} y={yTot - 5} textAnchor="middle" fontSize="9.5" fontWeight="600" fill="#3563F6" fontFamily="var(--font-mono), monospace">
        {totalMm} mm{harLuft ? " + luftlag" : ""}
      </text>

      {/* Andel av R_tot */}
      <text x={PX} y={yR - 6} fontSize="9" fontWeight="600" fill="#475569">Andel av R_tot = {tall(rTot, 3)} m²K/W</text>
      {rDeler.map((d) => {
        const w = rTot > 0 ? (d.r / rTot) * BR : 0;
        const x = rx;
        rx += w;
        const erAktiv = aktiv === d.id;
        return (
          <g key={d.id}>
            <rect x={x} y={yR} width={Math.max(0, w)} height="12" fill={d.fyll} stroke={erAktiv ? "#FF6500" : "#FFFFFF"} strokeWidth={erAktiv ? 1.5 : 0.8} />
            {w >= 34 && (
              <text x={x + w / 2} y={yR + 6.5} textAnchor="middle" dominantBaseline="middle" fontSize="8" fill="#071B33" fontFamily="var(--font-mono), monospace">
                {tall((d.r / rTot) * 100, 0)} %
              </text>
            )}
          </g>
        );
      })}
    </svg>
  );
}
