"use client";
import { useState, useEffect, useCallback, useMemo } from "react";
import { onAuthStateChanged, type User } from "firebase/auth";
import { auth } from "@/lib/firebase";
import { useFirestoreDraft, type DraftStatus } from "@/hooks/useFirestoreDraft";
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from "recharts";
import { BlockMath } from "react-katex";
import EngineeringLayout, {
  GuideSection,
  GuideFormula,
  GuideExampleButton,
} from "@/components/layout/EngineeringLayout";
import "katex/dist/katex.min.css";

// ── Types ──────────────────────────────────────────────────────────────────────

interface Period {
  id: string;
  periode: string;
  pv: number;
  ev: number;
  ac: number;
}

interface PeriodCalc extends Period {
  spi: number;
  cpi: number;
  sv: number;
  cv: number;
}

interface CumulativePoint {
  name: string;
  PV: number;
  EV: number;
  AC: number;
}

// ── Default data ───────────────────────────────────────────────────────────────

const DEFAULT_PERIODS: Period[] = [
  { id: "1", periode: "Uke 4",  pv: 120000, ev: 100000, ac: 115000 },
  { id: "2", periode: "Uke 8",  pv: 280000, ev: 260000, ac: 290000 },
  { id: "3", periode: "Uke 12", pv: 450000, ev: 430000, ac: 470000 },
];

// ── Demo dataset (6 periods building project) ─────────────────────────────────

const DEMO_6_PERIODS: Period[] = [
  { id: "1",  periode: "Uke 2",  pv:  80000, ev:  70000, ac:  75000 },
  { id: "2",  periode: "Uke 4",  pv: 160000, ev: 150000, ac: 165000 },
  { id: "3",  periode: "Uke 6",  pv: 280000, ev: 255000, ac: 280000 },
  { id: "4",  periode: "Uke 8",  pv: 420000, ev: 390000, ac: 430000 },
  { id: "5",  periode: "Uke 10", pv: 560000, ev: 520000, ac: 580000 },
  { id: "6",  periode: "Uke 12", pv: 700000, ev: 660000, ac: 740000 },
];

const STORAGE_KEY = "evm-data";

// ── Helpers ────────────────────────────────────────────────────────────────────

function safe(num: number, denom: number): number {
  if (denom === 0) return 0;
  return num / denom;
}

function krFormat(val: number): string {
  return new Intl.NumberFormat("nb-NO", { style: "currency", currency: "NOK", maximumFractionDigits: 0 }).format(val);
}

function calcRow(p: Period): PeriodCalc {
  return {
    ...p,
    spi: safe(p.ev, p.pv),
    cpi: safe(p.ev, p.ac),
    sv: p.ev - p.pv,
    cv: p.ev - p.ac,
  };
}

function kpiColor(val: number): string {
  if (val >= 1.0) return "#16a34a";
  if (val >= 0.9) return "#d97706";
  return "#dc2626";
}

function kpiBg(val: number): string {
  if (val >= 1.0) return "rgba(22,163,74,0.08)";
  if (val >= 0.9) return "rgba(217,119,6,0.08)";
  return "rgba(220,38,38,0.08)";
}

function kpiLabel(val: number): string {
  if (val >= 1.0) return "I rute";
  if (val >= 0.9) return "Svak";
  return "Kritisk";
}

// ── KPI Card ──────────────────────────────────────────────────────────────────

function KpiCard({ label, value, sub }: { label: string; value: number; sub?: string }) {
  const color = kpiColor(value);
  const bg = kpiBg(value);
  return (
    <div style={{
      backgroundColor: bg,
      border: `1.5px solid ${color}30`,
      borderRadius: "0.875rem",
      padding: "1rem 1.25rem",
      flex: "1 1 140px",
      minWidth: "130px",
    }}>
      <p style={{ fontSize: "0.6875rem", fontWeight: 700, letterSpacing: "0.07em", textTransform: "uppercase", color: "#64748b", marginBottom: "0.375rem" }}>
        {label}
      </p>
      <p style={{ fontSize: "2rem", fontWeight: 800, color, lineHeight: 1, fontVariantNumeric: "tabular-nums" }}>
        {value.toFixed(2)}
      </p>
      {sub && (
        <p style={{ fontSize: "0.6875rem", color, fontWeight: 600, marginTop: "0.25rem" }}>
          {sub}
        </p>
      )}
      <p style={{ fontSize: "0.6875rem", fontWeight: 700, color, marginTop: "0.25rem" }}>
        {kpiLabel(value)}
      </p>
    </div>
  );
}

// ── Card wrapper ──────────────────────────────────────────────────────────────

