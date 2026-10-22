"use client";
import { useId, useRef, useState, type ReactNode } from "react";
import { Info } from "lucide-react";

/**
 * Liten ⓘ-knapp med forklaring. Åpnes ved hover, tastaturfokus eller trykk (mobil),
 * lukkes med Escape. Teksten er koblet til knappen med aria-describedby.
 */
export default function InfoTip({ children, label = "Mer informasjon" }: { children: ReactNode; label?: string }) {
  const [apen, setApen] = useState(false);
  const id = useId();
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const vis = () => { if (timer.current) clearTimeout(timer.current); setApen(true); };
  const skjul = () => { timer.current = setTimeout(() => setApen(false), 80); };

  return (
    <span className="relative inline-flex align-middle" onMouseEnter={vis} onMouseLeave={skjul}>
      <button
        type="button"
        aria-label={label}
        aria-describedby={apen ? id : undefined}
        aria-expanded={apen}
        onClick={() => setApen((v) => !v)}
        onFocus={vis}
        onBlur={skjul}
        onKeyDown={(e) => { if (e.key === "Escape") setApen(false); }}
        className="grid place-items-center w-5 h-5 -my-0.5 rounded-sm text-steel hover:text-navy focus-visible:text-navy"
      >
        <Info size={14} strokeWidth={1.75} aria-hidden />
      </button>
      {apen && (
        <span
          id={id}
          role="tooltip"
          className="absolute left-1/2 bottom-[calc(100%+6px)] z-50 w-max max-w-[min(18rem,80vw)] -translate-x-1/2 rounded-md bg-navy px-3 py-2 text-left text-[0.75rem] font-normal normal-case leading-relaxed tracking-normal text-white shadow-pop"
        >
          {children}
        </span>
      )}
    </span>
  );
}
