"use client";
import type { ReactNode, SelectHTMLAttributes } from "react";
import { TABLE_CONTROL, Icon } from "@/components/ui";
import { riskSumColor, riskTextColor } from "@/lib/beregninger/skaderisiko";

/** Kompakt tabellkontroll, men ≥ 40 px trykkflate på mobil. */
export const CELL = TABLE_CONTROL.replace("h-8", "h-10 sm:h-8");

/** Kort inn/ut-animasjon for tabellrader. */
export const RAD_ANIM = {
  initial: { opacity: 0, y: -4 },
  animate: { opacity: 1, y: 0 },
  exit: { opacity: 0 },
  transition: { duration: 0.15 },
} as const;

export function IkonKnapp({
  ikon, label, onClick, fare, aktiv,
}: { ikon: string; label: string; onClick: () => void; fare?: boolean; aktiv?: boolean }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      aria-expanded={aktiv}
      onClick={onClick}
      className={`grid place-items-center size-10 sm:size-8 rounded-md text-steel transition-colors hover:bg-navy-100 ${fare ? "hover:text-danger hover:bg-danger-50" : "hover:text-navy"}`}
    >
      <Icon name={ikon} size={18} />
    </button>
  );
}

/** Velger for klasse 0 (–) til 5. Verdien sendes ut som Number(e.target.value), som før. */
export function SkalaSelect({
  value, onVerdi, className = "", style, ...rest
}: { value: number; onVerdi: (v: number) => void } & Omit<SelectHTMLAttributes<HTMLSelectElement>, "value" | "onChange">) {
  return (
    <select
      value={value}
      onChange={(e) => onVerdi(Number(e.target.value))}
      className={`${CELL} num text-center cursor-pointer px-1 ${className}`}
      style={style}
      {...rest}
    >
      <option value={0}>–</option>
      {[1, 2, 3, 4, 5].map((v) => (
        <option key={v} value={v}>{v}</option>
      ))}
    </select>
  );
}

/** Risikoverdi på semantisk farge (samme terskler som matrisen). */
export function RisikoChip({ r, bg, children }: { r: number; bg?: string; children: ReactNode }) {
  return (
    <span
      className="num inline-flex items-center justify-center min-w-8 h-6 px-2 rounded-sm text-[0.8125rem] font-semibold"
      style={{ background: bg ?? riskSumColor(r), color: riskTextColor(r) }}
    >
      {children}
    </span>
  );
}
