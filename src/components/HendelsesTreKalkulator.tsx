"use client";
import { useState, useMemo } from "react";
import { InlineMath, BlockMath } from "react-katex";

// ── Typer ─────────────────────────────────────────────────────────────────────

interface Barriere {
  navn: string;
  p: string; // suksess-sannsynlighet som streng (0–1)
}

interface Utfall {
  /** true = suksess, false = svikt for hver barriere */
  grener: [boolean, boolean, boolean];
  p: number;
  label: string;
}

// ── Helpers ───────────────────────────────────────────────────────────────────

function parseP(s: string): number {
  const n = parseFloat(s.replace(",", "."));
  if (!isFinite(n) || n < 0 || n > 1) return NaN;
  return n;
}

function fmt4(n: number): string {
  return n.toLocaleString("nb-NO", { maximumFractionDigits: 4, minimumFractionDigits: 4 });
}

function fmt2(n: number): string {
  return n.toLocaleString("nb-NO", { maximumFractionDigits: 2 });
}

// Konverter P_svikt (0–1) til sannsynlighetskategori S (1–5)
function pTilS(pSvikt: number): number {
  if (pSvikt <= 0.001) return 1;
  if (pSvikt <= 0.01)  return 2;
  if (pSvikt <= 0.05)  return 3;
  if (pSvikt <= 0.15)  return 4;
  return 5;
}

// ── Konstanter ────────────────────────────────────────────────────────────────

const TEAL = "#005147";
const SIENNA = "#723521";
const TEAL_LIGHT = "#c2ebe3";

// SVG-layout
const W = 800;
const H = 420;
const START_X = 70;
const END_X = 730;

// Y-koordinater for de 8 utfallene (jevnt fordelt)
const UTFALL_Y = [30, 80, 130, 180, 230, 280, 330, 380].map((y) => y + 10);

// Nodes x-posisjon per nivå
const NX = [START_X, 250, 470];

// Y-koordinater for de 4 B2-nodene (én per par B1-grener)
const B2Y = [
  (UTFALL_Y[0] + UTFALL_Y[1]) / 2,
  (UTFALL_Y[2] + UTFALL_Y[3]) / 2,
  (UTFALL_Y[4] + UTFALL_Y[5]) / 2,
  (UTFALL_Y[6] + UTFALL_Y[7]) / 2,
];

// Y-koordinater for de 2 B1-nodene
const B1Y = [
  (B2Y[0] + B2Y[1]) / 2,
  (B2Y[2] + B2Y[3]) / 2,
];

// Start-node Y
const START_Y = (B1Y[0] + B1Y[1]) / 2;

// Cubic bezier path mellom to punkter
function bpath(x1: number, y1: number, x2: number, y2: number): string {
  const cx = (x1 + x2) / 2;
  return `M${x1},${y1} C${cx},${y1} ${cx},${y2} ${x2},${y2}`;
}

// Linjetykkelse basert på sannsynlighet (1–4 px)
function tykkelse(p: number): number {
  return 1 + Math.round(p * 3);
}

// ── Komponent ─────────────────────────────────────────────────────────────────

interface Props {
  onPSviktChange?: (pSvikt: number, sKategori: number) => void;
}

