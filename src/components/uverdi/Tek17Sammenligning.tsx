import type { Tek17Type } from "@/lib/beregninger/uverdi";
import { TEK17_GRENSER } from "@/lib/beregninger/uverdi";

const tall = (v: number, d = 2) => v.toFixed(d).replace(".", ",");

/**
 * Nøytral sammenligning av U_korr mot TEK17-grenseverdiene for boliger.
 * Viser posisjon på en skala og «innenfor/over» per grenseverdi — uten godkjent/ikke godkjent.
 * Innenfor/over kommer fra tek17Kontroll i beregningsmodulen.
 */
export default function Tek17Sammenligning({
  uKorr, type, innenforMinstekrav, innenforTiltaksmodell,
}: {
  uKorr: number;
  type: Tek17Type;
  innenforMinstekrav: boolean;
  innenforTiltaksmodell: boolean;
}) {
  const g = TEK17_GRENSER[type];
  const maks = Math.max(g.minstekrav * 1.45, uKorr * 1.12);
  const pos = (v: number) => `${Math.min(100, Math.max(0, (v / maks) * 100))}%`;
  const rader = [
    { navn: "§ 14-3 minstekrav", grense: g.minstekrav, innenfor: innenforMinstekrav },
    { navn: "§ 14-2 tiltaksmodell", grense: g.tiltaksmodell, innenfor: innenforTiltaksmodell },
  ];

  return (
    <div>
      <p className="text-[0.6875rem] font-semibold uppercase tracking-[0.1em] text-steel-700">TEK17-grenseverdier · {g.label.toLowerCase()}</p>

      {/* Skala */}
      <div className="relative mt-7 mb-6 h-2 rounded-sm bg-mist border border-line" aria-hidden>
        {rader.map((r) => (
          <div key={r.navn} className="absolute -top-1.5 -bottom-1.5 w-px bg-steel" style={{ left: pos(r.grense) }}>
            <span className="absolute top-full mt-1 -translate-x-1/2 num text-[0.625rem] text-steel whitespace-nowrap">{tall(r.grense)}</span>
          </div>
        ))}
        <div className="absolute -top-6 -translate-x-1/2 flex flex-col items-center" style={{ left: pos(uKorr) }}>
          <span className="num text-[0.6875rem] font-semibold text-navy whitespace-nowrap">{tall(uKorr, 3)}</span>
          <span className="mt-0.5 w-0 h-0 border-x-[5px] border-x-transparent border-t-[6px] border-t-orange" />
        </div>
      </div>

      <dl className="divide-y divide-line border-y border-line">
        {rader.map((r) => {
          const innenfor = r.innenfor;
          return (
            <div key={r.navn} className="flex items-center justify-between gap-3 py-2 text-[0.8125rem]">
              <dt className="text-steel-700">{r.navn} <span className="num text-steel">≤ {tall(r.grense)}</span></dt>
              <dd className="flex items-center gap-1.5 font-semibold text-navy">
                <span className={`w-2 h-2 rounded-full border border-navy ${innenfor ? "bg-navy" : "bg-paper"}`} aria-hidden />
                {innenfor ? "Innenfor" : "Over"}
              </dd>
            </div>
          );
        })}
      </dl>
      <p className="mt-2.5 text-[0.75rem] leading-relaxed text-steel">
        Sammenligningen gjelder denne bygningsdelen alene og er veiledende. Om energikravene i TEK17 er oppfylt,
        avgjøres for hele bygningen og dokumenteres av ansvarlig prosjekterende.
      </p>
    </div>
  );
}
