"use client";
import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { BlockMath, InlineMath } from "react-katex";

const TEAL = "#005147";
const SIENNA = "#723521";
const SPRING = { type: "spring" as const, stiffness: 280, damping: 28 };

// ── Stegsdata ────────────────────────────────────────────────────────────────
const STEG = [
  {
    id: "planlegging",
    ref: "§ 4",
    tittel: "Planlegging",
    farge: TEAL,
    sjekkliste: [
      "Definer omfang og formål med risikovurderingen",
      "Velg metode (grov analyse, ETA, FTA, HAZOP, SJA…)",
      "Bestem hvem som skal delta (tverrfaglig team)",
      "Fastsett akseptkriterier etter R = P × K-matrisen",
      "Klargjør dokumentasjonskrav og tidsplan",
    ],
    note: "Planleggingen setter premissene for hele prosessen. Mangelfullt omfang er den vanligste årsaken til utilstrekkelige risikovurderinger.",
  },
  {
    id: "identifikasjon",
    ref: "§ 5.2",
    tittel: "Fareidentifikasjon",
    farge: TEAL,
    sjekkliste: [
      "Identifiser alle farekilder (energi, stoff, prosess, menneskelig)",
      "Bruk strukturerte metoder: sjekklister, What-if, HAZID",
      "Dokumenter initierende hendelser for ETA",
      "Vurder både normale og unormale driftstilstander",
      "Involver arbeidstakere med praktisk erfaring",
    ],
    note: "NS 5814 krever systematisk identifikasjon — tilfeldige observasjoner er ikke tilstrekkelig.",
  },
  {
    id: "risikovurdering",
    ref: "§ 5.3",
    tittel: "Risikovurdering",
    farge: TEAL,
    katex: "R = P \\times K",
    sjekkliste: [
      "Estimer sannsynlighet P (1–5) for hver fare",
      "Estimer konsekvens K (1–5) — K1: Ubetydelig → K5: Katastrofal",
      "Beregn risikoscore R = P × K",
      "Bruk ETA for å analysere barrierenes effekt",
      "Dokumenter forutsetninger og usikkerhet",
    ],
    note: "Sannsynlighetstallene er alltid estimater. Bruk Monte Carlo-simulering for å kvantifisere usikkerheten i P-verdiene.",
  },
  {
    id: "evaluering",
    ref: "§ 6",
    tittel: "Risikoevaluering",
    farge: TEAL,
    sjekkliste: [
      "Sammenlign R med akseptkriteriene fra planleggingsfasen",
      "Klassifiser: Lav (R ≤ 4) / Middels (5–8) / Høy (9–25)",
      "Bestem om risikoen er akseptabel eller krever tiltak",
      "Vurder resttrisiko etter implementerte barrierer",
      "Ta beslutning: Aksepter, reduser eller stopp aktivitet",
    ],
  },
  {
    id: "tiltak",
    ref: "§ 6.2",
    tittel: "Risikoreduserende tiltak",
    farge: SIENNA,
    sjekkliste: [
      "Eliminer faren (substitusjons-/designprinsipp — høyest prioritet)",
      "Tekniske barrierer: verneinnretninger, alarmer, interlocks",
      "Organisatoriske barrierer: prosedyrer, opplæring, tillatelser",
      "Personlig verneutstyr (PVU) — laveste prioritet i hierarkiet",
      "Beregn ny P etter tiltak og re-evaluer R",
    ],
    note: "ALARP-prinsippet: Risiko skal reduseres «As Low As Reasonably Practicable».",
  },
  {
    id: "rapportering",
    ref: "§ 7–8",
    tittel: "Rapportering og oppfølging",
    farge: TEAL,
    sjekkliste: [
      "Dokumenter alle funn, beslutninger og antakelser",
      "Utarbeid handlingsplan med ansvar, frist og status",
      "Kommuniser resultater til relevante interessenter",
      "Etabler rutine for periodisk gjennomgang",
      "Oppdater risikovurderingen ved endringer i arbeidet",
    ],
  },
] as const;

type StegId = typeof STEG[number]["id"];

// ── SVG-dimensjoner ───────────────────────────────────────────────────────────
const BOX_W = 220;
const BOX_H = 52;
const DIA_W = 180;
const DIA_H = 60;
const GAP = 48;
const CX = 260; // senter-X

