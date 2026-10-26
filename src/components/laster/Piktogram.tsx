/**
 * Små piktogrammer for statisk modell og lasttilfelle (valgknapper i steg 4).
 * Rent dekorative: knappene har alltid tekst ved siden av.
 */
import type { Modell, TilfelleId } from "@/lib/beregninger/statikk";

const B = "currentColor";

function Opplager({ utkraget }: { utkraget: boolean }) {
  return utkraget ? (
    <g>
      <line x1={62} y1={10} x2={62} y2={26} stroke={B} strokeWidth={1.6} />
      {[12, 16, 20, 24].map((y) => <line key={y} x1={62} y1={y} x2={66} y2={y - 3} stroke={B} strokeWidth={1} />)}
    </g>
  ) : (
    <g>
      <path d="M 8 19 L 4.5 25 L 11.5 25 Z" fill="none" stroke={B} strokeWidth={1.3} />
      <path d="M 60 19 L 56.5 25 L 63.5 25 Z" fill="none" stroke={B} strokeWidth={1.3} />
    </g>
  );
}

function Pil({ x, y1 = 3 }: { x: number; y1?: number }) {
  return (
    <g>
      <line x1={x} y1={y1} x2={x} y2={14} stroke={B} strokeWidth={1.4} />
      <path d={`M ${x} 17 L ${x - 2.5} 12.5 L ${x + 2.5} 12.5 Z`} fill={B} />
    </g>
  );
}

function Jevn({ x1, x2 }: { x1: number; x2: number }) {
  const n = Math.max(2, Math.round((x2 - x1) / 9));
  return (
    <g>
      <rect x={x1} y={5} width={x2 - x1} height={4} fill={B} fillOpacity={0.25} />
      {Array.from({ length: n + 1 }, (_, i) => {
        const x = x1 + ((x2 - x1) * i) / n;
        return <line key={i} x1={x} y1={9} x2={x} y2={16} stroke={B} strokeWidth={1} />;
      })}
    </g>
  );
}

export function ModellPiktogram({ modell }: { modell: Modell }) {
  const utkraget = modell === "utkraget";
  return (
    <svg viewBox="0 0 70 30" width={56} height={24} aria-hidden className="shrink-0">
      <line x1={utkraget ? 6 : 8} y1={18} x2={utkraget ? 62 : 60} y2={18} stroke={B} strokeWidth={2.4} />
      <Opplager utkraget={utkraget} />
    </svg>
  );
}

export function LastPiktogram({ tilfelle }: { tilfelle: TilfelleId }) {
  const utkraget = tilfelle === "31" || tilfelle === "32" || tilfelle === "33";
  const x0 = utkraget ? 6 : 8, x1 = utkraget ? 62 : 60;
  return (
    <svg viewBox="0 0 70 30" width={56} height={24} aria-hidden className="shrink-0">
      {(tilfelle === "21" || tilfelle === "31") && <Jevn x1={x0} x2={x1} />}
      {tilfelle === "22" && <Jevn x1={22} x2={46} />}
      {tilfelle === "24" && <Pil x={34} />}
      {tilfelle === "25" && <Pil x={24} />}
      {tilfelle === "26" && <><Pil x={22} /><Pil x={46} /></>}
      {tilfelle === "27" && <><Pil x={20} y1={1} /><Pil x={44} y1={7} /></>}
      {tilfelle === "32" && <Pil x={8} />}
      {tilfelle === "33" && <Pil x={28} />}
      <line x1={x0} y1={18} x2={x1} y2={18} stroke={B} strokeWidth={2.4} />
      <Opplager utkraget={utkraget} />
    </svg>
  );
}
