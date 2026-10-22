import type { ReactNode } from "react";

const tall = (v: number, d = 2) => v.toFixed(d).replace(".", ",");

export interface Grense {
  navn: string;
  verdi: number;
  /** «maks» = verdien skal være ≤ grensen, «min» = ≥ grensen */
  retning?: "maks" | "min";
  /** Resultatet av sammenligningen, beregnet i verktøyets egen logikk */
  innenfor: boolean;
  desimaler?: number;
}

/**
 * Nøytral sammenligning av en beregnet verdi mot én eller flere grenseverdier:
 * skala med markør + «Innenfor/Over/Under» per grense. Bruker aldri grønt/rødt eller
 * «godkjent» — sammenligningen er veiledende og ikke en dokumentasjon av samsvar.
 */
export default function Grensesammenligning({
  tittel, verdi, desimaler = 3, grenser, merknad,
}: {
  tittel: ReactNode;
  verdi: number;
  desimaler?: number;
  grenser: Grense[];
  merknad?: ReactNode;
}) {
  const storst = Math.max(...grenser.map((g) => g.verdi), 0);
  const maks = Math.max(storst * 1.45, verdi * 1.12, 1e-9);
  const pos = (v: number) => `${Math.min(100, Math.max(0, (v / maks) * 100))}%`;

  return (
    <div>
      <p className="text-[0.6875rem] font-semibold uppercase tracking-[0.1em] text-steel-700">{tittel}</p>
      <div className="relative mt-7 mb-6 h-2 rounded-sm bg-mist border border-line" aria-hidden>
        {grenser.map((g) => (
          <div key={g.navn} className="absolute -top-1.5 -bottom-1.5 w-px bg-steel" style={{ left: pos(g.verdi) }}>
            <span className="absolute top-full mt-1 -translate-x-1/2 num text-[0.625rem] text-steel whitespace-nowrap">{tall(g.verdi, g.desimaler ?? 2)}</span>
          </div>
        ))}
        <div className="absolute -top-6 -translate-x-1/2 flex flex-col items-center" style={{ left: pos(verdi) }}>
          <span className="num text-[0.6875rem] font-semibold text-navy whitespace-nowrap">{tall(verdi, desimaler)}</span>
          <span className="mt-0.5 w-0 h-0 border-x-[5px] border-x-transparent border-t-[6px] border-t-orange" />
        </div>
      </div>
      <dl className="divide-y divide-line border-y border-line">
        {grenser.map((g) => (
          <div key={g.navn} className="flex items-center justify-between gap-3 py-2 text-[0.8125rem]">
            <dt className="text-steel-700">
              {g.navn} <span className="num text-steel">{g.retning === "min" ? "≥" : "≤"} {tall(g.verdi, g.desimaler ?? 2)}</span>
            </dt>
            <dd className="flex items-center gap-1.5 font-semibold text-navy whitespace-nowrap">
              <span className={`w-2 h-2 rounded-full border border-navy ${g.innenfor ? "bg-navy" : "bg-paper"}`} aria-hidden />
              {g.innenfor ? "Innenfor" : g.retning === "min" ? "Under" : "Over"}
            </dd>
          </div>
        ))}
      </dl>
      {merknad && <p className="mt-2.5 text-[0.75rem] leading-relaxed text-steel">{merknad}</p>}
    </div>
  );
}

/** Kompakt rad for mange sammenligninger (f.eks. komponentkrav): navn, verdi/grense og status. */
export function GrenseRad({ navn, verdi, grense, innenfor }: { navn: string; verdi: string; grense: string; innenfor: boolean | null }) {
  return (
    <li className="flex items-center justify-between gap-3 py-2 text-[0.8125rem]">
      <span className="min-w-0 truncate text-navy">{navn}</span>
      <span className="flex items-center gap-3 whitespace-nowrap">
        <span className="num text-[0.75rem] text-steel-700">{verdi} <span className="text-steel">/ {grense}</span></span>
        <span className="flex w-[4.75rem] items-center gap-1.5 font-semibold text-navy">
          {innenfor === null ? (
            <span className="font-normal text-steel">Ikke utfylt</span>
          ) : (
            <>
              <span className={`w-2 h-2 rounded-full border border-navy ${innenfor ? "bg-navy" : "bg-paper"}`} aria-hidden />
              {innenfor ? "Innenfor" : "Utenfor"}
            </>
          )}
        </span>
      </span>
    </li>
  );
}