// Y-posisjoner for hvert element (topkant)
const Y: Record<string, number> = {
  planlegging:    0,
  identifikasjon: BOX_H + GAP,
  risikovurdering: (BOX_H + GAP) * 2,
  evaluering:     (BOX_H + GAP) * 3,
  diamond:        (BOX_H + GAP) * 4,
  tiltak:         (BOX_H + GAP) * 4 + DIA_H + GAP,
  rapportering:   (BOX_H + GAP) * 4 + DIA_H + GAP * 2 + BOX_H,
};

const SVG_H = Y.rapportering + BOX_H + 40;
const SVG_W = 520;

function Boks({
  label, ref: ref_, cx, y, farge, aktiv, onClick,
}: { label: string; ref: string; cx: number; y: number; farge: string; aktiv: boolean; onClick: () => void }) {
  return (
    <g onClick={onClick} style={{ cursor: "pointer" }}>
      <rect
        x={cx - BOX_W / 2} y={y}
        width={BOX_W} height={BOX_H}
        rx={10} ry={10}
        fill={aktiv ? farge : "#fdfcfb"}
        stroke={farge} strokeWidth={2}
        style={{ transition: "fill 200ms" }}
      />
      <text x={cx} y={y + BOX_H / 2 - 6} textAnchor="middle"
        style={{ fontSize: "11px", fontWeight: 700, fill: aktiv ? "white" : farge, fontFamily: "Manrope, sans-serif", pointerEvents: "none" }}>
        {label}
      </text>
      <text x={cx} y={y + BOX_H / 2 + 10} textAnchor="middle"
        style={{ fontSize: "9px", fill: aktiv ? "rgba(255,255,255,0.8)" : "#6d7a77", fontFamily: "Manrope, sans-serif", pointerEvents: "none" }}>
        {ref_}
      </text>
    </g>
  );
}

// ── Tooltip-innhold ───────────────────────────────────────────────────────────
function TooltipBoks({ steg }: { steg: typeof STEG[number] }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: -8, height: 0 }}
      animate={{ opacity: 1, y: 0, height: "auto" }}
      exit={{ opacity: 0, y: -8, height: 0 }}
      transition={SPRING}
      style={{
        overflow: "hidden",
        backgroundColor: steg.farge === SIENNA ? "#fff8f5" : "#f0f7f5",
        border: `1.5px solid ${steg.farge}`,
        borderRadius: "0.875rem",
        padding: "1rem 1.25rem",
        marginTop: "0.5rem",
      }}
    >
      <p style={{ fontSize: "0.8125rem", fontWeight: 800, color: steg.farge, marginBottom: "0.625rem" }}>
        {steg.tittel} <span style={{ fontWeight: 500, color: "#6d7a77" }}>{steg.ref}</span>
      </p>
      {"katex" in steg && (
        <div style={{ margin: "0.5rem 0" }}>
          <BlockMath math={steg.katex as string} />
        </div>
      )}
      <ul style={{ paddingLeft: "1rem", margin: 0 }}>
        {steg.sjekkliste.map((item, i) => (
          <li key={i} style={{ fontSize: "0.8125rem", color: "var(--color-on-surface-variant)", lineHeight: 1.7 }}>
            {item}
          </li>
        ))}
      </ul>
      {"note" in steg && steg.note && (
        <p style={{
          fontSize: "0.75rem", color: steg.farge, fontStyle: "italic",
          marginTop: "0.625rem", paddingTop: "0.5rem",
          borderTop: `1px solid ${steg.farge}30`,
        }}>
          {steg.note}
        </p>
      )}
    </motion.div>
  );
}

