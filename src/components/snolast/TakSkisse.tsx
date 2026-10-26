import { fmt, type Takform } from "@/lib/beregninger/snolast";

/**
 * Teknisk skisse av takformen (snitt på tvers av mønet) med takvinkel α og
 * jevnt fordelt snølast på horisontalprojeksjonen, som i 471.041 fig. 23 b.
 * Ved «skjev» vises halv last på venstre side (0,5 · μ₁). Veggene er skjematiske.
 */
export default function TakSkisse({
  form,
  alfa,
  s,
  skjev = false,
}: {
  form: Takform;
  alfa: number | null;
  /** Karakteristisk snølast på tak, kN/m² (null = ikke beregnet) */
  s: number | null;
  skjev?: boolean;
}) {
  const x0 = 80, x1 = 320, ye = 150, vegg = 44;
  const fall = form === "saltak" ? 2 : 1;
  const runPx = (x1 - x0) / fall;
  const xm = (x0 + x1) / 2;

  const vinkel = form === "flatt" ? 0 : alfa ?? (form === "saltak" ? 30 : 15);
  const vist = Math.min(vinkel, 55); // brattere tak tegnes med 55° så skissen får plass
  const stigning = Math.tan((vist * Math.PI) / 180) * runPx;
  const topp = ye - stigning;

  const tak =
    form === "saltak" ? `M ${x0} ${ye} L ${xm} ${topp} L ${x1} ${ye}`
    : form === "pulttak" ? `M ${x0} ${ye} L ${x1} ${topp}`
    : `M ${x0} ${ye} L ${x1} ${ye}`;
  const takflate =
    form === "saltak" ? `M ${x0} ${ye} L ${xm} ${topp} L ${x1} ${ye} Z`
    : form === "pulttak" ? `M ${x0} ${ye} L ${x1} ${topp} L ${x1} ${ye} Z`
    : "";

  // Snølast som blokk over taket (horisontalprojeksjon)
  const lastTopp = Math.min(topp, ye) - 30;
  const lastH = 18;
  const R = 30;
  const tekstLast = s !== null ? `s = ${fmt(s)} kN/m²` : "s";
  const beskrivelse =
    `${form === "flatt" ? "Flatt tak" : form === "saltak" ? "Saltak" : "Pulttak"}` +
    (form !== "flatt" && alfa !== null ? ` med takvinkel ${fmt(alfa, 1)} grader` : "") +
    (s !== null ? `, snølast ${fmt(s)} kilonewton per kvadratmeter` : "") + ".";

  return (
    <figure className="m-0">
      <svg viewBox="0 0 400 220" className="w-full h-auto text-navy" role="img" aria-label={beskrivelse}>
        {/* Snølast (jevnt fordelt, eller skjev med halv last til venstre) */}
        {skjev && form === "saltak" ? (
          <>
            <rect x={x0} y={lastTopp + lastH / 2} width={xm - x0} height={lastH / 2} className="text-blue" fill="currentColor" fillOpacity="0.18" stroke="currentColor" strokeOpacity="0.5" />
            <rect x={xm} y={lastTopp} width={x1 - xm} height={lastH} className="text-blue" fill="currentColor" fillOpacity="0.18" stroke="currentColor" strokeOpacity="0.5" />
            <text x={(x0 + xm) / 2} y={lastTopp - 4} textAnchor="middle" fontSize="11" className="num" fill="currentColor">0,5 · s</text>
            <text x={(xm + x1) / 2} y={lastTopp - 4} textAnchor="middle" fontSize="11" className="num" fill="currentColor">{tekstLast}</text>
          </>
        ) : (
          <>
            <rect x={x0} y={lastTopp} width={x1 - x0} height={lastH} className="text-blue" fill="currentColor" fillOpacity="0.18" stroke="currentColor" strokeOpacity="0.5" />
            <text x={xm} y={lastTopp - 4} textAnchor="middle" fontSize="11" className="num" fill="currentColor">{tekstLast}</text>
          </>
        )}
        {Array.from({ length: 7 }, (_, i) => {
          const x = x0 + ((x1 - x0) * (i + 0.5)) / 7;
          return <line key={i} x1={x} y1={lastTopp + lastH} x2={x} y2={lastTopp + lastH + 8} className="text-blue" stroke="currentColor" strokeOpacity="0.6" />;
        })}

        {/* Vegger (skjematisk) og terreng */}
        <rect x={x0} y={ye} width={x1 - x0} height={vegg} fill="none" stroke="currentColor" strokeOpacity="0.35" strokeDasharray="4 3" />
        <line x1={x0 - 30} y1={ye + vegg} x2={x1 + 30} y2={ye + vegg} stroke="currentColor" strokeOpacity="0.5" />

        {/* Tak */}
        {takflate && <path d={takflate} className="text-orange" fill="currentColor" fillOpacity="0.1" />}
        <path d={tak} fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" />

        {/* Takvinkel α */}
        {form !== "flatt" && (
          <>
            <line x1={x0} y1={ye} x2={x0 + R + 16} y2={ye} stroke="currentColor" strokeOpacity="0.45" />
            <path d={`M ${x0 + R} ${ye} A ${R} ${R} 0 0 0 ${x0 + R * Math.cos((vist * Math.PI) / 180)} ${ye - R * Math.sin((vist * Math.PI) / 180)}`}
              fill="none" className="text-orange" stroke="currentColor" strokeWidth="1.5" />
            <text x={x0 + R + 6} y={ye - 5} fontSize="12" className="num text-orange-ink" fill="currentColor">
              {alfa !== null ? `α = ${fmt(alfa, 1)}°` : "α"}
            </text>
          </>
        )}
        <text x={xm} y={ye + vegg + 18} textAnchor="middle" fontSize="11" fill="currentColor" fillOpacity="0.6">Horisontalprojeksjon</text>
      </svg>
      <figcaption className="mt-1 text-[0.75rem] text-steel">
        Snølasten virker på takets horisontalprojeksjon (471.041 fig. 23 b).
        {form !== "flatt" && alfa !== null && alfa > 55 && " Taket er tegnet med 55° for at skissen skal få plass."}
        {form !== "flatt" && alfa === null && " Skjematisk — fyll inn takvinkelen."}
      </figcaption>
    </figure>
  );
}
