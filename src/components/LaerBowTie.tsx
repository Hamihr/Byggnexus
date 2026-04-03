"use client";
import Link from "next/link";
import Tooltip from "@/components/Tooltip";

const TEAL = "#005147";

/* ─── Barriere-data ──────────────────────────────────────────────────────── */
const BARRIERETYPER = [
  {
    type: "Teknisk barriere",
    ikon: "settings",
    farge: "#dbeafe",
    accent: "#1d4ed8",
    paalitelighet: 95,
    eksempler: ["Automatisk brannslokking (sprinkler)", "Nødstoppknapp på maskiner", "Gassdetektorer med alarm", "Låssystem og mekaniske stengsler"],
    besk: "Tekniske barrierer er hardwarebaserte sikkerhetssystemer som fungerer uavhengig av menneskelig handling. De er generelt mer pålitelige og forutsigbare enn administrative tiltak.",
  },
  {
    type: "Administrativ barriere",
    ikon: "description",
    farge: "#fef3c7",
    accent: "#d97706",
    paalitelighet: 65,
    eksempler: ["Skriftlige rutiner og prosedyrer", "Opplæring og sertifiseringskrav", "Arbeidsplanskjema og sjekklister", "Adgangskontroll via skilt og regler"],
    besk: "Administrative barrierer er menneskeavhengige tiltak. De er mer sårbare for glemsel, tidspress og menneskelig svikt — men er likevel nødvendige og lovpålagte i mange situasjoner.",
  },
];

