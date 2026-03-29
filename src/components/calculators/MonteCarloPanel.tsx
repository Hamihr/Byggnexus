"use client";
import { useState, useCallback } from "react";
import {
  BarChart, Bar, AreaChart, Area,
  XAxis, YAxis, Tooltip, ReferenceLine,
  CartesianGrid, ResponsiveContainer, Cell,
} from "recharts";
import { BlockMath, InlineMath } from "react-katex";

const TEAL        = "#005147";
const TEAL_LIGHT  = "#4e8f87";
const SIENNA      = "#723521";

// ── Hjelpefunksjoner ──────────────────────────────────────────────────────────
function parseP(s: string): number {
  const n = parseFloat(s.replace(",", "."));
  return isFinite(n) ? Math.max(0, Math.min(1, n)) : 0;
}
function parseUnc(s: string): number {
  const n = parseFloat(s);
  return isFinite(n) ? Math.max(0, Math.min(100, n)) : 15;
}
function fmtE(v: number): string {
  if (v === 0) return "0";
  if (v < 0.0001) return v.toExponential(3);
  return v.toPrecision(4);
}

// ── Typer ─────────────────────────────────────────────────────────────────────
interface BarriereInput { id: string; name: string; p: string; unc: string; }

interface HistoBin {
  label: string;
  count: number;
  isCI: boolean;   // bin mid is within [P5, P95]
  binMid: number;
}

interface MCResult {
  analytisk: number;
  mu: number;
  sigma: number;
  p5: number;
  p95: number;
  n: number;
  histogramData: HistoBin[];
  cdfData: { x: number; cdf: number }[];
  tornadoData: { name: string; range: number }[];
}

// ── Inline Web Worker ─────────────────────────────────────────────────────────
const WORKER_CODE = `
self.onmessage = function(e) {
  var barrierer = e.data.barrierer;
  var iterations = e.data.iterations;
  var buf = new Float64Array(iterations);
  for (var i = 0; i < iterations; i++) {
    var p = 1.0;
    for (var j = 0; j < barrierer.length; j++) {
      var b = barrierer[j];
      var delta = b.p * (b.unc / 100);
      var rand = Math.random() * 2 - 1;
      var pSample = b.p + rand * delta;
      if (pSample < 0) pSample = 0;
      if (pSample > 1) pSample = 1;
      p = p * (1 - pSample);
    }
    buf[i] = p;
  }
  self.postMessage(buf.buffer, [buf.buffer]);
};
`;

function runWorker(
  barrierer: { p: number; unc: number }[],
  iterations: number,
): Promise<Float64Array> {
  return new Promise((resolve, reject) => {
    const blob = new Blob([WORKER_CODE], { type: "application/javascript" });
    const url  = URL.createObjectURL(blob);
    const w    = new Worker(url);
    w.onmessage = (e: MessageEvent<ArrayBuffer>) => {
      URL.revokeObjectURL(url);
      w.terminate();
      resolve(new Float64Array(e.data));
    };
    w.onerror = (err) => { URL.revokeObjectURL(url); w.terminate(); reject(err); };
    w.postMessage({ barrierer, iterations });
  });
}

// ── Statistiske hjelpefunksjoner ──────────────────────────────────────────────
function percentile(sorted: number[], frac: number): number {
  const idx = Math.min(sorted.length - 1, Math.floor(sorted.length * frac));
  return sorted[idx];
}

function computeHistogram(
  arr: Float64Array, p5: number, p95: number, nBins = 40,
): HistoBin[] {
  const vals = Array.from(arr);
  const min  = Math.min(...vals);
  const max  = Math.max(...vals);
  if (min === max) return [{ label: min.toExponential(2), count: arr.length, isCI: true, binMid: min }];

  const binW = (max - min) / nBins;
  const counts = new Array<number>(nBins).fill(0);
  for (const v of vals) {
    const i = Math.min(nBins - 1, Math.floor((v - min) / binW));
    counts[i]++;
  }
  return counts.map((count, i) => {
    const mid = min + (i + 0.5) * binW;
    return { label: mid.toExponential(2), count, isCI: mid >= p5 && mid <= p95, binMid: mid };
  });
}

