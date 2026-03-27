"use client";
import { useState, useMemo } from "react";
import { InlineMath, BlockMath } from "react-katex";
import VisBeregning from "../VisBeregning";
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  ReferenceLine,
  Tooltip,
  ResponsiveContainer,
} from "recharts";

const MAX_VAL = 1_000_000_000;

function safeFloat(s: string): number | null {
  if (s.trim() === "") return null;
  const n = parseFloat(s);
  if (!isFinite(n) || isNaN(n) || n < 0 || n > MAX_VAL) return null;
  return n;
}

function fmt(n: number) {
  return n.toLocaleString("nb-NO", { maximumFractionDigits: 0 });
}

function fmtShort(n: number): string {
  if (n >= 1_000_000) return (n / 1_000_000).toFixed(1).replace(".", ",") + " M";
  if (n >= 1_000) return (n / 1_000).toFixed(0) + " k";
  return String(Math.round(n));
}

// ── Beta distribution PDF (Lanczos approximation for log-gamma) ──────────────
function logGamma(z: number): number {
  const c = [76.18009172947146, -86.50532032941677, 24.01409824083091, -1.231739572450155, 0.1208650973866179e-2, -0.5395239384953e-5];
  let y = z, tmp = z + 5.5, ser = 1.000000000190015;
  tmp -= (z + 0.5) * Math.log(tmp);
  for (let j = 0; j < 6; j++) ser += c[j] / ++y;
  return -tmp + Math.log(2.5066282746310005 * ser / z);
}

function betaPDF(x: number, alpha: number, betaP: number): number {
  if (x <= 0 || x >= 1) return 0;
  return Math.exp(
    (alpha - 1) * Math.log(x) +
      (betaP - 1) * Math.log(1 - x) -
      logGamma(alpha) -
      logGamma(betaP) +
      logGamma(alpha + betaP)
  );
}

function generatePERTData(L: number, T: number, H: number, points = 100) {
  if (H <= L) return [];
  const range = H - L;
  const normalizedT = Math.min(0.99, Math.max(0.01, (T - L) / range));
  const alpha = 1 + 4 * normalizedT;
  const betaP = 1 + 4 * (1 - normalizedT);
  const data: { x: number; y: number }[] = [];
  for (let i = 0; i <= points; i++) {
    const t = i === 0 ? 0.005 : i === points ? 0.995 : i / points;
    const x = L + t * range;
    const density = betaPDF(t, alpha, betaP) / range;
    data.push({ x: Math.round(x), y: +density.toFixed(10) });
  }
  return data;
}
// ─────────────────────────────────────────────────────────────────────────────

const LABEL_STYLE = {
  fontSize: "0.65rem",
  fontWeight: 700,
  fontFamily: "Manrope, sans-serif",
};

