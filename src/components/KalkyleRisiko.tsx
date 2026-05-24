"use client";
import { useState, useMemo, useEffect, useCallback, useRef } from "react";
import { onAuthStateChanged, type User } from "firebase/auth";
import { auth } from "@/lib/firebase";
import { useFirestoreDraft, type DraftStatus } from "@/hooks/useFirestoreDraft";
import { BlockMath, InlineMath } from "react-katex";
import { generateByggNexusPDF } from "@/lib/pdfUtils";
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

// ── Typer ──────────────────────────────────────────────────────────────────────
interface Post {
  id: string;
  beskrivelse: string;
  a: string;
  m: string;
  b: string;
}

type FormelType = "standard" | "avansert";

// ── Standardposter ────────────────────────────────────────────────────────────
const DEFAULT_POSTS: Post[] = [
  { id: "1", beskrivelse: "Betongarbeider",  a: "280000", m: "340000", b: "480000" },
  { id: "2", beskrivelse: "Stålkonstruksjon", a: "150000", m: "180000", b: "260000" },
  { id: "3", beskrivelse: "Grunnarbeid",      a: "200000", m: "260000", b: "420000" },
];

// ── Hjelpere ───────────────────────────────────────────────────────────────────
function safeNum(s: string): number | null {
  const n = parseFloat(s.replace(",", ".").replace(/\s/g, ""));
  return isFinite(n) && n >= 0 ? n : null;
}

function fmtKr(n: number): string {
  return n.toLocaleString("nb-NO", { maximumFractionDigits: 0 });
}

