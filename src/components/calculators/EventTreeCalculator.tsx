"use client";
import { useState, useMemo } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { BlockMath, InlineMath } from "react-katex";
import VisBeregning from "../VisBeregning";
import dynamic from "next/dynamic";

const MonteCarloPanel = dynamic(
  () => import("./MonteCarloPanel"),
  { ssr: false, loading: () => <p style={{ color: "var(--color-outline)", fontSize: "0.8125rem", padding: "1rem 0" }}>Laster simulering…</p> },
);

// ── Konstanter ────────────────────────────────────────────────────────────────
const TEAL = "#005147";
const SIENNA = "#723521";
const SPRING = { type: "spring" as const, stiffness: 150, damping: 18 };

// ── Hjelpefunksjoner ──────────────────────────────────────────────────────────
function parseP(s: string): number {
  const n = parseFloat(s.replace(",", "."));
  if (!isFinite(n)) return 0;
  return Math.max(0, Math.min(1, n));
}

function pToS(p: number): number {
  if (p >= 0.3) return 5;
  if (p >= 0.1) return 4;
  if (p >= 0.01) return 3;
  if (p >= 0.001) return 2;
  return 1;
}

function sevColor(s: number): string {
  return (["", "#1b5e20", "#558b2f", "#f57f17", "#bf360c", SIENNA] as const)[s] ?? "#6d7a77";
}
function sevBg(s: number): string {
  return (["", "#c8e6c9", "#dcedc8", "#fff9c4", "#ffe0b2", "#ffcdd2"] as const)[s] ?? "#f5f5f5";
}
function sevLabel(s: number): string {
  return (["", "Ubetydelig", "Lav", "Middels", "Alvorlig", "Katastrofal"] as const)[s] ?? "—";
}
function riskBg(r: number): string {
  if (r <= 4) return "#c8e6c9";
  if (r <= 8) return "#fff9c4";
  if (r <= 12) return "#ffe0b2";
  if (r <= 16) return "#ffcdd2";
  return "#ef9a9a";
}
function riskFg(r: number): string {
  if (r <= 4) return "#1b5e20";
  if (r <= 8) return "#f57f17";
  if (r <= 12) return "#e65100";
  if (r <= 16) return "#c62828";
  return "#b71c1c";
}
function riskLabel(r: number): string {
  if (r <= 4) return "Lav";
  if (r <= 8) return "Middels";
  if (r <= 12) return "Betydelig";
  if (r <= 16) return "Høy";
  return "Kritisk";
}

// ── Typer ─────────────────────────────────────────────────────────────────────
interface Barriere { id: string; name: string; p: string; unc: string; }
interface EndepunktKonfig { severity: number; tiltak: string; }
interface Endepunkt { index: number; path: boolean[]; P: number; }