export default function HendelsesTreKalkulator({ onPSviktChange }: Props) {
  const [hendelse, setHendelse] = useState("Fall fra stillas");
  const [barrierer, setBarrierer] = useState<Barriere[]>([
    { navn: "Rekkverk",       p: "0.90" },
    { navn: "Fallsele",       p: "0.80" },
    { navn: "Sikkerhetsnett", p: "0.70" },
  ]);
  const [apneSteg, setApneSteg] = useState<number[]>([]);

  function oppdaterBarriere(idx: number, felt: keyof Barriere, verdi: string) {
    setBarrierer((prev) => prev.map((b, i) => (i === idx ? { ...b, [felt]: verdi } : b)));
  }

  // ── Beregninger (useMemo) ──────────────────────────────────────────────────

  const { utfall, p1, p2, p3, q1, q2, q3, pSvikt, sKategori, sumOk } = useMemo(() => {
    const p1 = parseP(barrierer[0].p);
    const p2 = parseP(barrierer[1].p);
    const p3 = parseP(barrierer[2].p);
    const q1 = isNaN(p1) ? NaN : 1 - p1;
    const q2 = isNaN(p2) ? NaN : 1 - p2;
    const q3 = isNaN(p3) ? NaN : 1 - p3;

    const utfall: Utfall[] = [
      { grener: [true,  true,  true],  p: p1 * p2 * p3,    label: "Alle barrierer OK" },
      { grener: [true,  true,  false], p: p1 * p2 * q3,    label: "B3 svikter" },
      { grener: [true,  false, true],  p: p1 * q2 * p3,    label: "B2 svikter" },
      { grener: [true,  false, false], p: p1 * q2 * q3,    label: "B2 og B3 svikter" },
      { grener: [false, true,  true],  p: q1 * p2 * p3,    label: "B1 svikter" },
      { grener: [false, true,  false], p: q1 * p2 * q3,    label: "B1 og B3 svikter" },
      { grener: [false, false, true],  p: q1 * q2 * p3,    label: "B1 og B2 svikter" },
      { grener: [false, false, false], p: q1 * q2 * q3,    label: "ALLE svikter — Ulykke" },
    ];

    const pSvikt = isNaN(q1 * q2 * q3) ? NaN : q1 * q2 * q3;
    const sKategori = isNaN(pSvikt) ? 0 : pTilS(pSvikt);
    const sumOk = isNaN(p1) ? NaN : utfall.reduce((a, u) => a + u.p, 0);

    return { utfall, p1, p2, p3, q1, q2, q3, pSvikt, sKategori, sumOk };
  }, [barrierer]);

  // Notify parent om P_svikt endring
  useMemo(() => {
    if (!isNaN(pSvikt) && onPSviktChange) {
      onPSviktChange(pSvikt, sKategori);
    }
  }, [pSvikt, sKategori, onPSviktChange]);

  const harVerdier = !isNaN(pSvikt);

  function toggleSteg(n: number) {
    setApneSteg((prev) => prev.includes(n) ? prev.filter((x) => x !== n) : [...prev, n]);
  }

  // ── Render ─────────────────────────────────────────────────────────────────

  return (
    <div>
      {/* ── Input-seksjon ── */}
      <div style={{ marginBottom: "1.5rem" }}>
        <div style={{ marginBottom: "1rem" }}>
          <label className="section-label" style={{ display: "block", marginBottom: "0.375rem" }}>Uønsket hendelse</label>
          <input
            type="text"
            value={hendelse}
            onChange={(e) => setHendelse(e.target.value)}
            className="input-field"
            placeholder="F.eks. Fall fra stillas"
          />
        </div>

        <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: "0.875rem" }}>
          {barrierer.map((b, i) => {
            const pV = parseP(b.p);
            const ugyldig = b.p !== "" && isNaN(pV);
            return (
              <div key={i}>
                <label className="section-label" style={{ display: "block", marginBottom: "0.25rem" }}>
                  Barriere {i + 1}
                </label>
                <input
                  type="text"
                  value={b.navn}
                  onChange={(e) => oppdaterBarriere(i, "navn", e.target.value)}
                  className="input-field"
                  placeholder={`Barriere ${i + 1}`}
                  style={{ marginBottom: "0.375rem", fontSize: "0.8125rem" }}
                />
                <div style={{ position: "relative" }}>
                  <input
                    type="number"
                    value={b.p}
                    onChange={(e) => oppdaterBarriere(i, "p", e.target.value)}
                    className="input-field"
                    placeholder="0.90"
                    min="0"
                    max="1"
                    step="0.05"
                    style={{
                      paddingRight: "3rem",
                      fontSize: "0.9rem",
                      fontWeight: 800,
                      borderBottomColor: ugyldig ? "var(--color-error)" : undefined,
                    }}
                  />
                  <span style={{ position: "absolute", right: "0.75rem", top: "50%", transform: "translateY(-50%)", fontSize: "0.7rem", color: "var(--color-outline)" }}>
                    P (0–1)
                  </span>
                </div>
                {ugyldig && (
                  <p style={{ fontSize: "0.65rem", color: "var(--color-error)", marginTop: "0.2rem" }}>
                    Skriv inn verdi mellom 0 og 1
                  </p>
                )}
                {!isNaN(pV) && (
                  <p style={{ fontSize: "0.65rem", color: "var(--color-outline)", marginTop: "0.2rem" }}>
                    Svikt: {fmt2((1 - pV) * 100)} %
                  </p>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* ── SVG Tre-diagram ── */}
      <div style={{ marginBottom: "1rem" }}>
        <p className="section-label" style={{ marginBottom: "0.5rem" }}>Hendelsestre (ETA)</p>
        <div style={{ overflowX: "auto", backgroundColor: "var(--color-surface-low)", borderRadius: "1rem", padding: "0.75rem" }}>
          <svg
            viewBox={`0 0 ${W} ${H}`}
            style={{ width: "100%", minWidth: "560px", height: "auto" }}
            aria-label="Hendelsestre med 3 barrierer og 8 utfall"
          >
            {/* ── Linjer: Start → B1 ── */}
            {[0, 1].map((b1idx) => {
              const isOk = b1idx === 0;
              const p = isOk ? p1 : q1;
              const stroke = isOk ? TEAL : SIENNA;
              return (
                <path
                  key={`s-b1-${b1idx}`}
                  d={bpath(START_X, START_Y, NX[0] + 60, B1Y[b1idx])}
                  fill="none"
                  stroke={stroke}
                  strokeWidth={isNaN(p) ? 1 : tykkelse(p)}
                  strokeOpacity={0.75}
                />
              );
            })}

            {/* ── Linjer: B1 → B2 ── */}
            {[0, 1].map((b1idx) =>
              [0, 1].map((b2rel) => {
                const b2idx = b1idx * 2 + b2rel;
                const isOk = b2rel === 0;
                const p = isOk ? p2 : q2;
                const stroke = isOk ? TEAL : SIENNA;
                return (
                  <path
                    key={`b1-b2-${b1idx}-${b2rel}`}
                    d={bpath(NX[0] + 60, B1Y[b1idx], NX[1] + 60, B2Y[b2idx])}
                    fill="none"
                    stroke={stroke}
                    strokeWidth={isNaN(p) ? 1 : tykkelse(p)}
                    strokeOpacity={0.75}
                  />
                );
              })
            )}

            {/* ── Linjer: B2 → Utfall ── */}
            {[0, 1, 2, 3].map((b2idx) =>
              [0, 1].map((b3rel) => {
                const utfIdx = b2idx * 2 + b3rel;
                const isOk = b3rel === 0;
                const p = isOk ? p3 : q3;
                const stroke = isOk ? TEAL : SIENNA;
                const isKritisk = utfIdx === 7;
                return (
                  <path
                    key={`b2-utf-${b2idx}-${b3rel}`}
                    d={bpath(NX[1] + 60, B2Y[b2idx], NX[2] + 60, UTFALL_Y[utfIdx])}
                    fill="none"
                    stroke={isKritisk ? "#b71c1c" : stroke}
                    strokeWidth={isNaN(p) ? 1 : tykkelse(p)}
                    strokeOpacity={0.8}
                    strokeDasharray={isKritisk ? "5 3" : undefined}
                  />
                );
              })
            )}

            {/* ── Start-node ── */}
            <ellipse cx={START_X} cy={START_Y} rx={48} ry={20} fill={TEAL} />
            <text x={START_X} y={START_Y} textAnchor="middle" dominantBaseline="middle"
              style={{ fontSize: "9px", fontWeight: 700, fill: "white", fontFamily: "Manrope, sans-serif" }}>
              {hendelse.length > 14 ? hendelse.slice(0, 13) + "…" : hendelse}
            </text>

            {/* ── B1-noder ── */}
            {[0, 1].map((i) => (
              <g key={`b1n-${i}`}>
                <rect x={NX[0] + 60 - 46} y={B1Y[i] - 15} width={92} height={30} rx={8}
                  fill={i === 0 ? TEAL_LIGHT : "#fbe9e7"} stroke={i === 0 ? TEAL : SIENNA} strokeWidth={1.5} />
                <text x={NX[0] + 60} y={B1Y[i] - 3} textAnchor="middle"
                  style={{ fontSize: "8px", fontWeight: 700, fill: i === 0 ? TEAL : SIENNA, fontFamily: "Manrope, sans-serif" }}>
                  {barrierer[0].navn.slice(0, 12)}
                </text>
                <text x={NX[0] + 60} y={B1Y[i] + 8} textAnchor="middle"
                  style={{ fontSize: "9px", fontWeight: 800, fill: i === 0 ? TEAL : SIENNA, fontFamily: "Manrope, sans-serif" }}>
                  {i === 0 ? `OK P=${barrierer[0].p}` : `SVIKT ${isNaN(q1) ? "" : fmt4(q1)}`}
                </text>
              </g>
            ))}

            {/* ── B2-noder ── */}
            {[0, 1, 2, 3].map((i) => {
              const isOk = i % 2 === 0;
              return (
                <g key={`b2n-${i}`}>
                  <rect x={NX[1] + 60 - 42} y={B2Y[i] - 14} width={84} height={28} rx={7}
                    fill={isOk ? TEAL_LIGHT : "#fbe9e7"} stroke={isOk ? TEAL : SIENNA} strokeWidth={1} />
                  <text x={NX[1] + 60} y={B2Y[i] - 2} textAnchor="middle"
                    style={{ fontSize: "7px", fontWeight: 700, fill: isOk ? TEAL : SIENNA, fontFamily: "Manrope, sans-serif" }}>
                    {barrierer[1].navn.slice(0, 11)}
                  </text>
                  <text x={NX[1] + 60} y={B2Y[i] + 8} textAnchor="middle"
                    style={{ fontSize: "8px", fontWeight: 800, fill: isOk ? TEAL : SIENNA, fontFamily: "Manrope, sans-serif" }}>
                    {isOk ? `OK` : `SVIKT`}
                  </text>
                </g>
              );
            })}

            {/* ── Utfall-bokser ── */}
            {utfall.map((u, idx) => {
              const erKritisk = idx === 7;
              const harSvikt = u.grener.some((g) => !g);
              const bgColor = erKritisk ? "#ffdad6" : harSvikt ? "#fff9c4" : "#c8e6c9";
              const txColor = erKritisk ? "#b71c1c" : harSvikt ? "#f57f17" : "#1b5e20";
              return (
                <g key={`utf-${idx}`}>
                  <rect x={NX[2] + 60 - 3} y={UTFALL_Y[idx] - 17} width={138} height={32} rx={6}
                    fill={bgColor} stroke={erKritisk ? "#b71c1c" : txColor} strokeWidth={erKritisk ? 2 : 1} />
                  {erKritisk && (
                    <text x={NX[2] + 60 + 2} y={UTFALL_Y[idx] - 5} style={{ fontSize: "8px", fill: "#b71c1c", fontFamily: "Manrope, sans-serif", fontWeight: 800 }}>
                      ⚠ KRITISK
                    </text>
                  )}
                  {!erKritisk && (
                    <text x={NX[2] + 60 + 2} y={UTFALL_Y[idx] - 5} style={{ fontSize: "7px", fill: txColor, fontFamily: "Manrope, sans-serif", fontWeight: 600 }}>
                      {u.label}
                    </text>
                  )}
                  <text x={NX[2] + 60 + 2} y={UTFALL_Y[idx] + 9} style={{ fontSize: "9px", fontWeight: 800, fill: txColor, fontFamily: "Manrope, sans-serif" }}>
                    {isNaN(u.p) ? "—" : `P = ${fmt4(u.p)}`}
                  </text>
                </g>
              );
            })}

            {/* ── B1/B2/B3-etiketter øverst ── */}
            {[
              { x: NX[0] + 60, label: barrierer[0].navn },
              { x: NX[1] + 60, label: barrierer[1].navn },
              { x: NX[2] + 60, label: barrierer[2].navn },
            ].map(({ x, label }) => (
              <text key={label} x={x} y={12} textAnchor="middle"
                style={{ fontSize: "9px", fontWeight: 700, fill: "var(--color-outline)", fontFamily: "Manrope, sans-serif", textTransform: "uppercase" }}>
                {label}
              </text>
            ))}
          </svg>
        </div>
      </div>

      {/* ── Resultat-panel ── */}
      {harVerdier && (
        <div
          style={{
            padding: "1rem 1.25rem",
            borderRadius: "1rem",
            backgroundColor: pSvikt > 0.15 ? "#ffdad6" : pSvikt > 0.05 ? "#fff9c4" : pSvikt > 0.01 ? "#ffe0b2" : "#c8e6c9",
            borderLeft: `4px solid ${pSvikt > 0.15 ? "#b71c1c" : pSvikt > 0.05 ? "#f57f17" : pSvikt > 0.01 ? "#e65100" : "#2e7d32"}`,
            marginBottom: "1rem",
            display: "flex",
            flexWrap: "wrap",
            gap: "1.25rem",
            alignItems: "flex-start",
          }}
        >
          <div>
            <p className="section-label" style={{ marginBottom: "0.25rem" }}>Sannsynlighet for total svikt</p>
            <div style={{ fontSize: "1.75rem", fontWeight: 800, lineHeight: 1, color: pSvikt > 0.05 ? "#b71c1c" : "#1b5e20", fontVariantNumeric: "tabular-nums" }}>
              {(pSvikt * 100).toLocaleString("nb-NO", { maximumFractionDigits: 3 })} %
            </div>
            <div style={{ marginTop: "0.375rem" }}>
              <InlineMath math={`P_{svikt} = (1-${barrierer[0].p}) \\times (1-${barrierer[1].p}) \\times (1-${barrierer[2].p}) = ${fmt4(pSvikt)}`} />
            </div>
          </div>
          <div>
            <p className="section-label" style={{ marginBottom: "0.25rem" }}>Sannsynlighetskategori (NS 5815)</p>
            <p style={{ fontSize: "2rem", fontWeight: 800, color: "var(--color-primary)" }}>S = {sKategori}</p>
            <p style={{ fontSize: "0.7rem", color: "var(--color-outline)", marginTop: "0.125rem" }}>
              {sKategori === 1 ? "Svært sjelden (P < 0,1 %)" :
               sKategori === 2 ? "Sjelden (P < 1 %)" :
               sKategori === 3 ? "Av og til (P < 5 %)" :
               sKategori === 4 ? "Hyppig (P < 15 %)" : "Nesten sikkert (P ≥ 15 %)"}
            </p>
          </div>
          <div>
            <p className="section-label" style={{ marginBottom: "0.25rem" }}>Kontrollsum</p>
            <p style={{ fontSize: "1.25rem", fontWeight: 800, color: Math.abs(sumOk - 1) < 0.0001 ? "#1b5e20" : "var(--color-error)" }}>
              Σ = {fmt4(sumOk)}
            </p>
            <p style={{ fontSize: "0.65rem", color: "var(--color-outline)", marginTop: "0.125rem" }}>Alle 8 utfall skal summere til 1,0</p>
          </div>
        </div>
      )}

      {/* ── Pedagogisk accordion (4 steg) ── */}
      <div style={{ borderTop: "1px solid var(--color-outline-variant)", paddingTop: "0.875rem" }}>
        <p className="section-label" style={{ marginBottom: "0.625rem" }}>Pedagogisk gjennomgang</p>
        {[
          {
            n: 1,
            tittel: "Identifiser fare og barrierer (LUK-prinsippet)",
            innhold: (
              <div style={{ lineHeight: 1.7, fontSize: "0.8125rem" }}>
                <p>
                  Hendelsestre-analyse (ETA) starter med en <strong>uønsket hendelse</strong> (f.eks. «{hendelse}») og identifiserer
                  hvilke <strong>barrierer</strong> som kan forhindre at hendelsen utvikler seg til en ulykke.
                </p>
                <p style={{ marginTop: "0.5rem" }}>
                  LUK-prinsippet skiller mellom tre barrierefunksjoner:
                </p>
                <ul style={{ paddingLeft: "1.25rem", marginTop: "0.375rem" }}>
                  <li><strong>L</strong>okalisere — hindre at faren oppstår (f.eks. rekkverk)</li>
                  <li><strong>U</strong>nngå — beskytte personen (f.eks. fallsele)</li>
                  <li><strong>K</strong>onsekvensredusere — begrense skaden (f.eks. sikkerhetsnett)</li>
                </ul>
              </div>
            ),
          },
          {
            n: 2,
            tittel: "Sannsynlighetsverdier — P og (1−P)",
            innhold: (
              <div style={{ lineHeight: 1.7, fontSize: "0.8125rem" }}>
                <p>
                  Hver barriere har en suksess-sannsynlighet <InlineMath math="P \in [0, 1]" />.
                  Svikt-sannsynligheten er <InlineMath math="1 - P" />.
                </p>
                <div style={{ marginTop: "0.75rem", display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: "0.5rem" }}>
                  {barrierer.map((b, i) => {
                    const pV = parseP(b.p);
                    return (
                      <div key={i} style={{ padding: "0.625rem", backgroundColor: "var(--color-secondary-container)", borderRadius: "0.625rem", textAlign: "center" }}>
                        <p style={{ fontWeight: 700, fontSize: "0.75rem", color: TEAL }}>{b.navn}</p>
                        {!isNaN(pV) ? (
                          <>
                            <div style={{ marginTop: "0.25rem" }}><InlineMath math={`P_{B${i+1}} = ${pV}`} /></div>
                            <div><InlineMath math={`1 - P_{B${i+1}} = ${(1 - pV).toFixed(2)}`} /></div>
                          </>
                        ) : <p style={{ fontSize: "0.7rem", color: "var(--color-outline)" }}>Ugyldig verdi</p>}
                      </div>
                    );
                  })}
                </div>
                <p style={{ marginTop: "0.625rem", fontSize: "0.75rem", color: "var(--color-outline)" }}>
                  Merk: Suksess og svikt summerer alltid til{" "}<InlineMath math="P + (1-P) = 1" />.
                </p>
              </div>
            ),
          },
          {
            n: 3,
            tittel: "Grenmultiplikasjon — beregn P for hvert utfall",
            innhold: (
              <div style={{ lineHeight: 1.7, fontSize: "0.8125rem" }}>
                <p>Vi multipliserer sannsynlighetene langs hver gren i treet:</p>
                <div style={{ margin: "0.625rem 0" }}>
                  <BlockMath math={`P_{utfall} = P_{B1} \\times P_{B2} \\times P_{B3}`} />
                </div>
                <p>Det kritiske utfallet (alle barrierer svikter):</p>
                <div style={{ margin: "0.5rem 0" }}>
                  <BlockMath math={
                    `P_{svikt} = (1 - P_{B1}) \\times (1 - P_{B2}) \\times (1 - P_{B3})`
                    + (harVerdier ? ` = ${fmt4(q1)} \\times ${fmt4(q2)} \\times ${fmt4(q3)} = ${fmt4(pSvikt)}` : "")
                  } />
                </div>
                <p style={{ fontSize: "0.75rem", color: "var(--color-outline)" }}>
                  Kontrollsum: summen av alle 8 utfall skal være nøyaktig 1,0 (
                  {harVerdier ? <InlineMath math={`\\Sigma = ${fmt4(sumOk)}`} /> : "—"}).
                </p>
              </div>
            ),
          },
          {
            n: 4,
            tittel: "Konklusjon og tiltak — er risikoen akseptabel?",
            innhold: (
              <div style={{ lineHeight: 1.7, fontSize: "0.8125rem" }}>
                <p>
                  Beregnet <InlineMath math="P_{svikt}" /> oversettes til en sannsynlighetskategori{" "}
                  <InlineMath math="S \in \{1, 2, 3, 4, 5\}" /> etter NS 5815:
                </p>
                <table style={{ width: "100%", fontSize: "0.7rem", borderCollapse: "collapse", marginTop: "0.5rem" }}>
                  <thead><tr style={{ backgroundColor: "var(--color-surface-container)" }}>
                    <th style={{ padding: "0.25rem 0.5rem", textAlign: "left" }}>S</th>
                    <th style={{ padding: "0.25rem 0.5rem", textAlign: "left" }}>Terskel</th>
                    <th style={{ padding: "0.25rem 0.5rem", textAlign: "left" }}>Frekvens</th>
                  </tr></thead>
                  <tbody>
                    {[
                      { s: 1, t: "P < 0,001",  f: "Svært sjelden", mark: sKategori === 1 },
                      { s: 2, t: "P < 0,01",   f: "Sjelden",       mark: sKategori === 2 },
                      { s: 3, t: "P < 0,05",   f: "Av og til",     mark: sKategori === 3 },
                      { s: 4, t: "P < 0,15",   f: "Hyppig",        mark: sKategori === 4 },
                      { s: 5, t: "P ≥ 0,15",   f: "Nesten sikkert",mark: sKategori === 5 },
                    ].map(({ s, t, f, mark }) => (
                      <tr key={s} style={{ backgroundColor: mark ? "var(--color-secondary-container)" : "transparent" }}>
                        <td style={{ padding: "0.25rem 0.5rem", fontWeight: mark ? 800 : 400, color: mark ? TEAL : "inherit" }}>S{s}</td>
                        <td style={{ padding: "0.25rem 0.5rem" }}><InlineMath math={t.replace("P", "P_{svikt}")} /></td>
                        <td style={{ padding: "0.25rem 0.5rem", color: mark ? TEAL : "var(--color-outline)" }}>{f}{mark ? " ← Nåværende" : ""}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {harVerdier && sKategori >= 3 && (
                  <div style={{ marginTop: "0.75rem", padding: "0.625rem 0.875rem", backgroundColor: "#fff9c4", borderRadius: "0.625rem", fontSize: "0.75rem" }}>
                    <strong style={{ color: "#f57f17" }}>⚠ Tiltak anbefales:</strong> S = {sKategori} indikerer at risikoen krever ytterligere barrierer eller
                    redusert konsekvens. Oppdater P-verdiene for å se effekten av nye barrierer.
                  </div>
                )}
                {harVerdier && sKategori <= 2 && (
                  <div style={{ marginTop: "0.75rem", padding: "0.625rem 0.875rem", backgroundColor: "#c8e6c9", borderRadius: "0.625rem", fontSize: "0.75rem" }}>
                    <strong style={{ color: "#1b5e20" }}>✓ Akseptabel risiko:</strong> Barrierene gir tilstrekkelig beskyttelse. Dokumentér i HMS-plan og overvåk.
                  </div>
                )}
                <p style={{ fontSize: "0.65rem", color: "var(--color-outline)", marginTop: "0.75rem" }}>
                  Kilde: NS 5815:2006 §4.3 — Konsekvenskategorier K1–K5 og sannsynlighetsskala S1–S5
                </p>
              </div>
            ),
          },
        ].map(({ n, tittel, innhold }) => {
          const erApen = apneSteg.includes(n);
          return (
            <div key={n} style={{ marginBottom: "0.375rem" }}>
              <button
                onClick={() => toggleSteg(n)}
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: "0.625rem",
                  width: "100%",
                  background: erApen ? "var(--color-secondary-container)" : "var(--color-surface-low)",
                  border: "none",
                  borderRadius: erApen ? "0.75rem 0.75rem 0 0" : "0.75rem",
                  padding: "0.625rem 0.875rem",
                  cursor: "pointer",
                  textAlign: "left",
                  fontFamily: "Manrope, sans-serif",
                  transition: "all 180ms",
                }}
              >
                <span
                  style={{
                    minWidth: "1.5rem",
                    height: "1.5rem",
                    borderRadius: "9999px",
                    backgroundColor: erApen ? TEAL : "var(--color-surface-container)",
                    color: erApen ? "white" : "var(--color-outline)",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    fontSize: "0.65rem",
                    fontWeight: 800,
                    flexShrink: 0,
                  }}
                >
                  {n}
                </span>
                <span style={{ fontSize: "0.8125rem", fontWeight: erApen ? 700 : 500, color: erApen ? TEAL : "var(--color-on-surface-variant)", flex: 1 }}>
                  {tittel}
                </span>
                <span
                  style={{
                    display: "inline-block",
                    transition: "transform 200ms",
                    transform: erApen ? "rotate(180deg)" : "rotate(0deg)",
                    fontSize: "0.75rem",
                    color: "var(--color-outline)",
                  }}
                >
                  ▼
                </span>
              </button>
              {erApen && (
                <div
                  style={{
                    padding: "1rem 1.25rem",
                    backgroundColor: "var(--color-surface-low)",
                    borderRadius: "0 0 0.75rem 0.75rem",
                    borderTop: `2px solid ${TEAL_LIGHT}`,
                    animation: "fadeInStep 180ms ease",
                  }}
                >
                  {innhold}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
