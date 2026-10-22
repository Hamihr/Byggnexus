"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { finnKalkulator, kategoriNavn } from "@/lib/kalkulatorer";
import KalkulatorIkon from "@/components/KalkulatorIkon";
import Icon from "./Icon";
import { Badge } from "./Feedback";

/** Lys sidetopp: brødsmule, tittel, standard-merke og handlinger. */
export function PageHeader({
  title,
  description,
  standard,
  actions,
  crumbs,
  icon,
}: {
  title: ReactNode;
  description?: ReactNode;
  standard?: string;
  actions?: ReactNode;
  crumbs?: { label: string; href?: string }[];
  icon?: string | ReactNode;
}) {
  return (
    <div className="border-b border-line bg-paper">
      <div className="mx-auto max-w-[80rem] 2xl:max-w-[88rem] px-4 sm:px-6 lg:px-8 pt-5 pb-5 sm:pt-6">
        {crumbs && crumbs.length > 0 && (
          <nav aria-label="Brødsmulesti" className="mb-3">
            <ol className="flex flex-wrap items-center gap-1 text-[0.75rem] text-steel">
              {crumbs.map((c, i) => (
                <li key={i} className="flex items-center gap-1">
                  {i > 0 && <Icon name="chevron_right" size={14} className="text-line-strong" />}
                  {c.href ? (
                    <Link href={c.href} className="hover:text-navy hover:underline underline-offset-2">{c.label}</Link>
                  ) : (
                    <span aria-current="page" className="text-navy font-medium">{c.label}</span>
                  )}
                </li>
              ))}
            </ol>
          </nav>
        )}
        <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
          <div className="flex items-start gap-3 min-w-0">
            {icon && (
              <span className="hidden sm:grid place-items-center w-11 h-11 rounded-lg bg-navy text-white shrink-0">
                {typeof icon === "string" ? <Icon name={icon} size={22} /> : icon}
              </span>
            )}
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-[1.5rem] sm:text-[1.75rem] font-extrabold leading-tight">{title}</h1>
                {standard && <Badge tone="navy" mono>{standard}</Badge>}
              </div>
              {description && <p className="mt-1 text-[0.875rem] text-steel max-w-2xl leading-relaxed">{description}</p>}
            </div>
          </div>
          {actions && <div className="flex flex-wrap items-center gap-2 print-hide">{actions}</div>}
        </div>
      </div>
    </div>
  );
}

/**
 * Felles ramme for alle kalkulatorer.
 * - `children`: inndata (venstre kolonne)
 * - `result`: resultatpanel (høyre kolonne, øverst)
 * - `guide`: veiledning og formler (høyre kolonne, under resultatet)
 * - `wide`: tabellverktøy — innhold i full bredde, veiledning under
 * Tittel/kategori hentes fra kalkulatorregisteret når de ikke er oppgitt.
 */
export default function CalculatorLayout({
  title,
  description,
  standard,
  actions,
  children,
  result,
  guide,
  guideTitle = "Veiledning og formler",
  wide = false,
  mobilSammendrag,
}: {
  title?: ReactNode;
  description?: ReactNode;
  standard?: string;
  actions?: ReactNode;
  children: ReactNode;
  result?: ReactNode;
  guide?: ReactNode;
  guideTitle?: string;
  wide?: boolean;
  /** Kort hovedresultat som vises i en fast linje nederst på mobil (lenker til resultatpanelet). */
  mobilSammendrag?: ReactNode;
}) {
  const pathname = usePathname();
  const k = finnKalkulator(pathname);
  const crumbs = [
    { label: "Hjem", href: "/" },
    { label: "Kalkulatorer", href: "/kalkulatorer" },
    ...(k ? [{ label: kategoriNavn(k.kategori), href: `/kalkulatorer?kategori=${k.kategori}` }] : []),
    { label: k?.navn ?? (typeof title === "string" ? title : "Kalkulator") },
  ];

  const guidePanel = guide ? (
    <section aria-label={guideTitle} className="bg-paper border border-line rounded-xl shadow-card overflow-hidden">
      <header className="flex items-center gap-2 px-4 sm:px-5 h-11 border-b border-line">
        <Icon name="menu_book" size={16} className="text-steel" />
        <h2 className="text-[0.8125rem] font-semibold">{guideTitle}</h2>
      </header>
      <div className="px-4 sm:px-5 py-4 text-[0.8125rem] leading-relaxed text-steel-700">{guide}</div>
    </section>
  ) : null;

  return (
    <div className="min-h-full">
      <PageHeader
        title={k?.navn ?? title}
        description={description ?? k?.beskrivelse}
        standard={standard ?? k?.standard}
        actions={actions}
        crumbs={crumbs}
        icon={k ? <KalkulatorIkon href={k.href} size={22} /> : undefined}
      />
      <div className="mx-auto max-w-[80rem] 2xl:max-w-[88rem] px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
        {wide ? (
          <div className="flex flex-col gap-6 min-w-0">
            {result}
            <div className="min-w-0">{children}</div>
            {guidePanel}
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_22rem] xl:grid-cols-[minmax(0,1fr)_24rem] 2xl:grid-cols-[minmax(0,1fr)_26rem] gap-6 2xl:gap-8 items-start">
            <div className="flex flex-col gap-6 min-w-0">{children}</div>
            {/* PC: kolonnen blir stående synlig mens man fyller ut skjemaet; ruller selv hvis den er høyere enn vinduet */}
            <aside
              id="resultat"
              aria-label="Resultat og veiledning"
              className="flex flex-col gap-6 min-w-0 scroll-mt-20 lg:sticky lg:top-20 lg:max-h-[calc(100dvh-6rem)] lg:overflow-y-auto lg:overscroll-contain lg:pb-1 tynn-rullefelt"
            >
              {result}
              {guidePanel}
            </aside>
          </div>
        )}
      </div>
      {mobilSammendrag && !wide && (
        <>
          <div className="h-16 lg:hidden" aria-hidden />
          <a
            href="#resultat"
            className="lg:hidden fixed inset-x-0 bottom-0 z-30 flex items-center justify-between gap-3 border-t border-line bg-paper/95 backdrop-blur px-4 h-14 text-navy"
          >
            <span className="flex items-baseline gap-2 min-w-0">
              <span className="w-[3px] self-stretch bg-orange" aria-hidden />
              {mobilSammendrag}
            </span>
            <span className="text-[0.8125rem] font-semibold whitespace-nowrap">Se resultat ↓</span>
          </a>
        </>
      )}
    </div>
  );
}
