"use client";
import { useState, useMemo, useEffect, useCallback, useRef } from "react";
import { BlockMath } from "react-katex";
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  ReferenceLine,
  ResponsiveContainer,
  BarChart,
  Bar,
  Cell,
  LabelList,
} from "recharts";
import EngineeringLayout, {
  GuideSection,
  GuideFormula,
  GuideExampleButton,
} from "@/components/layout/EngineeringLayout";

// ── Types ─────────────────────────────────────────────────────────────────────
interface Post {
  id: string;
  beskrivelse: string;
  a: string;
  m: string;
  b: string;
}

// ── Default posts ─────────────────────────────────────────────────────────────
const DEFAULT_POSTS: Post[] = [
  { id: "1", beskrivelse: "Betongarbeider", a: "280000", m: "340000", b: "480000" },
  { id: "2", beskrivelse: "Stålkonstruksjon", a: "150000", m: "180000", b: "260000" },
  { id: "3", beskrivelse: "Grunnarbeid", a: "200000", m: "260000", b: "420000" },
];

// ── Helpers ───────────────────────────────────────────────────────────────────
function safeNum(s: string): number | null {
  const n = parseFloat(s.replace(",", ".").replace(/\s/g, ""));
  return isFinite(n) && n >= 0 ? n : null;
}

function fmtKr(n: number): string {
  return n.toLocaleString("nb-NO", { maximumFractionDigits: 0 });
}


function normalPDF(x: number, mu: number, sigma: number): number {
  if (sigma <= 0) return 0;
  const z = (x - mu) / sigma;
  return Math.exp(-0.5 * z * z) / (sigma * Math.sqrt(2 * Math.PI));
}

function uid(): string {
  return Math.random().toString(36).slice(2, 9);
}

// ── Input field style ─────────────────────────────────────────────────────────
const inputStyle: React.CSSProperties = {
  width: "100%",
  padding: "0.375rem 0.5rem",
  border: "1.5px solid rgba(0,81,71,0.2)",
  borderRadius: "0.4rem",
  fontSize: "0.8125rem",
  fontFamily: "Manrope, sans-serif",
  color: "#1e293b",
  backgroundColor: "#fdfcfb",
  outline: "none",
  boxSizing: "border-box",
};

const labelStyle: React.CSSProperties = {
  fontSize: "0.625rem",
  fontWeight: 700,
  letterSpacing: "0.07em",
  textTransform: "uppercase" as const,
  color: "#64748b",
  marginBottom: "0.2rem",
  display: "block",
};

// ── Sub-components ─────────────────────────────────────────────────────────────

