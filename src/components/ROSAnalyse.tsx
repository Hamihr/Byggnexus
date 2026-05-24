"use client";
import { useState, useEffect, useMemo, useCallback } from "react";
import { useRouter } from "next/navigation";
import { useProjectSync } from "@/hooks/useProjectSync";
import { AnimatedTbody, AnimatedRow } from "@/components/AnimatedTable";
import { MotionButton } from "@/components/MotionButton";
import { onAuthStateChanged, type User } from "firebase/auth";
import { auth } from "@/lib/firebase";
import { useFirestoreDraft, type DraftStatus } from "@/hooks/useFirestoreDraft";
import { PieChart, Pie, Cell, Tooltip, ResponsiveContainer } from "recharts";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import { drawPDFHeader } from "@/lib/pdfUtils";

/* ─── Typer ──────────────────────────────────────────────────────────────── */
type StatusType = "planlagt" | "pågår" | "gjennomført";
type FilterType  = "alle" | "høy" | "middels" | "lav";

interface ROSRad {
  id: string;
  aktivitet: string;
  faremoment: string;
  s: number;
  k: number;
  tiltak: string;
  ansvarlig: string;
  frist: string;
  status: StatusType;
  s_ny: number;
  k_ny: number;
}

/* ─── Hjelpere ───────────────────────────────────────────────────────────── */
function lagId() { return Math.random().toString(36).slice(2, 9); }

function lagRad(overrides?: Partial<ROSRad>): ROSRad {
  return {
    id: lagId(), aktivitet: "", faremoment: "",
    s: 1, k: 1, tiltak: "", ansvarlig: "",
    frist: "", status: "planlagt", s_ny: 1, k_ny: 1,
    ...overrides,
  };
}

function risikofarge(r: number): { bg: string; text: string } {
  if (r >= 15) return { bg: "#fee2e2", text: "#dc2626" };
  if (r >= 8)  return { bg: "#fef3c7", text: "#d97706" };
  return             { bg: "#dcfce7", text: "#16a34a" };
}
function risikoLabel(r: number): string {
  if (r >= 15) return "HØY";
  if (r >= 8)  return "MIDDELS";
  return "LAV";
}
function statusFarge(s: StatusType): { bg: string; text: string; border: string } {
  if (s === "gjennomført") return { bg: "#dcfce7", text: "#16a34a", border: "#86efac" };
  if (s === "pågår")       return { bg: "#fef3c7", text: "#d97706", border: "#fde68a" };
  return                          { bg: "#eff6ff", text: "#1d4ed8", border: "#bfdbfe" };
}
function statusLabel(s: StatusType): string {
  if (s === "gjennomført") return "Gjennomført";
  if (s === "pågår")       return "Pågår";
  return "Planlagt";
}
function hexToRgb(hex: string): [number, number, number] {
  return [parseInt(hex.slice(1,3),16), parseInt(hex.slice(3,5),16), parseInt(hex.slice(5,7),16)];
}

/* ─── Standardrad ────────────────────────────────────────────────────────── */
const STANDARD_RAD = lagRad({
  aktivitet: "Arbeid i høyden", faremoment: "Fall fra stillas",
  s: 2, k: 5, tiltak: "Fallsikring, sikkerhetsnett, verneutstyr",
  ansvarlig: "Arbeidsleder", status: "planlagt", s_ny: 1, k_ny: 2,
});

const TEAL       = "#005147";
const TEAL_LIGHT = "rgba(0,81,71,0.07)";
const PIE_COLORS = ["#dc2626", "#d97706", "#16a34a"];

