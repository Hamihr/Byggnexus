"use client";
import { motion } from "framer-motion";
import { Icon } from "@/components/ui";
import type { Steg } from "./useLastgrunnlag";

export type Stegtilstand = "ok" | "advarsel" | "tom";

export interface Stegdef {
  nr: Steg;
  tittel: string;
  kort: string;
  tilstand: Stegtilstand;
}

const TILSTAND_TEKST: Record<Stegtilstand, string> = {
  ok: "fullført",
  advarsel: "har mangler",
  tom: "ikke startet",
};

/**
 * Stegviser for den trinnvise beregningen. Alle steg kan velges direkte; dataene er felles,
 * så ingenting går tapt ved å gå fram og tilbake.
 */
export default function Stegviser({ steg, aktiv, velg }: { steg: Stegdef[]; aktiv: Steg; velg: (s: Steg) => void }) {
  const andel = (aktiv - 1) / (steg.length - 1);
  // Linjen går fra midten av første til midten av siste steg
  const kant = `${50 / steg.length}%`;
  const bredde = `${100 - 100 / steg.length}%`;
  return (
    <nav aria-label="Steg i beregningen" className="bg-paper border border-line rounded-lg px-3 sm:px-5 pt-4 pb-3">
      <ol className="relative grid gap-2" style={{ gridTemplateColumns: `repeat(${steg.length}, minmax(0, 1fr))` }}>
        {/* Linje mellom stegene, med animert fremdrift */}
        <span aria-hidden className="absolute top-4 h-[2px] bg-line" style={{ left: kant, right: kant }} />
        <motion.span
          aria-hidden
          className="absolute top-4 h-[2px] bg-orange origin-left"
          style={{ left: kant, width: bredde }}
          initial={false}
          animate={{ scaleX: andel }}
          transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
        />
        {steg.map((s) => {
          const erAktiv = s.nr === aktiv;
          const ferdig = s.tilstand === "ok" && !erAktiv;
          return (
            <li key={s.nr} className="relative flex flex-col items-center text-center min-w-0">
              <button
                type="button"
                onClick={() => velg(s.nr)}
                aria-current={erAktiv ? "step" : undefined}
                aria-label={`Steg ${s.nr}: ${s.tittel} (${TILSTAND_TEKST[s.tilstand]})`}
                className="group flex flex-col items-center gap-1.5 min-w-0 rounded-md px-1 py-0.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy"
              >
                <span
                  className={`relative z-10 num grid place-items-center w-8 h-8 rounded-full border-2 text-[0.8125rem] font-semibold transition-colors ${
                    erAktiv ? "bg-navy border-navy text-white"
                    : ferdig ? "bg-paper border-navy text-navy"
                    : "bg-paper border-line-strong text-steel-700 group-hover:border-navy"
                  }`}
                >
                  {ferdig ? <Icon name="check" size={16} /> : s.nr}
                  {s.tilstand === "advarsel" && !erAktiv && (
                    <span aria-hidden className="absolute -top-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-[#E59400] ring-2 ring-paper" />
                  )}
                </span>
                <span className={`text-[0.75rem] sm:text-[0.8125rem] leading-tight ${erAktiv ? "font-semibold text-navy" : "text-steel-700 group-hover:text-navy"}`}>
                  <span className="sm:hidden">{s.kort}</span>
                  <span className="hidden sm:inline">{s.tittel}</span>
                </span>
              </button>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
