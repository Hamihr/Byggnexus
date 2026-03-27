"use client";
import { useState, useMemo } from "react";
import { InlineMath, BlockMath } from "react-katex";
import VisBeregning from "../VisBeregning";

// ── Beta PDF (Lanczos) ────────────────────────────────────────────────────────
function logGamma(z: number): number {
  const c = [76.18009172947146,-86.50532032941677,24.01409824083091,-1.231739572450155,0.1208650973866179e-2,-0.5395239384953e-5];
  let y = z, tmp = z + 5.5, ser = 1.000000000190015;
  tmp -= (z + 0.5) * Math.log(tmp);
  for (let j = 0; j < 6; j++) ser += c[j] / ++y;
  return -tmp + Math.log(2.5066282746310005 * ser / z);
}
function betaPDF(x: number, a: number, b: number): number {
  if (x <= 0 || x >= 1) return 0;
  return Math.exp((a-1)*Math.log(x)+(b-1)*Math.log(1-x)-logGamma(a)-logGamma(b)+logGamma(a+b));
}

function safeF(s: string): number | null {
  const n = parseFloat(s.replace(",", "."));
  return isFinite(n) && n >= 0 ? n : null;
}
function fmt(n: number) { return n.toLocaleString("nb-NO", { maximumFractionDigits: 0 }); }
function fmt2(n: number) { return n.toLocaleString("nb-NO", { maximumFractionDigits: 2 }); }
function fmt4(n: number) { return n.toFixed(4); }

// ── SVG Beta-graf ─────────────────────────────────────────────────────────────
const SVG_W = 560, SVG_H = 196, PAD = { l: 16, r: 16, t: 28, b: 32 };
const INNER_W = SVG_W - PAD.l - PAD.r;
const INNER_H = SVG_H - PAD.t - PAD.b;

