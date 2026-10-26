import { fmt, type Geometri, type Takform } from "@/lib/beregninger/snolast";

/**
 * Teknisk skisse av valgt takform (snitt på tvers av mønet).
 * Med gyldig geometri tegnes takvinkelen i riktig forhold; ellers vises en
 * skjematisk form med symboler. Veggene er skjematiske og ikke målsatt.
 */
export default function TakSkisse({ form, geometri }: { form: Takform; geometri: Geometri | null }) {
  const x0 = 70, x1 = 330, ye = 128, vegg = 52;
  const bredde = x1 - x0;
  const fall = form === "saltak" ? 2 : 1;
  const runPx = bredde / fall;

  // Visuell stigning: virkelig forhold når geometrien er kjent, ellers en typisk form. Begrenset så skissen får plass.
  const forhold = geometri ? Math.tan((geometri.vinkel * Math.PI) / 180) : form === "saltak" ? 0.5 : 0.25;
  const begrenset = form !== "flatt" && forhold * runPx > 100;
  const stigning = form === "flatt" ? 0 : Math.min(forhold * runPx, 100);
  const vinkelVist = form === "flatt" ? 0 : Math.atan2(stigning, runPx);
  const xm = (x0 + x1) / 2;

  const tak =
    form === "saltak" ? `M ${x0 - 10} ${ye + 10 * (stigning / runPx)} L ${xm} ${ye - stigning} L ${x1 + 10} ${ye + 10 * (stigning / runPx)}`
    : form === "pulttak" ? `M ${x0 - 10} ${ye + 10 * (stigning / runPx)} L ${x1 + 10} ${ye - stigning - 10 * (stigning / runPx)}`
    : `M ${x0 - 10} ${ye} L ${x1 + 10} ${ye}`;
  const takflate =
    form === "saltak" ? `M ${x0} ${ye} L ${xm} ${ye - stigning} L ${x1} ${ye} Z`
    : form === "pulttak" ? `M ${x0} ${ye} L ${x1} ${ye - stigning} L ${x1} ${ye} Z`
    : "";

  const yb = ye + vegg + 24;
  const hX = form === "saltak" ? xm : x1 + 26;
  const R = 34;
  const tekstB = geometri ? `b = ${fmt(geometri.horisontalPerFall * fall)} m` : "b";
  const tekstH = geometri ? `h = ${fmt(Math.tan((geometri.vinkel * Math.PI) / 180) * geometri.horisontalPerFall)} m` : "h";
  const tekstA = geometri ? `α = ${fmt(geometri.vinkel, 1)}°` : "α";
  const beskrivelse =
    form === "flatt" ? "Skisse av flatt tak med bredde b."
    : `Skisse av ${form === "saltak" ? "saltak" : "pulttak"} med bredde b, høyde h og takvinkel α${geometri ? ` på ${fmt(geometri.vinkel, 1)} grader` : ""}.`;

  return (
    <figure className="m-0">
      <svg viewBox="0 0 400 220" className="w-full h-auto text-navy" role="img" aria-label={beskrivelse}>
        <defs>
          <marker id="pil-snolast" viewBox="0 0 10 10" refX="5" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
            <path d="M 0 1 L 9 5 L 0 9" fill="none" stroke="currentColor" strokeWidth="1.4" />
          </marker>
        </defs>

        {/* Vegger og bjelkelag (skjematisk) */}
        <rect x={x0} y={ye} width={bredde} height={vegg} fill="none" stroke="currentColor" strokeOpacity="0.35" strokeDasharray="4 3" />
        <line x1={x0 - 30} y1={ye + vegg} x2={x1 + 30} y2={ye + vegg} stroke="currentColor" strokeOpacity="0.5" />

        {/* Takflate og takkonstruksjon */}
        {takflate && <path d={takflate} className="text-orange" fill="currentColor" fillOpacity="0.1" />}
        <path d={tak} fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" />
        {form === "flatt" && <line x1={x0} y1={ye} x2={x1} y2={ye} stroke="currentColor" strokeWidth="2.5" />}

        {/* Mål: bredde b */}
        <line x1={x0} y1={ye + vegg + 6} x2={x0} y2={yb + 6} stroke="currentColor" strokeOpacity="0.45" />
        <line x1={x1} y1={ye + vegg + 6} x2={x1} y2={yb + 6} stroke="currentColor" strokeOpacity="0.45" />
        <line x1={x0} y1={yb} x2={x1} y2={yb} stroke="currentColor" markerStart="url(#pil-snolast)" markerEnd="url(#pil-snolast)" />
        <text x={xm} y={yb - 6} textAnchor="middle" className="num" fontSize="12" fill="currentColor">{tekstB}</text>

        {form !== "flatt" && (
          <>
            {/* Mål: høyde h */}
            <line x1={hX} y1={ye} x2={hX} y2={ye - stigning} stroke="currentColor" strokeDasharray={form === "saltak" ? "3 3" : undefined}
              markerStart="url(#pil-snolast)" markerEnd="url(#pil-snolast)" />
            {form === "pulttak" && <line x1={x1} y1={ye} x2={hX + 6} y2={ye} stroke="currentColor" strokeOpacity="0.45" />}
            <text x={hX + 8} y={ye - stigning / 2 + 4} className="num" fontSize="12" fill="currentColor">{tekstH}</text>

            {/* Takvinkel α ved takfoten */}
            <line x1={x0} y1={ye} x2={x0 + R + 14} y2={ye} stroke="currentColor" strokeOpacity="0.45" />
            <path d={`M ${x0 + R} ${ye} A ${R} ${R} 0 0 0 ${x0 + R * Math.cos(vinkelVist)} ${ye - R * Math.sin(vinkelVist)}`}
              fill="none" className="text-orange" stroke="currentColor" strokeWidth="1.5" />
            <text x={x0 + R + 6} y={ye - 6} className="num text-orange-ink" fontSize="12" fill="currentColor">{tekstA}</text>
          </>
        )}
      </svg>
      <figcaption className="mt-1 text-[0.75rem] text-steel">
        Snitt på tvers av mønet.{" "}
        {!geometri ? "Skjematisk — fyll inn målene for å tegne i riktig forhold."
          : begrenset ? "Takvinkelen er for bratt til å tegnes i riktig forhold; målene gjelder."
          : "Takvinkelen er tegnet i riktig forhold."}{" "}
        Veggene er skjematiske.
      </figcaption>
    </figure>
  );
}