/* ─── PDF-eksport ────────────────────────────────────────────────────────── */
function eksporterROSPDF(
  rader: ROSRad[], prosjektNavn: string, prosjektDato: string, ansvarlig: string
) {
  const doc = new jsPDF({ orientation: "landscape", format: "a4" });
  const W = doc.internal.pageSize.getWidth();
  const H = doc.internal.pageSize.getHeight();
  const margin = 14;
  const TEAL_RGB: [number, number, number] = [0, 81, 71];

  const datoDisplay = prosjektDato
    ? prosjektDato.split("-").reverse().join(".")
    : new Date().toLocaleDateString("nb-NO");

  drawPDFHeader(doc, "ROS-analyse", datoDisplay, W);

  let y = 24;
  doc.setFontSize(8); doc.setTextColor(40, 40, 40);
  doc.setFont("helvetica", "bold"); doc.text("Prosjekt:", margin, y);
  doc.setFont("helvetica", "normal"); doc.text(prosjektNavn || "—", margin + 28, y);
  doc.setFont("helvetica", "bold"); doc.text("Ansvarlig:", margin + 120, y);
  doc.setFont("helvetica", "normal"); doc.text(ansvarlig || "—", margin + 150, y);
  doc.setFont("helvetica", "bold"); doc.text("Standard:", margin + 200, y);
  doc.setFont("helvetica", "normal"); doc.text("NS 5814:2021 · ISO 31000", margin + 225, y);
  y += 6;

  // Nøkkeltall-bokser
  const stats = [
    { label: "Totalt", value: rader.length, color: TEAL },
    { label: "HØY risiko", value: rader.filter(r => r.s * r.k >= 15).length, color: "#dc2626" },
    { label: "MIDDELS", value: rader.filter(r => { const v=r.s*r.k; return v>=8&&v<15; }).length, color: "#d97706" },
    { label: "LAV risiko", value: rader.filter(r => r.s * r.k < 8).length, color: "#16a34a" },
    { label: "Gjennomført", value: rader.filter(r => r.status === "gjennomført").length, color: "#1d4ed8" },
  ];
  stats.forEach((kr, i) => {
    const bx = margin + i * 52;
    doc.setFillColor(240, 248, 246);
    doc.roundedRect(bx, y, 48, 14, 2, 2, "F");
    const [cr, cg, cb] = hexToRgb(kr.color);
    doc.setTextColor(cr, cg, cb);
    doc.setFont("helvetica", "bold"); doc.setFontSize(11);
    doc.text(String(kr.value), bx + 3, y + 9);
    doc.setTextColor(100, 100, 100);
    doc.setFont("helvetica", "normal"); doc.setFontSize(6.5);
    doc.text(kr.label, bx + 3, y + 13);
  });
  y += 19;

  autoTable(doc, {
    startY: y,
    head: [
      [
        { content: "Nr",         rowSpan: 2, styles: { valign: "middle", halign: "center" } },
        { content: "Aktivitet",  rowSpan: 2, styles: { valign: "middle" } },
        { content: "Faremoment", rowSpan: 2, styles: { valign: "middle" } },
        { content: "Før tiltak", colSpan: 3, styles: { halign: "center" } },
        { content: "Tiltak / Barrierer", rowSpan: 2, styles: { valign: "middle" } },
        { content: "Ansvarlig",  rowSpan: 2, styles: { valign: "middle" } },
        { content: "Frist",      rowSpan: 2, styles: { valign: "middle", halign: "center" } },
        { content: "Status",     rowSpan: 2, styles: { valign: "middle", halign: "center" } },
        { content: "Etter tiltak", colSpan: 3, styles: { halign: "center" } },
      ],
      [
        { content: "S", styles: { halign: "center" } },
        { content: "K", styles: { halign: "center" } },
        { content: "R",  styles: { halign: "center" } },
        { content: "S",  styles: { halign: "center" } },
        { content: "K",  styles: { halign: "center" } },
        { content: "R",  styles: { halign: "center" } },
      ],
    ],
    body: rader.map((r, i) => {
      const risk   = r.s   * r.k;
      const riskNy = r.s_ny * r.k_ny;
      return [
        i + 1,
        r.aktivitet  || "—",
        r.faremoment || "—",
        r.s, r.k, risk,
        r.tiltak    || "—",
        r.ansvarlig || "—",
        r.frist     || "—",
        statusLabel(r.status),
        r.s_ny, r.k_ny, riskNy,
      ];
    }),
    styles:           { fontSize: 6.5, cellPadding: 1.5 },
    headStyles:       { fillColor: TEAL_RGB, textColor: [255,255,255], fontSize: 6.5, fontStyle: "bold" },
    bodyStyles:       { textColor: [50,50,50] },
    alternateRowStyles: { fillColor: [248,252,251] },
    columnStyles: {
      0:  { halign: "center", cellWidth: 8  },
      1:  { cellWidth: 27 },
      2:  { cellWidth: 27 },
      3:  { halign: "center", cellWidth: 7  },
      4:  { halign: "center", cellWidth: 7  },
      5:  { halign: "center", cellWidth: 11 },
      6:  { cellWidth: 45 },
      7:  { cellWidth: 20 },
      8:  { halign: "center", cellWidth: 16 },
      9:  { halign: "center", cellWidth: 16 },
      10: { halign: "center", cellWidth: 7  },
      11: { halign: "center", cellWidth: 7  },
      12: { halign: "center", cellWidth: 11 },
    },
    didDrawCell: (data) => {
      // Fargelegg R-kolonnene (indeks 5 og 12)
      if (data.section === "body" && (data.column.index === 5 || data.column.index === 12)) {
        const val = Number(data.cell.raw ?? 0);
        const f = risikofarge(val);
        const [r, g, b] = hexToRgb(f.bg);
        doc.setFillColor(r, g, b);
        doc.rect(data.cell.x, data.cell.y, data.cell.width, data.cell.height, "F");
        const [tr, tg, tb] = hexToRgb(f.text);
        doc.setTextColor(tr, tg, tb);
        doc.setFont("helvetica", "bold"); doc.setFontSize(6.5);
        doc.text(
          String(data.cell.raw ?? ""),
          data.cell.x + data.cell.width / 2,
          data.cell.y + data.cell.height / 2 + 2,
          { align: "center" }
        );
      }
      // Fargelegg Status-kolonne (indeks 9)
      if (data.section === "body" && data.column.index === 9) {
        const txt = String(data.cell.raw ?? "");
        const sMap: Record<string, { bg: string; text: string }> = {
          "Gjennomført": { bg: "#dcfce7", text: "#16a34a" },
          "Pågår":       { bg: "#fef3c7", text: "#d97706" },
          "Planlagt":    { bg: "#eff6ff", text: "#1d4ed8" },
        };
        const c = sMap[txt];
        if (c) {
          const [r, g, b] = hexToRgb(c.bg);
          doc.setFillColor(r, g, b);
          doc.rect(data.cell.x, data.cell.y, data.cell.width, data.cell.height, "F");
          const [tr, tg, tb] = hexToRgb(c.text);
          doc.setTextColor(tr, tg, tb);
          doc.setFont("helvetica", "bold"); doc.setFontSize(6);
          doc.text(txt, data.cell.x + data.cell.width / 2, data.cell.y + data.cell.height / 2 + 2, { align: "center" });
        }
      }
    },
    didDrawPage: (data) => {
      drawPDFHeader(doc, "ROS-analyse", datoDisplay, W);
      doc.setFontSize(7); doc.setTextColor(160, 160, 160);
      doc.text(`Side ${data.pageNumber}`, margin, H - 5);
      doc.text("ByggNexus · NS 5814:2021 · ISO 31000", W - margin, H - 5, { align: "right" });
    },
    margin: { left: margin, right: margin, top: 22 },
  });

  const safe = (s: string) => s.replace(/[^a-zA-Z0-9æøåÆØÅ]/g, "_").slice(0, 30);
  doc.save(`ByggNexus_ROS_${safe(prosjektNavn || "Ukjent")}_${datoDisplay.replace(/\./g, "-")}.pdf`);
}