/* ─── Statisk SVG BowTie ─────────────────────────────────────────────────── */
function StatiskBowTieSVG() {
  /* Koordinater — viewBox 920 × 320 */
  const topp = { x: 460, y: 160, w: 130, h: 54 };

  /* Venstre side: trusler + forebyggende */
  const trusler = [
    { x: 14, y: 60, w: 150, h: 42, tekst: "Defekt løfteutstyr" },
    { x: 14, y: 230, w: 150, h: 42, tekst: "Sterk vind" },
  ];
  const forebygg = [
    { x: 214, y: 72, w: 156, h: 38, tekst: "Sertifisering + sjekkliste" },
    { x: 214, y: 220, w: 156, h: 42, tekst: "Vindmåler m/stopp-grense" },
  ];

  /* Høyre side: reaktive + konsekvenser */
  const reaktive = [
    { x: 556, y: 72, w: 148, h: 38, tekst: "Avsperret løftesone" },
    { x: 556, y: 220, w: 148, h: 42, tekst: "Hjelm + verneutstyr" },
  ];
  const konsekvenser = [
    { x: 756, y: 60, w: 148, h: 42, tekst: "Alvorlig personskade" },
    { x: 756, y: 230, w: 148, h: 42, tekst: "Materiell skade" },
  ];

  /* Bezier helper */
  function bz(x1: number, y1: number, x2: number, y2: number) {
    const cx = (x1 + x2) / 2;
    return `M${x1},${y1} C${cx},${y1} ${cx},${y2} ${x2},${y2}`;
  }

  return (
    <svg viewBox="0 0 920 320" style={{ width: "100%", maxHeight: "320px", fontFamily: "Manrope, sans-serif" }}>
      <defs>
        <marker id="arr-red" markerWidth="7" markerHeight="7" refX="6" refY="3.5" orient="auto">
          <polygon points="0,0 7,3.5 0,7" fill="#dc2626" />
        </marker>
        <marker id="arr-orange" markerWidth="7" markerHeight="7" refX="6" refY="3.5" orient="auto">
          <polygon points="0,0 7,3.5 0,7" fill="#d97706" />
        </marker>
        <marker id="arr-teal" markerWidth="7" markerHeight="7" refX="6" refY="3.5" orient="auto">
          <polygon points="0,0 7,3.5 0,7" fill={TEAL} />
        </marker>
      </defs>

      {/* Trusler → Forebyggende piler */}
      {trusler.map((t, i) => {
        const fb = forebygg[i] ?? forebygg[0];
        return (
          <path key={`tf${i}`} d={bz(t.x + t.w, t.y + t.h / 2, fb.x, fb.y + fb.h / 2)}
            fill="none" stroke="#dc2626" strokeWidth="1.5" strokeDasharray="5 3" opacity={0.6} />
        );
      })}

      {/* Forebyggende → Topp */}
      {forebygg.map((fb, i) => (
        <path key={`ft${i}`} d={bz(fb.x + fb.w, fb.y + fb.h / 2, topp.x, topp.y + topp.h / 2)}
          fill="none" stroke="#dc2626" strokeWidth="1.75" markerEnd="url(#arr-red)" opacity={0.8} />
      ))}

      {/* Topp → Reaktive */}
      {reaktive.map((r, i) => (
        <path key={`tr${i}`} d={bz(topp.x + topp.w, topp.y + topp.h / 2, r.x, r.y + r.h / 2)}
          fill="none" stroke="#d97706" strokeWidth="1.75" markerEnd="url(#arr-orange)" opacity={0.8} />
      ))}

      {/* Reaktive → Konsekvenser piler */}
      {reaktive.map((r, i) => {
        const k = konsekvenser[i] ?? konsekvenser[0];
        return (
          <path key={`rk${i}`} d={bz(r.x + r.w, r.y + r.h / 2, k.x, k.y + k.h / 2)}
            fill="none" stroke="#d97706" strokeWidth="1.5" strokeDasharray="5 3" opacity={0.6} />
        );
      })}

      {/* Trusler-bokser */}
      {trusler.map((t, i) => (
        <g key={`t${i}`}>
          <rect x={t.x} y={t.y} width={t.w} height={t.h} rx={7} fill="#fee2e2" stroke="#dc2626" strokeWidth="1.5" />
          <text x={t.x + t.w / 2} y={t.y + t.h / 2} textAnchor="middle" dominantBaseline="middle"
            fontSize="11" fill="#991b1b" fontWeight="600" style={{ userSelect: "none" }}>
            <tspan x={t.x + t.w / 2} dy="-5">{t.tekst.split(" ").slice(0, 2).join(" ")}</tspan>
            <tspan x={t.x + t.w / 2} dy="14">{t.tekst.split(" ").slice(2).join(" ")}</tspan>
          </text>
        </g>
      ))}

      {/* Forebyggende-bokser */}
      {forebygg.map((fb, i) => (
        <g key={`fb${i}`}>
          <rect x={fb.x} y={fb.y} width={fb.w} height={fb.h} rx={7} fill="rgba(0,81,71,0.1)" stroke={TEAL} strokeWidth="1.75" />
          <text x={fb.x + fb.w / 2} y={fb.y + fb.h / 2} textAnchor="middle" dominantBaseline="middle"
            fontSize="10" fill={TEAL} fontWeight="600" style={{ userSelect: "none" }}>
            <tspan x={fb.x + fb.w / 2} dy="-5">{fb.tekst.split("+")[0].trim()}</tspan>
            <tspan x={fb.x + fb.w / 2} dy="13">{fb.tekst.split("+")[1]?.trim() ?? ""}</tspan>
          </text>
        </g>
      ))}

      {/* Topphendelse */}
      <rect x={topp.x} y={topp.y} width={topp.w} height={topp.h} rx={10} fill={TEAL} />
      <text x={topp.x + topp.w / 2} y={topp.y + topp.h / 2} textAnchor="middle" dominantBaseline="middle"
        fontSize="11.5" fill="white" fontWeight="800" style={{ userSelect: "none" }}>
        <tspan x={topp.x + topp.w / 2} dy="-6">Kran</tspan>
        <tspan x={topp.x + topp.w / 2} dy="14">mister last</tspan>
      </text>

      {/* Reaktive-bokser */}
      {reaktive.map((r, i) => (
        <g key={`r${i}`}>
          <rect x={r.x} y={r.y} width={r.w} height={r.h} rx={7} fill="rgba(124,58,237,0.1)" stroke="#7c3aed" strokeWidth="1.75" />
          <text x={r.x + r.w / 2} y={r.y + r.h / 2} textAnchor="middle" dominantBaseline="middle"
            fontSize="10" fill="#5b21b6" fontWeight="600" style={{ userSelect: "none" }}>
            <tspan x={r.x + r.w / 2} dy="-5">{r.tekst.split(" ").slice(0, 2).join(" ")}</tspan>
            <tspan x={r.x + r.w / 2} dy="13">{r.tekst.split(" ").slice(2).join(" ")}</tspan>
          </text>
        </g>
      ))}

      {/* Konsekvenser-bokser */}
      {konsekvenser.map((k, i) => (
        <g key={`k${i}`}>
          <rect x={k.x} y={k.y} width={k.w} height={k.h} rx={7} fill="#fef3c7" stroke="#d97706" strokeWidth="1.5" />
          <text x={k.x + k.w / 2} y={k.y + k.h / 2} textAnchor="middle" dominantBaseline="middle"
            fontSize="11" fill="#92400e" fontWeight="600" style={{ userSelect: "none" }}>
            <tspan x={k.x + k.w / 2} dy="-5">{k.tekst.split(" ").slice(0, 2).join(" ")}</tspan>
            <tspan x={k.x + k.w / 2} dy="14">{k.tekst.split(" ").slice(2).join(" ")}</tspan>
          </text>
        </g>
      ))}

      {/* Kolonne-labels */}
      {[
        { x: 89, label: "Trusler", farge: "#dc2626" },
        { x: 292, label: "Foreby. barrierer", farge: TEAL },
        { x: 525, label: "Topphendelse", farge: TEAL },
        { x: 630, label: "Reaktive barrierer", farge: "#7c3aed" },
        { x: 830, label: "Konsekvenser", farge: "#d97706" },
      ].map((l) => (
        <text key={l.label} x={l.x} y={16} textAnchor="middle" fontSize="9" fill={l.farge}
          fontWeight="700" letterSpacing="0.06em" style={{ textTransform: "uppercase", userSelect: "none" }}>
          {l.label.toUpperCase()}
        </text>
      ))}
    </svg>
  );
}

