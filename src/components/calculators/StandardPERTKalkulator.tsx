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

// ── SVG Beta-graf ─────────────────────────────────────────────────────────────
const SVG_W = 560, SVG_H = 196, PAD = { l: 16, r: 16, t: 28, b: 32 };
const INNER_W = SVG_W - PAD.l - PAD.r;
const INNER_H = SVG_H - PAD.t - PAD.b;

function BetaGraf({ L, T, H, Te, sigma }: { L: number; T: number; H: number; Te: number; sigma: number }) {
  const range = H - L;
  if (range <= 0) return null;

  const normT = Math.min(0.99, Math.max(0.01, (T - L) / range));
  const alpha = 1 + 4 * normT;
  const beta  = 1 + 4 * (1 - normT);

  const POINTS = 120;
  const ys: number[] = [];
  for (let i = 0; i <= POINTS; i++) {
    const t = i === 0 ? 0.005 : i === POINTS ? 0.995 : i / POINTS;
    ys.push(betaPDF(t, alpha, beta) / range);
  }
  const maxY = Math.max(...ys);

  function toSVG(xVal: number, yVal: number) {
    const px = PAD.l + ((xVal - L) / range) * INNER_W;
    const py = PAD.t + INNER_H - (yVal / maxY) * INNER_H;
    return { px, py };
  }

  const pathPts = ys.map((y, i) => {
    const xVal = L + (i / POINTS) * range;
    const { px, py } = toSVG(xVal, y);
    return `${i === 0 ? "M" : "L"}${px.toFixed(1)},${py.toFixed(1)}`;
  });
  const firstPt = toSVG(L, 0);
  const lastPt  = toSVG(H, 0);
  const fillPath = pathPts.join(" ") + ` L${lastPt.px},${lastPt.py} L${firstPt.px},${firstPt.py} Z`;

  // σ-sone: klipp kurven mellom Te−σ og Te+σ
  const sigLow  = Math.max(L, Te - sigma);
  const sigHigh = Math.min(H, Te + sigma);
  const sigmaZonePts: string[] = [];
  for (let i = 0; i <= POINTS; i++) {
    const xVal = L + (i / POINTS) * range;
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
    { val: L,  label: "L",  color: "#6d7a77", dash: "4 3" },
    { val: T,  label: "T",  color: "#3f6560", dash: "4 3" },
    { val: H,  label: "H",  color: "#924628", dash: "4 3" },
    { val: Te, label: "Tₑ", color: "#723521", dash: undefined },
  ];

  return (
    <svg viewBox={`0 0 ${SVG_W} ${SVG_H}`} style={{ width: "100%", height: "auto" }} aria-hidden="true">
      <defs>
        <linearGradient id="stdGrad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="5%"  stopColor="#005147" stopOpacity={0.22} />
          <stop offset="95%" stopColor="#005147" stopOpacity={0.03} />
        </linearGradient>
      </defs>
      <line x1={PAD.l} y1={PAD.t + INNER_H} x2={PAD.l + INNER_W} y2={PAD.t + INNER_H} stroke="#e0e8e6" strokeWidth={1} />
      <path d={fillPath} fill="url(#stdGrad)" />
      {/* σ-sone (68%-intervall) */}
      {sigmaFill && <path d={sigmaFill} fill="#005147" fillOpacity={0.18} />}
      {/* σ-grenselinjer */}
      {[sigLow, sigHigh].map((v, idx) => {
        const xP = PAD.l + ((v - L) / range) * INNER_W;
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
        const xP = PAD.l + ((val - L) / range) * INNER_W;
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
export default function StandardPERTKalkulator() {
  const [L, setL] = useState("");
  const [T, setT] = useState("");
  const [H, setH] = useState("");

  const lv = safeF(L), tv = safeF(T), hv = safeF(H);

  const errors: string[] = [];
  if (L && lv === null) errors.push("L: ugyldig");
  if (T && tv === null) errors.push("T: ugyldig");
  if (H && hv === null) errors.push("H: ugyldig");
  if (lv !== null && tv !== null && lv > tv) errors.push("L må være ≤ T");
  if (tv !== null && hv !== null && tv > hv) errors.push("T må være ≤ H");

  const ok = lv !== null && tv !== null && hv !== null && errors.length === 0;

  const { Te, sigma, risikoavsetning } = useMemo(() => {
    if (!ok || lv === null || tv === null || hv === null) return { Te: null, sigma: null, risikoavsetning: null };
    const Te = (lv + 4 * tv + hv) / 6;
    const sigma = (hv - lv) / 6;
    return { Te, sigma, risikoavsetning: Te - tv };
  }, [ok, lv, tv, hv]);

  return (
    <div>
      {/* Formel-header */}
      <div style={{ marginBottom: "1rem", padding: "0.75rem 1rem", backgroundColor: "var(--color-surface-low)", borderRadius: "0.875rem", textAlign: "center" }}>
        <BlockMath math="T_e = \frac{L + 4T + H}{6}" />
      </div>

      {/* Inputs */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: "0.75rem", marginBottom: "1rem" }}>
        {([["L", "Optimistisk (P10)", L, setL], ["T", "Typisk (modus)", T, setT], ["H", "Pessimistisk (P90)", H, setH]] as const).map(([sym, hint, val, set]) => (
          <div key={sym}>
            <label className="section-label" style={{ display: "block", marginBottom: "0.25rem" }}>{sym}</label>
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
      {ok && lv !== null && tv !== null && hv !== null && hv > lv && Te !== null && (
        <div style={{ marginBottom: "1rem", backgroundColor: "var(--color-surface-low)", borderRadius: "0.75rem", padding: "0.75rem" }}>
          <BetaGraf L={lv} T={tv} H={hv} Te={Te} sigma={sigma ?? 0} />
        </div>
      )}

      {/* Resultat */}
      {Te !== null && lv !== null && tv !== null && hv !== null && sigma !== null && risikoavsetning !== null && (
        <>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(2, 1fr)", gap: "0.625rem", marginBottom: "0.75rem" }}>
            {[
              { label: "Forventet (Tₑ)", val: fmt(Te), color: "var(--color-primary)" },
              { label: "Risikoavsetning", val: fmt(risikoavsetning), color: "var(--color-tertiary)" },
              { label: "Standardavvik σ", val: fmt2(sigma), color: "var(--color-on-surface-variant)" },
            ].map(({ label, val, color }) => (
              <div key={label} style={{ padding: "0.75rem", backgroundColor: "var(--color-secondary-container)", borderRadius: "0.75rem" }}>
                <p className="section-label" style={{ marginBottom: "0.125rem" }}>{label}</p>
                <p style={{ fontSize: "1.25rem", fontWeight: 800, color, fontVariantNumeric: "tabular-nums" }}>{val}</p>
              </div>
            ))}
          </div>

          <VisBeregning label="Vis trinnvis beregning" steps={[
            <div key="1">
              <p><strong>Formel (Standard PERT)</strong></p>
              <div style={{ margin: "0.5rem 0" }}><BlockMath math="T_e = \frac{L + 4T + H}{6}" /></div>
              <p style={{ fontSize: "0.75rem", color: "var(--color-outline)" }}>Beta-fordeling med L=P10, H=P90 og T=modus. Vekter modus med faktor 4.</p>
            </div>,
            <div key="2">
              <p><strong>Sett inn verdiene</strong></p>
              <div style={{ margin: "0.5rem 0" }}><BlockMath math={`T_e = \\frac{${fmt(lv)} + 4 \\times ${fmt(tv)} + ${fmt(hv)}}{6}`} /></div>
            </div>,
            <div key="3">
              <p><strong>Beregn telleren</strong></p>
              <div style={{ margin: "0.5rem 0" }}>
                <BlockMath math={`4T = 4 \\times ${fmt(tv)} = ${fmt(4 * tv)}`} />
                <BlockMath math={`\\text{Teller} = ${fmt(lv)} + ${fmt(4 * tv)} + ${fmt(hv)} = ${fmt(lv + 4 * tv + hv)}`} />
              </div>
            </div>,
            <div key="4">
              <p><strong>Resultat</strong></p>
              <div style={{ margin: "0.5rem 0" }}>
                <BlockMath math={`T_e = \\frac{${fmt(lv + 4 * tv + hv)}}{6} = ${fmt2(Te)}`} />
              </div>
              <p style={{ fontSize: "0.75rem", color: "var(--color-outline)" }}>
                Risikoavsetning = <InlineMath math={`T_e - T = ${fmt2(Te)} - ${fmt(tv)} = ${fmt2(risikoavsetning)}`} />
              </p>
            </div>,
            <div key="5">
              <p><strong>Standardavvik og konfidensintervall</strong></p>
              <div style={{ margin: "0.5rem 0" }}>
                <BlockMath math={`\\sigma = \\frac{H - L}{6} = \\frac{${fmt(hv)} - ${fmt(lv)}}{6} = ${fmt2(sigma)}`} />
                <BlockMath math={`T_e \\pm \\sigma = [${fmt2(Te - sigma)},\\ ${fmt2(Te + sigma)}]`} />
              </div>
              <p style={{ fontSize: "0.75rem", color: "var(--color-outline)" }}>68 % av alle utfall forventes å lande i dette intervallet.</p>
            </div>,
          ]} />
        </>
      )}

      {!ok && !errors.length && (
        <p style={{ fontSize: "0.8125rem", color: "var(--color-outline)", textAlign: "center", padding: "1rem 0" }}>
          Fyll inn L, T og H for å beregne Tₑ
        </p>
      )}

      <p style={{ fontSize: "0.65rem", color: "var(--color-outline)", marginTop: "0.875rem", borderTop: "1px solid rgba(188,201,198,0.15)", paddingTop: "0.5rem" }}>
        PERT/Beta · NS-EN ISO 21500:2021 · L = P10, H = P90
      </p>
    </div>
  );
}
