"use client";
import { useId, useState } from "react";
import { Badge, Button, Icon } from "@/components/ui";

interface Props {
  children?: React.ReactNode;
  label?: string;
  /** Steg-for-steg modus: hvert element vises ett av gangen */
  steps?: React.ReactNode[];
}

export default function VisBeregning({ children, label = "Vis beregning", steps }: Props) {
  const [open, setOpen] = useState(false);
  const [synligeSteg, setSynligeSteg] = useState(0);
  const innholdId = useId();

  function handleToggle() {
    if (!open) {
      setOpen(true);
      setSynligeSteg(steps ? 1 : 0);
    } else {
      setOpen(false);
      setSynligeSteg(0);
    }
  }

  const totalSteg = steps?.length ?? 0;
  const alleStegSynlige = synligeSteg >= totalSteg;

  return (
    <div className="bg-paper border border-line rounded-xl shadow-card overflow-hidden">
      <button
        type="button"
        onClick={handleToggle}
        aria-expanded={open}
        aria-controls={innholdId}
        className="flex w-full min-h-11 items-center gap-2 px-4 sm:px-5 py-2 text-left text-[0.875rem] font-semibold text-navy hover:bg-mist transition-colors"
      >
        <Icon name="calculate" size={18} className="text-steel" />
        <span className="flex-1">{open ? "Skjul beregning" : label}</span>
        {steps && !open && <Badge tone="navy" mono>{totalSteg} steg</Badge>}
        <Icon name="expand_more" size={20} className={`text-steel transition-transform duration-200 ${open ? "rotate-180" : ""}`} />
      </button>

      {/* Klassen brukes i print-CSS for å tvinge innholdet synlig ved utskrift */}
      <div
        id={innholdId}
        className="vis-beregning-innhold border-t border-line bg-mist px-4 sm:px-5 py-4 text-[0.8125rem] leading-relaxed text-steel-700"
        style={{ display: open ? "block" : "none" }}
      >
        {steps ? (
          <div>
            {/* Steg-header */}
            <div className="flex items-center justify-between mb-3">
              <p className="section-label">Trinnvis beregning</p>
              {synligeSteg > 0 && (
                <span className="num text-[0.75rem] text-steel" aria-live="polite">
                  Steg {Math.min(synligeSteg, totalSteg)} av {totalSteg}
                </span>
              )}
            </div>

            {/* Steg-liste */}
            <ol className="flex flex-col gap-2.5">
              {steps.slice(0, synligeSteg).map((steg, i) => {
                const aktiv = i === synligeSteg - 1;
                return (
                  <li
                    key={i}
                    className={`flex gap-3 items-start rounded-lg bg-paper border border-line border-l-[3px] px-3.5 py-2.5 ${aktiv ? "border-l-orange" : "border-l-line-strong"}`}
                    style={{ animation: "fadeInStep 200ms ease" }}
                  >
                    <span
                      className={`num grid place-items-center w-6 h-6 shrink-0 mt-0.5 rounded-full text-[0.6875rem] font-semibold ${aktiv ? "bg-navy text-white" : "bg-navy-100 text-navy"}`}
                      aria-hidden
                    >
                      {i + 1}
                    </span>
                    <div className="flex-1 min-w-0 overflow-x-auto">{steg}</div>
                  </li>
                );
              })}
            </ol>

            {/* Knapper */}
            <div className="flex flex-wrap gap-2 mt-3.5">
              {!alleStegSynlige && (
                <Button variant="navy" iconRight="arrow_forward" onClick={() => setSynligeSteg((v) => Math.min(v + 1, totalSteg))}>
                  Vis neste steg ({synligeSteg}/{totalSteg})
                </Button>
              )}
              {!alleStegSynlige && synligeSteg < totalSteg && (
                <Button variant="secondary" onClick={() => setSynligeSteg(totalSteg)}>
                  Vis alle
                </Button>
              )}
              {synligeSteg > 0 && (
                <Button variant="ghost" icon="restart_alt" onClick={() => setSynligeSteg(1)}>
                  Start på nytt
                </Button>
              )}
            </div>
          </div>
        ) : (
          children
        )}
      </div>
    </div>
  );
}