function computeCDF(arr: Float64Array, nPoints = 300): { x: number; cdf: number }[] {
  const sorted = Array.from(arr).sort((a, b) => a - b);
  const N = sorted.length;
  return Array.from({ length: nPoints + 1 }, (_, i) => ({
    x:   sorted[Math.floor((i / nPoints) * (N - 1))],
    cdf: i / nPoints,
  }));
}

function computeTornado(
  barrierer: { p: number; unc: number; name: string }[],
): { name: string; range: number }[] {
  return barrierer
    .map((b, i) => {
      const delta = b.p * (b.unc / 100);
      const pMin  = Math.max(0, b.p - delta);
      const pMax  = Math.min(1, b.p + delta);
      // Product of all barriers except i at nominal
      const otherProd = barrierer
        .filter((_, j) => j !== i)
        .reduce((acc, bj) => acc * (1 - bj.p), 1);
      const pWorstAtPMin = otherProd * (1 - pMin); // barrier weakest → P_worst highest
      const pWorstAtPMax = otherProd * (1 - pMax); // barrier strongest → P_worst lowest
      return { name: b.name, range: pWorstAtPMin - pWorstAtPMax };
    })
    .sort((a, b) => b.range - a.range);
}

// ── Iterasjonsvalg ────────────────────────────────────────────────────────────
const ITER_OPTIONS = [
  { value: 1_000,   label: "1 000  — Rask" },
  { value: 10_000,  label: "10 000  — Standard" },
  { value: 100_000, label: "100 000  — Høy presisjon" },
  { value: 200_000, label: "200 000  — Maksimal" },
];

