/**
 * Skjematisk nedbørsfelt: flatene som felt med bredde ∝ areal og fargestyrke ∝ avrenningskoeffisient C,
 * hver med sitt bidrag til Q, samlet i en ledning til røret (DN). Kun presentasjon av beregnede verdier.
 */
export const FELT_B = 640;
export const FELT_H = 250;

const tall = (v: number, d: number) => v.toLocaleString("nb-NO", { minimumFractionDigits: d, maximumFractionDigits: d });

export default function Nedborsfelt({
  flater, qTotal, dn, kompositC,
}: {
  flater: { type: string; c: number; areal: number; q: number }[];
  qTotal: number;
  dn: number;
  kompositC: number;
}) {
  const synlige = flater.filter((f) => f.areal > 0);
  const sumA = synlige.reduce((s, f) => s + f.areal, 0) || 1;
  const X0 = 20, BR = FELT_B - 40, Y0 = 46, H = 92;
  const MIN = 34;
  // Bredder ∝ areal, med minste bredde slik at små flater er lesbare
  const raa = synlige.map((f) => Math.max(MIN, (f.areal / sumA) * BR));
  const k = BR / raa.reduce((s, w) => s + w, 0);
  const bredder = raa.map((w) => w * k);
  const startX = bredder.reduce<number[]>((acc, w, i) => [...acc, acc[i] + w], [X0]);
  const felt = synlige.map((f, i) => ({ ...f, x: startX[i], w: bredder[i] }));
  const yRor = Y0 + H + 62;

  return (
    <svg viewBox={`0 0 ${FELT_B} ${FELT_H}`} width="100%" role="img" style={{ display: "block", fontFamily: "var(--font-sans), Inter, Arial, sans-serif" }}
      aria-label={`Nedbørsfelt: ${synlige.map((f) => `${f.type} ${tall(f.areal, 0)} m² (C ${tall(f.c, 2)}) gir ${tall(f.q, 2)} l/s`).join(", ")}. Total avrenning ${tall(qTotal, 2)} l/s til DN ${dn}.`}>
      <defs>
        <pattern id="nf-regn" width="14" height="14" patternUnits="userSpaceOnUse">
          <path d="M3 1l-2 5M10 6l-2 5" stroke="#3563F6" strokeWidth="0.9" strokeOpacity="0.55" strokeLinecap="round" />
        </pattern>
        <marker id="nf-pil" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="7" markerHeight="7" orient="auto">
          <path d="M0 0L8 4L0 8z" fill="#071B33" />
        </marker>
      </defs>

      {/* Nedbør */}
      <rect x={X0} y={10} width={BR} height={26} fill="url(#nf-regn)" />
      <text x={X0} y={8} fontSize="9" fill="#64748B">Nedbør</text>

      {felt.map((f) => (
        <g key={`${f.type}-${f.x}`}>
          <rect x={f.x} y={Y0} width={f.w} height={H} fill="#071B33" fillOpacity={0.08 + 0.62 * Math.min(1, Math.max(0, f.c))} stroke="#FFFFFF" strokeWidth="1.5" />
          {f.w >= 58 ? (
            <>
              <text x={f.x + 6} y={Y0 + 15} fontSize="10" fontWeight="600" fill={f.c > 0.5 ? "#FFFFFF" : "#071B33"}>{f.type.length > Math.floor(f.w / 6.5) ? f.type.slice(0, Math.floor(f.w / 6.5) - 1) + "…" : f.type}</text>
              <text x={f.x + 6} y={Y0 + 29} fontSize="9" fill={f.c > 0.5 ? "#E6ECF4" : "#475569"} fontFamily="var(--font-mono), monospace">{tall(f.areal, 0)} m²</text>
              <text x={f.x + 6} y={Y0 + 41} fontSize="9" fill={f.c > 0.5 ? "#E6ECF4" : "#475569"} fontFamily="var(--font-mono), monospace">C {tall(f.c, 2)}</text>
            </>
          ) : null}
          {/* Bidrag og strømning ned til samleledningen */}
          <text x={f.x + f.w / 2} y={Y0 + H + 14} textAnchor="middle" fontSize="9" fill="#071B33" fontFamily="var(--font-mono), monospace">{tall(f.q, 1)}</text>
          <line x1={f.x + f.w / 2} y1={Y0 + H + 19} x2={f.x + f.w / 2} y2={yRor - 9} stroke="#071B33" strokeWidth="1" markerEnd="url(#nf-pil)" />
        </g>
      ))}

      {/* Samleledning og rør */}
      <rect x={X0} y={yRor - 8} width={BR - 120} height={16} rx="8" fill="#E6ECF4" stroke="#071B33" strokeWidth="1" />
      <line x1={X0 + BR - 120} y1={yRor} x2={X0 + BR - 66} y2={yRor} stroke="#071B33" strokeWidth="1.2" markerEnd="url(#nf-pil)" />
      <circle cx={X0 + BR - 34} cy={yRor} r="30" fill="#FFFFFF" stroke="#FF6500" strokeWidth="2.5" />
      <text x={X0 + BR - 34} y={yRor - 3} textAnchor="middle" fontSize="10.5" fontWeight="700" fill="#071B33">DN {dn}</text>
      <text x={X0 + BR - 34} y={yRor + 11} textAnchor="middle" fontSize="8.5" fill="#475569" fontFamily="var(--font-mono), monospace">{tall(qTotal, 1)} l/s</text>
      <text x={X0 + 8} y={yRor + 3.5} fontSize="9" fill="#071B33">Q = {tall(qTotal, 2)} l/s · C_komp {tall(kompositC, 3)}</text>
      <text x={X0} y={FELT_H - 4} fontSize="8.5" fill="#64748B">Bredde ∝ areal · mørkere felt = høyere avrenningskoeffisient C · tall under feltene = bidrag i l/s</text>
    </svg>
  );
}