function Card({ children, style }: { children: React.ReactNode; style?: React.CSSProperties }) {
  return (
    <div style={{
      backgroundColor: "white",
      borderRadius: "1rem",
      boxShadow: "0 1px 6px rgba(0,81,71,0.07)",
      padding: "1.25rem",
      marginBottom: "1.25rem",
      ...style,
    }}>
      {children}
    </div>
  );
}

function SectionLabel({ children }: { children: React.ReactNode }) {
  return (
    <p style={{ fontSize: "0.6875rem", fontWeight: 700, letterSpacing: "0.07em", textTransform: "uppercase", color: "#64748b", marginBottom: "0.75rem" }}>
      {children}
    </p>
  );
}

// ── Input styling ─────────────────────────────────────────────────────────────

const inputStyle: React.CSSProperties = {
  width: "100%",
  padding: "0.375rem 0.5rem",
  border: "1.5px solid rgba(0,81,71,0.18)",
  borderRadius: "0.375rem",
  fontSize: "0.8125rem",
  fontFamily: "Manrope, sans-serif",
  color: "#1e293b",
  backgroundColor: "#fdfcfb",
  outline: "none",
  boxSizing: "border-box",
};

// ── Vis Beregning Accordion ───────────────────────────────────────────────────

function VisBeregning({ last }: { last: PeriodCalc }) {
  const [open, setOpen] = useState(false);

  return (
    <div style={{ marginTop: "0.75rem" }}>
      <button
        onClick={() => setOpen((v) => !v)}
        style={{
          width: "100%",
          padding: "0.625rem 0.875rem",
          borderRadius: "0.625rem",
          border: "1.5px solid rgba(0,81,71,0.18)",
          backgroundColor: "transparent",
          color: "#005147",
          fontWeight: 600,
          fontSize: "0.8125rem",
          fontFamily: "Manrope, sans-serif",
          cursor: "pointer",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          textAlign: "left",
        }}
      >
        <span>Vis beregning — {last.periode}</span>
        <span style={{ fontSize: "1rem", transition: "transform 150ms", transform: open ? "rotate(180deg)" : "rotate(0deg)" }}>▾</span>
      </button>

      {open && (
        <div style={{
          marginTop: "0.5rem",
          padding: "1rem 1.125rem",
          backgroundColor: "rgba(0,81,71,0.03)",
          borderRadius: "0.75rem",
          border: "1px solid rgba(0,81,71,0.1)",
        }}>
          <p style={{ fontSize: "0.75rem", fontWeight: 700, color: "#005147", marginBottom: "0.875rem" }}>
            Beregning for siste periode: {last.periode}
          </p>
          <p style={{ fontSize: "0.6875rem", color: "#64748b", marginBottom: "0.5rem" }}>
            PV = {krFormat(last.pv)} &nbsp;·&nbsp; EV = {krFormat(last.ev)} &nbsp;·&nbsp; AC = {krFormat(last.ac)}
          </p>

          <div style={{ overflowX: "auto" }}>
            <BlockMath math={`\\text{SPI} = \\frac{EV}{PV} = \\frac{${last.ev.toLocaleString("nb-NO")}}{${last.pv.toLocaleString("nb-NO")}} = ${last.spi.toFixed(3)}`} />
            <BlockMath math={`\\text{CPI} = \\frac{EV}{AC} = \\frac{${last.ev.toLocaleString("nb-NO")}}{${last.ac.toLocaleString("nb-NO")}} = ${last.cpi.toFixed(3)}`} />
            <BlockMath math={`\\text{SV} = EV - PV = ${last.ev.toLocaleString("nb-NO")} - ${last.pv.toLocaleString("nb-NO")} = ${last.sv.toLocaleString("nb-NO")} \\text{ kr}`} />
            <BlockMath math={`\\text{CV} = EV - AC = ${last.ev.toLocaleString("nb-NO")} - ${last.ac.toLocaleString("nb-NO")} = ${last.cv.toLocaleString("nb-NO")} \\text{ kr}`} />
          </div>

          <div style={{
            marginTop: "0.75rem",
            padding: "0.625rem 0.875rem",
            borderRadius: "0.5rem",
            backgroundColor: last.spi >= 1 && last.cpi >= 1 ? "rgba(22,163,74,0.08)" : "rgba(220,38,38,0.08)",
            borderLeft: `3px solid ${last.spi >= 1 && last.cpi >= 1 ? "#16a34a" : "#dc2626"}`,
            fontSize: "0.8125rem",
            lineHeight: 1.6,
            color: "#334155",
          }}>
            {last.spi >= 1
              ? "Fremdriften er i rute eller foran plan."
              : `Prosjektet er ${((1 - last.spi) * 100).toFixed(1)}% bak plan.`}
            {" "}
            {last.cpi >= 1
              ? "Kostnadskontrollen er god."
              : `Kostnadene er ${((1 - last.cpi) * 100).toFixed(1)}% over budsjett.`}
          </div>
        </div>
      )}
    </div>
  );
}

