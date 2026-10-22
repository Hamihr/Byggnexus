import type { ReactNode } from "react";

export interface FordelingRad {
  navn: string;
  farge: string;
  /** Andel i prosent (0–100), allerede beregnet */
  andel: number;
  /** Ferdig formaterte verdier som vises til høyre (f.eks. «12,4 W/K», «3 210 kWh/år») */
  verdier: ReactNode[];
}

/**
 * Fordeling som vannrette stolper (lettere å lese enn kakediagram).
 * Viser kun verdier som allerede er beregnet og formatert av verktøyets logikk.
 */
export default function Fordeling({
  tittel, kolonner, rader, total,
}: {
  tittel: ReactNode;
  kolonner: string[];
  rader: FordelingRad[];
  total?: ReactNode[];
}) {
  return (
    <figure>
      <figcaption className="mb-2 text-[0.6875rem] font-semibold uppercase tracking-[0.1em] text-steel-700">{tittel}</figcaption>
      {/* Samlet stolpe */}
      <div className="flex h-2.5 w-full overflow-hidden rounded-sm bg-mist" aria-hidden>
        {rader.map((r) => (
          <span key={r.navn} style={{ width: `${Math.max(0, r.andel)}%`, background: r.farge }} />
        ))}
      </div>
      <table className="mt-3 w-full text-[0.8125rem]">
        <thead>
          <tr className="text-[0.6875rem] text-steel">
            <th scope="col" className="py-1 text-left font-medium">Komponent</th>
            {kolonner.map((k) => <th key={k} scope="col" className="py-1 text-right font-medium">{k}</th>)}
            <th scope="col" className="py-1 text-right font-medium">Andel</th>
          </tr>
        </thead>
        <tbody>
          {rader.map((r) => (
            <tr key={r.navn} className="border-t border-line">
              <td className="py-1.5">
                <span className="flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-sm shrink-0" style={{ background: r.farge }} aria-hidden />
                  {r.navn}
                </span>
                <span className="mt-1 block h-1 bg-mist" aria-hidden>
                  <span className="block h-full" style={{ width: `${Math.min(100, Math.max(0, r.andel))}%`, background: r.farge, opacity: 0.85 }} />
                </span>
              </td>
              {r.verdier.map((v, i) => <td key={i} className="py-1.5 pl-3 text-right num align-top">{v}</td>)}
              <td className="py-1.5 pl-3 text-right num align-top">{r.andel.toFixed(1).replace(".", ",")} %</td>
            </tr>
          ))}
          {total && (
            <tr className="border-t border-navy/40 font-semibold">
              <td className="py-1.5">Totalt</td>
              {total.map((v, i) => <td key={i} className="py-1.5 pl-3 text-right num">{v}</td>)}
              <td className="py-1.5 pl-3 text-right num">100 %</td>
            </tr>
          )}
        </tbody>
      </table>
    </figure>
  );
}