export default function PERTCalculator() {
  const [L, setL] = useState("");
  const [T, setT] = useState("");
  const [H, setH] = useState("");

  const lv = safeFloat(L);
  const tv = safeFloat(T);
  const hv = safeFloat(H);

  const errors: string[] = [];
  if (L && lv === null) errors.push("L: ugyldig verdi (0 – 1 000 000 000)");
  if (T && tv === null) errors.push("T: ugyldig verdi (0 – 1 000 000 000)");
  if (H && hv === null) errors.push("H: ugyldig verdi (0 – 1 000 000 000)");
  if (lv !== null && tv !== null && lv > tv) errors.push("L må være ≤ T");
  if (tv !== null && hv !== null && tv > hv) errors.push("T må være ≤ H");

  const hasValues = lv !== null && tv !== null && hv !== null && errors.length === 0;
  const E = hasValues ? (lv! + 4 * tv! + hv!) / 6 : null;
  const risk = E !== null && tv !== null ? E - tv : null;
  const sigma = hasValues && hv !== null && lv !== null ? (hv! - lv!) / 6 : null;
  const variance = sigma !== null ? sigma * sigma : null;

  const chartData = useMemo(() => {
    if (!hasValues || lv === null || tv === null || hv === null || hv <= lv) return [];
    return generatePERTData(lv, tv, hv);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lv, tv, hv]);

  return (
    <div className="card">
      <p style={{ fontSize: "0.875rem", color: "var(--color-on-surface-variant)", marginBottom: "1.25rem" }}>
        Beregner forventningsverdi <strong>E = (L + 4T + H) / 6</strong> i sanntid.
      </p>

      {/* Inputs */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: "1rem", marginBottom: "1rem" }}>
        {[
          { label: "Lavt (L) · P10", value: L, set: setL, hint: "Beste tilfelle" },
          { label: "Typisk (T)", value: T, set: setT, hint: "Mest sannsynlig" },
          { label: "Høyt (H) · P90", value: H, set: setH, hint: "Verste tilfelle" },
        ].map(({ label, value, set, hint }) => (
          <div key={label}>
            <label className="section-label" style={{ display: "block", marginBottom: "0.25rem" }}>{label}</label>
            <div style={{ position: "relative" }}>
              <input
                type="number"
                value={value}
                onChange={(e) => set(e.target.value)}
                placeholder="0"
                min="0"
                max={MAX_VAL}
                className="input-field"
                style={{ paddingRight: "2.5rem" }}
              />
              <span style={{ position: "absolute", right: "0.75rem", top: "50%", transform: "translateY(-50%)", color: "var(--color-outline)", fontSize: "0.875rem" }}>kr</span>
            </div>
            <p style={{ fontSize: "0.7rem", color: "var(--color-outline)", marginTop: "0.2rem" }}>{hint}</p>
          </div>
        ))}
      </div>

      {/* Validation errors */}
      {errors.length > 0 && (
        <div style={{ marginBottom: "1rem", padding: "0.75rem", backgroundColor: "var(--color-error-container)", borderRadius: "0.75rem" }}>
          {errors.map((e) => (
            <p key={e} style={{ fontSize: "0.75rem", color: "var(--color-error)", margin: 0 }}>⚠ {e}</p>
          ))}
        </div>
      )}

      {/* PERT distribution graph */}
      {chartData.length > 0 && lv !== null && tv !== null && hv !== null && E !== null && (
        <div style={{ marginBottom: "1.25rem", backgroundColor: "var(--color-surface-low)", borderRadius: "0.75rem", padding: "1rem" }}>
          <p className="section-label" style={{ marginBottom: "0.75rem" }}>Høyreskjev sannsynlighetsfordeling (PERT/Beta)</p>
          <div style={{ width: "100%", height: 180 }}>
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={chartData} margin={{ top: 24, right: 16, bottom: 4, left: 0 }}>
                <defs>
                  <linearGradient id="pertGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#005147" stopOpacity={0.25} />
                    <stop offset="95%" stopColor="#005147" stopOpacity={0.03} />
                  </linearGradient>
                </defs>
                <XAxis
                  dataKey="x"
                  type="number"
                  domain={[lv, hv]}
                  tickFormatter={fmtShort}
                  tick={{ fontSize: 10, fill: "#6d7a77", fontFamily: "Manrope, sans-serif" }}
                  tickLine={false}
                  axisLine={false}
                />
                <YAxis hide />
                <Tooltip
                  formatter={(val) => [typeof val === "number" ? val.toFixed(8) : String(val), "Tetthet"]}
                  labelFormatter={(x) => `${fmt(Number(x))} kr`}
                  contentStyle={{ fontSize: "0.75rem", fontFamily: "Manrope, sans-serif", backgroundColor: "var(--color-surface-lowest)", border: "none", borderRadius: "0.5rem", boxShadow: "0 4px 12px rgba(23,28,31,0.08)" }}
                />
                {/* P10 = L */}
                <ReferenceLine
                  x={lv}
                  stroke="#6d7a77"
                  strokeDasharray="4 3"
                  label={{ value: "P10 (L)", position: "top", ...LABEL_STYLE, fill: "#6d7a77" }}
                />
                {/* Typisk mode */}
                <ReferenceLine
                  x={tv}
                  stroke="#3f6560"
                  strokeWidth={1.5}
                  label={{ value: "T", position: "top", ...LABEL_STYLE, fill: "#3f6560" }}
                />
                {/* Forventningsverdi E */}
                <ReferenceLine
                  x={Math.round(E)}
                  stroke="#005147"
                  strokeWidth={2}
                  label={{ value: "E", position: "top", ...LABEL_STYLE, fill: "#005147" }}
                />
                {/* P90 = H */}
                <ReferenceLine
                  x={hv}
                  stroke="#924628"
                  strokeDasharray="4 3"
                  label={{ value: "P90 (H)", position: "top", ...LABEL_STYLE, fill: "#924628" }}
                />
                <Area
                  type="monotone"
                  dataKey="y"
                  stroke="#005147"
                  strokeWidth={2}
                  fill="url(#pertGrad)"
                  dot={false}
                  activeDot={{ r: 4, fill: "#005147" }}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}

      {/* Results — 4 KPI-bokser */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(2, 1fr)", gap: "1rem" }}>
        <div style={{ backgroundColor: "var(--color-surface-low)", borderRadius: "0.75rem", padding: "1rem" }}>
          <p className="section-label" style={{ marginBottom: "0.25rem" }}>Forventningsverdi (E)</p>
          <p style={{ fontSize: "1.5rem", fontWeight: 800, color: "var(--color-primary)", fontVariantNumeric: "tabular-nums" }}>
            {E !== null ? `${fmt(E)} kr` : "—"}
          </p>
          <p style={{ fontSize: "0.7rem", color: "var(--color-outline)", marginTop: "0.25rem" }}>Statistisk korrekt budsjett</p>
        </div>
        <div style={{ backgroundColor: "var(--color-surface-low)", borderRadius: "0.75rem", padding: "1rem" }}>
          <p className="section-label" style={{ marginBottom: "0.25rem" }}>Risikoavsetning (E − T)</p>
          <p style={{ fontSize: "1.5rem", fontWeight: 800, color: risk !== null && risk > 0 ? "var(--color-tertiary)" : "var(--color-outline)", fontVariantNumeric: "tabular-nums" }}>
            {risk !== null ? `${fmt(risk)} kr` : "—"}
          </p>
          <p style={{ fontSize: "0.7rem", color: "var(--color-outline)", marginTop: "0.25rem" }}>Buffer over typisk anslag</p>
        </div>
        <div style={{ backgroundColor: "var(--color-surface-low)", borderRadius: "0.75rem", padding: "1rem" }}>
          <p className="section-label" style={{ marginBottom: "0.25rem" }}>Standardavvik (σ)</p>
          <p style={{ fontSize: "1.5rem", fontWeight: 800, color: "var(--color-on-surface-variant)", fontVariantNumeric: "tabular-nums" }}>
            {sigma !== null ? `${fmt(sigma)} kr` : "—"}
          </p>
          <p style={{ fontSize: "0.7rem", color: "var(--color-outline)", marginTop: "0.25rem" }}>σ = (H − L) / 6</p>
        </div>
        <div style={{ backgroundColor: "var(--color-surface-low)", borderRadius: "0.75rem", padding: "1rem" }}>
          <p className="section-label" style={{ marginBottom: "0.25rem" }}>Varians (σ²)</p>
          <p style={{ fontSize: "1.5rem", fontWeight: 800, color: "var(--color-on-surface-variant)", fontVariantNumeric: "tabular-nums" }}>
            {variance !== null ? `${fmt(variance)} kr²` : "—"}
          </p>
          <p style={{ fontSize: "0.7rem", color: "var(--color-outline)", marginTop: "0.25rem" }}>Mål på total usikkerhet</p>
        </div>
      </div>

      {hasValues && E !== null && tv !== null && sigma !== null && (
        <div style={{ marginTop: "1rem", padding: "0.875rem 1rem", backgroundColor: "var(--color-secondary-container)", borderRadius: "0.75rem" }}>
          <p style={{ fontSize: "0.75rem", color: "var(--color-on-secondary-container)", lineHeight: 1.6 }}>
            <strong>Usikkerhetsanalyse:</strong> Med σ = {fmt(sigma)} kr betyr det at 68 % av utfall forventes i intervallet{" "}
            <strong>{fmt(E - sigma)} – {fmt(E + sigma)} kr</strong> (E ± σ). Høy σ indikerer stor usikkerhet — prosjektet bør vurdere økt risikoavsetning.
          </p>
        </div>
      )}

      {hasValues && E !== null && lv !== null && tv !== null && hv !== null && sigma !== null && variance !== null && (
        <VisBeregning
          label="Vis trinnvis beregning"
          steps={[
            <div key="1">
              <p><strong>Formel (PERT/Beta)</strong></p>
              <div style={{ margin: "0.5rem 0" }}>
                <BlockMath math="E = \frac{L + 4T + H}{6}" />
              </div>
              <p style={{ fontSize: "0.75rem", color: "var(--color-outline)" }}>Vekter T med faktor 4 — typisk anslag er mest sannsynlig.</p>
            </div>,
            <div key="2">
              <p><strong>Sett inn verdiene</strong></p>
              <div style={{ margin: "0.5rem 0" }}>
                <BlockMath math={`E = \\frac{${fmt(lv)} + 4 \\times ${fmt(tv)} + ${fmt(hv)}}{6}`} />
              </div>
            </div>,
            <div key="3">
              <p><strong>Beregn telleren</strong></p>
              <div style={{ margin: "0.5rem 0" }}>
                <BlockMath math={`4T = 4 \\times ${fmt(tv)} = ${fmt(4 * tv)} \\text{ kr}`} />
                <BlockMath math={`\\text{Teller} = ${fmt(lv)} + ${fmt(4 * tv)} + ${fmt(hv)} = ${fmt(lv + 4 * tv + hv)} \\text{ kr}`} />
              </div>
            </div>,
            <div key="4">
              <p><strong>Del på 6 → forventningsverdi E</strong></p>
              <div style={{ margin: "0.5rem 0" }}>
                <BlockMath math={`E = \\frac{${fmt(lv + 4 * tv + hv)}}{6} = ${fmt(E!)} \\text{ kr}`} />
              </div>
            </div>,
            <div key="5">
              <p><strong>Risikoavsetning</strong></p>
              <div style={{ margin: "0.5rem 0" }}>
                <BlockMath math={`E - T = ${fmt(E!)} - ${fmt(tv)} = ${fmt(risk!)} \\text{ kr}`} />
              </div>
              <p style={{ fontSize: "0.75rem", color: "var(--color-outline)" }}>Nødvendig buffer over typisk anslag pga. høyreskjev fordeling.</p>
            </div>,
            <div key="6">
              <p><strong>Standardavvik</strong></p>
              <div style={{ margin: "0.5rem 0" }}>
                <BlockMath math={`\\sigma = \\frac{H - L}{6} = \\frac{${fmt(hv)} - ${fmt(lv)}}{6} = ${fmt(sigma!)} \\text{ kr}`} />
              </div>
            </div>,
            <div key="7">
              <p><strong>Varians og konfidensintervall</strong></p>
              <div style={{ margin: "0.5rem 0" }}>
                <BlockMath math={`\\sigma^2 = ${fmt(sigma!)}^2 = ${fmt(variance!)} \\text{ kr}^2`} />
                <BlockMath math={`E \\pm \\sigma = [${fmt(E! - sigma!)},\\ ${fmt(E! + sigma!)}] \\text{ kr}`} />
              </div>
              <p style={{ padding: "0.5rem 0.75rem", backgroundColor: "var(--color-secondary-container)", borderRadius: "0.5rem", fontSize: "0.75rem", color: "var(--color-on-secondary-container)" }}>
                68 % av alle mulige utfall forventes å lande i dette intervallet.
              </p>
            </div>,
          ]}
        />
      )}
    </div>
  );
}