// ── Hoveddkomponent ───────────────────────────────────────────────────────────
export default function MonteCarloPanel({ barrierer }: { barrierer: BarriereInput[] }) {
  const [iterasjoner, setIterasjoner] = useState(10_000);
  const [isLoading,   setIsLoading]   = useState(false);
  const [result,      setResult]      = useState<MCResult | null>(null);
  const [error,       setError]       = useState<string | null>(null);

  const kjørSimulering = useCallback(async () => {
    setIsLoading(true);
    setError(null);

    try {
      const bProbs = barrierer.map((b) => ({
        p:    parseP(b.p),
        unc:  parseUnc(b.unc),
        name: b.name,
      }));

      // Analytisk P_worst = ∏(1 − p_i)
      const analytisk = bProbs.reduce((acc, b) => acc * (1 - b.p), 1);

      // Kjør simulering i Web Worker
      const samples = await runWorker(
        bProbs.map((b) => ({ p: b.p, unc: b.unc })),
        iterasjoner,
      );

      const sorted = Array.from(samples).sort((a, b) => a - b);
      const N      = sorted.length;
      const mu     = sorted.reduce((s, v) => s + v, 0) / N;
      const sigma  = Math.sqrt(sorted.reduce((s, v) => s + (v - mu) ** 2, 0) / N);
      const p5     = percentile(sorted, 0.05);
      const p95    = percentile(sorted, 0.95);

      setResult({
        analytisk,
        mu,
        sigma,
        p5,
        p95,
        n: iterasjoner,
        histogramData: computeHistogram(samples, p5, p95),
        cdfData:       computeCDF(samples),
        tornadoData:   computeTornado(bProbs),
      });
    } catch {
      setError("Simuleringen feilet. Sjekk at nettleseren støtter Web Workers.");
    } finally {
      setIsLoading(false);
    }
  }, [barrierer, iterasjoner]);

  return (
    <div>
      {/* ── Kontroller ── */}
      <div style={{ display: "flex", flexWrap: "wrap", gap: "0.875rem", alignItems: "flex-end", marginBottom: "1.25rem" }}>
        <div>
          <label className="section-label" style={{ display: "block", marginBottom: "0.25rem" }}>
            Antall iterasjoner
          </label>
          <select
            value={iterasjoner}
            onChange={(e) => setIterasjoner(Number(e.target.value))}
            className="input-field" style={{ fontSize: "0.8125rem" }}
          >
            {ITER_OPTIONS.map((o) => (
              <option key={o.value} value={o.value}>{o.label}</option>
            ))}
          </select>
        </div>
        <button
          onClick={kjørSimulering}
          disabled={isLoading}
          style={{
            display: "inline-flex", alignItems: "center", gap: "0.5rem",
            padding: "0.5rem 1.25rem", borderRadius: "0.75rem", border: "none",
            backgroundColor: TEAL, color: "white", fontFamily: "Manrope, sans-serif",
            fontSize: "0.875rem", fontWeight: 700,
            cursor: isLoading ? "not-allowed" : "pointer",
            opacity: isLoading ? 0.75 : 1, transition: "opacity 200ms",
          }}
        >
          <span
            className="material-symbols-outlined"
            style={{ fontSize: "1rem", ...(isLoading ? { animation: "mc-spin 1s linear infinite" } : {}) }}
          >
            {isLoading ? "refresh" : "play_arrow"}
          </span>
          {isLoading ? `Kjører ${iterasjoner.toLocaleString("no-NO")} iterasjoner…` : "Kjør simulering"}
        </button>
      </div>

      {/* ── Formel ── */}
      <div style={{ padding: "0.625rem 1rem", backgroundColor: "var(--color-surface-low)", borderRadius: "0.75rem", marginBottom: "1.25rem", textAlign: "center" }}>
        <BlockMath math={String.raw`P_{\text{worst},\,i} = \prod_{j=1}^{n}\bigl(1 - \tilde{P}_{j,i}\bigr),\quad \tilde{P}_{j,i} \sim \mathcal{U}(p_j - \delta_j,\; p_j + \delta_j)`} />
        <p style={{ fontSize: "0.7rem", color: "var(--color-outline)", marginTop: "0.25rem" }}>
          δ_j = p_j × (±% / 100) &nbsp;·&nbsp; Alle barrierer samplet uavhengig per iterasjon
        </p>
      </div>

      {error && (
        <p style={{ color: SIENNA, fontSize: "0.8125rem", marginBottom: "1rem" }}>{error}</p>
      )}

      {/* ── Tom tilstand ── */}
      {!result && !isLoading && (
        <div style={{ textAlign: "center", padding: "3rem 1rem", color: "var(--color-outline)" }}>
          <span className="material-symbols-outlined" style={{ fontSize: "3rem", color: "#a8c4be", display: "block", marginBottom: "0.75rem" }}>
            casino
          </span>
          <p style={{ fontSize: "0.875rem", fontWeight: 600 }}>Ingen simulering kjørt ennå</p>
          <p style={{ fontSize: "0.75rem", marginTop: "0.25rem" }}>Velg iterasjoner og trykk «Kjør simulering»</p>
        </div>
      )}

      {/* ── Loading ── */}
      {isLoading && (
        <div style={{ textAlign: "center", padding: "3rem 1rem", color: "var(--color-outline)" }}>
          <span
            className="material-symbols-outlined"
            style={{ fontSize: "3rem", color: TEAL, display: "block", marginBottom: "0.75rem", animation: "mc-spin 1.2s linear infinite" }}
          >
            refresh
          </span>
          <p style={{ fontSize: "0.875rem" }}>
            Kjører Monte Carlo med{" "}
            <strong>{iterasjoner.toLocaleString("no-NO")}</strong> iterasjoner…
          </p>
          <p style={{ fontSize: "0.75rem", marginTop: "0.25rem", color: "var(--color-outline)" }}>
            Web Worker aktiv — UI forblir responsivt
          </p>
        </div>
      )}

      {/* ── Resultat-dashboard ── */}
      {result && !isLoading && <MCDashboard result={result} />}

      <style>{`@keyframes mc-spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }`}</style>
    </div>
  );
}