function BetaGraf({ P1, M, P99, Te, sigma }: { P1: number; M: number; P99: number; Te: number; sigma: number }) {
  const range = P99 - P1;
  if (range <= 0) return null;

  const normM = Math.min(0.99, Math.max(0.01, (M - P1) / range));
  const alpha = 1 + 3 * normM;
  const beta  = 1 + 3 * (1 - normM);

  const POINTS = 120;
  const ys: number[] = [];
  for (let i = 0; i <= POINTS; i++) {
    const t = i === 0 ? 0.005 : i === POINTS ? 0.995 : i / POINTS;
    ys.push(betaPDF(t, alpha, beta) / range);
  }
  const maxY = Math.max(...ys);

  function toSVG(xVal: number, yVal: number) {
    const px = PAD.l + ((xVal - P1) / range) * INNER_W;
    const py = PAD.t + INNER_H - (yVal / maxY) * INNER_H;
    return { px, py };
  }

  const pathPts = ys.map((y, i) => {
    const xVal = P1 + (i / POINTS) * range;
    const { px, py } = toSVG(xVal, y);
    return `${i === 0 ? "M" : "L"}${px.toFixed(1)},${py.toFixed(1)}`;
  });
  const firstPt = toSVG(P1, 0);
  const lastPt  = toSVG(P99, 0);
  const fillPath = pathPts.join(" ") + ` L${lastPt.px},${lastPt.py} L${firstPt.px},${firstPt.py} Z`;

  // σ-sone
  const sigLow  = Math.max(P1, Te - sigma);
  const sigHigh = Math.min(P99, Te + sigma);
  const sigmaZonePts: string[] = [];
  for (let i = 0; i <= POINTS; i++) {
    const xVal = P1 + (i / POINTS) * range;
    if (xVal < sigLow || xVal > sigHigh) continue;
    const { px, py } = toSVG(xVal, ys[i]);
    sigmaZonePts.push(`${sigmaZonePts.length === 0 ? "M" : "L"}${px.toFixed(1)},${py.toFixed(1)}`);
  }
  const sigLowPx  = toSVG(sigLow,  0);
  const sigHighPx = toSVG(sigHigh, 0);
  const sigmaFill = sigmaZonePts.length > 1
    ? sigmaZonePts.join(" ") + ` L${sigHighPx.px},${sigHighPx.py} L${sigLowPx.px},${sigLowPx.py} Z`
    : "";

  const refs = [
    { val: P1,  label: "P₁",  color: "#6d7a77", dash: "4 3" },
    { val: M,   label: "M",   color: "#3f6560", dash: "4 3" },
    { val: P99, label: "P₉₉", color: "#924628", dash: "4 3" },
    { val: Te,  label: "Tₑ",  color: "#723521", dash: undefined },
  ];

  return (
    <svg viewBox={`0 0 ${SVG_W} ${SVG_H}`} style={{ width: "100%", height: "auto" }} aria-hidden="true">
      <defs>
        <linearGradient id="advGrad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="5%"  stopColor="#723521" stopOpacity={0.18} />
          <stop offset="95%" stopColor="#723521" stopOpacity={0.02} />
        </linearGradient>
      </defs>
      <line x1={PAD.l} y1={PAD.t + INNER_H} x2={PAD.l + INNER_W} y2={PAD.t + INNER_H} stroke="#e0e8e6" strokeWidth={1} />
      <path d={fillPath} fill="url(#advGrad)" />
      {sigmaFill && <path d={sigmaFill} fill="#005147" fillOpacity={0.18} />}
      {[sigLow, sigHigh].map((v, idx) => {
        const xP = PAD.l + ((v - P1) / range) * INNER_W;
        return (
          <g key={idx}>
            <line x1={xP} y1={PAD.t} x2={xP} y2={PAD.t + INNER_H}
              stroke="#723521" strokeWidth={1} strokeDasharray="3 3" strokeOpacity={0.6} />
            <text x={xP} y={PAD.t + INNER_H + 12} textAnchor="middle"
              style={{ fontSize: "8px", fill: "#723521", fontFamily: "Manrope, sans-serif" }}>
              {idx === 0 ? "Tₑ−σ" : "Tₑ+σ"}
            </text>
          </g>
        );
      })}
      <path d={pathPts.join(" ")} fill="none" stroke="#005147" strokeWidth={2} />
      {refs.map(({ val, label, color, dash }) => {
        const xP = PAD.l + ((val - P1) / range) * INNER_W;
        if (xP < PAD.l || xP > PAD.l + INNER_W) return null;
        return (
          <g key={label}>
            <line x1={xP} y1={PAD.t} x2={xP} y2={PAD.t + INNER_H}
              stroke={color} strokeWidth={val === Te ? 2 : 1}
              strokeDasharray={dash} strokeOpacity={0.85} />
            <text x={xP} y={PAD.t - 6} textAnchor="middle"
              style={{ fontSize: "9px", fontWeight: 700, fill: color, fontFamily: "Manrope, sans-serif" }}>
              {label}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

// ── Komponent ─────────────────────────────────────────────────────────────────
export default function AvansertPERTKalkulator() {
  const [P1, setP1] = useState("");
  const [M,  setM]  = useState("");
  const [P99,setP99]= useState("");

  const p1v = safeF(P1), mv = safeF(M), p99v = safeF(P99);

  const errors: string[] = [];
  if (P1  && p1v  === null) errors.push("P₁: ugyldig");
  if (M   && mv   === null) errors.push("M: ugyldig");
  if (P99 && p99v === null) errors.push("P₉₉: ugyldig");
  if (p1v !== null && mv  !== null && p1v > mv)  errors.push("P₁ må være ≤ M");
  if (mv  !== null && p99v !== null && mv > p99v) errors.push("M må være ≤ P₉₉");

  const ok = p1v !== null && mv !== null && p99v !== null && errors.length === 0;

  const { Te, risikoavsetning, bredere, sigma } = useMemo(() => {
    if (!ok || p1v === null || mv === null || p99v === null) return { Te: null, risikoavsetning: null, bredere: null, sigma: null };
    const Te = (p1v + 2.9 * mv + p99v) / 4.9;
    const risikoavsetning = Te - mv;
    const bredere = p99v - p1v;
    const sigma = (p99v - p1v) / 6; // P1/P99 ≈ ±3σ, så range = 6σ
    return { Te, risikoavsetning, bredere, sigma };
  }, [ok, p1v, mv, p99v]);

  return (
    <div>
      {/* Formel-header */}
      <div style={{ marginBottom: "1rem", padding: "0.75rem 1rem", backgroundColor: "rgba(114,53,33,0.05)", borderRadius: "0.875rem", textAlign: "center" }}>
        <BlockMath math="T_e = \frac{P_1 + 2{,}9 \cdot M + P_{99}}{4{,}9}" />
      </div>

      {/* Inputs */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: "0.75rem", marginBottom: "1rem" }}>
        {([["P_1", "1-persentil", P1, setP1], ["M", "Mest sannsynlig", M, setM], ["P_{99}", "99-persentil", P99, setP99]] as const).map(([sym, hint, val, set]) => (
          <div key={sym}>
            <label className="section-label" style={{ display: "block", marginBottom: "0.25rem" }}>
              <InlineMath math={sym} />
            </label>
            <input type="number" value={val as string} onChange={(e) => (set as (v: string) => void)(e.target.value)}
              className="input-field" placeholder="0" min="0" />
            <p style={{ fontSize: "0.625rem", color: "var(--color-outline)", marginTop: "0.2rem" }}>{hint}</p>
          </div>
        ))}
      </div>

      {errors.length > 0 && (
        <div style={{ marginBottom: "0.75rem", padding: "0.5rem 0.75rem", backgroundColor: "var(--color-error-container)", borderRadius: "0.625rem" }}>
          {errors.map((e) => <p key={e} style={{ fontSize: "0.75rem", color: "var(--color-error)" }}>⚠ {e}</p>)}
        </div>
      )}

      {/* SVG graf */}
      {ok && p1v !== null && mv !== null && p99v !== null && p99v > p1v && Te !== null && (
        <div style={{ marginBottom: "1rem", backgroundColor: "var(--color-surface-low)", borderRadius: "0.75rem", padding: "0.75rem" }}>
          <BetaGraf P1={p1v} M={mv} P99={p99v} Te={Te} sigma={sigma ?? 0} />
        </div>
      )}

      {/* Resultat */}
      {Te !== null && p1v !== null && mv !== null && p99v !== null && risikoavsetning !== null && bredere !== null && (
        <>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(2, 1fr)", gap: "0.625rem", marginBottom: "0.75rem" }}>
            {[
              { label: "Forventet (Tₑ)", val: fmt(Te), color: "var(--color-primary)" },
              { label: "Risikoavsetning", val: fmt2(risikoavsetning), color: "var(--color-accent)" },
            ].map(({ label, val, color }) => (
              <div key={label} style={{ padding: "0.75rem", backgroundColor: "rgba(114,53,33,0.07)", borderRadius: "0.75rem" }}>
                <p className="section-label" style={{ marginBottom: "0.125rem" }}>{label}</p>
                <p style={{ fontSize: "1.25rem", fontWeight: 800, color, fontVariantNumeric: "tabular-nums" }}>{val}</p>
              </div>
            ))}
          </div>

          <VisBeregning label="Vis trinnvis beregning" steps={[
            <div key="1">
              <p><strong>Formel (Avansert PERT — P1/P99)</strong></p>
              <div style={{ margin: "0.5rem 0" }}><BlockMath math="T_e = \frac{P_1 + 2{,}9 \cdot M + P_{99}}{4{,}9}" /></div>
              <p style={{ fontSize: "0.8125rem", color: "var(--color-on-surface-variant)", lineHeight: 1.7 }}>
                Bruker <InlineMath math="P_1" /> og <InlineMath math="P_{99}" /> (1- og 99-persentiler = ±3σ) i stedet for P10/P90 (±1,28σ).
                Dette fanger opp <strong>ekstremverdier og svart-svane-scenarier</strong> i kostnadsestimering.
                Faktoren 4,9 (ikke 6) reflekterer den bredere distribusjonen.
              </p>
            </div>,
            <div key="2">
              <p><strong>Hvorfor P1/P99 fremfor L/H?</strong></p>
              <ul style={{ paddingLeft: "1.25rem", marginTop: "0.5rem", lineHeight: 1.8, fontSize: "0.8125rem" }}>
                <li>Standard PERT: L = P10 (1,28σ), H = P90 (1,28σ) — fanger 80 % av usikkerheten</li>
                <li>Avansert PERT: <InlineMath math="P_1" /> = 1-persentil (≈ 3σ), <InlineMath math="P_{99}" /> = 99-persentil — fanger 98 % av usikkerheten</li>
                <li>Vider spredning ({fmt2(bredere)} vs. kortere L→H): <strong>mer konservativt og realistisk</strong> for store prosjekter</li>
              </ul>
            </div>,
            <div key="3">
              <p><strong>Sett inn verdiene</strong></p>
              <div style={{ margin: "0.5rem 0" }}>
                <BlockMath math={`T_e = \\frac{${fmt(p1v)} + 2{,}9 \\times ${fmt(mv)} + ${fmt(p99v)}}{4{,}9}`} />
              </div>
            </div>,
            <div key="4">
              <p><strong>Beregn telleren</strong></p>
              <div style={{ margin: "0.5rem 0" }}>
                <BlockMath math={`2{,}9 \\times M = 2{,}9 \\times ${fmt(mv)} = ${fmt4(2.9 * mv)}`} />
                <BlockMath math={`\\text{Teller} = ${fmt(p1v)} + ${fmt4(2.9 * mv)} + ${fmt(p99v)} = ${fmt4(p1v + 2.9 * mv + p99v)}`} />
              </div>
            </div>,
            <div key="5">
              <p><strong>Resultat og sammenligning</strong></p>
              <div style={{ margin: "0.5rem 0" }}>
                <BlockMath math={`T_e = \\frac{${fmt4(p1v + 2.9 * mv + p99v)}}{4{,}9} = ${fmt2(Te)}`} />
                <BlockMath math={`\\text{Risikoavsetning} = T_e - M = ${fmt2(Te)} - ${fmt(mv)} = ${fmt2(risikoavsetning)}`} />
              </div>
              {risikoavsetning > 0 ? (
                <div style={{ padding: "0.5rem 0.75rem", backgroundColor: "rgba(114,53,33,0.07)", borderRadius: "0.625rem", fontSize: "0.75rem" }}>
                  <strong style={{ color: "var(--color-accent)" }}>⚠ Risikoavsetning nødvendig:</strong>{" "}
                  Den avanserte formelen gir {fmt2(risikoavsetning)} høyere anslag enn modus — reflekterer reell usikkerhet i prosjektet.
                </div>
              ) : (
                <div style={{ padding: "0.5rem 0.75rem", backgroundColor: "#c8e6c9", borderRadius: "0.625rem", fontSize: "0.75rem" }}>
                  <strong style={{ color: "#1b5e20" }}>✓</strong> Fordelingen er symmetrisk — ingen risikoavsetning nødvendig.
                </div>
              )}
            </div>,
          ]} />
        </>
      )}

      {!ok && !errors.length && (
        <p style={{ fontSize: "0.8125rem", color: "var(--color-outline)", textAlign: "center", padding: "1rem 0" }}>
          Fyll inn <InlineMath math="P_1" />, M og <InlineMath math="P_{99}" /> for å beregne <InlineMath math="T_e" />
        </p>
      )}

      <p style={{ fontSize: "0.65rem", color: "var(--color-outline)", marginTop: "0.875rem", borderTop: "1px solid rgba(188,201,198,0.15)", paddingTop: "0.5rem" }}>
        P1/P99-metoden · ±3σ-persentiler · Mer konservativt enn standard PERT (L/H = ±1,28σ)
      </p>
    </div>
  );
}