/* ─── Komponent ──────────────────────────────────────────────────────────── */
export default function LaerBowTie() {
  return (
    <div style={{ maxWidth: "72rem", margin: "0 auto", padding: "2.5rem 2rem 5rem" }}>

      {/* ── Hero ── */}
      <div style={{
        borderRadius: "1.5rem",
        background: "linear-gradient(135deg, #1e1b4b 0%, #3730a3 60%, #005147 100%)",
        padding: "3rem 2.5rem",
        marginBottom: "3rem",
        position: "relative", overflow: "hidden",
      }}>
        <div style={{
          position: "absolute", inset: 0, borderRadius: "1.5rem", pointerEvents: "none",
          backgroundImage: "linear-gradient(rgba(255,255,255,0.03) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.03) 1px, transparent 1px)",
          backgroundSize: "48px 48px",
        }} />
        <div style={{ position: "relative" }}>
          <div style={{ display: "inline-flex", alignItems: "center", gap: "0.5rem", backgroundColor: "rgba(255,255,255,0.12)", borderRadius: "999px", padding: "0.25rem 0.875rem", marginBottom: "1.25rem" }}>
            <span className="material-symbols-outlined" style={{ fontSize: "14px", color: "#c4b5fd" }}>auto_stories</span>
            <span style={{ fontSize: "0.72rem", fontWeight: 700, color: "#c4b5fd", letterSpacing: "0.08em", textTransform: "uppercase" }}>NS 5814:2021 · Bow Tie-metoden</span>
          </div>
          <h1 style={{ fontSize: "clamp(1.5rem, 4vw, 2.25rem)", fontWeight: 800, color: "white", letterSpacing: "-0.025em", marginBottom: "1rem", lineHeight: 1.15 }}>
            Bow Tie-analyse —<br />Sløyfemodellen
          </h1>
          <p style={{ fontSize: "clamp(0.875rem, 2vw, 1.0625rem)", color: "rgba(255,255,255,0.88)", maxWidth: "52rem", lineHeight: 1.8 }}>
            <strong style={{ color: "white" }}>Bow Tie-metoden</strong> er et verktøy for dypdykk i kritiske enkeltscenarier.
            Der ROS gir det overordnede risikobildet, kobler Bow Tie{" "}
            <Tooltip term="Initierende hendelse"><span style={{ color: "#fca5a5" }}>trusler</span></Tooltip>{" "}
            og <span style={{ color: "#fcd34d" }}>konsekvenser</span> gjennom én{" "}
            <Tooltip term="Topphendelse"><strong style={{ color: "white" }}>topphendelse</strong></Tooltip>{" "}
            — med barrierer på begge sider.
          </p>
        </div>
      </div>

      {/* ── Hva er Bow Tie? ── */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 320px), 1fr))", gap: "2rem", marginBottom: "3.5rem", alignItems: "start" }}>
        <div>
          <h2 style={{ fontSize: "1.25rem", fontWeight: 800, color: "#1e293b", letterSpacing: "-0.02em", marginBottom: "1rem" }}>
            Hva er sløyfemodellen?
          </h2>
          <p style={{ fontSize: "0.875rem", color: "#374151", lineHeight: 1.75, marginBottom: "1rem" }}>
            Navnet «Bow Tie» (slipsknute) beskriver formen på diagrammet: to trekanter møtes i midten ved{" "}
            <Tooltip term="Topphendelse">topphendelsen</Tooltip>.
            Venstre trekant representerer <strong>årsaker og forebyggende tiltak</strong>,
            høyre trekant representerer <strong>konsekvenser og reaktive tiltak</strong>.
          </p>
          <p style={{ fontSize: "0.875rem", color: "#374151", lineHeight: 1.75, marginBottom: "1rem" }}>
            Metoden er særlig nyttig etter en innledende ROS-analyse — når man ønsker å gå dypere inn i et spesifikt høyrisikoforhold.
            En Bow Tie-analyse tvinger frem en strukturert gjennomgang av alle mulige årsaker og konsekvenser.
          </p>
          <div style={{ backgroundColor: "rgba(0,81,71,0.07)", border: "1.5px solid rgba(0,81,71,0.2)", borderRadius: "0.875rem", padding: "1.125rem 1.25rem" }}>
            <p style={{ fontSize: "0.825rem", color: TEAL, lineHeight: 1.65, margin: 0, fontWeight: 500 }}>
              <span className="material-symbols-outlined" style={{ fontSize: "16px", verticalAlign: "middle", marginRight: "0.375rem" }}>lightbulb</span>
              <strong>Anbefalt arbeidsflyt:</strong> Gjennomfør ROS-analysen først for det overordnede bildet.
              Bruk deretter Bow Tie for alle fareforhold med risikotall i rød sone (R ≥ 15).
            </p>
          </div>
        </div>

        <div>
          <h3 style={{ fontSize: "0.875rem", fontWeight: 700, color: "#64748b", letterSpacing: "0.06em", textTransform: "uppercase", marginBottom: "0.75rem" }}>
            Anatomien til en Bow Tie
          </h3>
          <div style={{ display: "flex", flexDirection: "column", gap: "0.5rem" }}>
            {[
              { farger: "#fee2e2", acc: "#dc2626", ikon: "warning", tittel: "Trusler (årsaker)", tekst: "Initierende hendelser som kan utløse topphendelsen" },
              { farger: "rgba(0,81,71,0.1)", acc: TEAL, ikon: "shield_check", tittel: "Forebyggende barrierer", tekst: "Stopper trusselen fra å nå topphendelsen" },
              { farger: "rgba(0,81,71,0.15)", acc: TEAL, ikon: "crisis_alert", tittel: "Topphendelse", tekst: "Den uønskede sentrale hendelsen som analyseres" },
              { farger: "rgba(124,58,237,0.1)", acc: "#7c3aed", ikon: "emergency", tittel: "Reaktive barrierer", tekst: "Begrenser skaden etter at hendelsen har skjedd" },
              { farger: "#fef3c7", acc: "#d97706", ikon: "output", tittel: "Konsekvenser", tekst: "Mulige utfall — fra materiell skade til tap av liv" },
            ].map((k) => (
              <div key={k.tittel} style={{ display: "flex", alignItems: "center", gap: "0.75rem", backgroundColor: k.farger, border: `1.5px solid ${k.acc}33`, borderRadius: "0.75rem", padding: "0.625rem 0.875rem" }}>
                <span className="material-symbols-outlined" style={{ fontSize: "16px", color: k.acc, flexShrink: 0 }}>{k.ikon}</span>
                <div>
                  <div style={{ fontSize: "0.8rem", fontWeight: 700, color: "#1e293b" }}>{k.tittel}</div>
                  <div style={{ fontSize: "0.75rem", color: "#64748b" }}>{k.tekst}</div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* ── Statisk SVG-diagram ── */}
      <div style={{ marginBottom: "3.5rem" }}>
        <h2 style={{ fontSize: "1.25rem", fontWeight: 800, color: "#1e293b", letterSpacing: "-0.02em", marginBottom: "0.375rem" }}>
          Eksempel: Kranløft
        </h2>
        <p style={{ fontSize: "0.875rem", color: "#64748b", marginBottom: "1.25rem", lineHeight: 1.6 }}>
          Illustrasjonen viser en fullstendig Bow Tie for topphendelsen «Kran mister last» —
          et vanlig høyrisikoforhold på norske byggeplasser.
          <Tooltip term="Barriere"> Barrierer</Tooltip> er markert med grønn ramme (forebyggende) og lilla ramme (reaktive).
        </p>
        <div style={{ backgroundColor: "white", border: "1.5px solid rgba(0,81,71,0.12)", borderRadius: "1rem", padding: "1.5rem 1rem", overflowX: "auto" }}>
          <StatiskBowTieSVG />
          <div style={{ display: "flex", flexWrap: "wrap", gap: "1.25rem", marginTop: "1rem", paddingTop: "1rem", borderTop: "1px solid rgba(0,81,71,0.08)" }}>
            {[
              { farge: "#dc2626", label: "Trusselpiler (årsak → topp)" },
              { farge: TEAL, label: "Forebyggende barrierer" },
              { farge: "#7c3aed", label: "Reaktive barrierer" },
              { farge: "#d97706", label: "Konsekvenspiler (topp → utfall)" },
            ].map((l) => (
              <div key={l.label} style={{ display: "flex", alignItems: "center", gap: "0.375rem" }}>
                <div style={{ width: "10px", height: "10px", borderRadius: "50%", backgroundColor: l.farge }} />
                <span style={{ fontSize: "0.72rem", color: "#64748b" }}>{l.label}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* ── Barriere-logikk ── */}
      <div style={{ marginBottom: "3.5rem" }}>
        <h2 style={{ fontSize: "1.25rem", fontWeight: 800, color: "#1e293b", letterSpacing: "-0.02em", marginBottom: "0.375rem" }}>
          Tekniske vs. administrative barrierer
        </h2>
        <p style={{ fontSize: "0.875rem", color: "#64748b", marginBottom: "1.5rem", lineHeight: 1.6 }}>
          Ikke alle <Tooltip term="Barriere">barrierer</Tooltip> er like pålitelige.
          NS 5814 og SINTEF skiller mellom <strong>tekniske</strong> (hardware) og <strong>administrative</strong> (menneskeavhengige) barrierer —
          og understreker at tekniske barrierer bør prioriteres der det er mulig.
        </p>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 320px), 1fr))", gap: "1.25rem", marginBottom: "1.75rem" }}>
          {BARRIERETYPER.map((b) => (
            <div key={b.type} style={{ backgroundColor: b.farge, border: `1.5px solid ${b.accent}44`, borderRadius: "1rem", padding: "1.5rem" }}>
              <div style={{ display: "flex", alignItems: "center", gap: "0.75rem", marginBottom: "1rem" }}>
                <div style={{ width: "2.5rem", height: "2.5rem", borderRadius: "0.75rem", backgroundColor: b.accent, display: "flex", alignItems: "center", justifyContent: "center" }}>
                  <span className="material-symbols-outlined" style={{ fontSize: "20px", color: "white" }}>{b.ikon}</span>
                </div>
                <div>
                  <div style={{ fontSize: "1rem", fontWeight: 800, color: "#1e293b" }}>{b.type}</div>
                  <div style={{ display: "flex", alignItems: "center", gap: "0.375rem", marginTop: "2px" }}>
                    <div style={{ height: "6px", width: `${b.paalitelighet * 0.8}px`, backgroundColor: b.accent, borderRadius: "3px" }} />
                    <span style={{ fontSize: "0.72rem", color: b.accent, fontWeight: 700 }}>{b.paalitelighet}% typisk pålitelighet</span>
                  </div>
                </div>
              </div>
              <p style={{ fontSize: "0.825rem", color: "#374151", lineHeight: 1.65, marginBottom: "1rem" }}>{b.besk}</p>
              <div>
                <div style={{ fontSize: "0.72rem", fontWeight: 700, color: "#64748b", letterSpacing: "0.06em", textTransform: "uppercase", marginBottom: "0.5rem" }}>Eksempler:</div>
                <ul style={{ margin: 0, padding: 0, listStyle: "none", display: "flex", flexDirection: "column", gap: "0.3rem" }}>
                  {b.eksempler.map((e) => (
                    <li key={e} style={{ display: "flex", alignItems: "center", gap: "0.5rem", fontSize: "0.8rem", color: "#374151" }}>
                      <span style={{ color: b.accent, fontWeight: 700, flexShrink: 0 }}>✓</span>
                      {e}
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          ))}
        </div>

        {/* Pålitelighetsrangering */}
        <div style={{ backgroundColor: "white", border: "1.5px solid rgba(0,81,71,0.12)", borderRadius: "1rem", padding: "1.375rem 1.5rem" }}>
          <h3 style={{ fontSize: "0.875rem", fontWeight: 700, color: "#1e293b", marginBottom: "1rem" }}>
            Hierarki av barrieretyper (SINTEF / HSE)
          </h3>
          <div style={{ display: "flex", flexDirection: "column", gap: "0.5rem" }}>
            {[
              { rang: 1, tekst: "Eliminering — fjern farekilden fullstendig", paalitelighet: "~100%", farge: "#16a34a" },
              { rang: 2, tekst: "Substitusjon — erstatt med sikrere alternativ", paalitelighet: "~95%", farge: "#22c55e" },
              { rang: 3, tekst: "Teknisk sikring — engineering controls", paalitelighet: "85–95%", farge: "#84cc16" },
              { rang: 4, tekst: "Administrative tiltak — rutiner og opplæring", paalitelighet: "50–75%", farge: "#d97706" },
              { rang: 5, tekst: "Personlig verneutstyr (PVU)", paalitelighet: "30–60%", farge: "#ef4444" },
            ].map((r) => (
              <div key={r.rang} style={{ display: "flex", alignItems: "center", gap: "0.875rem" }}>
                <div style={{ width: "1.5rem", height: "1.5rem", borderRadius: "50%", backgroundColor: r.farge, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                  <span style={{ fontSize: "0.72rem", fontWeight: 800, color: "white" }}>{r.rang}</span>
                </div>
                <div style={{ fontSize: "0.825rem", color: "#374151", flex: 1 }}>{r.tekst}</div>
                <div style={{ fontSize: "0.75rem", fontWeight: 700, color: r.farge, whiteSpace: "nowrap" }}>{r.paalitelighet}</div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* ── Faglig fordypning ── */}
      <div style={{ backgroundColor: "white", border: "1.5px solid rgba(0,81,71,0.12)", borderRadius: "1rem", padding: "1.75rem 2rem", marginBottom: "3.5rem" }}>
        <h2 style={{ fontSize: "1.125rem", fontWeight: 800, color: "#1e293b", marginBottom: "1rem" }}>
          Faglige begreper i Bow Tie-analyse
        </h2>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 240px), 1fr))", gap: "1.25rem" }}>
          {[
            { term: "Betinget sannsynlighet", tekst: "Sentralt i Bow Tie: sannsynligheten for at en barriere svikter gitt at trusselen aktiveres. Brukes til å beregne kumulativ sviktsannsynlighet." },
            { term: "Topphendelse", tekst: "Valget av topphendelse er den viktigste beslutningen i en Bow Tie-analyse. Den skal være konkret og observerbar — ikke for bred («ulykke») eller for smal." },
            { term: "Barriere", tekst: "En barriere er effektiv bare hvis den er relevant (passer mot den spesifikke trusselen), pålitelig og uavhengig av andre barrierer." },
            { term: "ALARP-prinsippet", tekst: "Barrierevalg i Bow Tie skal demonstrere at restrisikoen er ALARP — at alle rimelige barrierer er på plass og dokumentert." },
          ].map((k) => (
            <div key={k.term} style={{ backgroundColor: "rgba(0,81,71,0.04)", borderRadius: "0.75rem", padding: "1rem 1.125rem" }}>
              <div style={{ fontSize: "0.8125rem", fontWeight: 700, color: TEAL, marginBottom: "0.375rem" }}>
                <Tooltip term={k.term}>{k.term}</Tooltip>
              </div>
              <p style={{ fontSize: "0.8rem", color: "#374151", lineHeight: 1.65, margin: 0 }}>{k.tekst}</p>
            </div>
          ))}
        </div>
      </div>

      {/* ── CTA ── */}
      <div style={{
        background: "linear-gradient(135deg, #1e1b4b 0%, #3730a3 60%, #005147 100%)",
        borderRadius: "1.5rem", padding: "2.5rem", textAlign: "center",
        position: "relative", overflow: "hidden",
      }}>
        <div style={{
          position: "absolute", inset: 0, borderRadius: "1.5rem", pointerEvents: "none",
          backgroundImage: "linear-gradient(rgba(255,255,255,0.03) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.03) 1px, transparent 1px)",
          backgroundSize: "48px 48px",
        }} />
        <h2 style={{ fontSize: "1.5rem", fontWeight: 800, color: "white", marginBottom: "0.75rem", position: "relative" }}>
          Klar til å bygge din Bow Tie-modell?
        </h2>
        <p style={{ fontSize: "0.9375rem", color: "rgba(255,255,255,0.85)", marginBottom: "2rem", position: "relative" }}>
          Bruk det interaktive verktøyet med klikkbare noder, SVG-piler og PDF-eksport iht. NS 5814:2021.
        </p>
        <div style={{ display: "flex", gap: "1rem", justifyContent: "center", flexWrap: "wrap", position: "relative" }}>
          <Link href="/bowtie" style={{ textDecoration: "none" }}>
            <div style={{
              display: "inline-flex", alignItems: "center", gap: "0.625rem",
              backgroundColor: "white", color: "#3730a3",
              padding: "0.875rem 2rem", borderRadius: "0.875rem",
              fontSize: "1rem", fontWeight: 700, fontFamily: "Manrope, sans-serif",
              boxShadow: "0 4px 16px rgba(0,0,0,0.2)",
              transition: "transform 200ms, box-shadow 200ms",
            }}
              onMouseEnter={(e) => { e.currentTarget.style.transform = "translateY(-2px)"; e.currentTarget.style.boxShadow = "0 8px 24px rgba(0,0,0,0.25)"; }}
              onMouseLeave={(e) => { e.currentTarget.style.transform = ""; e.currentTarget.style.boxShadow = "0 4px 16px rgba(0,0,0,0.2)"; }}
            >
              <span className="material-symbols-outlined" style={{ fontSize: "20px" }}>hub</span>
              Bygg din egen Bow Tie-modell
              <span className="material-symbols-outlined" style={{ fontSize: "20px" }}>arrow_forward</span>
            </div>
          </Link>
          <Link href="/laer-ros" style={{ textDecoration: "none" }}>
            <div style={{
              display: "inline-flex", alignItems: "center", gap: "0.5rem",
              backgroundColor: "rgba(255,255,255,0.15)", color: "white",
              border: "1.5px solid rgba(255,255,255,0.3)",
              padding: "0.875rem 1.5rem", borderRadius: "0.875rem",
              fontSize: "0.9375rem", fontWeight: 600, fontFamily: "Manrope, sans-serif",
            }}>
              <span className="material-symbols-outlined" style={{ fontSize: "18px" }}>analytics</span>
              Les om ROS-analyse
            </div>
          </Link>
        </div>
      </div>

    </div>
  );
}
