"use client";
import { useState } from "react";
import { riskSumColor, type CellLabels, type Hendelse } from "@/lib/beregninger/skaderisiko";

const cellW = 60;
const cellH = 55;
const marginLeft = 40;
const marginTop = 20;
const marginBottom = 30;
const svgW = marginLeft + 5 * cellW + 20;
const svgH = marginTop + 5 * cellH + marginBottom;

/** 5×5-risikomatrise (SVG). Skalerer ned på smale skjermer via viewBox. */
export default function RisikoMatrise({
  cellLabels,
  onLabelClick,
  tittel,
}: {
  cellLabels: CellLabels;
  onLabelClick: (h: Hendelse) => void;
  tittel: string;
}) {
  const [hoveredLabel, setHoveredLabel] = useState<string | null>(null);

  return (
    <svg
      viewBox={`0 0 ${svgW} ${svgH}`}
      width="100%"
      role="img"
      aria-label={tittel}
      className="block mx-auto font-sans"
      style={{ maxWidth: svgW }}
    >
      {/* Y-axis label */}
      <text
        x={12}
        y={marginTop + (5 * cellH) / 2}
        transform={`rotate(-90, 12, ${marginTop + (5 * cellH) / 2})`}
        textAnchor="middle"
        fontSize="11"
        fill="#64748B"
        fontWeight="600"
      >
        Sannsynlighet (S)
      </text>

      {/* Draw cells */}
      {[1, 2, 3, 4, 5].map((s) =>
        [1, 2, 3, 4, 5].map((k) => (
          <rect
            key={`${s}-${k}`}
            x={marginLeft + (k - 1) * cellW}
            y={marginTop + (5 - s) * cellH}
            width={cellW}
            height={cellH}
            fill={riskSumColor(s * k)}
            stroke="#fff"
            strokeWidth="1"
          />
        ))
      )}

      {/* Y-axis S labels */}
      {[1, 2, 3, 4, 5].map((s) => (
        <text key={s} x={marginLeft - 8} y={marginTop + (5 - s) * cellH + cellH / 2 + 4} textAnchor="middle" fontSize="12" fill="#071B33" fontWeight="700" className="num">
          {s}
        </text>
      ))}

      {/* X-axis K labels */}
      {[1, 2, 3, 4, 5].map((k) => (
        <text key={k} x={marginLeft + (k - 1) * cellW + cellW / 2} y={marginTop + 5 * cellH + 18} textAnchor="middle" fontSize="12" fill="#071B33" fontWeight="700" className="num">
          {k}
        </text>
      ))}

      {/* X-axis label */}
      <text x={marginLeft + (5 * cellW) / 2} y={svgH - 4} textAnchor="middle" fontSize="11" fill="#64748B" fontWeight="600">
        Konsekvens (K)
      </text>

      {/* Plot labels */}
      {Object.entries(cellLabels).map(([key, items]) => {
        const [sStr, kStr] = key.split("-");
        const s = parseInt(sStr, 10);
        const k = parseInt(kStr, 10);
        const cellX = marginLeft + (k - 1) * cellW;
        const cellY = marginTop + (5 - s) * cellH;
        return items.map(({ h, label }, i) => (
          <g
            key={`${h.id}-label`}
            role="button"
            tabIndex={0}
            aria-label={`Hendelse ${label}: S ${s}, K ${k}`}
            onClick={() => onLabelClick(h)}
            onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onLabelClick(h); } }}
            onMouseEnter={() => setHoveredLabel(h.id)}
            onMouseLeave={() => setHoveredLabel(null)}
            onFocus={() => setHoveredLabel(h.id)}
            onBlur={() => setHoveredLabel(null)}
            className="cursor-pointer outline-none"
          >
            <rect
              x={cellX + 4}
              y={cellY + 5 + i * 16}
              width={label.length * 6.5 + 6}
              height={14}
              rx={3}
              fill="rgba(255,255,255,0.9)"
              stroke={hoveredLabel === h.id ? "#071B33" : "none"}
              strokeWidth={hoveredLabel === h.id ? 2 : 0}
            />
            <text x={cellX + 7} y={cellY + 16 + i * 16} fontSize="10" fill="#071B33" fontWeight="600">
              {label}
            </text>
          </g>
        ));
      })}
    </svg>
  );
}
