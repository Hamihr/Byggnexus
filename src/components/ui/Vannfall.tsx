import type { ReactNode } from "react";

export interface VannfallSteg {
  navn: string;
  /** Fortegnsriktig bidrag (positiv = øker, negativ = reduserer), allerede beregnet */
  verdi: number;
  visning: ReactNode;
}

/**
 * Vannrett vannfallsdiagram: hvert bidrag starter der forrige sluttet, og siste rad viser resultatet.
 * Positive bidrag i navy, negative i stålgrått, resultatet med oransje aksent. Kun presentasjon.
 */
export default function Vannfall({
  tittel, steg, resultat,
}: {
  tittel: ReactNode;
  steg: VannfallSteg[];
  resultat: { navn: string; verdi: number; visning: ReactNode };
}) {
  const rader = steg.reduce<(VannfallSteg & { fra: number; til: number })[]>((acc, s) => {
    const fra = acc.length ? acc[acc.length - 1].til : 0;
    return [...acc, { ...s, fra, til: fra + s.verdi }];
  }, []);
  const alle = [0, ...rader.flatMap((r) => [r.fra, r.til]), resultat.verdi];
  const min = Math.min(...alle), maks = Math.max(...alle);
  const spenn = maks - min || 1;
  const x = (v: number) => ((v - min) / spenn) * 100;

  return (
    <figure>
      <figcaption className="mb-2 text-[0.6875rem] font-semibold uppercase tracking-[0.1em] text-steel-700">{tittel}</figcaption>
      <ul className="flex flex-col">
        {rader.map((r) => (
          <li key={r.navn} className="grid grid-cols-[minmax(0,6.5rem)_minmax(0,1fr)_auto] items-center gap-3 py-1.5 border-t border-line first:border-t-0">
            <span className="text-[0.8125rem] text-steel-700 truncate">{r.navn}</span>
            <span className="relative h-5">
              <span className="absolute inset-y-0 w-px bg-line-strong" style={{ left: `${x(0)}%` }} aria-hidden />
              <span
                className={`absolute top-1 bottom-1 rounded-sm ${r.verdi >= 0 ? "bg-navy" : "bg-steel/60"}`}
                style={{ left: `${Math.min(x(r.fra), x(r.til))}%`, width: `${Math.max(0.6, Math.abs(x(r.til) - x(r.fra)))}%` }}
                aria-hidden
              />
            </span>
            <span className="num text-[0.75rem] text-navy whitespace-nowrap text-right min-w-[5.5rem]">{r.visning}</span>
          </li>
        ))}
        <li className="grid grid-cols-[minmax(0,6.5rem)_minmax(0,1fr)_auto] items-center gap-3 py-1.5 border-t border-navy/40">
          <span className="text-[0.8125rem] font-semibold text-navy">{resultat.navn}</span>
          <span className="relative h-5">
            <span
              className="absolute top-0.5 bottom-0.5 rounded-sm bg-orange"
              style={{ left: `${Math.min(x(0), x(resultat.verdi))}%`, width: `${Math.max(0.6, Math.abs(x(resultat.verdi) - x(0)))}%` }}
              aria-hidden
            />
          </span>
          <span className="num text-[0.8125rem] font-semibold text-navy whitespace-nowrap text-right min-w-[5.5rem]">{resultat.visning}</span>
        </li>
      </ul>
    </figure>
  );
}
