"use client";
import { motion } from "framer-motion";
import { useId, useRef, type KeyboardEvent, type ReactNode } from "react";

/**
 * Segmentert valg (radiogruppe) med animert markør.
 * Piltaster flytter valget, slik som en vanlig radiogruppe.
 */
export default function Segmented<T extends string>({
  options,
  value,
  onChange,
  label,
  size = "md",
  className = "",
}: {
  options: { value: T; label: ReactNode; icon?: string }[];
  value: T;
  onChange: (v: T) => void;
  label: string;
  size?: "sm" | "md";
  className?: string;
}) {
  const groupId = useId();
  const refs = useRef<(HTMLButtonElement | null)[]>([]);

  const onKey = (e: KeyboardEvent, i: number) => {
    const dir = e.key === "ArrowRight" || e.key === "ArrowDown" ? 1 : e.key === "ArrowLeft" || e.key === "ArrowUp" ? -1 : 0;
    if (!dir) return;
    e.preventDefault();
    const next = (i + dir + options.length) % options.length;
    onChange(options[next].value);
    refs.current[next]?.focus();
  };

  return (
    <div
      role="radiogroup"
      aria-label={label}
      className={`inline-flex max-w-full overflow-x-auto p-1 gap-1 rounded-lg bg-mist border border-line ${className}`}
    >
      {options.map((o, i) => {
        const active = o.value === value;
        return (
          <button
            key={o.value}
            ref={(el) => { refs.current[i] = el; }}
            type="button"
            role="radio"
            aria-checked={active}
            tabIndex={active ? 0 : -1}
            onClick={() => onChange(o.value)}
            onKeyDown={(e) => onKey(e, i)}
            className={`relative inline-flex items-center gap-1.5 whitespace-nowrap rounded-md font-medium transition-colors ${
              size === "sm" ? "h-10 sm:h-7 px-2.5 text-[0.75rem]" : "h-10 sm:h-8 px-3 text-[0.8125rem]"
            } ${active ? "text-navy" : "text-steel hover:text-navy"}`}
          >
            {active && (
              <motion.span
                layoutId={`seg-${groupId}`}
                className="absolute inset-0 rounded-md bg-paper border border-line shadow-card"
                transition={{ type: "spring", stiffness: 500, damping: 40 }}
                aria-hidden
              />
            )}
            {o.icon && (
              <span className="material-symbols-outlined relative" style={{ fontSize: 16 }} aria-hidden>
                {o.icon}
              </span>
            )}
            <span className="relative">{o.label}</span>
          </button>
        );
      })}
    </div>
  );
}