function GaussChart({ p50, sigTot }: { p50: number; sigTot: number }) {
  const p85 = p50 + 1.04 * sigTot;

  const points = useMemo(() => {
    if (sigTot <= 0) return [];
    const lo = p50 - 3.5 * sigTot;
    const hi = p50 + 3.5 * sigTot;
    const steps = 80;
    const data = [];
    for (let i = 0; i <= steps; i++) {
      const x = lo + (i / steps) * (hi - lo);
      const y = normalPDF(x, p50, sigTot);
      data.push({ x: Math.round(x), y });
    }
    return data;
  }, [p50, sigTot]);

  if (points.length === 0) return null;

  return (
    <div style={{ width: "100%", height: 200, marginBottom: "1rem" }}>
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={points} margin={{ top: 10, right: 16, left: 0, bottom: 0 }}>
          <defs>
            <linearGradient id="gaussGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor="#005147" stopOpacity={0.25} />
              <stop offset="95%" stopColor="#005147" stopOpacity={0.03} />
            </linearGradient>
          </defs>
          <XAxis
            dataKey="x"
            tickFormatter={(v) => `${(v / 1000).toFixed(0)}k`}
            tick={{ fontSize: 10, fontFamily: "Manrope, sans-serif", fill: "#94a3b8" }}
            axisLine={false}
            tickLine={false}
          />
          <YAxis hide />
          <Tooltip
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            formatter={(val: any) => (val as number).toExponential(3)}
            labelFormatter={(label) => `kr ${fmtKr(Number(label))}`}
            contentStyle={{ fontSize: "0.75rem", fontFamily: "Manrope, sans-serif", borderRadius: "0.5rem" }}
          />
          <ReferenceLine
            x={Math.round(p50)}
            stroke="#005147"
            strokeWidth={2}
            label={{ value: "P50", position: "top", fontSize: 10, fill: "#005147", fontFamily: "Manrope, sans-serif" }}
          />
          <ReferenceLine
            x={Math.round(p85)}
            stroke="#723521"
            strokeWidth={2}
            strokeDasharray="4 3"
            label={{ value: "P85", position: "top", fontSize: 10, fill: "#723521", fontFamily: "Manrope, sans-serif" }}
          />
          <Area
            type="monotone"
            dataKey="y"
            stroke="#005147"
            strokeWidth={2}
            fill="url(#gaussGrad)"
            dot={false}
            isAnimationActive={false}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

function TornadoDiagram({ posts }: { posts: Post[] }) {
  const data = useMemo(() => {
    return posts
      .map((p) => {
        const a = safeNum(p.a);
        const b = safeNum(p.b);
        if (a === null || b === null) return null;
        const sigma = (b - a) / 6;
        return { navn: p.beskrivelse || "Post", varianse: Math.round(sigma * sigma) };
      })
      .filter((d): d is { navn: string; varianse: number } => d !== null)
      .sort((x, y) => y.varianse - x.varianse);
  }, [posts]);

  if (data.length === 0) return null;

  return (
    <div style={{ width: "100%", height: 220, marginBottom: "1rem" }}>
      <p style={{ fontSize: "0.6875rem", fontWeight: 700, letterSpacing: "0.07em", textTransform: "uppercase", color: "#64748b", marginBottom: "0.5rem" }}>
        Tornado — σ² bidrag per post
      </p>
      <ResponsiveContainer width="100%" height="90%">
        <BarChart
          layout="vertical"
          data={data}
          margin={{ top: 0, right: 40, left: 0, bottom: 0 }}
        >
          <XAxis
            type="number"
            tickFormatter={(v) => `${(v / 1_000_000).toFixed(1)}M`}
            tick={{ fontSize: 9, fontFamily: "Manrope, sans-serif", fill: "#94a3b8" }}
            axisLine={false}
            tickLine={false}
          />
          <YAxis
            type="category"
            dataKey="navn"
            width={90}
            tick={{ fontSize: 10, fontFamily: "Manrope, sans-serif", fill: "#334155" }}
            axisLine={false}
            tickLine={false}
          />
          <Tooltip
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            formatter={(val: any) => [`${fmtKr(val as number)} kr²`, "Varians σ²"]}
            contentStyle={{ fontSize: "0.75rem", fontFamily: "Manrope, sans-serif", borderRadius: "0.5rem" }}
          />
          <Bar dataKey="varianse" radius={[0, 4, 4, 0]} isAnimationActive={false}>
            {data.map((_, i) => (
              <Cell key={i} fill={i === 0 ? "#723521" : "#005147"} fillOpacity={Math.max(0.25, 0.8 - i * 0.07)} />
            ))}
            <LabelList
              dataKey="varianse"
              position="right"
              // eslint-disable-next-line @typescript-eslint/no-explicit-any
            formatter={(val: any) => `${((val as number) / 1_000_000).toFixed(1)}M`}
              style={{ fontSize: "9px", fontFamily: "Manrope, sans-serif", fill: "#64748b" }}
            />
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

function VisBeregningAccordion({ posts }: { posts: Post[] }) {
  const [open, setOpen] = useState(false);

  const validPosts = posts
    .map((p, idx) => {
      const a = safeNum(p.a);
      const m = safeNum(p.m);
      const b = safeNum(p.b);
      if (a === null || m === null || b === null) return null;
      return { p, idx, a, m, b, E: (a + 4 * m + b) / 6, sigma: (b - a) / 6 };
    })
    .filter(Boolean) as { p: Post; idx: number; a: number; m: number; b: number; E: number; sigma: number }[];

  if (validPosts.length === 0) return null;

  return (
    <div style={{ marginTop: "0.75rem", border: "1px solid rgba(0,81,71,0.15)", borderRadius: "0.625rem", overflow: "hidden" }}>
      <button
        onClick={() => setOpen((o) => !o)}
        style={{
          width: "100%", padding: "0.625rem 0.875rem", background: "rgba(0,81,71,0.04)",
          border: "none", cursor: "pointer", textAlign: "left", display: "flex",
          justifyContent: "space-between", alignItems: "center",
          fontFamily: "Manrope, sans-serif", fontSize: "0.8125rem", fontWeight: 600, color: "#005147",
        }}
      >
        Vis beregning ({validPosts.length} {validPosts.length === 1 ? "post" : "poster"})
        <span style={{ fontWeight: 400, fontSize: "1rem" }}>{open ? "▲" : "▼"}</span>
      </button>
      {open && (
        <div style={{ padding: "0.875rem 1rem", backgroundColor: "#fdfcfb", display: "flex", flexDirection: "column", gap: "1rem" }}>
          {validPosts.map(({ p, idx, a, m, b, E, sigma }) => (
            <div key={p.id} style={{ borderBottom: "1px solid rgba(0,81,71,0.08)", paddingBottom: "0.75rem" }}>
              <p style={{ fontSize: "0.8125rem", fontWeight: 600, color: "#1e293b", marginBottom: "0.4rem" }}>
                Post {idx + 1}: {p.beskrivelse || `Post ${idx + 1}`}
              </p>
              <BlockMath math={`E = \\frac{${fmtKr(a)} + 4 \\times ${fmtKr(m)} + ${fmtKr(b)}}{6} = ${fmtKr(E)} \\text{ kr}`} />
              <BlockMath math={`\\sigma = \\frac{${fmtKr(b)} - ${fmtKr(a)}}{6} = ${fmtKr(sigma)} \\text{ kr}`} />
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// ── Main component ────────────────────────────────────────────────────────────
export default function KalkyleRisiko() {
  const [posts, setPosts] = useState<Post[]>(() => {
    if (typeof window !== "undefined") {
      try {
        const saved = localStorage.getItem("kalkyle-risiko-data");
        if (saved) {
          const parsed = JSON.parse(saved);
          if (
            Array.isArray(parsed) &&
            parsed.length > 0 &&
            parsed.every(
              (p) =>
                p && typeof p === "object" &&
                typeof p.id === "string" &&
                typeof p.beskrivelse === "string" &&
                "a" in p && "m" in p && "b" in p
            )
          ) {
            return parsed as Post[];
          }
        }
      } catch { /* ignore */ }
    }
    return DEFAULT_POSTS;
  });

  // Mounted guard — prevents Recharts SSR size warnings during static generation
  const mountedRef = useRef(false);
  const [mounted, setMounted] = useState(false);
  useEffect(() => {
    if (!mountedRef.current) {
      mountedRef.current = true;
      setMounted(true);
    }
  }, []);

  // Persist to localStorage on change
  useEffect(() => {
    if (typeof window !== "undefined") {
      localStorage.setItem("kalkyle-risiko-data", JSON.stringify(posts));
    }
  }, [posts]);

  const updatePost = useCallback((id: string, field: keyof Post, value: string) => {
    setPosts((prev) =>
      prev.map((p) => (p.id === id ? { ...p, [field]: value } : p))
    );
  }, []);

  const addPost = useCallback(() => {
    setPosts((prev) => [
      ...prev,
      { id: uid(), beskrivelse: "", a: "", m: "", b: "" },
    ]);
  }, []);

  const removePost = useCallback((id: string) => {
    setPosts((prev) => prev.filter((p) => p.id !== id));
  }, []);

  function resetToDefault() {
    const fresh = DEFAULT_POSTS.map((p) => ({ ...p, id: uid() }));
    setPosts(fresh);
  }

  // ── Calculations ──────────────────────────────────────────────────────────
  const computed = useMemo(() => {
    return posts.map((p) => {
      const a = safeNum(p.a);
      const m = safeNum(p.m);
      const b = safeNum(p.b);
      if (a === null || m === null || b === null) return null;
      const E = (a + 4 * m + b) / 6;
      const sigma = (b - a) / 6;
      return { E, sigma };
    });
  }, [posts]);

  // Per-rad validering: a ≤ m ≤ b
  const pertErrors = useMemo(() => {
    return posts.map((p) => {
      const a = safeNum(p.a);
      const m = safeNum(p.m);
      const b = safeNum(p.b);
      if (a === null || m === null || b === null) return { aErr: false, mErr: false, bErr: false };
      return {
        aErr: a > m,
        mErr: a > m || m > b,
        bErr: m > b,
      };
    });
  }, [posts]);

  const { p50, sigTot, p85, risikoAvsetning } = useMemo(() => {
    const valid = computed.filter((c): c is { E: number; sigma: number } => c !== null);
    if (valid.length === 0) return { p50: 0, sigTot: 0, p85: 0, risikoAvsetning: 0 };
    const p50 = valid.reduce((s, c) => s + c.E, 0);
    const sigTot = Math.sqrt(valid.reduce((s, c) => s + c.sigma * c.sigma, 0));
    const p85 = p50 + 1.04 * sigTot;
    return { p50, sigTot, p85, risikoAvsetning: p85 - p50 };
  }, [computed]);

  // ── Guide ─────────────────────────────────────────────────────────────────
  const guide = (
    <>
      <GuideSection title="Lichtenbergs metode">
        Suksessiv kalkulasjon unngår optimisme-bias ved å eksplisitt modellere
        usikkerhet på hver post.
      </GuideSection>

      <GuideFormula>
        <BlockMath math="E[X] = \frac{a + 4m + b}{6}" />
      </GuideFormula>

      <GuideFormula>
        <BlockMath math="\sigma = \frac{b - a}{6}" />
      </GuideFormula>

      <GuideFormula>
        <BlockMath math="P_{85} = P_{50} + 1{,}04 \cdot \sigma_{tot}" />
      </GuideFormula>

      <GuideSection title="P85 som budsjettgrense">
        P85 betyr at det er 85% sannsynlighet for at prosjektet ikke overstiger
        dette beløpet.
      </GuideSection>

      <GuideExampleButton
        label="Last inn Råbygg-case"
        onClick={resetToDefault}
      />
    </>
  );

  // ── Render ────────────────────────────────────────────────────────────────
  return (
    <EngineeringLayout
      title="Kalkyle & Risikoavsetning"
      subtitle="Suksessiv kalkulasjon — Lichtenbergs metode"
      standard="NS-ISO 21508"
      category="Økonomi & Kontroll"
      categoryHref="/kalkulatorer"
      guide={guide}
    >
      {/* ── Post table ── */}
      <div style={{
        backgroundColor: "white", borderRadius: "0.875rem",
        border: "1px solid rgba(0,81,71,0.1)", overflow: "hidden",
        marginBottom: "1rem",
      }}>
        {/* Table header */}
        <div style={{
          display: "grid",
          gridTemplateColumns: "2fr 1fr 1fr 1fr 0.8fr 0.8fr 36px",
          gap: "0.5rem",
          padding: "0.625rem 0.875rem",
          backgroundColor: "rgba(0,81,71,0.04)",
          borderBottom: "1px solid rgba(0,81,71,0.1)",
        }}>
          {["Post", "Lavt (a) kr", "Sannsynlig (m) kr", "Høyt (b) kr", "E kr", "σ kr", ""].map((h, i) => (
            <span key={i} style={labelStyle}>{h}</span>
          ))}
        </div>

        {/* Rows */}
        {posts.map((post, idx) => {
          const c = computed[idx];
          const err = pertErrors[idx];
          const errStyle = (hasErr: boolean): React.CSSProperties =>
            hasErr ? { ...inputStyle, border: "1.5px solid #ef4444" } : inputStyle;
          return (
            <div
              key={post.id}
              style={{
                display: "grid",
                gridTemplateColumns: "2fr 1fr 1fr 1fr 0.8fr 0.8fr 36px",
                gap: "0.5rem",
                padding: "0.5rem 0.875rem",
                alignItems: "center",
                borderBottom: idx < posts.length - 1 ? "1px solid rgba(0,81,71,0.06)" : "none",
              }}
            >
              <input
                type="text"
                value={post.beskrivelse}
                placeholder={`Post ${idx + 1}`}
                onChange={(e) => updatePost(post.id, "beskrivelse", e.target.value)}
                style={inputStyle}
              />
              <input
                type="number"
                value={post.a}
                placeholder="0"
                onChange={(e) => updatePost(post.id, "a", e.target.value)}
                style={errStyle(err.aErr)}
                title={err.aErr ? "Lavt estimat (a) må være ≤ mest sannsynlig (m)" : undefined}
              />
              <input
                type="number"
                value={post.m}
                placeholder="0"
                onChange={(e) => updatePost(post.id, "m", e.target.value)}
                style={errStyle(err.mErr)}
                title={err.mErr ? "Mest sannsynlig (m) må ligge mellom a og b" : undefined}
              />
              <input
                type="number"
                value={post.b}
                placeholder="0"
                onChange={(e) => updatePost(post.id, "b", e.target.value)}
                style={errStyle(err.bErr)}
                title={err.bErr ? "Høyt estimat (b) må være ≥ mest sannsynlig (m)" : undefined}
              />
              <span style={{ fontSize: "0.8125rem", color: "#005147", fontWeight: 600, fontVariantNumeric: "tabular-nums" }}>
                {c ? fmtKr(c.E) : "—"}
              </span>
              <span style={{ fontSize: "0.8125rem", color: "#723521", fontVariantNumeric: "tabular-nums" }}>
                {c ? fmtKr(c.sigma) : "—"}
              </span>
              <button
                onClick={() => removePost(post.id)}
                disabled={posts.length <= 1}
                style={{
                  width: 28, height: 28, borderRadius: "0.375rem",
                  border: "1px solid rgba(0,81,71,0.15)", background: "transparent",
                  cursor: posts.length <= 1 ? "not-allowed" : "pointer",
                  color: posts.length <= 1 ? "#cbd5e1" : "#ef4444",
                  fontFamily: "Manrope, sans-serif", fontSize: "1rem",
                  display: "flex", alignItems: "center", justifyContent: "center",
                  padding: 0,
                }}
                title="Fjern post"
              >
                ×
              </button>
            </div>
          );
        })}

        {/* Add row */}
        <div style={{ padding: "0.5rem 0.875rem", borderTop: "1px solid rgba(0,81,71,0.06)" }}>
          <button
            onClick={addPost}
            style={{
              padding: "0.375rem 0.875rem", borderRadius: "0.5rem",
              border: "1.5px dashed rgba(0,81,71,0.3)", background: "transparent",
              color: "#005147", fontFamily: "Manrope, sans-serif",
              fontSize: "0.8125rem", fontWeight: 600, cursor: "pointer",
            }}
          >
            + Legg til post
          </button>
        </div>
      </div>

      {/* ── Summary box ── */}
      {p50 > 0 && (
        <div style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(140px, 1fr))",
          gap: "0.625rem",
          marginBottom: "1.25rem",
        }}>
          {[
            { label: "P50 – Forventet totalkostnad", val: fmtKr(p50), color: "#005147", big: true },
            { label: "Standardavvik σ tot", val: fmtKr(sigTot), color: "#334155", big: false },
            { label: "P85 – Budsjettgrense", val: fmtKr(p85), color: "#005147", big: true, highlight: true },
            { label: "Risikoavsetning", val: fmtKr(risikoAvsetning), color: "#723521", big: false },
          ].map(({ label, val, color, big, highlight }) => (
            <div key={label} style={{
              padding: "0.875rem 1rem",
              backgroundColor: highlight ? "rgba(0,81,71,0.06)" : "white",
              borderRadius: "0.75rem",
              border: highlight ? "1.5px solid rgba(0,81,71,0.2)" : "1px solid rgba(0,81,71,0.1)",
            }}>
              <p style={labelStyle}>{label}</p>
              <p style={{
                fontSize: big ? "1.375rem" : "1.0625rem",
                fontWeight: 800, color,
                fontVariantNumeric: "tabular-nums",
                lineHeight: 1.2,
              }}>
                {val}
                <span style={{ fontSize: "0.75rem", fontWeight: 500, marginLeft: "0.25rem" }}>kr</span>
              </p>
            </div>
          ))}
        </div>
      )}

      {/* ── Gauss curve ── */}
      {mounted && p50 > 0 && sigTot > 0 && (
        <div style={{
          backgroundColor: "white", borderRadius: "0.875rem",
          border: "1px solid rgba(0,81,71,0.1)", padding: "0.875rem 1rem",
          marginBottom: "1rem",
        }}>
          <p style={{ ...labelStyle, marginBottom: "0.75rem" }}>Normalfordeling rundt P50</p>
          <GaussChart p50={p50} sigTot={sigTot} />
        </div>
      )}

      {/* ── Tornado diagram ── */}
      {mounted && posts.length > 0 && (
        <div style={{
          backgroundColor: "white", borderRadius: "0.875rem",
          border: "1px solid rgba(0,81,71,0.1)", padding: "0.875rem 1rem",
          marginBottom: "1rem",
        }}>
          <TornadoDiagram posts={posts} />
        </div>
      )}

      {/* ── Vis beregning accordion ── */}
      <VisBeregningAccordion posts={posts} />

      <p style={{
        fontSize: "0.65rem", color: "#94a3b8",
        marginTop: "0.875rem", borderTop: "1px solid rgba(0,81,71,0.08)",
        paddingTop: "0.5rem",
      }}>
        Suksessiv kalkyle · NS-ISO 21508 · Lichtenbergs metode · P85 = P50 + 1.04σ
      </p>
    </EngineeringLayout>
  );
}
