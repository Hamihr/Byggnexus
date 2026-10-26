/**
 * Små piktogrammer for statisk modell og lasttilfelle (valgknapper i steg 4).
 * Rent dekorative: knappene har alltid tekst ved siden av.
 */
import { finnTilfelle, type Modell, type TilfelleId } from "@/lib/beregninger/statikk";

const B = "currentColor";

/** Opplagernes x-posisjon og bjelkens ender i piktogrammet (viewBox 70 × 30) */
const OPPSETT: Record<Modell, { x0: number; x1: number; stotter: number[]; innspent?: boolean }> = {
  fritt: { x0: 8, x1: 60, stotter: [8, 60] },
  utkragning: { x0: 8, x1: 64, stotter: [8, 46] },
  utkraget: { x0: 6, x1: 62, stotter: [], innspent: true },
  kontinuerlig: { x0: 6, x1: 64, stotter: [6, 35, 64] },
};

function Opplager({ modell }: { modell: Modell }) {
  const o = OPPSETT[modell];
  return (
    <g>
      {o.innspent && (
        <g>
          <line x1={62} y1={10} x2={62} y2={26} stroke={B} strokeWidth={1.6} />
          {[12, 16, 20, 24].map((y) => <line key={y} x1={62} y1={y} x2={66} y2={y - 3} stroke={B} strokeWidth={1} />)}
        </g>
      )}
      {o.stotter.map((x) => <path key={x} d={`M ${x} 19 L ${x - 3.5} 25 L ${x + 3.5} 25 Z`} fill="none" stroke={B} strokeWidth={1.3} />)}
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

function Bjelke({ modell }: { modell: Modell }) {
  const o = OPPSETT[modell];
  return <line x1={o.x0} y1={18} x2={o.x1} y2={18} stroke={B} strokeWidth={2.4} />;
}

export function ModellPiktogram({ modell }: { modell: Modell }) {
  return (
    <svg viewBox="0 0 70 30" width={56} height={24} aria-hidden className="shrink-0">
      <Bjelke modell={modell} />
      <Opplager modell={modell} />
    </svg>
  );
}

export function LastPiktogram({ tilfelle }: { tilfelle: TilfelleId }) {
  const modell = finnTilfelle(tilfelle).modell;
  const o = OPPSETT[modell];
  const last: Record<TilfelleId, React.ReactNode> = {
    "21": <Jevn x1={o.x0} x2={o.x1} />,
    "22": <Jevn x1={22} x2={46} />,
    "24": <Pil x={34} />,
    "25": <Pil x={24} />,
    "26": <><Pil x={22} /><Pil x={46} /></>,
    "27": <><Pil x={20} y1={1} /><Pil x={44} y1={7} /></>,
    "31": <Jevn x1={o.x0} x2={o.x1} />,
    "32": <Pil x={8} />,
    "33": <Pil x={28} />,
    "51": <Jevn x1={o.x0} x2={o.x1} />,
    "52": <Jevn x1={46} x2={o.x1} />,
    "71": <Jevn x1={o.x0} x2={o.x1} />,
    "72": <Jevn x1={o.x0} x2={35} />,
    "73": <Pil x={16} />,
    "74": <><Pil x={20} /><Pil x={50} /></>,
    "81": <Jevn x1={o.x0} x2={o.x1} />,
    "82": <><Pil x={20} y1={7} /><Pil x={50} y1={1} /></>,
  };
  return (
    <svg viewBox="0 0 70 30" width={56} height={24} aria-hidden className="shrink-0">
      {last[tilfelle]}
      <Bjelke modell={modell} />
      <Opplager modell={modell} />
    </svg>
  );
}