// ── SVG-tre ───────────────────────────────────────────────────────────────────
function EventTreeSVG({ barrierer, endepunkter }: { barrierer: Barriere[]; endepunkter: Endepunkt[] }) {
  const n = barrierer.length;
  if (n === 0) return null;

  const numLeaves = endepunkter.length;
  const LEAF_H = Math.max(28, Math.min(56, 504 / numLeaves));
  const VB_W = 700;
  const VB_H = LEAF_H * numLeaves + 56;
  const PAD_L = 64;
  const PAD_R = 148;
  const PAD_T = 40;
  const innerH = VB_H - PAD_T - 12;
  const innerW = VB_W - PAD_L - PAD_R;

  function colX(i: number): number { return PAD_L + (i / n) * innerW; }
  function leafY(i: number): number { return PAD_T + ((i + 0.5) / numLeaves) * innerH; }
  function nodeY(d: number, i: number): number {
    const leavesPerNode = numLeaves / Math.pow(2, d);
    return (leafY(i * leavesPerNode) + leafY(i * leavesPerNode + leavesPerNode - 1)) / 2;
  }

  const fontSize = `${Math.max(7, Math.min(9, 108 / numLeaves))}px`;
  const showPLabels = numLeaves <= 16;

  // Build branch list
  const branches: { key: string; x1: number; y1: number; x2: number; y2s: number; y2f: number; pS: number; pF: number; d: number }[] = [];
  for (let d = 0; d < n; d++) {
    const p = parseP(barrierer[d].p);
    const nodesAtDepth = Math.pow(2, d);
    for (let i = 0; i < nodesAtDepth; i++) {
      branches.push({
        key: `${d}-${i}`,
        x1: colX(d), y1: nodeY(d, i),
        x2: colX(d + 1),
        y2s: nodeY(d + 1, i * 2),
        y2f: nodeY(d + 1, i * 2 + 1),
        pS: p, pF: parseFloat((1 - p).toFixed(4)), d,
      });
    }
  }

  return (
    <div style={{ overflowY: "auto", maxHeight: 520, borderRadius: "0.75rem", background: "var(--color-surface-low)", padding: "0.5rem" }}>
      <svg
        viewBox={`0 0 ${VB_W} ${VB_H}`}
        preserveAspectRatio="xMidYMid meet"
        style={{ width: "100%", minWidth: 300, height: "auto", display: "block" }}
      >
        {/* Column headers */}
        <text x={PAD_L} y={26} textAnchor="middle" style={{ fontSize: "8px", fontWeight: 700, fill: "#6d7a77", fontFamily: "Manrope, sans-serif" }}>IE</text>
        {barrierer.map((b, i) => (
          <text key={b.id} x={colX(i + 1)} y={26} textAnchor="middle"
            style={{ fontSize: "8.5px", fontWeight: 700, fill: TEAL, fontFamily: "Manrope, sans-serif" }}>
            {b.name.length > 13 ? b.name.slice(0, 12) + "…" : b.name}
          </text>
        ))}
        <text x={colX(n) + 8} y={26} textAnchor="start"
          style={{ fontSize: "8px", fontWeight: 700, fill: "#6d7a77", fontFamily: "Manrope, sans-serif" }}>Utfall · P</text>

        {/* Branches */}
        <AnimatePresence>
          {branches.map(({ key, x1, y1, x2, y2s, y2f, pS, pF, d }) => {
            const delay = d * 0.05;
            const midXS = (x1 + x2) / 2;
            const midXF = (x1 + x2) / 2;
            return (
              <g key={key}>
                {/* Success line — Teal */}
                <motion.path d={`M ${x1} ${y1} L ${x2} ${y2s}`}
                  stroke={TEAL} strokeWidth={y1 === y2s ? 2 : 1.5} fill="none"
                  initial={{ pathLength: 0, opacity: 0 }}
                  animate={{ pathLength: 1, opacity: 1 }}
                  exit={{ pathLength: 0, opacity: 0 }}
                  transition={{ ...SPRING, delay }} />
                {showPLabels && (
                  <motion.text x={midXS} y={(y1 + y2s) / 2 - 5} textAnchor="middle"
                    initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
                    transition={{ duration: 0.3, delay: delay + 0.15 }}
                    style={{ fontSize, fill: TEAL, fontFamily: "Manrope, sans-serif", fontWeight: 600 }}>
                    {pS.toFixed(2)}
                  </motion.text>
                )}

                {/* Failure line — Sienna (only if branches diverge) */}
                {y2s !== y2f && (
                  <>
                    <motion.path d={`M ${x1} ${y1} L ${x2} ${y2f}`}
                      stroke={SIENNA} strokeWidth={1.5} fill="none"
                      initial={{ pathLength: 0, opacity: 0 }}
                      animate={{ pathLength: 1, opacity: 1 }}
                      exit={{ pathLength: 0, opacity: 0 }}
                      transition={{ ...SPRING, delay: delay + 0.02 }} />
                    {showPLabels && (
                      <motion.text x={midXF} y={(y1 + y2f) / 2 + 12} textAnchor="middle"
                        initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
                        transition={{ duration: 0.3, delay: delay + 0.17 }}
                        style={{ fontSize, fill: SIENNA, fontFamily: "Manrope, sans-serif", fontWeight: 600 }}>
                        {pF.toFixed(2)}
                      </motion.text>
                    )}
                  </>
                )}
              </g>
            );
          })}
        </AnimatePresence>

        {/* IE node */}
        <circle cx={PAD_L} cy={nodeY(0, 0)} r={5} fill={TEAL} />

        {/* Intermediate nodes (not endpoint column) */}
        {n > 1 && Array.from({ length: n - 1 }, (_, d) =>
          Array.from({ length: Math.pow(2, d + 1) }, (_, i) => (
            <circle key={`nd-${d}-${i}`} cx={colX(d + 1)} cy={nodeY(d + 1, i)}
              r={3.5} fill="white" stroke={TEAL} strokeWidth={1.5} />
          ))
        )}

        {/* Endpoint dots + P labels */}
        {endepunkter.map((ep, idx) => {
          const cx = colX(n);
          const cy = leafY(idx);
          const allOK = ep.path.every(Boolean);
          const allFail = ep.path.every((b) => !b);
          const dotColor = allOK ? TEAL : allFail ? SIENNA : "#6d7a77";
          const ptxt = ep.P < 0.0001
            ? ep.P.toExponential(2)
            : ep.P < 0.001
            ? ep.P.toFixed(5)
            : ep.P.toPrecision(3);
          return (
            <g key={idx}>
              <circle cx={cx} cy={cy} r={4} fill={dotColor} />
              <motion.text x={cx + 8} y={cy + 4} textAnchor="start"
                key={`p-${idx}-${ptxt}`}
                initial={{ opacity: 0 }} animate={{ opacity: 1 }}
                transition={{ duration: 0.3 }}
                style={{ fontSize, fill: dotColor, fontFamily: "Manrope, sans-serif", fontWeight: 700 }}>
                {ptxt}
              </motion.text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}

// ── Integrert risikomatrise ───────────────────────────────────────────────────
function IntegrertMatrise({ endepunkter, konsekvenser }: { endepunkter: Endepunkt[]; konsekvenser: EndepunktKonfig[] }) {
  const COLS = [1, 2, 3, 4, 5];
  const ROWS = [5, 4, 3, 2, 1];

  const cells = endepunkter.flatMap((ep) => {
    const k = konsekvenser[ep.index]?.severity ?? 0;
    if (!k) return [];
    const s = pToS(ep.P);
    return [{ s, k, r: s * k }];
  });

  const maxR = cells.reduce((m, c) => Math.max(m, c.r), 0);

  return (
    <div>
      <p className="section-label" style={{ marginBottom: "0.5rem" }}>Risikomatrise — automatisk markering</p>
      <div style={{ overflowX: "auto" }}>
        <table style={{ borderCollapse: "separate", borderSpacing: "3px", tableLayout: "fixed", width: "100%" }}>
          <thead>
            <tr>
              <th style={{ fontSize: "0.6rem", color: "var(--color-outline)", textAlign: "right", width: "36px", padding: "0.2rem" }}>S↓/K→</th>
              {COLS.map((k) => (
                <th key={k} style={{ fontSize: "0.65rem", fontWeight: 700, color: "var(--color-on-surface-variant)", textAlign: "center" }}>K{k}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {ROWS.map((s) => (
              <tr key={s}>
                <td style={{ fontSize: "0.65rem", fontWeight: 700, color: "var(--color-on-surface-variant)", textAlign: "right", paddingRight: "0.375rem" }}>S{s}</td>
                {COLS.map((k) => {
                  const r = s * k;
                  const isHit = cells.some((c) => c.s === s && c.k === k);
                  const isDim = isHit && r === maxR && maxR > 0;
                  return (
                    <td key={k} style={{
                      backgroundColor: riskBg(r),
                      borderRadius: "0.375rem",
                      textAlign: "center",
                      padding: "0.375rem 0.125rem",
                      fontWeight: 800,
                      fontSize: "0.75rem",
                      color: riskFg(r),
                      outline: isHit ? `3px solid ${riskFg(r)}` : "none",
                      transform: isDim ? "scale(1.12)" : "scale(1)",
                      transition: "all 150ms",
                    }}>
                      {r}
                      {isDim && <div style={{ fontSize: "0.5rem", fontWeight: 900, lineHeight: 1 }}>DIM</div>}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {maxR > 0 && (
        <p style={{ fontSize: "0.7rem", color: riskFg(maxR), marginTop: "0.5rem", fontWeight: 600 }}>
          Dimensjonerende risiko: R = {maxR} — {riskLabel(maxR)}
        </p>
      )}
    </div>
  );
}

// ── ID-generator ──────────────────────────────────────────────────────────────
let _idCtr = 3;
function nextId() { return `b${_idCtr++}`; }

// ── Stillas-preset ────────────────────────────────────────────────────────────
const STILLAS_PRESET = {
  ie: "Fall fra usikkert stillas",
  barrierer: [
    { id: "s1", name: "Rød lapp (arbeidstillatelse)", p: "0.70", unc: "20" },
    { id: "s2", name: "Rapporteringskultur",           p: "0.60", unc: "25" },
    { id: "s3", name: "Opplæring / Risikoforståelse",  p: "0.40", unc: "30" },
    { id: "s4", name: "Teknisk svikt stillas",         p: "0.50", unc: "20" },
    { id: "s5", name: "Ryddig arbeidsområde",          p: "0.60", unc: "15" },
    { id: "s6", name: "Hjelm med hakestropp",          p: "0.70", unc: "10" },
  ] as Barriere[],
};

// ── Hoveddkomponent ───────────────────────────────────────────────────────────
export default function EventTreeCalculator() {
  const [fane, setFane] = useState<"analyse" | "simulering">("analyse");
  const [initiativhendelse, setInitiativhendelse] = useState("Brann oppstår");
  const [barrierer, setBarrierer] = useState<Barriere[]>([
    { id: "b1", name: "Deteksjon",            p: "0.99", unc: "15" },
    { id: "b2", name: "Automatisk slukking",  p: "0.95", unc: "15" },
  ]);
  const [konsekvenser, setKonsekvenser] = useState<EndepunktKonfig[]>([]);

  function lastInnStillas() {
    setInitiativhendelse(STILLAS_PRESET.ie);
    setBarrierer(STILLAS_PRESET.barrierer);
    setKonsekvenser([]);
  }

  function leggTilBarriere() {
    if (barrierer.length >= 6) return;
    setBarrierer((prev) => [...prev, { id: nextId(), name: `Barriere ${prev.length + 1}`, p: "0.9", unc: "15" }]);
  }

  function fjernBarriere(id: string) {
    if (barrierer.length <= 1) return;
    setBarrierer((prev) => prev.filter((b) => b.id !== id));
  }

  function oppdaterBarriere(id: string, field: "name" | "p" | "unc", value: string) {
    if (field === "p") {
      const n = parseFloat(value.replace(",", "."));
      if (value !== "" && isFinite(n) && (n < 0 || n > 1)) return;
    }
    if (field === "unc") {
      const n = parseFloat(value);
      if (value !== "" && isFinite(n) && (n < 0 || n > 100)) return;
    }
    setBarrierer((prev) => prev.map((b) => b.id === id ? { ...b, [field]: value } : b));
  }

  function oppdaterKonsekvens(idx: number, field: keyof EndepunktKonfig, value: number | string) {
    setKonsekvenser((prev) => {
      const next = [...prev];
      if (!next[idx]) next[idx] = { severity: 0, tiltak: "" };
      next[idx] = { ...next[idx], [field]: value };
      return next;
    });
  }

  const n = barrierer.length;

  const endepunkter: Endepunkt[] = useMemo(() => {
    const bProbs = barrierer.map((b) => parseP(b.p));
    const numLeaves = Math.pow(2, n);
    return Array.from({ length: numLeaves }, (_, j) => {
      const path: boolean[] = Array.from({ length: n }, (_, d) => ((j >> (n - 1 - d)) & 1) === 0);
      const P = path.reduce((prod, ok, d) => prod * (ok ? bProbs[d] : 1 - bProbs[d]), 1);
      return { index: j, path, P };
    });
  }, [barrierer, n]);

  const hasKonsekvenser = konsekvenser.some((k) => k?.severity > 0);
  const numLeaves = endepunkter.length;

  return (
    <div>
      {/* ── Faneveksler ── */}
      <div style={{ display: "flex", gap: "0.375rem", marginBottom: "1.25rem", borderBottom: "1px solid rgba(188,201,198,0.2)", paddingBottom: "0" }}>
        {(["analyse", "simulering"] as const).map((f) => (
          <button
            key={f}
            onClick={() => setFane(f)}
            style={{
              padding: "0.5rem 1rem", border: "none", cursor: "pointer",
              fontFamily: "Manrope, sans-serif", fontSize: "0.8125rem", fontWeight: 700,
              background: "none", borderBottom: `2px solid ${fane === f ? TEAL : "transparent"}`,
              color: fane === f ? TEAL : "var(--color-on-surface-variant)",
              transition: "color 150ms, border-color 150ms",
              marginBottom: "-1px",
            }}
          >
            <span className="material-symbols-outlined" style={{ fontSize: "0.9rem", verticalAlign: "middle", marginRight: "0.375rem" }}>
              {f === "analyse" ? "account_tree" : "casino"}
            </span>
            {f === "analyse" ? "ETA-analyse" : "Monte Carlo"}
          </button>
        ))}
      </div>

      {fane === "simulering" && <MonteCarloPanel barrierer={barrierer} />}

      {fane === "analyse" && (<>

      {/* Stillas-preset */}
      <div style={{ marginBottom: "1.25rem" }}>
        <button
          onClick={lastInnStillas}
          style={{
            display: "inline-flex", alignItems: "center", gap: "0.5rem",
            padding: "0.5rem 1rem", borderRadius: "0.75rem",
            border: `1.5px solid ${SIENNA}44`,
            background: "linear-gradient(135deg, rgba(114,53,33,0.07), rgba(114,53,33,0.02))",
            color: SIENNA, fontFamily: "Manrope, sans-serif",
            fontSize: "0.8125rem", fontWeight: 700, cursor: "pointer",
            transition: "border-color 200ms, background 200ms",
          }}
          onMouseEnter={(e) => {
            e.currentTarget.style.borderColor = `${SIENNA}88`;
            e.currentTarget.style.background = "linear-gradient(135deg, rgba(114,53,33,0.13), rgba(114,53,33,0.05))";
          }}
          onMouseLeave={(e) => {
            e.currentTarget.style.borderColor = `${SIENNA}44`;
            e.currentTarget.style.background = "linear-gradient(135deg, rgba(114,53,33,0.07), rgba(114,53,33,0.02))";
          }}
        >
          <span className="material-symbols-outlined" style={{ fontSize: "1rem" }}>engineering</span>
          Last inn eksempel: Usikkert stillas
        </button>
      </div>

      {/* Initierende hendelse */}
      <div style={{ marginBottom: "1rem" }}>
        <label className="section-label" style={{ display: "block", marginBottom: "0.25rem" }}>
          Initierende hendelse
        </label>
        <input type="text" value={initiativhendelse}
          onChange={(e) => setInitiativhendelse(e.target.value)}
          className="input-field" placeholder="f.eks. Brann oppstår" />
      </div>

      {/* KaTeX-formel */}
      <div style={{ marginBottom: "1rem", padding: "0.625rem 1rem", backgroundColor: "var(--color-surface-low)", borderRadius: "0.75rem", textAlign: "center" }}>
        <BlockMath math={`P_{sti} = \\prod_{i=1}^{${n}} P_{B_i} \\qquad RPN = S \\times K`} />
      </div>

      {/* Barriere-tabell */}
      <div style={{ marginBottom: "1.25rem" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "0.625rem" }}>
          <p className="section-label">Barrierer ({n}/6)</p>
          {n < 6 ? (
            <button onClick={leggTilBarriere} style={{
              padding: "0.375rem 0.875rem", borderRadius: "0.625rem", border: "none",
              backgroundColor: TEAL, color: "white", fontSize: "0.8125rem", fontWeight: 700,
              fontFamily: "Manrope, sans-serif", cursor: "pointer",
              display: "flex", alignItems: "center", gap: "0.375rem",
            }}>
              <span className="material-symbols-outlined" style={{ fontSize: "1rem" }}>add</span>
              Legg til barriere
            </button>
          ) : (
            <p style={{ fontSize: "0.75rem", color: "var(--color-outline)" }}>Maks 6 barrierer nådd</p>
          )}
        </div>

        <div style={{ overflowX: "auto" }}>
          <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "0.8125rem" }}>
            <thead>
              <tr>
                {["Barriere", "P (suksess)", "1−P (svikt)", "Usikkerhet (±%)", ""].map((h) => (
                  <th key={h} style={{
                    padding: "0.375rem 0.625rem", textAlign: "left",
                    fontWeight: 700,
                    color: h === "Usikkerhet (±%)" ? "#9eaea9" : "var(--color-outline)",
                    fontSize: "0.7rem", textTransform: "uppercase", letterSpacing: "0.04em",
                    borderBottom: "1px solid rgba(188,201,198,0.2)",
                  }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              <AnimatePresence>
                {barrierer.map((b) => {
                  const p = parseP(b.p);
                  const pFail = parseFloat((1 - p).toFixed(4));
                  return (
                    <motion.tr key={b.id}
                      initial={{ opacity: 0, y: -6 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -6 }}
                      transition={SPRING}>
                      <td style={{ padding: "0.375rem 0.5rem" }}>
                        <input type="text" value={b.name}
                          onChange={(e) => oppdaterBarriere(b.id, "name", e.target.value)}
                          className="input-field" style={{ fontSize: "0.8125rem", padding: "0.375rem 0.625rem" }} />
                      </td>
                      <td style={{ padding: "0.375rem 0.5rem", minWidth: "90px" }}>
                        <input type="number" value={b.p}
                          onChange={(e) => oppdaterBarriere(b.id, "p", e.target.value)}
                          className="input-field" style={{ fontSize: "0.8125rem", padding: "0.375rem 0.625rem" }}
                          min="0" max="1" step="0.01" />
                      </td>
                      <td style={{ padding: "0.375rem 0.625rem", fontVariantNumeric: "tabular-nums", color: SIENNA, fontWeight: 700 }}>
                        {pFail.toFixed(2)}
                      </td>
                      <td style={{ padding: "0.375rem 0.5rem", minWidth: "80px" }}>
                        <input
                          type="number" value={b.unc}
                          onChange={(e) => oppdaterBarriere(b.id, "unc", e.target.value)}
                          className="input-field"
                          style={{ fontSize: "0.8125rem", padding: "0.375rem 0.625rem", color: "#9eaea9" }}
                          min="0" max="100" step="1"
                        />
                      </td>
                      <td style={{ padding: "0.25rem" }}>
                        {n > 1 && (
                          <button onClick={() => fjernBarriere(b.id)} title="Slett barriere"
                            style={{ background: "none", border: "none", cursor: "pointer", padding: "0.25rem", display: "flex", color: "var(--color-outline)" }}>
                            <span className="material-symbols-outlined" style={{ fontSize: "1.125rem" }}>delete</span>
                          </button>
                        )}
                      </td>
                    </motion.tr>
                  );
                })}
              </AnimatePresence>
            </tbody>
          </table>
        </div>
      </div>

      {/* SVG-tre */}
      <div style={{ marginBottom: "1.25rem" }}>
        <p className="section-label" style={{ marginBottom: "0.5rem" }}>
          Hendelsestre — {initiativhendelse || "Initierende hendelse"} ({numLeaves} utfall)
        </p>
        <AnimatePresence mode="wait">
          <motion.div key={`tree-n${n}`}
            initial={{ opacity: 0, scale: 0.97 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0 }}
            transition={SPRING}>
            <EventTreeSVG barrierer={barrierer} endepunkter={endepunkter} />
          </motion.div>
        </AnimatePresence>
      </div>

      {/* Konsekvensanalyse */}
      <div style={{ marginBottom: "1.25rem" }}>
        <p className="section-label" style={{ marginBottom: "0.625rem" }}>Konsekvensanalyse per utfall</p>
        <div style={{ overflowX: "auto", maxHeight: numLeaves > 8 ? 400 : "none", overflowY: numLeaves > 8 ? "auto" : "visible" }}>
          <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "0.8125rem" }}>
            <thead style={{ position: numLeaves > 8 ? "sticky" : "static", top: 0, backgroundColor: "var(--color-surface-lowest)", zIndex: 1 }}>
              <tr>
                {["Sti", "P_sti", "S-nivå", "K (1–5)", "R = S×K", "Tiltak"].map((h) => (
                  <th key={h} style={{
                    padding: "0.375rem 0.625rem", textAlign: "left",
                    fontWeight: 700, color: "var(--color-outline)",
                    fontSize: "0.7rem", textTransform: "uppercase", letterSpacing: "0.04em",
                    borderBottom: "1px solid rgba(188,201,198,0.2)",
                  }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {endepunkter.map((ep, idx) => {
                const kons = konsekvenser[idx] ?? { severity: 0, tiltak: "" };
                const s = pToS(ep.P);
                const r = s * (kons.severity || 0);
                const ptxt = ep.P < 0.0001
                  ? ep.P.toExponential(2)
                  : ep.P < 0.001
                  ? ep.P.toFixed(5)
                  : ep.P.toPrecision(3);
                const allOK = ep.path.every(Boolean);
                const allFail = ep.path.every((b) => !b);
                const pathColor = allOK ? TEAL : allFail ? SIENNA : "var(--color-on-surface-variant)";
                const pathLabel = ep.path.map((ok) => (ok ? "✓" : "✗")).join(" ");

                return (
                  <tr key={idx} style={{ borderBottom: "1px solid rgba(188,201,198,0.1)" }}>
                    <td style={{ padding: "0.5rem 0.625rem", fontWeight: 700, color: pathColor, fontVariantNumeric: "tabular-nums", letterSpacing: "0.05em", fontSize: "0.875rem" }}>
                      {pathLabel}
                    </td>
                    <td style={{ padding: "0.5rem 0.625rem", fontVariantNumeric: "tabular-nums", fontWeight: 600 }}>
                      <motion.span key={ptxt} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.3 }}>
                        {ptxt}
                      </motion.span>
                    </td>
                    <td style={{ padding: "0.5rem 0.375rem" }}>
                      <span style={{ display: "inline-block", padding: "0.125rem 0.5rem", borderRadius: "0.375rem", fontSize: "0.75rem", fontWeight: 800, backgroundColor: sevBg(s), color: sevColor(s) }}>
                        S{s}
                      </span>
                    </td>
                    <td style={{ padding: "0.5rem 0.375rem" }}>
                      <select value={kons.severity}
                        onChange={(e) => oppdaterKonsekvens(idx, "severity", parseInt(e.target.value))}
                        className="input-field" style={{ fontSize: "0.8125rem", padding: "0.25rem 0.5rem" }}>
                        <option value={0}>— Velg —</option>
                        {[1, 2, 3, 4, 5].map((v) => (
                          <option key={v} value={v}>{v} — {sevLabel(v)}</option>
                        ))}
                      </select>
                    </td>
                    <td style={{ padding: "0.5rem 0.375rem" }}>
                      {kons.severity > 0 ? (
                        <motion.span key={`r${r}`} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.3 }}
                          style={{ display: "inline-block", padding: "0.125rem 0.625rem", borderRadius: "0.375rem", fontSize: "0.875rem", fontWeight: 800, backgroundColor: riskBg(r), color: riskFg(r) }}>
                          {r}
                        </motion.span>
                      ) : (
                        <span style={{ color: "var(--color-outline)", fontSize: "0.75rem" }}>—</span>
                      )}
                    </td>
                    <td style={{ padding: "0.5rem 0.375rem", minWidth: "140px" }}>
                      <input type="text" value={kons.tiltak}
                        onChange={(e) => oppdaterKonsekvens(idx, "tiltak", e.target.value)}
                        className="input-field" style={{ fontSize: "0.75rem", padding: "0.25rem 0.5rem" }}
                        placeholder="Tiltak…" />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Integrert risikomatrise */}
      {hasKonsekvenser && (
        <div style={{ marginBottom: "1.25rem", padding: "1rem", backgroundColor: "var(--color-surface-low)", borderRadius: "0.875rem" }}>
          <IntegrertMatrise endepunkter={endepunkter} konsekvenser={konsekvenser} />
        </div>
      )}

      {/* Trinnvis beregning */}
      <VisBeregning label="Vis trinnvis beregning" steps={[
        <div key="1">
          <p><strong>Hendelsestre-analyse (ETA) — NS 5815:2006</strong></p>
          <p style={{ marginTop: "0.5rem", fontSize: "0.8125rem", color: "var(--color-outline)" }}>
            ETA starter med en initierende hendelse og følger mulige utfall gjennom barrierer (suksess og svikt).
            Hver sti gjennom treet representerer ett scenario.
          </p>
        </div>,
        <div key="2">
          <p><strong>Stisannsynlighet</strong></p>
          <div style={{ margin: "0.5rem 0" }}>
            <BlockMath math={`P_{sti} = \\prod_{i=1}^{n} P_{B_i} \\quad \\text{(suksess)} \\quad \\text{eller} \\quad (1-P_{B_i}) \\quad \\text{(svikt)}`} />
          </div>
          <p style={{ fontSize: "0.75rem", color: "var(--color-outline)" }}>
            Sannsynligheten for hvert utfall er produktet av alle barriere-sannsynlighetene langs stien.
          </p>
        </div>,
        <div key="3">
          <p><strong>Risikovurdering (S × K)</strong></p>
          <div style={{ margin: "0.5rem 0" }}>
            <BlockMath math="R = S \\times K" />
          </div>
          <p style={{ fontSize: "0.75rem", color: "var(--color-outline)" }}>
            S = sannsynlighetsnivå (1–5 basert på P_sti). K = konsekvensgrad (1–5, valgt av bruker).
            Dimensjonerende risiko er utfallet med høyest R.
          </p>
        </div>,
        <div key="4">
          <p><strong>ETA vs FTA — NS 5814 / NS 5815</strong></p>
          <p style={{ marginTop: "0.5rem", fontSize: "0.8125rem", color: "var(--color-outline)" }}>
            <strong>ETA</strong> (Event Tree Analysis) starter med initierende hendelse og sporer konsekvenser <em>fremover</em> gjennom barrierer.
            <br />
            <strong>FTA</strong> (Fault Tree Analysis) starter med uønsket topphendelse og arbeider seg <em>bakover</em> til rotårsaker.
            <br />
            Begge inngår i systematisk risikoidentifikasjon etter NS-EN IEC 62502 og NS 5815.
          </p>
        </div>,
      ]} />

      <p style={{ fontSize: "0.65rem", color: "var(--color-outline)", marginTop: "0.875rem", borderTop: "1px solid rgba(188,201,198,0.15)", paddingTop: "0.5rem" }}>
        ETA · NS 5815:2006 · NS-EN IEC 62502:2011 · Fagskolen Oslo · Bygg og anlegg
      </p>

      </>)}
    </div>
  );
}
