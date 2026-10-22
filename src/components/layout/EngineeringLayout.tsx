"use client";
import type { ReactNode } from "react";
import CalculatorLayout from "@/components/ui/CalculatorLayout";
import Button from "@/components/ui/Button";

/**
 * Kompatibilitetslag: eldre kalkulatorer bruker EngineeringLayout.
 * Rendrer nå det felles CalculatorLayout (tittel/kategori fra registeret).
 */
export default function EngineeringLayout({
  title,
  subtitle,
  standard,
  guide,
  children,
  result,
  actions,
  wide,
  mobilSammendrag,
}: {
  title: string;
  subtitle?: string;
  standard?: string;
  /** Beholdt for bakoverkompatibilitet — brødsmulen hentes fra registeret */
  category?: string;
  categoryHref?: string;
  guide: ReactNode;
  children: ReactNode;
  result?: ReactNode;
  actions?: ReactNode;
  wide?: boolean;
  mobilSammendrag?: ReactNode;
}) {
  return (
    <CalculatorLayout title={title} description={subtitle} standard={standard} guide={guide} result={result} actions={actions} wide={wide} mobilSammendrag={mobilSammendrag}>
      {children}
    </CalculatorLayout>
  );
}

/* ── Byggeklosser for veiledningen ── */

export function GuideSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="mb-4 last:mb-0">
      <h3 className="text-[0.6875rem] font-semibold uppercase tracking-[0.08em] text-steel mb-1.5 font-sans">{title}</h3>
      <div className="text-[0.8125rem] text-steel-700 leading-relaxed">{children}</div>
    </div>
  );
}

export function GuideFormula({ children }: { children: ReactNode }) {
  return (
    <div className="mb-4 rounded-lg border border-line bg-mist px-3.5 py-3 overflow-x-auto text-navy">{children}</div>
  );
}

export function GuideExampleButton({ onClick, label = "Last inn eksempel" }: { onClick: () => void; label?: string }) {
  return (
    <Button variant="secondary" size="sm" icon="science" onClick={onClick} full className="mt-2 !h-auto min-h-8 py-1.5 !whitespace-normal !justify-start text-left leading-snug">
      {label}
    </Button>
  );
}