// ── Dashboard ─────────────────────────────────────────────────────────────────
function MCDashboard({ result }: { result: MCResult }) {
  const { analytisk, mu, sigma, p5, p95, n, histogramData, cdfData, tornadoData } = result;
  const avvikPct = analytisk > 0 ? Math.abs((mu - analytisk) / analytisk * 100) : 0;
  const konvergert = avvikPct < 5;

  // Finn P5- og P95-bin-labels for ReferenceLine
  const firstCIIdx = histogramData.findIndex((d) => d.isCI);
  const lastCIIdx  = [...histogramData].map((d) => d.isCI).lastIndexOf(true);
  const p5Label    = histogramData[firstCIIdx]?.label ?? "";
  const p95Label   = histogramData[lastCIIdx]?.label  ?? "";

  return (
    <div>
      {/* ── 1. Statistisk oppsummering ── */}
      <div style={{ marginBottom: "1.75rem" }}>
        <p className="section-label" style={{ marginBottom: "0.5rem" }}>Statistisk oppsummering</p>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 9rem), 1fr))", gap: "0.625rem", marginBottom: "0.5rem" }}>
          {([
            { label: "Analytisk P", value: fmtE(analytisk), color: TEAL,       sub: "P_{\\text{an}}" },
            { label: "Gjennomsnitt",  value: fmtE(mu),        color: TEAL_LIGHT, sub: "\\mu" },
            { label: "Std.avvik",     value: fmtE(sigma),     color: "#6d7a77",  sub: "\\sigma" },
            { label: "P₅  (Low)",     value: fmtE(p5),        color: "#1b5e20",  sub: "P_5" },
            { label: "P₉₅ (High)",    value: fmtE(p95),       color: SIENNA,     sub: "P_{95}" },
            { label: "Iterasjoner",   value: n.toLocaleString("no-NO"), color: "#6d7a77", sub: "n" },
          ] as const).map((stat) => (
            <div key={stat.label} style={{
              padding: "0.75rem 0.875rem",
              backgroundColor: "var(--color-surface-low)",
              borderRadius: "0.75rem",
              borderLeft: `3px solid ${stat.color}`,
            }}>
              <p style={{ fontSize: "0.625rem", fontWeight: 700, letterSpacing: "0.06em", color: "var(--color-outline)", textTransform: "uppercase", marginBottom: "0.25rem" }}>
                {stat.label}
              </p>
              <p style={{ fontSize: "0.9375rem", fontWeight: 800, color: stat.color, fontVariantNumeric: "tabular-nums" }}>
                {stat.value}
              </p>
            </div>
          ))}
        </div>
        <p style={{ fontSize: "0.7rem", color: konvergert ? "#1b5e20" : SIENNA, fontWeight: 600 }}>
          {konvergert ? "✓" : "⚠"} Avvik analytisk–MC: {avvikPct.toFixed(2)} % —{" "}
          {konvergert ? "simulering har konvergert" : "øk iterasjoner for bedre presisjon"}
        </p>
      </div>

      {/* ── 2. Histogram med P₅/P₉₅ ── */}
      <div style={{ marginBottom: "1.75rem" }}>
        <p className="section-label" style={{ marginBottom: "0.25rem" }}>
          Fordeling av P_worst — Histogram
        </p>
        <p style={{ fontSize: "0.75rem", color: "var(--color-outline)", marginBottom: "0.625rem", lineHeight: 1.5 }}>
          Teal = konfidensintervall [P₅, P₉₅] &nbsp;·&nbsp;
          P₅ = {fmtE(p5)} &nbsp;·&nbsp; P₉₅ = {fmtE(p95)}
        </p>
        <ResponsiveContainer width="100%" height={220}>
          <BarChart data={histogramData} margin={{ top: 16, right: 16, bottom: 28, left: 8 }} barCategoryGap={1}>
            <CartesianGrid strokeDasharray="3 3" stroke="rgba(188,201,198,0.18)" vertical={false} />
            <XAxis
              dataKey="label"
              tick={{ fontSize: 8, fill: "#6d7a77" }}
              interval={Math.floor(histogramData.length / 6)}
              label={{ value: "P_worst", position: "insideBottom", offset: -14, fontSize: 10, fill: "#6d7a77" }}
            />
            <YAxis tick={{ fontSize: 8, fill: "#6d7a77" }} />
            <Tooltip
              formatter={(v: unknown) => [typeof v === "number" ? v.toLocaleString("no-NO") : String(v), "Antall"]}
              contentStyle={{ fontSize: "0.75rem", borderRadius: "0.5rem", border: `1px solid ${TEAL}33` }}
            />
            <Bar dataKey="count" radius={[2, 2, 0, 0]}>
              {histogramData.map((entry, i) => (
                <Cell
                  key={i}
                  fill={entry.isCI ? TEAL_LIGHT : TEAL}
                  fillOpacity={entry.isCI ? 0.9 : 0.4}
                />
              ))}
            </Bar>
            {p5Label && (
              <ReferenceLine
                x={p5Label}
                stroke={SIENNA}
                strokeDasharray="5 3"
                strokeWidth={2}
                label={{ value: "P₅", position: "top", fontSize: 9, fill: SIENNA, fontWeight: 700 }}
              />
            )}
            {p95Label && (
              <ReferenceLine
                x={p95Label}
                stroke={SIENNA}
                strokeDasharray="5 3"
                strokeWidth={2}
                label={{ value: "P₉₅", position: "top", fontSize: 9, fill: SIENNA, fontWeight: 700 }}
              />
            )}
          </BarChart>
        </ResponsiveContainer>
      </div>

      {/* ── 3. CDF-kurve ── */}
      <div style={{ marginBottom: "1.75rem" }}>
        <p className="section-label" style={{ marginBottom: "0.25rem" }}>
          Kumulativ fordelingsfunksjon (CDF)
        </p>
        <p style={{ fontSize: "0.75rem", color: "var(--color-outline)", marginBottom: "0.625rem", lineHeight: 1.5 }}>
          Les av: «Hva er sannsynligheten for at risikoen er <em>lavere</em> enn X?»
        </p>
        <ResponsiveContainer width="100%" height={220}>
          <AreaChart data={cdfData} margin={{ top: 8, right: 16, bottom: 28, left: 8 }}>
            <defs>
              <linearGradient id="mc-cdf-grad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%"  stopColor={TEAL} stopOpacity={0.28} />
                <stop offset="95%" stopColor={TEAL} stopOpacity={0.02} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" stroke="rgba(188,201,198,0.18)" />
            <XAxis
              dataKey="x"
              type="number"
              tickFormatter={(v: number) => v.toExponential(1)}
              tick={{ fontSize: 8, fill: "#6d7a77" }}
              domain={["dataMin", "dataMax"]}
              label={{ value: "P_worst", position: "insideBottom", offset: -14, fontSize: 10, fill: "#6d7a77" }}
            />
            <YAxis
              tickFormatter={(v: number) => `${(v * 100).toFixed(0)} %`}
              tick={{ fontSize: 8, fill: "#6d7a77" }}
              domain={[0, 1]}
            />
            <Tooltip
              formatter={(v: unknown) => [typeof v === "number" ? `${(v * 100).toFixed(1)} %` : String(v), "CDF"]}
              labelFormatter={(l: unknown) => `P = ${Number(l).toExponential(3)}`}
              contentStyle={{ fontSize: "0.75rem", borderRadius: "0.5rem", border: `1px solid ${TEAL}33` }}
            />
            <Area
              type="monotone"
              dataKey="cdf"
              stroke={TEAL}
              strokeWidth={2}
              fill="url(#mc-cdf-grad)"
              dot={false}
              isAnimationActive={false}
            />
            <ReferenceLine x={p5} stroke={SIENNA} strokeDasharray="5 3" strokeWidth={1.5} label={{ value: "P₅", position: "top", fontSize: 9, fill: SIENNA }} />
            <ReferenceLine x={p95} stroke={SIENNA} strokeDasharray="5 3" strokeWidth={1.5} label={{ value: "P₉₅", position: "top", fontSize: 9, fill: SIENNA }} />
          </AreaChart>
        </ResponsiveContainer>
      </div>

      {/* ── 4. Analytisk vs MC ── */}
      <div style={{ marginBottom: "1.75rem" }}>
        <p className="section-label" style={{ marginBottom: "0.25rem" }}>
          Analytisk vs. Monte Carlo — Verifisering
        </p>
        <p style={{ fontSize: "0.75rem", color: "var(--color-outline)", marginBottom: "0.625rem", lineHeight: 1.5 }}>
          Hvis <InlineMath math="\mu_{\text{MC}} \approx P_{\text{an}}" /> er simuleringen konvergert.
          Avvik skyldes stokastisk usikkerhet i barriere-P-verdiene.
        </p>
        <ResponsiveContainer width="100%" height={180}>
          <BarChart
            data={[
              { name: "P_analytisk", value: analytisk },
              { name: "μ_MC",        value: mu },
              { name: "P₅",          value: p5 },
              { name: "P₉₅",         value: p95 },
            ]}
            margin={{ top: 8, right: 16, bottom: 8, left: 8 }}
          >
            <CartesianGrid strokeDasharray="3 3" stroke="rgba(188,201,198,0.18)" vertical={false} />
            <XAxis dataKey="name" tick={{ fontSize: 10, fill: "#6d7a77" }} />
            <YAxis tickFormatter={(v: number) => v.toExponential(1)} tick={{ fontSize: 8, fill: "#6d7a77" }} />
            <Tooltip
              formatter={(v: unknown) => [typeof v === "number" ? v.toExponential(4) : String(v), "P"]}
              contentStyle={{ fontSize: "0.75rem", borderRadius: "0.5rem", border: `1px solid ${TEAL}33` }}
            />
            <Bar dataKey="value" radius={[4, 4, 0, 0]}>
              {[TEAL, TEAL_LIGHT, "#1b5e20", SIENNA].map((color, i) => (
                <Cell key={i} fill={color} />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>

      {/* ── 5. Tornado-diagram ── */}
      <div style={{ marginBottom: "1rem" }}>
        <p className="section-label" style={{ marginBottom: "0.25rem" }}>
          Tornado-diagram — Sensitivitetsanalyse
        </p>
        <p style={{ fontSize: "0.75rem", color: "var(--color-outline)", marginBottom: "0.625rem", lineHeight: 1.5 }}>
          Rangert etter innflytelse på P_worst. Bredere stolpe = barrieren er mer kritisk.
        </p>
        <ResponsiveContainer width="100%" height={Math.max(180, tornadoData.length * 46)}>
          <BarChart
            layout="vertical"
            data={tornadoData}
            margin={{ top: 8, right: 40, bottom: 8, left: 16 }}
          >
            <CartesianGrid strokeDasharray="3 3" stroke="rgba(188,201,198,0.18)" horizontal={false} />
            <XAxis
              type="number"
              tickFormatter={(v: number) => v.toExponential(1)}
              tick={{ fontSize: 8, fill: "#6d7a77" }}
              label={{ value: "ΔP_worst", position: "insideBottom", offset: -8, fontSize: 10, fill: "#6d7a77" }}
            />
            <YAxis
              type="category"
              dataKey="name"
              tick={{ fontSize: 10, fill: "#6d7a77" }}
              width={150}
            />
            <Tooltip
              formatter={(v: unknown) => [typeof v === "number" ? v.toExponential(4) : String(v), "Innflytelse ΔP"]}
              contentStyle={{ fontSize: "0.75rem", borderRadius: "0.5rem", border: `1px solid ${TEAL}33` }}
            />
            <Bar dataKey="range" radius={[0, 4, 4, 0]}>
              {tornadoData.map((_, i) => (
                <Cell
                  key={i}
                  fill={i === 0 ? SIENNA : TEAL}
                  fillOpacity={Math.max(0.4, 1 - i * 0.12)}
                />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
        {tornadoData[0] && (
          <p style={{ fontSize: "0.7rem", color: SIENNA, marginTop: "0.375rem", fontWeight: 700 }}>
            Dimensjonerende barriere: {tornadoData[0].name} — størst påvirkning på P_worst
          </p>
        )}
      </div>

      {/* Signatur */}
      <p style={{ fontSize: "0.65rem", color: "var(--color-outline)", marginTop: "0.875rem", borderTop: "1px solid rgba(188,201,198,0.15)", paddingTop: "0.5rem" }}>
        Monte Carlo · Uniform distribusjon · NS 5814:2021 · Analysemodell utviklet av Hamim Ihrari, Fagskolen i Oslo · Bygg og anlegg
      </p>
    </div>
  );
}