/* ─── Komponent ──────────────────────────────────────────────────────────── */
export default function ROSAnalyse() {
  const router = useRouter();
  const { prosjektNavn, setNavn, prosjektDato, setDato } = useProjectSync();
  const [hydrated, setHydrated]   = useState(false);
  const [ansvarlig, setAnsvarlig] = useState("");
  const [rader, setRader]         = useState<ROSRad[]>([STANDARD_RAD]);
  const [pdfLaster, setPdfLaster] = useState(false);
  const [filter, setFilter]       = useState<FilterType>("alle");
  const [user, setUser]           = useState<User | null>(null);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, setUser);
    return () => unsub();
  }, []);

  const draftData = useMemo(() => ({ ansvarlig, rader }), [ansvarlig, rader]);

  const handleDraftLoad = useCallback((draft: Partial<typeof draftData>) => {
    if (draft.ansvarlig !== undefined) setAnsvarlig(draft.ansvarlig);
    if (Array.isArray(draft.rader)) {
      // Migrer gamle rader (uten nye felt) til ny struktur
      setRader(draft.rader.map(r => ({ ...lagRad(), ...r })));
    }
  }, []);

  const draftStatus: DraftStatus = useFirestoreDraft("ros", user?.uid ?? null, draftData, handleDraftLoad);

  /* ── sessionStorage ── */
  useEffect(() => {
    try {
      const raw = sessionStorage.getItem("ros-v2");
      if (raw) {
        const p = JSON.parse(raw);
        if (p.ansvarlig !== undefined) setAnsvarlig(p.ansvarlig);
        if (Array.isArray(p.rader) && p.rader.length)
          setRader(p.rader.map((r: Partial<ROSRad>) => ({ ...lagRad(), ...r })));
      }
    } catch { /* ignoreres */ }
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try { sessionStorage.setItem("ros-v2", JSON.stringify({ ansvarlig, rader })); }
    catch { /* ignoreres */ }
  }, [hydrated, ansvarlig, rader]);

  /* ── Rad-operasjoner ── */
  function leggTilRad() { setRader(p => [...p, lagRad()]); }
  function fjernRad(id: string) { setRader(p => p.filter(r => r.id !== id)); }
  function oppdaterRad<K extends keyof ROSRad>(id: string, felt: K, val: ROSRad[K]) {
    setRader(p => p.map(r => r.id === id ? { ...r, [felt]: val } : r));
  }
  function nullstill() {
    if (!confirm("Nullstill hele analysen?")) return;
    setRader([{ ...STANDARD_RAD, id: lagId() }]);
    setAnsvarlig("");
    sessionStorage.removeItem("ros-v2");
  }
  function sendTilBowTie(rad: ROSRad) {
    sessionStorage.setItem("pending_bowtie_data", JSON.stringify({
      aktivitet: rad.aktivitet, faremoment: rad.faremoment,
    }));
    router.push("/bowtie");
  }

  /* ── PDF ── */
  async function handlePDF() {
    setPdfLaster(true);
    try { eksporterROSPDF(rader, prosjektNavn, prosjektDato, ansvarlig); }
    finally { setPdfLaster(false); }
  }

  /* ── Statistikk ── */
  const høyRisiko    = rader.filter(r => r.s * r.k >= 15).length;
  const middelRisiko = rader.filter(r => { const v = r.s * r.k; return v >= 8 && v < 15; }).length;
  const lavRisiko    = rader.filter(r => r.s * r.k < 8).length;
  const gjennomført  = rader.filter(r => r.status === "gjennomført").length;

  const pieData = [
    { name: "HØY",    value: høyRisiko },
    { name: "MIDDELS", value: middelRisiko },
    { name: "LAV",    value: lavRisiko },
  ].filter(d => d.value > 0);

  /* ── Filtrerte rader ── */
  const filtrerte = useMemo(() => {
    if (filter === "alle")    return rader;
    if (filter === "høy")     return rader.filter(r => r.s * r.k >= 15);
    if (filter === "middels") return rader.filter(r => { const v = r.s * r.k; return v >= 8 && v < 15; });
    return rader.filter(r => r.s * r.k < 8);
  }, [rader, filter]);

  /* ── Matrise-teller: antall risikoer per (s, k) ── */
  const matriseTeller = useMemo(() => {
    const m: Record<string, number> = {};
    rader.forEach(r => {
      const key = `${r.s}-${r.k}`;
      m[key] = (m[key] ?? 0) + 1;
    });
    return m;
  }, [rader]);

  return (
    <div style={{ maxWidth: "90rem", margin: "0 auto", padding: "2.5rem 2rem 4rem" }}>

      {/* ── Hero ── */}
      <div style={{
        borderRadius: "1.5rem",
        background: "linear-gradient(135deg, #004038 0%, #006b5e 100%)",
        padding: "2.5rem 2.5rem 2.25rem",
        marginBottom: "2rem",
        position: "relative", overflow: "hidden",
      }}>
        <div style={{
          position: "absolute", inset: 0, borderRadius: "1.5rem", pointerEvents: "none",
          backgroundImage: "linear-gradient(rgba(255,255,255,0.03) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.03) 1px, transparent 1px)",
          backgroundSize: "48px 48px",
        }} />
        <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", flexWrap: "wrap", gap: "1rem", position: "relative" }}>
          <div>
            <h1 style={{ fontSize: "clamp(1.375rem, 3vw, 1.875rem)", fontWeight: 800, color: "white", letterSpacing: "-0.025em", marginBottom: "0.5rem" }}>
              ROS-analyse
            </h1>
            <p style={{ fontSize: "0.875rem", color: "rgba(255,255,255,0.85)", maxWidth: "52rem", lineHeight: 1.75 }}>
              <strong style={{ color: "white" }}>Risiko- og Sårbarhetsanalyse</strong> — R&nbsp;=&nbsp;S&nbsp;×&nbsp;K,
              tiltak og residualrisiko dokumentert iht.&nbsp;
              <strong style={{ color: "white" }}>NS 5814:2021</strong> og <strong style={{ color: "white" }}>ISO 31000</strong>.
            </p>
          </div>
          <div style={{ display: "flex", gap: "0.625rem", flexWrap: "wrap", alignItems: "center" }}>
            <MotionButton onClick={leggTilRad} style={{
              display: "inline-flex", alignItems: "center", gap: "0.375rem",
              padding: "0.625rem 1.25rem", backgroundColor: "white", color: TEAL,
              borderRadius: "0.75rem", border: "none",
              fontSize: "0.875rem", fontWeight: 700, fontFamily: "Manrope, sans-serif",
            }}>
              <span className="material-symbols-outlined" style={{ fontSize: "18px" }}>add</span>
              Legg til rad
            </MotionButton>

            {user && draftStatus !== "idle" && (
              <span style={{ fontSize: "0.65rem", color: draftStatus === "saved" ? "#86efac" : "#94a3b8", display: "flex", alignItems: "center", gap: "0.25rem" }}>
                <span className="material-symbols-outlined" style={{ fontSize: "13px" }}>
                  {draftStatus === "saved" ? "cloud_done" : "cloud_sync"}
                </span>
                {draftStatus === "saving" ? "Lagrer kladd…" : "Kladd lagret"}
              </span>
            )}

            <MotionButton onClick={handlePDF} disabled={pdfLaster} style={{
              display: "inline-flex", alignItems: "center", gap: "0.375rem",
              padding: "0.625rem 1.25rem",
              backgroundColor: "rgba(255,255,255,0.15)", color: "white",
              borderRadius: "0.75rem", border: "1.5px solid rgba(255,255,255,0.35)",
              fontSize: "0.875rem", fontWeight: 600, fontFamily: "Manrope, sans-serif",
              opacity: pdfLaster ? 0.7 : 1,
            }}>
              <span className="material-symbols-outlined" style={{ fontSize: "18px" }}>
                {pdfLaster ? "hourglass_empty" : "picture_as_pdf"}
              </span>
              {pdfLaster ? "Genererer…" : "Eksporter PDF"}
            </MotionButton>

            <a href="/laer-ros" style={{
              display: "inline-flex", alignItems: "center", gap: "0.375rem",
              padding: "0.625rem 1rem", color: "rgba(255,255,255,0.75)",
              borderRadius: "0.75rem", border: "1.5px solid rgba(255,255,255,0.2)",
              fontSize: "0.8125rem", fontWeight: 500, textDecoration: "none",
            }}>
              <span className="material-symbols-outlined" style={{ fontSize: "16px" }}>auto_stories</span>
              Teori
            </a>

            <MotionButton onClick={nullstill} style={{
              display: "inline-flex", alignItems: "center", gap: "0.375rem",
              padding: "0.625rem 1rem", color: "rgba(255,255,255,0.65)",
              borderRadius: "0.75rem", border: "1.5px solid rgba(255,255,255,0.2)",
              backgroundColor: "transparent",
              fontSize: "0.8125rem", fontWeight: 500, fontFamily: "Manrope, sans-serif",
            }}>
              <span className="material-symbols-outlined" style={{ fontSize: "16px" }}>restart_alt</span>
              Nullstill
            </MotionButton>
          </div>
        </div>
      </div>

      {/* ── Statistikk: kort + donut ── */}
      <div style={{ display: "grid", gridTemplateColumns: "1fr auto", gap: "1rem", marginBottom: "2rem", alignItems: "start" }}>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(130px, 1fr))", gap: "0.875rem" }}>
          {[
            { label: "Totalt fareforhold", verdi: rader.length,    bg: "white",    accent: TEAL },
            { label: "HØY risiko (R ≥ 15)", verdi: høyRisiko,      bg: "#fee2e2",  accent: "#dc2626" },
            { label: "MIDDELS risiko",       verdi: middelRisiko,   bg: "#fef3c7",  accent: "#d97706" },
            { label: "LAV risiko (R ≤ 7)",   verdi: lavRisiko,      bg: "#dcfce7",  accent: "#16a34a" },
            { label: "Tiltak gjennomført",   verdi: gjennomført,    bg: "#eff6ff",  accent: "#1d4ed8" },
          ].map(k => (
            <div key={k.label} style={{
              backgroundColor: k.bg, borderRadius: "1rem",
              padding: "1.125rem 1.25rem",
              boxShadow: "0 1px 4px rgba(0,0,0,0.06)",
              border: "1.5px solid rgba(0,81,71,0.08)",
            }}>
              <div style={{ fontSize: "1.75rem", fontWeight: 800, color: k.accent, letterSpacing: "-0.04em", lineHeight: 1 }}>
                {k.verdi}
              </div>
              <div style={{ fontSize: "0.72rem", color: "#64748b", marginTop: "0.375rem", lineHeight: 1.4 }}>
                {k.label}
              </div>
            </div>
          ))}
        </div>

        {/* Donut chart */}
        {pieData.length > 0 && (
          <div style={{
            backgroundColor: "white", borderRadius: "1rem",
            border: "1.5px solid rgba(0,81,71,0.08)",
            padding: "0.75rem 1rem", width: "180px",
            boxShadow: "0 1px 4px rgba(0,0,0,0.06)",
          }}>
            <div style={{ fontSize: "0.68rem", fontWeight: 700, color: "#64748b", letterSpacing: "0.06em", textTransform: "uppercase", marginBottom: "0.5rem" }}>
              Fordeling
            </div>
            <ResponsiveContainer width="100%" height={120}>
              <PieChart>
                <Pie data={pieData} dataKey="value" cx="50%" cy="50%"
                  innerRadius={30} outerRadius={52} paddingAngle={2}>
                  {pieData.map((_, i) => <Cell key={i} fill={PIE_COLORS[i]} />)}
                </Pie>
                {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
                <Tooltip formatter={(v: any) => [v, ""]} />
              </PieChart>
            </ResponsiveContainer>
            <div style={{ display: "flex", flexDirection: "column", gap: "0.25rem", marginTop: "0.25rem" }}>
              {pieData.map((d, i) => (
                <div key={d.name} style={{ display: "flex", alignItems: "center", gap: "0.375rem", fontSize: "0.65rem" }}>
                  <div style={{ width: 8, height: 8, borderRadius: "2px", background: PIE_COLORS[i], flexShrink: 0 }} />
                  <span style={{ color: "#64748b" }}>{d.name}</span>
                  <span style={{ fontWeight: 700, color: PIE_COLORS[i], marginLeft: "auto" }}>{d.value}</span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* ── Prosjektinfo ── */}
      <div style={{
        backgroundColor: "white", borderRadius: "1rem",
        border: "1.5px solid rgba(0,81,71,0.12)", padding: "1.25rem 1.5rem",
        marginBottom: "1.25rem",
        display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: "1rem",
      }}>
        <div>
          <label style={{ display: "block", fontSize: "0.72rem", fontWeight: 700, color: "#64748b", letterSpacing: "0.06em", textTransform: "uppercase", marginBottom: "0.375rem" }}>
            Prosjektnavn <span style={{ color: TEAL, fontWeight: 500, textTransform: "none", letterSpacing: 0 }}>— synkronisert</span>
          </label>
          <input type="text" value={prosjektNavn} onChange={e => setNavn(e.target.value)}
            placeholder="F.eks. Nybygg Storgata 14" className="input-field"
            style={{ fontSize: "0.875rem" }} />
        </div>
        <div>
          <label style={{ display: "block", fontSize: "0.72rem", fontWeight: 700, color: "#64748b", letterSpacing: "0.06em", textTransform: "uppercase", marginBottom: "0.375rem" }}>
            Analysedato <span style={{ color: TEAL, fontWeight: 500, textTransform: "none", letterSpacing: 0 }}>— synkronisert</span>
          </label>
          <input type="date" value={prosjektDato} onChange={e => setDato(e.target.value)}
            className="input-field" style={{ fontSize: "0.875rem" }} />
        </div>
        <div>
          <label style={{ display: "block", fontSize: "0.72rem", fontWeight: 700, color: "#64748b", letterSpacing: "0.06em", textTransform: "uppercase", marginBottom: "0.375rem" }}>
            Ansvarlig person
          </label>
          <input type="text" value={ansvarlig} onChange={e => setAnsvarlig(e.target.value)}
            placeholder="Navn" className="input-field" style={{ fontSize: "0.875rem" }} />
        </div>
      </div>

      {/* ── Filter ── */}
      <div style={{ display: "flex", gap: "0.5rem", marginBottom: "0.875rem", flexWrap: "wrap", alignItems: "center" }}>
        <span style={{ fontSize: "0.72rem", color: "#64748b", fontWeight: 600 }}>Vis:</span>
        {([
          ["alle",    `Alle (${rader.length})`,           TEAL,      "white"],
          ["høy",    `HØY (${høyRisiko})`,               "#dc2626",  "#fee2e2"],
          ["middels",`MIDDELS (${middelRisiko})`,         "#d97706",  "#fef3c7"],
          ["lav",    `LAV (${lavRisiko})`,                "#16a34a",  "#dcfce7"],
        ] as [FilterType, string, string, string][]).map(([f, label, active, bg]) => (
          <button key={f} onClick={() => setFilter(f)} style={{
            padding: "0.35rem 0.875rem", borderRadius: "2rem",
            border: `1.5px solid ${filter === f ? active : "rgba(0,0,0,0.12)"}`,
            background: filter === f ? bg : "white",
            color: filter === f ? active : "#64748b",
            fontSize: "0.75rem", fontWeight: filter === f ? 700 : 500,
            cursor: "pointer", transition: "all 120ms",
          }}>
            {label}
          </button>
        ))}
      </div>

      {/* ── ROS-tabell ── */}
      <div style={{
        backgroundColor: "white", borderRadius: "1rem",
        border: "1.5px solid rgba(0,81,71,0.12)",
        overflow: "hidden", marginBottom: "1.5rem",
      }}>
        <div style={{ overflowX: "auto" }}>
          <table style={{ width: "100%", borderCollapse: "collapse", minWidth: "1200px" }}>
            <thead>
              {/* Header rad 1 */}
              <tr style={{ backgroundColor: TEAL }}>
                {[
                  { label: "Aktivitet",  w: "13%" },
                  { label: "Faremoment", w: "14%" },
                ].map(col => (
                  <th key={col.label} rowSpan={2} style={{
                    padding: "0.6rem 0.75rem", textAlign: "left",
                    fontSize: "0.68rem", fontWeight: 700, color: "white",
                    letterSpacing: "0.06em", textTransform: "uppercase",
                    width: col.w, verticalAlign: "middle",
                    borderBottom: "1px solid rgba(255,255,255,0.2)",
                  }}>{col.label}</th>
                ))}
                <th colSpan={3} style={{
                  padding: "0.4rem 0.75rem", textAlign: "center",
                  fontSize: "0.65rem", fontWeight: 700, color: "white",
                  letterSpacing: "0.06em", textTransform: "uppercase",
                  borderLeft: "1px solid rgba(255,255,255,0.25)",
                  borderBottom: "1px solid rgba(255,255,255,0.25)",
                  background: "rgba(0,0,0,0.15)",
                }}>FØR TILTAK</th>
                {[
                  { label: "Tiltak / Barrierer", w: "auto" },
                  { label: "Ansvarlig",           w: "10%" },
                  { label: "Frist",               w: "7%" },
                  { label: "Status",              w: "8%" },
                ].map(col => (
                  <th key={col.label} rowSpan={2} style={{
                    padding: "0.6rem 0.75rem", textAlign: "left",
                    fontSize: "0.68rem", fontWeight: 700, color: "white",
                    letterSpacing: "0.06em", textTransform: "uppercase",
                    width: col.w, verticalAlign: "middle",
                    borderLeft: "1px solid rgba(255,255,255,0.15)",
                    borderBottom: "1px solid rgba(255,255,255,0.2)",
                  }}>{col.label}</th>
                ))}
                <th colSpan={3} style={{
                  padding: "0.4rem 0.75rem", textAlign: "center",
                  fontSize: "0.65rem", fontWeight: 700, color: "white",
                  letterSpacing: "0.06em", textTransform: "uppercase",
                  borderLeft: "1px solid rgba(255,255,255,0.25)",
                  borderBottom: "1px solid rgba(255,255,255,0.25)",
                  background: "rgba(0,0,0,0.15)",
                }}>ETTER TILTAK</th>
                <th rowSpan={2} style={{ width: "40px", borderBottom: "1px solid rgba(255,255,255,0.2)", verticalAlign: "middle" }} />
                <th rowSpan={2} style={{ width: "50px", fontSize: "0.6rem", color: "rgba(255,255,255,0.7)", fontWeight: 600, textAlign: "center", verticalAlign: "middle", borderBottom: "1px solid rgba(255,255,255,0.2)" }}>BowTie</th>
              </tr>
              {/* Header rad 2 */}
              <tr style={{ backgroundColor: TEAL }}>
                {["S", "K", "R"].map(h => (
                  <th key={`før-${h}`} style={{
                    padding: "0.3rem 0.25rem", textAlign: "center", width: "52px",
                    fontSize: "0.72rem", fontWeight: 700, color: "rgba(255,255,255,0.9)",
                    borderLeft: h === "S" ? "1px solid rgba(255,255,255,0.25)" : "none",
                  }}>{h}</th>
                ))}
                {["S", "K", "R"].map(h => (
                  <th key={`etter-${h}`} style={{
                    padding: "0.3rem 0.25rem", textAlign: "center", width: "52px",
                    fontSize: "0.72rem", fontWeight: 700, color: "rgba(255,255,255,0.9)",
                    borderLeft: h === "S" ? "1px solid rgba(255,255,255,0.25)" : "none",
                  }}>{h}</th>
                ))}
              </tr>
            </thead>
            <AnimatedTbody animationKey={rader.length}>
              {filtrerte.map((rad, idx) => {
                const risk   = rad.s   * rad.k;
                const riskNy = rad.s_ny * rad.k_ny;
                const farger   = risikofarge(risk);
                const fargerNy = risikofarge(riskNy);
                const sfarge   = statusFarge(rad.status);
                const isEven   = idx % 2 === 0;
                const rowBg    = isEven ? "white" : "rgba(0,81,71,0.02)";
                const tdSt: React.CSSProperties = {
                  padding: "0.45rem 0.75rem", background: rowBg, verticalAlign: "middle",
                };
                const inputSt: React.CSSProperties = {
                  width: "100%", border: "none", background: "transparent",
                  fontSize: "0.8rem", fontFamily: "Manrope, sans-serif",
                  color: "#1e293b", outline: "none",
                };
                return (
                  <AnimatedRow key={rad.id} style={{ backgroundColor: rowBg }}>
                    {/* Aktivitet */}
                    <td style={tdSt}>
                      <input value={rad.aktivitet}
                        onChange={e => oppdaterRad(rad.id, "aktivitet", e.target.value)}
                        placeholder="Beskriv aktivitet…" style={inputSt}
                        onFocus={e => (e.currentTarget.style.backgroundColor = TEAL_LIGHT)}
                        onBlur={e => (e.currentTarget.style.backgroundColor = "transparent")} />
                    </td>
                    {/* Faremoment */}
                    <td style={tdSt}>
                      <input value={rad.faremoment}
                        onChange={e => oppdaterRad(rad.id, "faremoment", e.target.value)}
                        placeholder="Identifiser fare…" style={inputSt}
                        onFocus={e => (e.currentTarget.style.backgroundColor = TEAL_LIGHT)}
                        onBlur={e => (e.currentTarget.style.backgroundColor = "transparent")} />
                    </td>
                    {/* S, K */}
                    {(["s", "k"] as const).map(felt => (
                      <td key={felt} style={{ ...tdSt, textAlign: "center", padding: "0.45rem 0.2rem",
                        borderLeft: felt === "s" ? "1px solid rgba(0,81,71,0.1)" : "none" }}>
                        <select value={rad[felt]}
                          onChange={e => oppdaterRad(rad.id, felt, Number(e.target.value))}
                          style={{
                            width: "44px", textAlign: "center",
                            border: "1.5px solid rgba(0,81,71,0.2)",
                            borderRadius: "0.5rem", padding: "0.2rem",
                            fontSize: "0.875rem", fontWeight: 700,
                            color: TEAL, backgroundColor: "white", cursor: "pointer",
                          }}>
                          {[1,2,3,4,5].map(v => <option key={v} value={v}>{v}</option>)}
                        </select>
                      </td>
                    ))}
                    {/* R før */}
                    <td style={{ ...tdSt, textAlign: "center", padding: "0.45rem 0.2rem" }}>
                      <div style={{
                        display: "inline-flex", flexDirection: "column", alignItems: "center",
                        backgroundColor: farger.bg, color: farger.text,
                        borderRadius: "0.5rem", padding: "0.2rem 0.5rem", minWidth: "54px",
                      }}>
                        <span style={{ fontSize: "1rem", fontWeight: 800, lineHeight: 1.1 }}>{risk}</span>
                        <span style={{ fontSize: "0.55rem", fontWeight: 700, letterSpacing: "0.05em" }}>{risikoLabel(risk)}</span>
                      </div>
                    </td>
                    {/* Tiltak */}
                    <td style={{ ...tdSt, borderLeft: "1px solid rgba(0,81,71,0.1)" }}>
                      <input value={rad.tiltak}
                        onChange={e => oppdaterRad(rad.id, "tiltak", e.target.value)}
                        placeholder="Beskriv tiltak…" style={inputSt}
                        onFocus={e => (e.currentTarget.style.backgroundColor = TEAL_LIGHT)}
                        onBlur={e => (e.currentTarget.style.backgroundColor = "transparent")} />
                    </td>
                    {/* Ansvarlig */}
                    <td style={{ ...tdSt, borderLeft: "1px solid rgba(0,81,71,0.08)" }}>
                      <input value={rad.ansvarlig}
                        onChange={e => oppdaterRad(rad.id, "ansvarlig", e.target.value)}
                        placeholder="Navn" style={inputSt}
                        onFocus={e => (e.currentTarget.style.backgroundColor = TEAL_LIGHT)}
                        onBlur={e => (e.currentTarget.style.backgroundColor = "transparent")} />
                    </td>
                    {/* Frist */}
                    <td style={{ ...tdSt, borderLeft: "1px solid rgba(0,81,71,0.08)" }}>
                      <input type="date" value={rad.frist}
                        onChange={e => oppdaterRad(rad.id, "frist", e.target.value)}
                        style={{ ...inputSt, fontSize: "0.72rem", cursor: "pointer" }} />
                    </td>
                    {/* Status */}
                    <td style={{ ...tdSt, borderLeft: "1px solid rgba(0,81,71,0.08)", padding: "0.3rem 0.4rem" }}>
                      <select value={rad.status}
                        onChange={e => oppdaterRad(rad.id, "status", e.target.value as StatusType)}
                        style={{
                          width: "100%", border: `1.5px solid ${sfarge.border}`,
                          borderRadius: "0.45rem", padding: "0.25rem 0.35rem",
                          fontSize: "0.72rem", fontWeight: 700,
                          color: sfarge.text, backgroundColor: sfarge.bg, cursor: "pointer",
                        }}>
                        <option value="planlagt">Planlagt</option>
                        <option value="pågår">Pågår</option>
                        <option value="gjennomført">Gjennomført</option>
                      </select>
                    </td>
                    {/* S_ny, K_ny */}
                    {(["s_ny", "k_ny"] as const).map(felt => (
                      <td key={felt} style={{ ...tdSt, textAlign: "center", padding: "0.45rem 0.2rem",
                        borderLeft: felt === "s_ny" ? "1px solid rgba(0,81,71,0.1)" : "none" }}>
                        <select value={rad[felt]}
                          onChange={e => oppdaterRad(rad.id, felt, Number(e.target.value))}
                          style={{
                            width: "44px", textAlign: "center",
                            border: "1.5px solid rgba(0,81,71,0.2)",
                            borderRadius: "0.5rem", padding: "0.2rem",
                            fontSize: "0.875rem", fontWeight: 700,
                            color: TEAL, backgroundColor: "white", cursor: "pointer",
                          }}>
                          {[1,2,3,4,5].map(v => <option key={v} value={v}>{v}</option>)}
                        </select>
                      </td>
                    ))}
                    {/* R etter */}
                    <td style={{ ...tdSt, textAlign: "center", padding: "0.45rem 0.2rem" }}>
                      <div style={{
                        display: "inline-flex", flexDirection: "column", alignItems: "center",
                        backgroundColor: fargerNy.bg, color: fargerNy.text,
                        borderRadius: "0.5rem", padding: "0.2rem 0.5rem", minWidth: "54px",
                      }}>
                        <span style={{ fontSize: "1rem", fontWeight: 800, lineHeight: 1.1 }}>{riskNy}</span>
                        <span style={{ fontSize: "0.55rem", fontWeight: 700, letterSpacing: "0.05em" }}>{risikoLabel(riskNy)}</span>
                      </div>
                    </td>
                    {/* Slett */}
                    <td style={{ ...tdSt, textAlign: "center", padding: "0.3rem 0.2rem" }}>
                      <button onClick={() => fjernRad(rad.id)}
                        style={{ background: "none", border: "none", cursor: "pointer", padding: "0.25rem", borderRadius: "0.375rem", display: "inline-flex" }}
                        onMouseEnter={e => (e.currentTarget.style.backgroundColor = "#fee2e2")}
                        onMouseLeave={e => (e.currentTarget.style.backgroundColor = "transparent")}
                        title="Slett rad">
                        <span className="material-symbols-outlined" style={{ fontSize: "16px", color: "#ef4444" }}>delete</span>
                      </button>
                    </td>
                    {/* BowTie */}
                    <td style={{ ...tdSt, textAlign: "center", padding: "0.3rem 0.2rem" }}>
                      <button onClick={() => sendTilBowTie(rad)}
                        title="Send til Bow Tie-analyse"
                        style={{ background: "none", border: "none", cursor: "pointer", padding: "0.25rem", borderRadius: "0.375rem", display: "inline-flex" }}
                        onMouseEnter={e => { e.currentTarget.style.backgroundColor = TEAL_LIGHT; }}
                        onMouseLeave={e => { e.currentTarget.style.backgroundColor = "transparent"; }}>
                        <span className="material-symbols-outlined" style={{ fontSize: "16px", color: TEAL }}>hub</span>
                      </button>
                    </td>
                  </AnimatedRow>
                );
              })}
            </AnimatedTbody>
          </table>
        </div>

        {rader.length === 0 && (
          <div style={{ padding: "3rem 2rem", textAlign: "center", color: "#94a3b8" }}>
            <span className="material-symbols-outlined" style={{ fontSize: "2.5rem", display: "block", marginBottom: "0.5rem" }}>table_rows</span>
            Ingen rader — klikk «Legg til rad» for å starte analysen
          </div>
        )}
        {filtrerte.length === 0 && rader.length > 0 && (
          <div style={{ padding: "1.5rem 2rem", textAlign: "center", color: "#94a3b8", fontSize: "0.85rem" }}>
            Ingen rader med valgt filter. <button onClick={() => setFilter("alle")} style={{ color: TEAL, background: "none", border: "none", cursor: "pointer", fontWeight: 600 }}>Vis alle</button>
          </div>
        )}

        <div onClick={leggTilRad} style={{
          display: "flex", alignItems: "center", gap: "0.5rem",
          padding: "0.75rem 1rem", cursor: "pointer",
          borderTop: "1.5px dashed rgba(0,81,71,0.15)",
          color: TEAL, fontSize: "0.8125rem", fontWeight: 600,
          transition: "background 150ms",
        }}
          onMouseEnter={e => (e.currentTarget.style.backgroundColor = TEAL_LIGHT)}
          onMouseLeave={e => (e.currentTarget.style.backgroundColor = "transparent")}>
          <span className="material-symbols-outlined" style={{ fontSize: "18px" }}>add_circle</span>
          Legg til ny rad
        </div>
      </div>

      {/* ── Risikomatrise — interaktiv ── */}
      <div style={{
        backgroundColor: "white", borderRadius: "1rem",
        border: "1.5px solid rgba(0,81,71,0.12)",
        padding: "1.5rem", marginBottom: "2rem",
        display: "grid", gridTemplateColumns: "1fr 1fr", gap: "2rem",
        alignItems: "start",
      }}>
        {/* Matrise */}
        <div>
          <h2 style={{ fontSize: "0.875rem", fontWeight: 700, color: "#1e293b", marginBottom: "0.25rem" }}>
            Risikomatrise — S × K
          </h2>
          <p style={{ fontSize: "0.72rem", color: "#64748b", marginBottom: "0.875rem" }}>
            Tallene i cellene viser antall risikoer fra analysen som befinner seg der.
          </p>
          <div style={{ overflowX: "auto" }}>
            <table style={{ borderCollapse: "collapse", fontSize: "0.75rem" }}>
              <thead>
                <tr>
                  <th style={{ padding: "0.375rem 0.75rem", border: "1px solid rgba(0,81,71,0.15)", background: "rgba(0,81,71,0.06)", color: TEAL, textAlign: "center" }}>S \ K</th>
                  {[1,2,3,4,5].map(k => (
                    <th key={k} style={{ padding: "0.375rem 0.875rem", border: "1px solid rgba(0,81,71,0.15)", background: "rgba(0,81,71,0.06)", color: TEAL, textAlign: "center", fontWeight: 700 }}>
                      K={k}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {[5,4,3,2,1].map(s => (
                  <tr key={s}>
                    <td style={{ padding: "0.375rem 0.75rem", border: "1px solid rgba(0,81,71,0.15)", background: "rgba(0,81,71,0.06)", color: TEAL, fontWeight: 700, textAlign: "center" }}>
                      S={s}
                    </td>
                    {[1,2,3,4,5].map(k => {
                      const r     = s * k;
                      const f     = risikofarge(r);
                      const count = matriseTeller[`${s}-${k}`] ?? 0;
                      return (
                        <td key={k} style={{
                          padding: "0.375rem 0.875rem", border: "1px solid rgba(0,81,71,0.15)",
                          backgroundColor: f.bg, color: f.text,
                          textAlign: "center", fontWeight: 700,
                          position: "relative", minWidth: "52px",
                        }}>
                          <span style={{ fontSize: "0.82rem" }}>{r}</span>
                          {count > 0 && (
                            <span style={{
                              position: "absolute", top: "2px", right: "3px",
                              background: f.text, color: f.bg,
                              borderRadius: "50%", width: "16px", height: "16px",
                              fontSize: "0.6rem", fontWeight: 800,
                              display: "flex", alignItems: "center", justifyContent: "center",
                              lineHeight: 1,
                            }}>
                              {count}
                            </span>
                          )}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div style={{ display: "flex", gap: "1.25rem", marginTop: "0.875rem", flexWrap: "wrap" }}>
            {[
              { label: "LAV — R ≤ 7",     bg: "#dcfce7", text: "#16a34a" },
              { label: "MIDDELS — R 8–14", bg: "#fef3c7", text: "#d97706" },
              { label: "HØY — R ≥ 15",    bg: "#fee2e2", text: "#dc2626" },
            ].map(l => (
              <div key={l.label} style={{ display: "flex", alignItems: "center", gap: "0.375rem" }}>
                <div style={{ width: "12px", height: "12px", borderRadius: "3px", backgroundColor: l.bg, border: `1.5px solid ${l.text}` }} />
                <span style={{ fontSize: "0.72rem", color: l.text, fontWeight: 600 }}>{l.label}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Statusoversikt */}
        <div>
          <h2 style={{ fontSize: "0.875rem", fontWeight: 700, color: "#1e293b", marginBottom: "0.25rem" }}>
            Tiltaksstatus
          </h2>
          <p style={{ fontSize: "0.72rem", color: "#64748b", marginBottom: "0.875rem" }}>
            Oversikt over gjennomføringsstatus for identifiserte tiltak.
          </p>
          <div style={{ display: "flex", flexDirection: "column", gap: "0.5rem" }}>
            {(["planlagt", "pågår", "gjennomført"] as StatusType[]).map(s => {
              const count = rader.filter(r => r.status === s).length;
              const pct   = rader.length > 0 ? Math.round(count / rader.length * 100) : 0;
              const farge = statusFarge(s);
              return (
                <div key={s}>
                  <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "0.25rem" }}>
                    <span style={{ fontSize: "0.75rem", fontWeight: 600, color: farge.text }}>{statusLabel(s)}</span>
                    <span style={{ fontSize: "0.72rem", color: "#64748b" }}>{count} ({pct}%)</span>
                  </div>
                  <div style={{ background: "#f1f5f9", borderRadius: "1rem", height: "8px", overflow: "hidden" }}>
                    <div style={{
                      width: `${pct}%`, height: "100%",
                      background: farge.text, borderRadius: "1rem",
                      transition: "width 400ms ease",
                    }} />
                  </div>
                </div>
              );
            })}
          </div>

          {/* Høy-risiko rader som trenger oppfølging */}
          {rader.filter(r => r.s * r.k >= 15 && r.status !== "gjennomført").length > 0 && (
            <div style={{ marginTop: "1.25rem" }}>
              <div style={{ fontSize: "0.72rem", fontWeight: 700, color: "#dc2626", marginBottom: "0.5rem", textTransform: "uppercase", letterSpacing: "0.06em" }}>
                ⚠ HØY risiko — tiltak ikke gjennomført
              </div>
              {rader
                .filter(r => r.s * r.k >= 15 && r.status !== "gjennomført")
                .map(r => (
                  <div key={r.id} style={{
                    background: "#fff1f2", border: "1px solid #fca5a5",
                    borderRadius: "0.5rem", padding: "0.5rem 0.75rem",
                    marginBottom: "0.375rem", fontSize: "0.75rem",
                  }}>
                    <span style={{ fontWeight: 700, color: "#b91c1c" }}>{r.faremoment || "—"}</span>
                    {r.ansvarlig && <span style={{ color: "#64748b" }}> · {r.ansvarlig}</span>}
                    {r.frist && <span style={{ color: "#64748b" }}> · Frist: {r.frist}</span>}
                  </div>
                ))}
            </div>
          )}
        </div>
      </div>

      {/* ── Fotnote ── */}
      <div style={{
        padding: "0.875rem 1.125rem",
        backgroundColor: "rgba(0,81,71,0.04)", borderRadius: "0.875rem",
        border: "1px solid rgba(0,81,71,0.1)", fontSize: "0.72rem", color: "#64748b", lineHeight: 1.7,
      }}>
        Analysen er basert på NS 5814:2021 og ISO 31000. Bruk som støtteverktøy — kritiske risikoanalyser i reelle prosjekter
        skal gjennomgås og godkjennes av ansvarlig HMS-leder eller prosjekterende.
      </div>
    </div>
  );
}