// ── Hoveddkomponent ───────────────────────────────────────────────────────────
export default function NS5814Flytskjema() {
  const [aktivt, setAktivt] = useState<StegId | null>(null);

  function toggle(id: StegId) {
    setAktivt((prev) => (prev === id ? null : id));
  }

  const pil = (x1: number, y1: number, x2: number, y2: number) =>
    `M ${x1} ${y1} L ${x2} ${y2}`;

  // Loop-sti: tiltak-boks → opp til risikovurdering
  const loopX = CX + BOX_W / 2 + 30;
  const tiltakMidY = Y.tiltak + BOX_H / 2;
  const risikoMidY = Y.risikovurdering + BOX_H / 2;

  return (
    <div>
      <div style={{ display: "flex", alignItems: "center", gap: "0.75rem", marginBottom: "1rem" }}>
        <div style={{
          width: "2.5rem", height: "2.5rem", borderRadius: "0.75rem",
          background: `linear-gradient(135deg, ${TEAL}, #4e8f87)`,
          display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0,
        }}>
          <span className="material-symbols-outlined" style={{ color: "white", fontSize: "1.25rem" }}>account_tree</span>
        </div>
        <div>
          <h2 style={{ fontSize: "1.0625rem", fontWeight: 800, color: "var(--color-on-surface)", letterSpacing: "-0.015em" }}>
            Risikostyringsprosess
          </h2>
          <p style={{ fontSize: "0.75rem", color: "var(--color-outline)", marginTop: "0.125rem" }}>
            Klikk hvert trinn for krav og sjekkliste
          </p>
        </div>
      </div>

      {/* SVG + Tooltips i hybrid layout */}
      <div style={{ display: "flex", gap: "1.5rem", flexWrap: "wrap", alignItems: "flex-start" }}>

        {/* SVG-diagram */}
        <div style={{ flex: "0 0 auto", minWidth: 280 }}>
          <svg viewBox={`0 0 ${SVG_W} ${SVG_H}`} style={{ width: "100%", maxWidth: SVG_W, height: "auto" }}>

            {/* Piler mellom steg */}
            {[
              [CX, Y.planlegging + BOX_H, CX, Y.identifikasjon],
              [CX, Y.identifikasjon + BOX_H, CX, Y.risikovurdering],
              [CX, Y.risikovurdering + BOX_H, CX, Y.evaluering],
              [CX, Y.evaluering + BOX_H, CX, Y.diamond],
            ].map(([x1, y1, x2, y2], i) => (
              <motion.path key={i} d={pil(x1, y1, x2, y2)}
                stroke="#a8c4be" strokeWidth={1.5} fill="none"
                markerEnd="url(#arrow-teal)"
                initial={{ pathLength: 0 }} animate={{ pathLength: 1 }}
                transition={{ duration: 0.4, delay: i * 0.08 }} />
            ))}

            {/* Beslutningsdiamant */}
            {(() => {
              const dy = Y.diamond;
              const dx = CX;
              return (
                <>
                  <polygon
                    points={`${dx},${dy} ${dx + DIA_W / 2},${dy + DIA_H / 2} ${dx},${dy + DIA_H} ${dx - DIA_W / 2},${dy + DIA_H / 2}`}
                    fill="#fdfcfb" stroke={TEAL} strokeWidth={2}
                  />
                  <text x={dx} y={dy + DIA_H / 2 - 5} textAnchor="middle"
                    style={{ fontSize: "10px", fontWeight: 700, fill: TEAL, fontFamily: "Manrope, sans-serif" }}>
                    Er risikoen
                  </text>
                  <text x={dx} y={dy + DIA_H / 2 + 9} textAnchor="middle"
                    style={{ fontSize: "10px", fontWeight: 700, fill: TEAL, fontFamily: "Manrope, sans-serif" }}>
                    akseptabel? § 6.1
                  </text>

                  {/* JA → ned */}
                  <motion.path d={pil(dx, dy + DIA_H, dx, Y.rapportering)}
                    stroke="#a8c4be" strokeWidth={1.5} fill="none" markerEnd="url(#arrow-teal)"
                    initial={{ pathLength: 0 }} animate={{ pathLength: 1 }}
                    transition={{ duration: 0.4, delay: 0.45 }} />
                  <text x={dx + 8} y={dy + DIA_H + 16}
                    style={{ fontSize: "9px", fill: "#1b5e20", fontWeight: 700, fontFamily: "Manrope, sans-serif" }}>JA</text>

                  {/* NEI → høyre → tiltak */}
                  <motion.path
                    d={`M ${dx + DIA_W / 2} ${dy + DIA_H / 2} L ${CX + 160} ${dy + DIA_H / 2} L ${CX + 160} ${Y.tiltak + BOX_H / 2} L ${CX + BOX_W / 2} ${Y.tiltak + BOX_H / 2}`}
                    stroke={SIENNA} strokeWidth={1.5} fill="none" strokeDasharray="5 3" markerEnd="url(#arrow-sienna)"
                    initial={{ pathLength: 0 }} animate={{ pathLength: 1 }}
                    transition={{ duration: 0.6, delay: 0.5 }} />
                  <text x={dx + DIA_W / 2 + 8} y={dy + DIA_H / 2 - 6}
                    style={{ fontSize: "9px", fill: SIENNA, fontWeight: 700, fontFamily: "Manrope, sans-serif" }}>NEI</text>

                  {/* Loop: tiltak → opp → risikovurdering */}
                  <motion.path
                    d={`M ${CX - BOX_W / 2} ${Y.tiltak + BOX_H / 2} L ${CX - 160} ${Y.tiltak + BOX_H / 2} L ${CX - 160} ${risikoMidY} L ${CX - BOX_W / 2} ${risikoMidY}`}
                    stroke={SIENNA} strokeWidth={1.5} fill="none" strokeDasharray="5 3" markerEnd="url(#arrow-sienna)"
                    initial={{ pathLength: 0 }} animate={{ pathLength: 1 }}
                    transition={{ duration: 0.6, delay: 0.65 }} />
                </>
              );
            })()}

            {/* Pilmarkeringer */}
            <defs>
              <marker id="arrow-teal" markerWidth="8" markerHeight="8" refX="4" refY="4" orient="auto">
                <path d="M 0 0 L 8 4 L 0 8 Z" fill="#a8c4be" />
              </marker>
              <marker id="arrow-sienna" markerWidth="8" markerHeight="8" refX="4" refY="4" orient="auto">
                <path d="M 0 0 L 8 4 L 0 8 Z" fill={SIENNA} />
              </marker>
            </defs>

            {/* Steg-bokser */}
            {(["planlegging", "identifikasjon", "risikovurdering", "evaluering"] as const).map((id) => {
              const s = STEG.find((x) => x.id === id)!;
              return (
                <Boks key={id} label={s.tittel} ref={s.ref} cx={CX} y={Y[id]}
                  farge={s.farge} aktiv={aktivt === id} onClick={() => toggle(id)} />
              );
            })}

            {/* Tiltak-boks */}
            {(() => {
              const s = STEG.find((x) => x.id === "tiltak")!;
              return (
                <Boks label={s.tittel} ref={s.ref} cx={CX} y={Y.tiltak}
                  farge={s.farge} aktiv={aktivt === "tiltak"} onClick={() => toggle("tiltak")} />
              );
            })()}

            {/* Rapportering-boks */}
            {(() => {
              const s = STEG.find((x) => x.id === "rapportering")!;
              return (
                <Boks label={s.tittel} ref={s.ref} cx={CX} y={Y.rapportering}
                  farge={s.farge} aktiv={aktivt === "rapportering"} onClick={() => toggle("rapportering")} />
              );
            })()}

            {/* Signatur */}
            <text x={CX} y={SVG_H - 6} textAnchor="middle"
              style={{ fontSize: "8px", fill: "#9eaea9", fontFamily: "Manrope, sans-serif" }}>
              Prosessveileder iht. NS 5814 · Implementert av Hamim Ihrari, Fagskolen i Oslo
            </text>
          </svg>
        </div>

        {/* Inline tooltip */}
        <div style={{ flex: "1 1 260px", minWidth: 0 }}>
          <AnimatePresence mode="wait">
            {aktivt ? (
              <TooltipBoks key={aktivt} steg={STEG.find((s) => s.id === aktivt)!} />
            ) : (
              <motion.div key="hint"
                initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
                style={{
                  padding: "1.5rem 1rem", textAlign: "center",
                  color: "var(--color-outline)", fontSize: "0.8125rem",
                }}>
                <span className="material-symbols-outlined" style={{ fontSize: "2rem", color: "#a8c4be", display: "block", marginBottom: "0.5rem" }}>
                  touch_app
                </span>
                Klikk et trinn i diagrammet for å se NS 5814-krav og sjekkliste
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </div>
  );
}