// ── Main component ─────────────────────────────────────────────────────────────

export default function EVMDashboard() {
  const [periods, setPeriods] = useState<Period[]>(DEFAULT_PERIODS);
  const [loaded, setLoaded] = useState(false);
  const [prosjektnavn, setProsjektnavn] = useState("");
  const [ansvarlig, setAnsvarlig] = useState("");
  const [user, setUser] = useState<User | null>(null);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, setUser);
    return () => unsub();
  }, []);

  const draftData = useMemo(() => ({ periods, prosjektnavn, ansvarlig }), [periods, prosjektnavn, ansvarlig]);

  const handleDraftLoad = useCallback((draft: Partial<typeof draftData>) => {
    if (Array.isArray(draft.periods) && draft.periods.length > 0) setPeriods(draft.periods);
    if (typeof draft.prosjektnavn === "string") setProsjektnavn(draft.prosjektnavn);
    if (typeof draft.ansvarlig === "string") setAnsvarlig(draft.ansvarlig);
  }, []);

  const draftStatus: DraftStatus = useFirestoreDraft("evm", user?.uid ?? null, draftData, handleDraftLoad);

  // Load from sessionStorage on mount
  useEffect(() => {
    try {
      const raw = sessionStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length > 0) {
          setPeriods(parsed);
        }
      }
    } catch {
      // ignore parse errors
    }
    setLoaded(true);
  }, []);

  // Save to sessionStorage on change (after initial load)
  useEffect(() => {
    if (!loaded) return;
    try {
      sessionStorage.setItem(STORAGE_KEY, JSON.stringify(periods));
    } catch {
      // ignore storage errors
    }
  }, [periods, loaded]);

  // Calculated rows
  const calcRows = useMemo<PeriodCalc[]>(() => periods.map(calcRow), [periods]);

  // Cumulative data for chart
  const chartData = useMemo<CumulativePoint[]>(() => {
    let cumPV = 0, cumEV = 0, cumAC = 0;
    return calcRows.map((r) => {
      cumPV += r.pv;
      cumEV += r.ev;
      cumAC += r.ac;
      return { name: r.periode, PV: cumPV, EV: cumEV, AC: cumAC };
    });
  }, [calcRows]);

  // Latest period
  const last = calcRows[calcRows.length - 1];

  // Cumulative SPI and CPI
  const cumSPI = useMemo(() => {
    const totalPV = periods.reduce((s, r) => s + r.pv, 0);
    const totalEV = periods.reduce((s, r) => s + r.ev, 0);
    return safe(totalEV, totalPV);
  }, [periods]);

  const cumCPI = useMemo(() => {
    const totalEV = periods.reduce((s, r) => s + r.ev, 0);
    const totalAC = periods.reduce((s, r) => s + r.ac, 0);
    return safe(totalEV, totalAC);
  }, [periods]);

  // Row editing
  const updateRow = useCallback((id: string, field: keyof Period, value: string) => {
    setPeriods((prev) =>
      prev.map((p) =>
        p.id === id
          ? { ...p, [field]: field === "periode" ? value : parseFloat(value) || 0 }
          : p
      )
    );
  }, []);

  const addRow = useCallback(() => {
    const newId = String(Date.now());
    setPeriods((prev) => [
      ...prev,
      { id: newId, periode: `Uke ${prev.length * 4 + 4}`, pv: 0, ev: 0, ac: 0 },
    ]);
  }, []);

  const removeRow = useCallback((id: string) => {
    setPeriods((prev) => prev.filter((p) => p.id !== id));
  }, []);

  // PDF export
  const exportPDF = useCallback(async () => {
    const { default: jsPDF } = await import("jspdf");
    const { default: autoTable } = await import("jspdf-autotable");

    const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
    const pageW = doc.internal.pageSize.getWidth();
    const TEAL: [number, number, number] = [0, 81, 71];

    // Teal header bar
    doc.setFillColor(...TEAL);
    doc.rect(0, 0, pageW, 18, "F");
    doc.setTextColor(255, 255, 255);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(14);
    doc.text("ByggNexus", 14, 12);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(9);
    doc.text("EVM Statusrapport", pageW / 2, 12, { align: "center" });
    doc.text(new Date().toLocaleDateString("nb-NO"), pageW - 14, 12, { align: "right" });

    // Metadata subline
    const metaParts: string[] = [];
    if (prosjektnavn) metaParts.push(`Prosjekt: ${prosjektnavn}`);
    if (ansvarlig)    metaParts.push(`Ansvarlig: ${ansvarlig}`);
    metaParts.push("NS-ISO 21508");
    doc.setTextColor(50, 50, 50);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.text(metaParts.join("  |  "), 14, 25);

    // KPI summary
    doc.setFont("helvetica", "bold");
    doc.setFontSize(11);
    doc.setTextColor(30, 41, 59);
    doc.text("Nøkkeltall (siste periode)", 14, 40);

    if (last) {
      autoTable(doc, {
        startY: 44,
        head: [["Indikator", "Verdi", "Status"]],
        body: [
          ["SPI (Fremdriftsindeks)", last.spi.toFixed(3), last.spi >= 1 ? "I rute" : last.spi >= 0.9 ? "Svak" : "Kritisk"],
          ["CPI (Kostnadsindeks)", last.cpi.toFixed(3), last.cpi >= 1 ? "I rute" : last.cpi >= 0.9 ? "Svak" : "Kritisk"],
          ["SV (Fremdriftsavvik)", krFormat(last.sv), last.sv >= 0 ? "Positivt" : "Negativt"],
          ["CV (Kostnadsavvik)", krFormat(last.cv), last.cv >= 0 ? "Positivt" : "Negativt"],
          ["Kumulativ SPI", cumSPI.toFixed(3), cumSPI >= 1 ? "I rute" : "Under plan"],
          ["Kumulativ CPI", cumCPI.toFixed(3), cumCPI >= 1 ? "I rute" : "Over budsjett"],
        ],
        styles: { fontSize: 9, fontStyle: "normal" },
        headStyles: { fillColor: [0, 81, 71], textColor: 255, fontStyle: "bold" },
      });
    }

    // Period table
    const afterKpi = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable?.finalY ?? 80;

    doc.setFont("helvetica", "bold");
    doc.setFontSize(11);
    doc.setTextColor(30, 41, 59);
    doc.text("Periodedata", 14, afterKpi + 12);

    autoTable(doc, {
      startY: afterKpi + 16,
      head: [["Periode", "PV (kr)", "EV (kr)", "AC (kr)", "SPI", "CPI", "SV (kr)", "CV (kr)"]],
      body: calcRows.map((r) => [
        r.periode,
        r.pv.toLocaleString("nb-NO"),
        r.ev.toLocaleString("nb-NO"),
        r.ac.toLocaleString("nb-NO"),
        r.spi.toFixed(3),
        r.cpi.toFixed(3),
        r.sv.toLocaleString("nb-NO"),
        r.cv.toLocaleString("nb-NO"),
      ]),
      styles: { fontSize: 8 },
      headStyles: { fillColor: [0, 81, 71], textColor: 255, fontStyle: "bold" },
      alternateRowStyles: { fillColor: [248, 250, 252] },
    });

    // Footer
    const pageH = doc.internal.pageSize.getHeight();
    doc.setFont("helvetica", "normal");
    doc.setFontSize(7);
    doc.setTextColor(150, 150, 150);
    doc.text("ByggNexus · EVM Dashboard · NS-ISO 21508 · Pedagogisk verktøy — ikke for profesjonell bruk uten kontroll", 14, pageH - 8);

    doc.save("evm-statusrapport.pdf");
  }, [calcRows, last, cumSPI, cumCPI, prosjektnavn, ansvarlig]);

  // Guide panel
  const guide = (
    <>
      <GuideSection title="Earned Value Management">
        <p style={{ marginBottom: "0.5rem" }}>
          EVM er en prosjektstyringsstrategi som integrerer <strong>omfang, tid og kostnad</strong> i ett rammeverk.
          Ved å sammenligne planlagt verdi (PV), opptjent verdi (EV) og faktiske kostnader (AC) får du et objektivt bilde av prosjektstatus.
        </p>
        <p>
          Metoden er standardisert i <strong>NS-ISO 21508</strong> og brukes i offentlige og private byggeprosjekter for å oppdage avvik tidlig og estimere sluttresultat.
        </p>
      </GuideSection>

      <GuideSection title="Formler">
        <GuideFormula>
          <p style={{ fontSize: "0.6875rem", fontWeight: 700, color: "#64748b", marginBottom: "0.375rem" }}>Fremdriftsindeks</p>
          <BlockMath math="\text{SPI} = \frac{EV}{PV}" />
          <p style={{ fontSize: "0.75rem", color: "#64748b" }}>SPI = 1 → i rute &nbsp;|&nbsp; {"<"} 1 → forsinket</p>
        </GuideFormula>

        <GuideFormula>
          <p style={{ fontSize: "0.6875rem", fontWeight: 700, color: "#64748b", marginBottom: "0.375rem" }}>Kostnadsindeks</p>
          <BlockMath math="\text{CPI} = \frac{EV}{AC}" />
          <p style={{ fontSize: "0.75rem", color: "#64748b" }}>CPI = 1 → i budsjett &nbsp;|&nbsp; {"<"} 1 → over budsjett</p>
        </GuideFormula>

        <GuideFormula>
          <p style={{ fontSize: "0.6875rem", fontWeight: 700, color: "#64748b", marginBottom: "0.375rem" }}>Avvik</p>
          <BlockMath math="\text{SV} = EV - PV \quad \text{CV} = EV - AC" />
        </GuideFormula>

        <GuideFormula>
          <p style={{ fontSize: "0.6875rem", fontWeight: 700, color: "#64748b", marginBottom: "0.375rem" }}>Estimert sluttkostnad</p>
          <BlockMath math="\text{EAC} = \frac{BAC}{CPI}" />
          <p style={{ fontSize: "0.75rem", color: "#64748b" }}>BAC = totalt budsjettert beløp</p>
        </GuideFormula>
      </GuideSection>

      <GuideSection title="Tolkningsguide">
        <div style={{ display: "flex", flexDirection: "column", gap: "0.375rem" }}>
          {[
            { label: "SPI ≥ 1.0", desc: "Foran eller i rute", color: "#16a34a" },
            { label: "SPI 0.9–0.99", desc: "Svakt bak plan", color: "#d97706" },
            { label: "SPI < 0.9", desc: "Kritisk forsinkelse", color: "#dc2626" },
            { label: "CPI ≥ 1.0", desc: "Under eller i budsjett", color: "#16a34a" },
            { label: "CPI < 1.0", desc: "Over budsjett", color: "#dc2626" },
          ].map(({ label, desc, color }) => (
            <div key={label} style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
              <span style={{ width: "0.5rem", height: "0.5rem", borderRadius: "50%", backgroundColor: color, flexShrink: 0 }} />
              <span style={{ fontWeight: 700, color }}>{label}</span>
              <span style={{ color: "#64748b" }}>— {desc}</span>
            </div>
          ))}
        </div>
      </GuideSection>

      <GuideSection title="Standard">
        <p style={{ fontSize: "0.75rem", fontFamily: "monospace", color: "#005147" }}>NS-ISO 21508:2018</p>
        <p style={{ marginTop: "0.25rem" }}>Earned Value Management in Project and Programme Management</p>
      </GuideSection>

      <GuideExampleButton
        label="Last inn 6-ukers byggeprosjekt"
        onClick={() => setPeriods(DEMO_6_PERIODS)}
      />
    </>
  );

  return (
    <EngineeringLayout
      title="EVM Dashboard"
      subtitle="Earned Value Management — fremdrift og kostnadskontroll"
      standard="NS-ISO 21508"
      category="Økonomi & Kontroll"
      categoryHref="/kalkulatorer"
      guide={guide}
    >
      {/* ── Metadata ── */}
      <Card>
        <div style={{ display: "flex", gap: "1.5rem", marginBottom: "1rem", flexWrap: "wrap" }}>
          {[
            { label: "Prosjektnavn", value: prosjektnavn, setter: setProsjektnavn, placeholder: "Navn på prosjekt…" },
            { label: "Ansvarlig",    value: ansvarlig,    setter: setAnsvarlig,    placeholder: "Navn på ansvarlig…" },
          ].map(({ label, value, setter, placeholder }) => (
            <div key={label} style={{ flex: 1, minWidth: "180px" }}>
              <label style={{ fontSize: "0.625rem", fontWeight: 700, letterSpacing: "0.07em", textTransform: "uppercase" as const, color: "#64748b", display: "block", marginBottom: "0.25rem" }}>
                {label}
              </label>
              <input
                type="text"
                value={value}
                onChange={(e) => setter(e.target.value)}
                placeholder={placeholder}
                style={{ ...inputStyle, border: "none", borderBottom: "1.5px solid rgba(0,81,71,0.2)", borderRadius: 0, backgroundColor: "transparent", padding: "0.25rem 0" }}
                onFocus={(e) => (e.currentTarget.style.borderBottomColor = "#005147")}
                onBlur={(e)  => (e.currentTarget.style.borderBottomColor = "rgba(0,81,71,0.2)")}
              />
            </div>
          ))}
        </div>
      </Card>

      {/* ── Period input table ──────────────────────────────────────────────── */}
      <Card>
        <SectionLabel>Periodedata — PV, EV og AC per periode</SectionLabel>
        <div style={{ overflowX: "auto" }}>
          <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "0.8125rem", minWidth: "620px" }}>
            <thead>
              <tr>
                {["Periode", "PV (kr)", "EV (kr)", "AC (kr)", "SPI", "CPI", "SV", "CV", ""].map((h) => (
                  <th
                    key={h}
                    style={{
                      padding: "0.5rem 0.5rem",
                      textAlign: h === "Periode" || h === "" ? "left" : "center",
                      fontWeight: 700,
                      color: "#64748b",
                      fontSize: "0.65rem",
                      textTransform: "uppercase",
                      letterSpacing: "0.04em",
                      borderBottom: "1.5px solid rgba(0,81,71,0.12)",
                      whiteSpace: "nowrap",
                    }}
                  >
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {calcRows.map((row, idx) => (
                <tr
                  key={row.id}
                  style={{
                    backgroundColor: idx % 2 === 0 ? "transparent" : "rgba(0,81,71,0.025)",
                  }}
                >
                  {/* Periode */}
                  <td style={{ padding: "0.375rem 0.375rem" }}>
                    <input
                      type="text"
                      value={row.periode}
                      onChange={(e) => updateRow(row.id, "periode", e.target.value)}
                      style={{ ...inputStyle, minWidth: "80px" }}
                    />
                  </td>
                  {/* PV */}
                  <td style={{ padding: "0.375rem 0.375rem" }}>
                    <input
                      type="number"
                      value={row.pv}
                      onChange={(e) => updateRow(row.id, "pv", e.target.value)}
                      style={{ ...inputStyle, minWidth: "90px", textAlign: "right" }}
                      min="0"
                    />
                  </td>
                  {/* EV */}
                  <td style={{ padding: "0.375rem 0.375rem" }}>
                    <input
                      type="number"
                      value={row.ev}
                      onChange={(e) => updateRow(row.id, "ev", e.target.value)}
                      style={{ ...inputStyle, minWidth: "90px", textAlign: "right" }}
                      min="0"
                    />
                  </td>
                  {/* AC */}
                  <td style={{ padding: "0.375rem 0.375rem" }}>
                    <input
                      type="number"
                      value={row.ac}
                      onChange={(e) => updateRow(row.id, "ac", e.target.value)}
                      style={{ ...inputStyle, minWidth: "90px", textAlign: "right" }}
                      min="0"
                    />
                  </td>
                  {/* SPI */}
                  <td style={{ padding: "0.375rem 0.5rem", textAlign: "center", fontWeight: 700, color: kpiColor(row.spi), fontVariantNumeric: "tabular-nums" }}>
                    {row.spi.toFixed(2)}
                  </td>
                  {/* CPI */}
                  <td style={{ padding: "0.375rem 0.5rem", textAlign: "center", fontWeight: 700, color: kpiColor(row.cpi), fontVariantNumeric: "tabular-nums" }}>
                    {row.cpi.toFixed(2)}
                  </td>
                  {/* SV */}
                  <td style={{ padding: "0.375rem 0.5rem", textAlign: "center", color: row.sv >= 0 ? "#16a34a" : "#dc2626", fontWeight: 600, fontSize: "0.75rem", fontVariantNumeric: "tabular-nums", whiteSpace: "nowrap" }}>
                    {row.sv >= 0 ? "+" : ""}{(row.sv / 1000).toFixed(0)}k
                  </td>
                  {/* CV */}
                  <td style={{ padding: "0.375rem 0.5rem", textAlign: "center", color: row.cv >= 0 ? "#16a34a" : "#dc2626", fontWeight: 600, fontSize: "0.75rem", fontVariantNumeric: "tabular-nums", whiteSpace: "nowrap" }}>
                    {row.cv >= 0 ? "+" : ""}{(row.cv / 1000).toFixed(0)}k
                  </td>
                  {/* Delete */}
                  <td style={{ padding: "0.375rem 0.25rem" }}>
                    <button
                      onClick={() => removeRow(row.id)}
                      title="Fjern rad"
                      style={{
                        background: "none",
                        border: "none",
                        cursor: "pointer",
                        color: "#94a3b8",
                        padding: "0.25rem",
                        display: "flex",
                        alignItems: "center",
                        borderRadius: "0.25rem",
                      }}
                      onMouseEnter={(e) => (e.currentTarget.style.color = "#dc2626")}
                      onMouseLeave={(e) => (e.currentTarget.style.color = "#94a3b8")}
                    >
                      <span className="material-symbols-outlined" style={{ fontSize: "1rem" }}>delete</span>
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div style={{ display: "flex", gap: "0.625rem", marginTop: "0.875rem", flexWrap: "wrap" }}>
          <button
            onClick={addRow}
            style={{
              padding: "0.5rem 1rem",
              borderRadius: "0.5rem",
              border: "1.5px solid rgba(0,81,71,0.25)",
              backgroundColor: "transparent",
              color: "#005147",
              fontSize: "0.8125rem",
              fontWeight: 600,
              fontFamily: "Manrope, sans-serif",
              cursor: "pointer",
              display: "flex",
              alignItems: "center",
              gap: "0.375rem",
            }}
            onMouseEnter={(e) => (e.currentTarget.style.backgroundColor = "rgba(0,81,71,0.06)")}
            onMouseLeave={(e) => (e.currentTarget.style.backgroundColor = "transparent")}
          >
            <span className="material-symbols-outlined" style={{ fontSize: "15px" }}>add</span>
            Legg til periode
          </button>

          {user && draftStatus !== "idle" && (
            <span style={{ fontSize: "0.65rem", color: draftStatus === "saved" ? "#16a34a" : "#94a3b8", display: "flex", alignItems: "center", gap: "0.25rem", marginLeft: "auto" }}>
              <span className="material-symbols-outlined" style={{ fontSize: "13px" }}>
                {draftStatus === "saved" ? "cloud_done" : "cloud_sync"}
              </span>
              {draftStatus === "saving" ? "Lagrer kladd…" : "Kladd lagret"}
            </span>
          )}
          <button
            onClick={exportPDF}
            style={{
              padding: "0.5rem 1rem",
              borderRadius: "0.5rem",
              border: "none",
              backgroundColor: "#723521",
              color: "white",
              fontSize: "0.8125rem",
              fontWeight: 700,
              fontFamily: "Manrope, sans-serif",
              cursor: "pointer",
              display: "flex",
              alignItems: "center",
              gap: "0.375rem",
              marginLeft: user && draftStatus !== "idle" ? undefined : "auto",
            }}
            onMouseEnter={(e) => (e.currentTarget.style.backgroundColor = "#5c2a19")}
            onMouseLeave={(e) => (e.currentTarget.style.backgroundColor = "#723521")}
          >
            <span className="material-symbols-outlined" style={{ fontSize: "15px" }}>download</span>
            Last ned Statusrapport (PDF)
          </button>
        </div>
      </Card>

      {/* ── KPI Cards ───────────────────────────────────────────────────────── */}
      {last && (
        <Card>
          <SectionLabel>KPI — siste periode: {last.periode}</SectionLabel>
          <div style={{ display: "flex", gap: "0.875rem", flexWrap: "wrap", marginBottom: "0.875rem" }}>
            <KpiCard label="SPI — Fremdrift" value={last.spi} sub={`Periode ${last.periode}`} />
            <KpiCard label="CPI — Kostnad" value={last.cpi} sub={`Periode ${last.periode}`} />
            <KpiCard label="SPI — Kumulativ" value={cumSPI} sub="Alle perioder" />
            <KpiCard label="CPI — Kumulativ" value={cumCPI} sub="Alle perioder" />
          </div>

          {/* Summary row */}
          <div style={{ display: "flex", gap: "1.25rem", padding: "0.75rem 1rem", backgroundColor: "rgba(0,81,71,0.04)", borderRadius: "0.625rem", flexWrap: "wrap" }}>
            <div>
              <p style={{ fontSize: "0.6875rem", color: "#64748b", fontWeight: 600 }}>SV (siste)</p>
              <p style={{ fontSize: "1rem", fontWeight: 800, color: last.sv >= 0 ? "#16a34a" : "#dc2626", fontVariantNumeric: "tabular-nums" }}>
                {last.sv >= 0 ? "+" : ""}{krFormat(last.sv)}
              </p>
            </div>
            <div>
              <p style={{ fontSize: "0.6875rem", color: "#64748b", fontWeight: 600 }}>CV (siste)</p>
              <p style={{ fontSize: "1rem", fontWeight: 800, color: last.cv >= 0 ? "#16a34a" : "#dc2626", fontVariantNumeric: "tabular-nums" }}>
                {last.cv >= 0 ? "+" : ""}{krFormat(last.cv)}
              </p>
            </div>
            <div>
              <p style={{ fontSize: "0.6875rem", color: "#64748b", fontWeight: 600 }}>PV totalt</p>
              <p style={{ fontSize: "1rem", fontWeight: 800, color: "#005147", fontVariantNumeric: "tabular-nums" }}>
                {krFormat(periods.reduce((s, r) => s + r.pv, 0))}
              </p>
            </div>
            <div>
              <p style={{ fontSize: "0.6875rem", color: "#64748b", fontWeight: 600 }}>AC totalt</p>
              <p style={{ fontSize: "1rem", fontWeight: 800, color: "#723521", fontVariantNumeric: "tabular-nums" }}>
                {krFormat(periods.reduce((s, r) => s + r.ac, 0))}
              </p>
            </div>
          </div>
        </Card>
      )}

      {/* ── S-curve chart ───────────────────────────────────────────────────── */}
      <Card>
        <SectionLabel>S-kurve — kumulativ PV, EV og AC</SectionLabel>
        {chartData.length > 0 ? (
          <ResponsiveContainer width="100%" height={280}>
            <LineChart data={chartData} margin={{ top: 8, right: 16, left: 8, bottom: 4 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(0,81,71,0.1)" />
              <XAxis
                dataKey="name"
                tick={{ fontSize: 11, fontFamily: "Manrope, sans-serif", fill: "#64748b" }}
                axisLine={{ stroke: "rgba(0,81,71,0.15)" }}
                tickLine={false}
              />
              <YAxis
                tickFormatter={(v: number) => `${(v / 1000).toFixed(0)}k`}
                tick={{ fontSize: 10, fontFamily: "Manrope, sans-serif", fill: "#64748b" }}
                axisLine={false}
                tickLine={false}
              />
              <Tooltip
                // eslint-disable-next-line @typescript-eslint/no-explicit-any
                formatter={(value: any, name: any) => [krFormat(Number(value ?? 0)), String(name ?? "")]}
                contentStyle={{
                  borderRadius: "0.625rem",
                  border: "1px solid rgba(0,81,71,0.15)",
                  fontFamily: "Manrope, sans-serif",
                  fontSize: "0.8125rem",
                  backgroundColor: "#fdfcfb",
                }}
              />
              <Legend
                wrapperStyle={{ fontSize: "0.75rem", fontFamily: "Manrope, sans-serif", paddingTop: "0.5rem" }}
              />
              <Line type="monotone" dataKey="PV" stroke="#005147" strokeWidth={2.5} dot={{ r: 4, fill: "#005147" }} name="PV (Planlagt verdi)" />
              <Line type="monotone" dataKey="EV" stroke="#0891b2" strokeWidth={2.5} dot={{ r: 4, fill: "#0891b2" }} name="EV (Opptjent verdi)" />
              <Line type="monotone" dataKey="AC" stroke="#723521" strokeWidth={2.5} dot={{ r: 4, fill: "#723521" }} name="AC (Faktisk kostnad)" />
            </LineChart>
          </ResponsiveContainer>
        ) : (
          <div style={{ height: 280, display: "flex", alignItems: "center", justifyContent: "center", color: "#94a3b8", fontSize: "0.875rem" }}>
            Legg til perioder for å vise S-kurven
          </div>
        )}

        <div style={{ marginTop: "0.75rem", display: "flex", gap: "1rem", flexWrap: "wrap" }}>
          {[
            { color: "#005147", label: "PV — Planlagt verdi (Baseline)" },
            { color: "#0891b2", label: "EV — Opptjent verdi (Fremdrift)" },
            { color: "#723521", label: "AC — Faktisk kostnad (Forbruk)" },
          ].map(({ color, label }) => (
            <div key={label} style={{ display: "flex", alignItems: "center", gap: "0.375rem" }}>
              <div style={{ width: "1.25rem", height: "2.5px", backgroundColor: color, borderRadius: "9999px" }} />
              <span style={{ fontSize: "0.7rem", color: "#64748b" }}>{label}</span>
            </div>
          ))}
        </div>
      </Card>

      {/* ── Vis beregning accordion ─────────────────────────────────────────── */}
      {last && (
        <Card>
          <SectionLabel>Trinnvis beregning</SectionLabel>
          <VisBeregning last={last} />
        </Card>
      )}

      {/* ── Disclaimer ─────────────────────────────────────────────────────── */}
      <div style={{
        padding: "0.875rem 1.125rem",
        backgroundColor: "rgba(0,81,71,0.03)",
        borderRadius: "0.75rem",
        borderLeft: "3px solid rgba(0,81,71,0.2)",
      }}>
        <p style={{ fontSize: "0.7rem", color: "#64748b", lineHeight: 1.65 }}>
          <strong style={{ color: "#475569" }}>Merk:</strong>{" "}
          Dette er et pedagogisk verktøy for studenter. Alle kritiske beregninger i reelle prosjekter må kontrolleres mot NS-ISO 21508 og utføres av ansvarlig prosjekterende.
        </p>
      </div>
    </EngineeringLayout>
  );
}
