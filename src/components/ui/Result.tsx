"use client";
import { AnimatePresence, motion } from "framer-motion";
import type { ReactNode } from "react";
import Icon from "./Icon";

/**
 * Resultatpanel. Viser verdier som allerede er beregnet og formatert av
 * kalkulatorens egen logikk — panelet endrer aldri tall eller presisjon.
 */
export function ResultPanel({
  title = "Resultat",
  children,
  actions,
  className = "",
  empty,
}: {
  title?: ReactNode;
  children?: ReactNode;
  actions?: ReactNode;
  className?: string;
  /** Vises når det ikke finnes noe resultat ennå */
  empty?: ReactNode;
}) {
  return (
    <section
      aria-label={typeof title === "string" ? title : "Resultat"}
      className={`relative bg-paper border border-line rounded-lg overflow-hidden min-w-0 ${className}`}
    >
      <span className="absolute inset-x-0 top-0 h-[3px] bg-orange" aria-hidden />
      <header className="flex items-center gap-2 px-4 sm:px-5 pt-4 pb-1">
        <h2 className="text-[0.6875rem] font-semibold tracking-[0.1em] text-steel-700 uppercase font-sans">{title}</h2>
        {actions && <div className="ml-auto flex items-center gap-2">{actions}</div>}
      </header>
      <div className="p-4 sm:p-5" aria-live="polite">
        {children ?? (
          <div className="flex items-start gap-3 text-[0.8125rem] text-steel">
            <Icon name="calculate" size={20} className="text-line-strong" />
            <p>{empty ?? "Fyll inn verdiene for å se resultatet."}</p>
          </div>
        )}
      </div>
    </section>
  );
}

type Tone = "default" | "primary" | "ok" | "warn" | "danger";

const VALUE_TONE: Record<Tone, string> = {
  default: "text-navy",
  primary: "text-navy",
  ok: "text-ok",
  warn: "text-warn",
  danger: "text-danger",
};

/**
 * Hovedverdi: stor tallvisning med enhet. `value` sendes inn ferdig formatert.
 * Bytte av verdi tones kort inn — tallet telles aldri opp/ned.
 */
export function ResultValue({
  label,
  value,
  unit,
  tone = "primary",
  sub,
  size = "lg",
}: {
  label: ReactNode;
  value: ReactNode;
  unit?: ReactNode;
  tone?: Tone;
  sub?: ReactNode;
  size?: "md" | "lg";
}) {
  return (
    <div className="min-w-0">
      <p className="text-[0.75rem] font-medium text-steel-700 mb-1.5">{label}</p>
      <div className={`flex items-baseline gap-2 min-w-0 ${size === "lg" ? "border-l-[3px] border-orange pl-3" : ""}`}>
        <AnimatePresence mode="popLayout" initial={false}>
          <motion.span
            key={String(value)}
            initial={{ opacity: 0.35 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.18 }}
            className={`num font-semibold leading-none tracking-[-0.03em] break-all ${size === "lg" ? "text-[2.5rem]" : "text-[1.375rem]"} ${VALUE_TONE[tone]}`}
          >
            {value}
          </motion.span>
        </AnimatePresence>
        {unit && <span className="num text-[0.9375rem] text-steel-700">{unit}</span>}
      </div>
      {sub && <p className="mt-1.5 text-[0.75rem] text-steel leading-snug">{sub}</p>}
    </div>
  );
}

/** Rad i en resultatliste: etikett til venstre, verdi + enhet til høyre. */
export function ResultRow({
  label,
  value,
  unit,
  tone = "default",
  strong,
}: {
  label: ReactNode;
  value: ReactNode;
  unit?: ReactNode;
  tone?: Tone;
  strong?: boolean;
}) {
  return (
    <div className="flex items-baseline justify-between gap-3 py-2 border-b border-line last:border-b-0">
      <dt className={`text-[0.8125rem] ${strong ? "font-semibold text-navy" : "text-steel-700"}`}>{label}</dt>
      <dd className={`num text-[0.875rem] text-right ${strong ? "font-semibold" : ""} ${VALUE_TONE[tone]}`}>
        {value}
        {unit && <span className="ml-1 text-[0.75rem] text-steel font-normal">{unit}</span>}
      </dd>
    </div>
  );
}

export function ResultList({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <dl className={`mt-1 ${className}`}>{children}</dl>;
}

/** Nøkkeltall i et rutenett (for tabellverktøy over tabellen). */
export function StatGrid({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <div className={`grid grid-cols-2 lg:grid-cols-4 gap-3 ${className}`}>{children}</div>;
}

export function Stat({
  label,
  value,
  unit,
  tone = "default",
  icon,
}: {
  label: ReactNode;
  value: ReactNode;
  unit?: ReactNode;
  tone?: Tone;
  icon?: string;
}) {
  const accent: Record<Tone, string> = {
    default: "before:bg-navy",
    primary: "before:bg-orange",
    ok: "before:bg-ok",
    warn: "before:bg-[#E59400]",
    danger: "before:bg-danger",
  };
  return (
    <div className={`relative bg-paper border border-line rounded-md px-4 py-3 overflow-hidden self-start before:absolute before:left-0 before:top-0 before:bottom-0 before:w-[3px] ${accent[tone]}`}>
      <p className="flex items-center gap-1.5 text-[0.75rem] font-medium text-steel">
        {icon && <Icon name={icon} size={14} />}
        {label}
      </p>
      <p className={`mt-1 num text-[1.375rem] font-semibold leading-tight ${VALUE_TONE[tone]}`}>
        {value}
        {unit && <span className="ml-1 text-[0.8125rem] font-normal text-steel">{unit}</span>}
      </p>
    </div>
  );
}