function fmt2(n: number): string {
  return n.toLocaleString("nb-NO", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function beregnE(a: number, m: number, b: number, formel: FormelType): number {
  if (formel === "standard") return (a + 4 * m + b) / 6;
  return (a + 2.9 * m + b) / 4.9;
}

function normalPDF(x: number, mu: number, sigma: number): number {
  if (sigma <= 0) return 0;
  const z = (x - mu) / sigma;
  return Math.exp(-0.5 * z * z) / (sigma * Math.sqrt(2 * Math.PI));
}

function uid(): string {
  return Math.random().toString(36).slice(2, 9);
}

// ── Stiler ────────────────────────────────────────────────────────────────────
const inputStyle: React.CSSProperties = {
  width: "100%",
  padding: "0.375rem 0.5rem",
  border: "none",
  borderBottom: "1.5px solid rgba(0,81,71,0.2)",
  borderRadius: 0,
  fontSize: "0.8125rem",
  fontFamily: "Manrope, sans-serif",
  color: "#1e293b",
  backgroundColor: "transparent",
  outline: "none",
  boxSizing: "border-box",
  textAlign: "right" as const,
  fontVariantNumeric: "tabular-nums",
};

const labelStyle: React.CSSProperties = {
  fontSize: "0.625rem",
  fontWeight: 700,
  letterSpacing: "0.07em",
  textTransform: "uppercase" as const,
  color: "white",
  marginBottom: "0.2rem",
  display: "block",
};

// ── DiffCell ──────────────────────────────────────────────────────────────────
function DiffCell({ diff }: { diff: number | null }) {
  if (diff === null) return <span style={{ color: "#94a3b8" }}>—</span>;
  if (Math.abs(diff) < 0.5)
    return <span style={{ color: "#94a3b8", fontVariantNumeric: "tabular-nums" }}>0</span>;
  if (diff > 0)
    return (
      <span style={{ color: "#dc2626", fontWeight: 700, fontVariantNumeric: "tabular-nums", fontSize: "0.8125rem" }}>
        +{fmtKr(diff)}
      </span>
    );
  return (
    <span style={{ color: "#059669", fontWeight: 700, fontVariantNumeric: "tabular-nums", fontSize: "0.8125rem" }}>
      {fmtKr(diff)}
    </span>
  );
}

// ── GaussChart (Recharts) ─────────────────────────────────────────────────────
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
              <stop offset="5%"  stopColor="#005147" stopOpacity={0.25} />
              <stop offset="95%" stopColor="#005147" stopOpacity={0.03} />
            </linearGradient>
          </defs>
          <XAxis
            dataKey="x"
            tickFormatter={(v) => `${(v / 1000).toFixed(0)}k`}
            tick={{ fontSize: 10, fontFamily: "Manrope, sans-serif", fill: "#94a3b8" }}
            axisLine={false} tickLine={false}
          />
          <YAxis hide />
          <Tooltip
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            formatter={(val: any) => (val as number).toExponential(3)}
            labelFormatter={(label) => `kr ${fmtKr(Number(label))}`}
            contentStyle={{ fontSize: "0.75rem", fontFamily: "Manrope, sans-serif", borderRadius: "0.5rem" }}
          />
          <ReferenceLine x={Math.round(p50)} stroke="#005147" strokeWidth={2}
            label={{ value: "P50", position: "top", fontSize: 10, fill: "#005147", fontFamily: "Manrope, sans-serif" }} />
          <ReferenceLine x={Math.round(p85)} stroke="#723521" strokeWidth={2} strokeDasharray="4 3"
            label={{ value: "P85", position: "top", fontSize: 10, fill: "#723521", fontFamily: "Manrope, sans-serif" }} />
          <Area type="monotone" dataKey="y" stroke="#005147" strokeWidth={2}
            fill="url(#gaussGrad)" dot={false} isAnimationActive={false} />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

// ── TornadoDiagram ────────────────────────────────────────────────────────────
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
      <p style={{
        fontSize: "0.6875rem", fontWeight: 700,
        letterSpacing: "0.07em", textTransform: "uppercase", color: "#64748b",
        marginBottom: "0.5rem",
      }}>
        Tornado — σ² bidrag per post
      </p>
      <ResponsiveContainer width="100%" height="90%">
        <BarChart layout="vertical" data={data} margin={{ top: 0, right: 40, left: 0, bottom: 0 }}>
          <XAxis type="number"
            tickFormatter={(v) => `${(v / 1_000_000).toFixed(1)}M`}
            tick={{ fontSize: 9, fontFamily: "Manrope, sans-serif", fill: "#94a3b8" }}
            axisLine={false} tickLine={false} />
          <YAxis type="category" dataKey="navn" width={90}
            tick={{ fontSize: 10, fontFamily: "Manrope, sans-serif", fill: "#334155" }}
            axisLine={false} tickLine={false} />
          <Tooltip
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            formatter={(val: any) => [`${fmtKr(val as number)} kr²`, "Varians σ²"]}
            contentStyle={{ fontSize: "0.75rem", fontFamily: "Manrope, sans-serif", borderRadius: "0.5rem" }}
          />
          <Bar dataKey="varianse" radius={[0, 4, 4, 0]} isAnimationActive={false}>
            {data.map((_, i) => (
              <Cell key={i} fill={i === 0 ? "#723521" : "#005147"} fillOpacity={Math.max(0.25, 0.8 - i * 0.07)} />
            ))}
            <LabelList dataKey="varianse" position="right"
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

// ── VisBeregningAccordion ─────────────────────────────────────────────────────
function VisBeregningAccordion({ posts, formel }: { posts: Post[]; formel: FormelType }) {
  const [open, setOpen] = useState(false);

  const validPosts = posts
    .map((p, idx) => {
      const a = safeNum(p.a);
      const m = safeNum(p.m);
      const b = safeNum(p.b);
      if (a === null || m === null || b === null) return null;
      const E     = beregnE(a, m, b, formel);
      const sigma = (b - a) / 6;
      const diff  = E - m;
      return { p, idx, a, m, b, E, sigma, diff };
    })
    .filter(Boolean) as { p: Post; idx: number; a: number; m: number; b: number; E: number; sigma: number; diff: number }[];

  if (validPosts.length === 0) return null;

  return (
    <div style={{ marginTop: "0.75rem", border: "1px solid rgba(0,81,71,0.15)", borderRadius: "0.625rem", overflow: "hidden" }}>
      <button
        onClick={() => setOpen((o) => !o)}
        style={{
          width: "100%", padding: "0.625rem 0.875rem",
          background: "rgba(0,81,71,0.04)",
          border: "none", cursor: "pointer", textAlign: "left",
          display: "flex", justifyContent: "space-between", alignItems: "center",
          fontFamily: "Manrope, sans-serif", fontSize: "0.8125rem", fontWeight: 600, color: "#005147",
        }}
      >
        <span style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
          Vis beregning
          <span style={{
            display: "inline-flex", alignItems: "center", justifyContent: "center",
            width: "1.375rem", height: "1.375rem", borderRadius: "9999px",
            backgroundColor: "#005147", color: "white",
            fontSize: "0.625rem", fontWeight: 800,
          }}>
            {validPosts.length}
          </span>
        </span>
        <span style={{ fontWeight: 400, fontSize: "1rem" }}>{open ? "▲" : "▼"}</span>
      </button>
      {open && (
        <div style={{ padding: "0.875rem 1rem", backgroundColor: "#fdfcfb", display: "flex", flexDirection: "column", gap: "1rem" }}>
          {validPosts.map(({ p, idx, a, m, b, E, sigma, diff }) => (
            <div key={p.id} style={{ borderBottom: "1px solid rgba(0,81,71,0.08)", paddingBottom: "0.75rem" }}>
              <p style={{ fontSize: "0.8125rem", fontWeight: 600, color: "#1e293b", marginBottom: "0.4rem" }}>
                Post {idx + 1}: {p.beskrivelse || `Post ${idx + 1}`}
              </p>
              {formel === "standard"
                ? <BlockMath math={`E = \\frac{${fmtKr(a)} + 4 \\times ${fmtKr(m)} + ${fmtKr(b)}}{6} = ${fmtKr(E)} \\text{ kr}`} />
                : <BlockMath math={`E = \\frac{${fmtKr(a)} + 2{,}9 \\times ${fmtKr(m)} + ${fmtKr(b)}}{4{,}9} = ${fmtKr(E)} \\text{ kr}`} />
              }
              <BlockMath math={`\\sigma = \\frac{${fmtKr(b)} - ${fmtKr(a)}}{6} = ${fmtKr(sigma)} \\text{ kr}`} />
              <p style={{ fontSize: "0.75rem", marginTop: "0.25rem" }}>
                <InlineMath math={`T_e - T = ${fmtKr(E)} - ${fmtKr(m)} = `} />
                {diff > 0.5
                  ? <span style={{ color: "#dc2626", fontWeight: 700 }}>+{fmtKr(diff)} kr</span>
                  : diff < -0.5
                    ? <span style={{ color: "#059669", fontWeight: 700 }}>{fmtKr(diff)} kr</span>
                    : <span style={{ color: "#94a3b8" }}>0 kr</span>
                }
              </p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// ── Hoved-komponent ───────────────────────────────────────────────────────────
export default function KalkyleRisiko() {
  const [posts, setPosts] = useState<Post[]>(() => {
    if (typeof window !== "undefined") {
      try {
        const saved = sessionStorage.getItem("kalkyle-risiko-data");
        if (saved) {
          const parsed = JSON.parse(saved);
          if (
            Array.isArray(parsed) && parsed.length > 0 &&
            parsed.every((p) =>
              p && typeof p === "object" &&
              typeof p.id === "string" && typeof p.beskrivelse === "string" &&
              "a" in p && "m" in p && "b" in p
            )
          ) return parsed as Post[];
        }
      } catch { /* ignore */ }
    }
    return DEFAULT_POSTS;
  });

  const formel: FormelType = "avansert";

  const [prosjektnavn, setProsjektnavn] = useState("");
  const [ansvarlig, setAnsvarlig] = useState("");

  // Mounted guard — prevents Recharts SSR size warnings
  const mountedRef = useRef(false);
  const [mounted, setMounted] = useState(false);
  const grafRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!mountedRef.current) { mountedRef.current = true; setMounted(true); }
  }, []);

  const [user, setUser] = useState<User | null>(null);
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, setUser);
    return () => unsub();
  }, []);

  const draftData = useMemo(() => ({ posts, prosjektnavn, ansvarlig }), [posts, prosjektnavn, ansvarlig]);
  const handleDraftLoad = useCallback((draft: Partial<typeof draftData>) => {
    if (Array.isArray(draft.posts) && draft.posts.length > 0) setPosts(draft.posts);
    if (typeof draft.prosjektnavn === "string") setProsjektnavn(draft.prosjektnavn);
    if (typeof draft.ansvarlig === "string") setAnsvarlig(draft.ansvarlig);
  }, []);
  const draftStatus: DraftStatus = useFirestoreDraft(
    "kalkyle-risiko",
    user?.uid ?? null,
    draftData,
    handleDraftLoad
  );

  // Persist til sessionStorage
  useEffect(() => {
    if (typeof window !== "undefined") {
      sessionStorage.setItem("kalkyle-risiko-data", JSON.stringify(posts));
    }
  }, [posts]);

  const updatePost = useCallback((id: string, field: keyof Post, value: string) => {
    setPosts((prev) => prev.map((p) => (p.id === id ? { ...p, [field]: value } : p)));
  }, []);

  const addPost = useCallback(() => {
    setPosts((prev) => [...prev, { id: uid(), beskrivelse: "", a: "", m: "", b: "" }]);
  }, []);

  const removePost = useCallback((id: string) => {
    setPosts((prev) => prev.filter((p) => p.id !== id));
  }, []);

  function resetToDefault() {
    setPosts(DEFAULT_POSTS.map((p) => ({ ...p, id: uid() })));
  }

  // ── Beregninger ───────────────────────────────────────────────────────────────
  const computed = useMemo(() => {
    return posts.map((p) => {
      const a = safeNum(p.a);
      const m = safeNum(p.m);
      const b = safeNum(p.b);
      if (a === null || m === null || b === null) return null;
      const E     = beregnE(a, m, b, formel);
      const sigma = (b - a) / 6;
      const diff  = E - m;
      return { E, sigma, diff };
    });
  }, [posts]);

  const pertErrors = useMemo(() => {
    return posts.map((p) => {
      const a = safeNum(p.a), m = safeNum(p.m), b = safeNum(p.b);
      if (a === null || m === null || b === null) return { aErr: false, mErr: false, bErr: false };
      return { aErr: a > m, mErr: a > m || m > b, bErr: m > b };
    });
  }, [posts]);

  const { p50, sigTot, p85, risikoAvsetning } = useMemo(() => {
    const valid = computed.filter((c): c is { E: number; sigma: number; diff: number } => c !== null);
    if (valid.length === 0) return { p50: 0, sigTot: 0, p85: 0, risikoAvsetning: 0 };
    const p50    = valid.reduce((s, c) => s + c.E, 0);
    const sigTot = Math.sqrt(valid.reduce((s, c) => s + c.sigma * c.sigma, 0));
    const p85    = p50 + 1.04 * sigTot;
    return { p50, sigTot, p85, risikoAvsetning: p85 - p50 };
  }, [computed]);

  // ── PDF ───────────────────────────────────────────────────────────────────────
  async function eksporterPDF() {
    const kolonner = ["TILTAK / ELEMENT", "P₁", "M", "P₉₉", "Tₑ", "Tₑ − T"];

    await generateByggNexusPDF({
      title: "Kalkyle & Risikoavsetning",
      standard: "NS-ISO 21508 · Lichtenbergs metode",
      prosjekt: prosjektnavn || undefined,
      ansvarlig: ansvarlig || undefined,
      graphLast: true,
      visualElement: grafRef.current ?? undefined,
      keyResults: p50 > 0
        ? [
            { label: "P50 – Forventet total",    value: `${fmtKr(p50)} kr`          },
            { label: "P85 – Budsjettgrense",      value: `${fmtKr(p85)} kr`          },
            { label: "Risikoavsetning",            value: `${fmtKr(risikoAvsetning)} kr` },
          ]
        : undefined,
      table: {
        columns: kolonner,
        rows: posts
          .map((p, i) => {
            const c = computed[i];
            const a = safeNum(p.a), m = safeNum(p.m), b = safeNum(p.b);
            return [
              p.beskrivelse || `Post ${i + 1}`,
              a !== null ? `${fmtKr(a)} kr` : "—",
              m !== null ? `${fmtKr(m)} kr` : "—",
              b !== null ? `${fmtKr(b)} kr` : "—",
              c ? `${fmtKr(c.E)} kr` : "—",
              c ? (c.diff > 0.5 ? `+${fmtKr(c.diff)} kr` : `${fmtKr(c.diff)} kr`) : "—",
            ];
          }),
        columnStyles: {
          0: { halign: "left"  as const },
          1: { halign: "right" as const },
          2: { halign: "right" as const },
          3: { halign: "right" as const },
          4: { halign: "right" as const },
          5: { halign: "right" as const },
        },
      },
      filename: `ByggNexus_KalkyleRisiko_${new Date().toLocaleDateString("nb-NO").replace(/\./g, "-")}.pdf`,
    });
  }

  // ── Guide ─────────────────────────────────────────────────────────────────────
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
        P85 betyr at det er 85 % sannsynlighet for at prosjektet ikke overstiger
        dette beløpet.
      </GuideSection>
      <GuideExampleButton label="Last inn Råbygg-case" onClick={resetToDefault} />
    </>
  );

  const kolonneHeadere = ["TILTAK / ELEMENT", "P₁  kr", "M  kr", "P₉₉  kr", "Tₑ  kr", "Tₑ − T"];

  return (
    <EngineeringLayout
      title="Kalkyle & Risikoavsetning"
      subtitle="Suksessiv kalkulasjon — Lichtenbergs metode"
      standard="NS-ISO 21508"
      category="Økonomi & Kontroll"
      categoryHref="/kalkulatorer"
      guide={guide}
    >
      {/* ── Metadata ── */}
      <div style={{ display: "flex", gap: "1.5rem", marginBottom: "1.25rem", flexWrap: "wrap" }}>
        {[
          { label: "Prosjektnavn", value: prosjektnavn, setter: setProsjektnavn, placeholder: "Navn på prosjekt…" },
          { label: "Ansvarlig",    value: ansvarlig,    setter: setAnsvarlig,    placeholder: "Navn på ansvarlig…" },
        ].map(({ label, value, setter, placeholder }) => (
          <div key={label} style={{ flex: 1, minWidth: "180px" }}>
            <label style={{
              fontSize: "0.625rem", fontWeight: 700, letterSpacing: "0.07em",
              textTransform: "uppercase", color: "#64748b",
              display: "block", marginBottom: "0.25rem",
            }}>
              {label}
            </label>
            <input
              type="text"
              value={value}
              onChange={(e) => setter(e.target.value)}
              placeholder={placeholder}
              style={{
                width: "100%", background: "none", border: "none",
                borderBottom: "1.5px solid rgba(0,81,71,0.2)",
                fontSize: "0.875rem", fontFamily: "Manrope, sans-serif",
                color: "#1e293b", outline: "none", padding: "0.25rem 0",
                transition: "border-color 150ms",
              }}
              onFocus={(e) => (e.currentTarget.style.borderBottomColor = "#005147")}
              onBlur={(e)  => (e.currentTarget.style.borderBottomColor = "rgba(0,81,71,0.2)")}
            />
          </div>
        ))}
      </div>

      {/* ── Formel-info + draft-status ── */}
      <div style={{
        display: "flex", justifyContent: "space-between", alignItems: "center",
        marginBottom: "1rem", flexWrap: "wrap", gap: "0.75rem",
      }}>
        <p style={{ fontSize: "0.8125rem", color: "#64748b" }}>
          <InlineMath math="E = \frac{a + 2{,}9m + b}{4{,}9}" />
        </p>
        {user && draftStatus !== "idle" && (
          <span style={{
            fontSize: "0.65rem",
            color: draftStatus === "saved" ? "#16a34a" : "#94a3b8",
            display: "flex", alignItems: "center", gap: "0.25rem",
          }}>
            <span className="material-symbols-outlined" style={{ fontSize: "13px" }}>
              {draftStatus === "saved" ? "cloud_done" : "cloud_sync"}
            </span>
            {draftStatus === "saving" ? "Lagrer…" : "Lagret"}
          </span>
        )}
      </div>

      {/* ── Post-tabell ── */}
      <div style={{
        backgroundColor: "white", borderRadius: "0.875rem",
        border: "1px solid rgba(0,81,71,0.1)", overflow: "hidden",
        marginBottom: "1rem",
      }}>
        {/* Mørk teal header */}
        <div style={{
          display: "grid",
          gridTemplateColumns: "2fr 1fr 1fr 1fr 0.9fr 0.9fr 36px",
          gap: "0.5rem",
          padding: "0.625rem 0.875rem",
          backgroundColor: "#005147",
        }}>
          {kolonneHeadere.map((h, i) => (
            <span key={i} style={{ ...labelStyle, textAlign: i === 0 ? "left" : "right" }}>{h}</span>
          ))}
          <span style={labelStyle} />
        </div>

        {/* Rader */}
        {posts.map((post, idx) => {
          const c   = computed[idx];
          const err = pertErrors[idx];
          const errBorder = (hasErr: boolean): React.CSSProperties => ({
            ...inputStyle,
            borderBottomColor: hasErr ? "#ef4444" : "rgba(0,81,71,0.2)",
          });
          return (
            <div
              key={post.id}
              style={{
                display: "grid",
                gridTemplateColumns: "2fr 1fr 1fr 1fr 0.9fr 0.9fr 36px",
                gap: "0.5rem",
                padding: "0.5rem 0.875rem",
                alignItems: "center",
                backgroundColor: idx % 2 === 0 ? "white" : "rgba(0,81,71,0.02)",
                borderBottom: idx < posts.length - 1 ? "1px solid rgba(0,81,71,0.06)" : "none",
              }}
            >
              {/* Beskrivelse */}
              <input
                type="text"
                value={post.beskrivelse}
                placeholder={`Post ${idx + 1}`}
                onChange={(e) => updatePost(post.id, "beskrivelse", e.target.value)}
                style={{ ...inputStyle, textAlign: "left", borderBottomColor: "rgba(0,81,71,0.15)" }}
              />
              {/* a */}
              <input type="number" value={post.a} placeholder="0"
                onChange={(e) => updatePost(post.id, "a", e.target.value)}
                style={errBorder(err.aErr)}
                title={err.aErr ? "Lavt (a) må være ≤ m" : undefined}
              />
              {/* m */}
              <input type="number" value={post.m} placeholder="0"
                onChange={(e) => updatePost(post.id, "m", e.target.value)}
                style={errBorder(err.mErr)}
                title={err.mErr ? "m må ligge mellom a og b" : undefined}
              />
              {/* b */}
              <input type="number" value={post.b} placeholder="0"
                onChange={(e) => updatePost(post.id, "b", e.target.value)}
                style={errBorder(err.bErr)}
                title={err.bErr ? "Høyt (b) må være ≥ m" : undefined}
              />
              {/* E / Tₑ */}
              <span style={{ fontSize: "0.8125rem", color: "#005147", fontWeight: 700, fontVariantNumeric: "tabular-nums", textAlign: "right" }}>
                {c ? fmtKr(c.E) : "—"}
              </span>
              {/* Tₑ − T */}
              <span style={{ textAlign: "right" }}>
                <DiffCell diff={c ? c.diff : null} />
              </span>
              {/* Slett */}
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

        {/* Totalrad */}
        {p50 > 0 && (
          <div style={{
            display: "grid",
            gridTemplateColumns: "2fr 1fr 1fr 1fr 0.9fr 0.9fr 36px",
            gap: "0.5rem",
            padding: "0.625rem 0.875rem",
            backgroundColor: "rgba(0,81,71,0.05)",
            borderTop: "2px solid #005147",
          }}>
            <span style={{ fontSize: "0.8125rem", fontWeight: 800, color: "#005147" }}>TOTALT</span>
            <span /><span /><span />
            <span style={{ fontSize: "0.875rem", fontWeight: 800, color: "#005147", fontVariantNumeric: "tabular-nums", textAlign: "right" }}>
              {fmtKr(p50)}
            </span>
            <span style={{ textAlign: "right" }}>
              <DiffCell diff={p50 - computed.reduce((s, c) => s + (c ? safeNum(posts[computed.indexOf(c)]?.m ?? "") ?? 0 : 0), 0)} />
            </span>
            <span />
          </div>
        )}

        {/* + Legg til post */}
        <div style={{ padding: "0.5rem 0.875rem", borderTop: "1px solid rgba(0,81,71,0.06)", display: "flex", alignItems: "center", gap: "0.75rem" }}>
          <button
            onClick={addPost}
            style={{
              display: "flex", alignItems: "center", gap: "0.375rem",
              padding: "0.375rem 0", background: "none", border: "none", cursor: "pointer",
              color: "#005147", fontFamily: "Manrope, sans-serif",
              fontSize: "0.8125rem", fontWeight: 600,
              transition: "opacity 150ms",
            }}
            onMouseEnter={(e) => (e.currentTarget.style.opacity = "0.7")}
            onMouseLeave={(e) => (e.currentTarget.style.opacity = "1")}
          >
            <span className="material-symbols-outlined" style={{ fontSize: "1.125rem" }}>add_circle_outline</span>
            + Legg til post
          </button>
        </div>
      </div>

      {/* ── Sammendrag-bokser ── */}
      {p50 > 0 && (
        <div style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(140px, 1fr))",
          gap: "0.625rem",
          marginBottom: "1.25rem",
        }}>
          {[
            { label: "P50 – Forventet totalkostnad", val: `${fmtKr(p50)} kr`,            color: "#005147", big: true,  highlight: false },
            { label: "Standardavvik σ tot",           val: `${fmtKr(sigTot)} kr`,          color: "#334155", big: false, highlight: false },
            { label: "P85 – Budsjettgrense",          val: `${fmtKr(p85)} kr`,             color: "#005147", big: true,  highlight: true  },
            { label: "Risikoavsetning",                val: `${fmtKr(risikoAvsetning)} kr`, color: "#723521", big: false, highlight: false },
          ].map(({ label, val, color, big, highlight }) => (
            <div key={label} style={{
              padding: "0.875rem 1rem",
              backgroundColor: highlight ? "rgba(0,81,71,0.06)" : "white",
              borderRadius: "0.75rem",
              border: highlight ? "1.5px solid rgba(0,81,71,0.2)" : "1px solid rgba(0,81,71,0.1)",
            }}>
              <p style={{
                fontSize: "0.625rem", fontWeight: 700,
                letterSpacing: "0.07em", textTransform: "uppercase",
                color: "#64748b", marginBottom: "0.25rem",
              }}>
                {label}
              </p>
              <p style={{
                fontSize: big ? "1.375rem" : "1.0625rem",
                fontWeight: 800, color,
                fontVariantNumeric: "tabular-nums", lineHeight: 1.2,
              }}>
                {val}
              </p>
            </div>
          ))}
        </div>
      )}

      {/* ── Gaussgraf ── */}
      {mounted && p50 > 0 && sigTot > 0 && (
        <div
          ref={grafRef}
          style={{
            backgroundColor: "white", borderRadius: "0.875rem",
            border: "1px solid rgba(0,81,71,0.1)", padding: "0.875rem 1rem",
            marginBottom: "1rem",
          }}
        >
          <p style={{
            fontSize: "0.6875rem", fontWeight: 700,
            letterSpacing: "0.07em", textTransform: "uppercase",
            color: "#64748b", marginBottom: "0.75rem",
          }}>
            Normalfordeling rundt P50
          </p>
          <GaussChart p50={p50} sigTot={sigTot} />
        </div>
      )}

      {/* ── Tornado ── */}
      {mounted && posts.length > 0 && (
        <div style={{
          backgroundColor: "white", borderRadius: "0.875rem",
          border: "1px solid rgba(0,81,71,0.1)", padding: "0.875rem 1rem",
          marginBottom: "1rem",
        }}>
          <TornadoDiagram posts={posts} />
        </div>
      )}

      {/* ── VisBeregning accordion ── */}
      <VisBeregningAccordion posts={posts} formel={formel} />

      {/* ── PDF ── */}
      <div style={{ marginTop: "1rem", display: "flex", justifyContent: "flex-end" }}>
        <button
          onClick={eksporterPDF}
          style={{
            display: "flex", alignItems: "center", gap: "0.375rem",
            padding: "0.5rem 1rem", borderRadius: "0.625rem",
            backgroundColor: "#005147", color: "white",
            border: "none", cursor: "pointer",
            fontFamily: "Manrope, sans-serif", fontSize: "0.8125rem", fontWeight: 600,
          }}
        >
          <span className="material-symbols-outlined" style={{ fontSize: "1rem" }}>picture_as_pdf</span>
          Eksporter PDF
        </button>
      </div>

      <p style={{
        fontSize: "0.65rem", color: "#94a3b8",
        marginTop: "0.875rem", borderTop: "1px solid rgba(0,81,71,0.08)",
        paddingTop: "0.5rem",
      }}>
        Suksessiv kalkyle · NS-ISO 21508 · Lichtenbergs metode · P85 = P50 + 1,04σ
      </p>
    </EngineeringLayout>
  );
}
