import type { CSSProperties } from "react";

/**
 * Skrivemaskineffekt (etter TypewriterButton fra easyui.site), laget i ren CSS:
 * hele teksten finnes i server-HTML (skjermlesere og søk leser den), tegnene vises ett og ett
 * med forsinkelse, og markøren blinker til teksten er skrevet. Uten effekt ved redusert bevegelse.
 */
export default function Skrivemaskin({
  tekst,
  msPerTegn = 45,
  forsinkelse = 250,
  className = "",
}: {
  tekst: string;
  msPerTegn?: number;
  forsinkelse?: number;
  className?: string;
}) {
  const total = forsinkelse + tekst.length * msPerTegn;
  return (
    <span className={className}>
      <span className="sr-only">{tekst}</span>
      <span aria-hidden>
        {Array.from(tekst).map((t, i) => (
          <span key={i} className="skriv-tegn" style={{ animationDelay: `${forsinkelse + i * msPerTegn}ms` }}>
            {t}
          </span>
        ))}
        <span
          className="skriv-markor"
          style={{ "--skriv-runder": Math.ceil(total / 600) + 2 } as CSSProperties}
        />
      </span>
    </span>
  );
}
