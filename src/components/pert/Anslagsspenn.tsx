import type { BeregnetRad } from "@/lib/beregninger/pert";
import { fmt2 } from "@/lib/beregninger/pert";

/**
 * Spenn per aktivitet: linje fra lavt til høyt anslag, strek for typisk anslag og
 * markør for beregnet Tₑ. Viser kun inndata og Tₑ fra beregningsmodulen.
 */
export const SPENN_B = 640;

export default function Anslagsspenn({ rader, korte }: { rader: BeregnetRad[]; korte: [string, string, string] }) {
  const gyldige = rader.filter((r) => r.Te !== null && r.lv !== null && r.hv !== null && r.tv !== null);
  if (gyldige.length === 0) return null;
  const min = Math.min(...gyldige.map((r) => r.lv!));
  const maks = Math.max(...gyldige.map((r) => r.hv!));
  const spenn = maks - min || 1;
  const NAVN_B = 170, X0 = NAVN_B + 10, BR = SPENN_B - X0 - 20, RAD_H = 30, TOPP = 26;
  const x = (v: number) => X0 + ((v - min) / spenn) * BR;
  const H = TOPP + gyldige.length * RAD_H + 30;

  return (
    <svg viewBox={`0 0 ${SPENN_B} ${H}`} width="100%" role="img" style={{ display: "block", fontFamily: "var(--font-sans), Inter, Arial, sans-serif" }}
      aria-label={`Anslag per aktivitet: ${gyldige.map((r) => `${r.tiltak || "uten navn"} ${korte[0]} ${fmt2(r.lv)}, ${korte[1]} ${fmt2(r.tv)}, ${korte[2]} ${fmt2(r.hv)}, Te ${fmt2(r.Te)}`).join("; ")}`}>
      {/* Tegnforklaring */}
      <g fontSize="9" fill="#475569">
        <line x1={X0} y1={10} x2={X0 + 22} y2={10} stroke="#94A3B8" strokeWidth="4" strokeLinecap="round" />
        <text x={X0 + 28} y={13}>{korte[0]}–{korte[2]}</text>
        <line x1={X0 + 82} y1={5} x2={X0 + 82} y2={15} stroke="#071B33" strokeWidth="2" />
        <text x={X0 + 88} y={13}>{korte[1]}</text>
        <path d={`M${X0 + 120} 10l5-5 5 5-5 5z`} fill="#FF6500" />
        <text x={X0 + 135} y={13}>Tₑ</text>
      </g>
      {gyldige.map((r, i) => {
        const y = TOPP + i * RAD_H + RAD_H / 2;
        const navn = r.tiltak || `Aktivitet ${i + 1}`;
        return (
          <g key={r.id}>
            {i > 0 && <line x1={0} y1={y - RAD_H / 2} x2={SPENN_B} y2={y - RAD_H / 2} stroke="#E6ECF4" />}
            <text x={0} y={y + 3.5} fontSize="10.5" fill="#071B33">{navn.length > 26 ? navn.slice(0, 25) + "…" : navn}</text>
            <line x1={x(r.lv!)} y1={y} x2={x(r.hv!)} y2={y} stroke="#94A3B8" strokeWidth="5" strokeLinecap="round" />
            <line x1={x(r.tv!)} y1={y - 8} x2={x(r.tv!)} y2={y + 8} stroke="#071B33" strokeWidth="2" />
            <path d={`M${x(r.Te!)} ${y - 6}l6 6-6 6-6-6z`} fill="#FF6500" stroke="#FFFFFF" strokeWidth="1" />
          </g>
        );
      })}
      {/* Akse */}
      <line x1={X0} y1={H - 22} x2={X0 + BR} y2={H - 22} stroke="#C3CDD8" />
      {[0, 0.25, 0.5, 0.75, 1].map((t) => {
        const v = min + t * spenn;
        return (
          <g key={t}>
            <line x1={x(v)} y1={H - 25} x2={x(v)} y2={H - 19} stroke="#C3CDD8" />
            <text x={x(v)} y={H - 8} textAnchor="middle" fontSize="9" fill="#64748B" fontFamily="var(--font-mono), monospace">{fmt2(v)}</text>
          </g>
        );
      })}
    </svg>
  );
}
