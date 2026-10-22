"use client";

import { useState, useCallback, useEffect, type ReactNode } from "react";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import { drawPDFLogo } from "@/lib/pdfUtils";
import { PDF_LOGO_RATIO } from "@/lib/pdfLogo";

// ─── Types ────────────────────────────────────────────────────────────────────

interface SHAProsjekt {
  prosjektnavn: string;
  adresse: string;
  byggherre: string;
  byggherreOrgnr: string;
  byggherreKontakt: string;
  byggherreEpost: string;
  shaKoordProsjektering: string;
  shaKoordProsjekteringTlf: string;
  shaKoordProsjekteringEpost: string;
  shaKoordUtforelse: string;
  shaKoordUtforelseTlf: string;
  shaKoordUtforeseEpost: string;
  oppstart: string;
  ferdigstillelse: string;
  kontrakttype: string;
  prosjektbeskrivelse: string;
  utarbeidetAv: string;
  utarbeidetDato: string;
}

interface SHARisiko {
  id: string;
  arbeidsfase: string;
  farekilder: string;
  risikobeskrivelse: string;
  s: number;   // Sannsynlighet 1-5
  k: number;   // Konsekvens 1-5
  tiltak: string;
  ansvarlig: string;
  frist: string;
  status: "åpen" | "pågår" | "lukket";
}

interface SHAFremdrift {
  id: string;
  arbeidsfase: string;
  startdato: string;
  sluttdato: string;
  ansvarlig: string;
  notat: string;
}

const STORAGE_KEY = "sha-plan-v1";

const DEFAULT_PROSJEKT: SHAProsjekt = {
  prosjektnavn: "",
  adresse: "",
  byggherre: "",
  byggherreOrgnr: "",
  byggherreKontakt: "",
  byggherreEpost: "",
  shaKoordProsjektering: "",
  shaKoordProsjekteringTlf: "",
  shaKoordProsjekteringEpost: "",
  shaKoordUtforelse: "",
  shaKoordUtforelseTlf: "",
  shaKoordUtforeseEpost: "",
  oppstart: "",
  ferdigstillelse: "",
  kontrakttype: "",
  prosjektbeskrivelse: "",
  utarbeidetAv: "",
  utarbeidetDato: new Date().toISOString().slice(0, 10),
};

// ─── Helpers ─────────────────────────────────────────────────────────────────

const uid = () => Math.random().toString(36).slice(2, 9);

function riskColor(r: number): string {
  if (r <= 5) return "#16a34a";
  if (r <= 14) return "#d97706";
  return "#dc2626";
}
function riskLabel(r: number): string {
  if (r <= 5) return "Lav";
  if (r <= 14) return "Moderat";
  return "Høy";
}
function riskBg(r: number): string {
  if (r <= 5) return "#d1fae5";
  if (r <= 14) return "#fef3c7";
  return "#fee2e2";
}

function newRisiko(): SHARisiko {
  return { id: uid(), arbeidsfase: "", farekilder: "", risikobeskrivelse: "", s: 3, k: 3, tiltak: "", ansvarlig: "", frist: "", status: "åpen" };
}

function newFremdrift(): SHAFremdrift {
  return { id: uid(), arbeidsfase: "", startdato: "", sluttdato: "", ansvarlig: "", notat: "" };
}

// ─── Step indicator ───────────────────────────────────────────────────────────

function FaseIndikator({ fase, setFase, maxUnlocked }: { fase: number; setFase: (f: number) => void; maxUnlocked: number }) {
  const faser = ["Prosjektinfo", "Risikoanalyse", "Vernetiltak", "Fremdrift & PDF"];
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 0, marginBottom: "2rem", overflowX: "auto", paddingBottom: "0.25rem" }}>
      {faser.map((label, i) => {
        const n = i + 1;
        const active = fase === n;
        const done = n < fase;
        const locked = n > maxUnlocked;
        return (
          <div key={n} style={{ display: "flex", alignItems: "center" }}>
            <button
              onClick={() => !locked && setFase(n)}
              disabled={locked}
              style={{
                display: "flex", alignItems: "center", gap: "0.5rem",
                padding: "0.6rem 1rem", borderRadius: "0.625rem", border: "none", cursor: locked ? "not-allowed" : "pointer",
                background: active ? "#005147" : done ? "#d1fae5" : "#f1f5f9",
                color: active ? "#fff" : done ? "#005147" : locked ? "#94a3b8" : "#334155",
                fontWeight: active ? 700 : 500, fontSize: "0.8125rem",
                transition: "all 150ms", whiteSpace: "nowrap",
              }}
            >
              <span style={{
                width: "1.375rem", height: "1.375rem", borderRadius: "50%",
                background: active ? "rgba(255,255,255,0.25)" : done ? "#005147" : locked ? "#cbd5e1" : "#94a3b8",
                color: active ? "#fff" : done ? "#fff" : "#fff",
                display: "flex", alignItems: "center", justifyContent: "center",
                fontSize: "0.7rem", fontWeight: 800, flexShrink: 0,
              }}>
                {done ? "✓" : n}
              </span>
              {label}
            </button>
            {i < faser.length - 1 && (
              <div style={{ width: "2rem", height: "2px", background: done ? "#5eead4" : "#e2e8f0", flexShrink: 0 }} />
            )}
          </div>
        );
      })}
    </div>
  );
}

// ─── Input helpers ────────────────────────────────────────────────────────────

function Field({ label, value, onChange, placeholder, required, type = "text", span }: {
  label: string; value: string; onChange: (v: string) => void;
  placeholder?: string; required?: boolean; type?: string; span?: number;
}) {
  return (
    <div style={{ gridColumn: span ? `span ${span}` : undefined }}>
      <label style={{ display: "block", fontSize: "0.75rem", fontWeight: 600, color: "#475569", marginBottom: "0.375rem" }}>
        {label}{required && <span style={{ color: "#ef4444" }}> *</span>}
      </label>
      <input
        type={type}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        style={{
          width: "100%", padding: "0.5625rem 0.75rem", borderRadius: "0.5rem",
          border: required && !value ? "1.5px solid #fca5a5" : "1.5px solid #e2e8f0",
          fontSize: "0.875rem", color: "#1e293b", background: "#fff",
          outline: "none", boxSizing: "border-box",
          transition: "border-color 150ms",
        }}
        onFocus={(e) => (e.target.style.borderColor = "#0d9488")}
        onBlur={(e) => (e.target.style.borderColor = required && !value ? "#fca5a5" : "#e2e8f0")}
      />
    </div>
  );
}

function TextArea({ label, value, onChange, placeholder, rows = 3 }: {
  label: string; value: string; onChange: (v: string) => void; placeholder?: string; rows?: number;
}) {
  return (
    <div>
      <label style={{ display: "block", fontSize: "0.75rem", fontWeight: 600, color: "#475569", marginBottom: "0.375rem" }}>{label}</label>
      <textarea
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        rows={rows}
        style={{
          width: "100%", padding: "0.5625rem 0.75rem", borderRadius: "0.5rem",
          border: "1.5px solid #e2e8f0", fontSize: "0.875rem", color: "#1e293b", background: "#fff",
          outline: "none", resize: "vertical", fontFamily: "inherit", boxSizing: "border-box",
        }}
        onFocus={(e) => (e.target.style.borderColor = "#0d9488")}
        onBlur={(e) => (e.target.style.borderColor = "#e2e8f0")}
      />
    </div>
  );
}

// ─── Section card ─────────────────────────────────────────────────────────────

function SeksjonKort({ title, icon, children }: { title: string; icon: string; children: ReactNode }) {
  return (
    <div style={{ background: "#fff", borderRadius: "1rem", border: "1px solid #e2e8f0", padding: "1.5rem", marginBottom: "1.25rem" }}>
      <div style={{ display: "flex", alignItems: "center", gap: "0.625rem", marginBottom: "1.25rem" }}>
        <span className="material-symbols-outlined" style={{ fontSize: "20px", color: "#0d9488" }}>{icon}</span>
        <h3 style={{ fontSize: "0.9375rem", fontWeight: 700, color: "#1e293b", margin: 0 }}>{title}</h3>
      </div>
      {children}
    </div>
  );
}

// ─── Main component ───────────────────────────────────────────────────────────

export default function SHAPlanGenerator() {
  const [fase, setFase] = useState(1);
  const [prosjekt, setProsjekt] = useState<SHAProsjekt>(DEFAULT_PROSJEKT);
  const [risikoer, setRisikoer] = useState<SHARisiko[]>([newRisiko()]);
  const [fremdrift, setFremdrift] = useState<SHAFremdrift[]>([newFremdrift()]);
  const [importStatus, setImportStatus] = useState<string | null>(null);

  // Persist
  useEffect(() => {
    try {
      const raw = sessionStorage.getItem(STORAGE_KEY);
      if (raw) {
        const d = JSON.parse(raw);
        if (d.prosjekt) setProsjekt(d.prosjekt);
        if (d.risikoer) setRisikoer(d.risikoer);
        if (d.fremdrift) setFremdrift(d.fremdrift);
      }
    } catch { /* ignore */ }
  }, []);

  useEffect(() => {
    try {
      sessionStorage.setItem(STORAGE_KEY, JSON.stringify({ prosjekt, risikoer, fremdrift }));
    } catch { /* ignore */ }
  }, [prosjekt, risikoer, fremdrift]);

  // Validation
  const fase1Gyldig = !!(prosjekt.prosjektnavn && prosjekt.adresse && prosjekt.shaKoordUtforelse);
  const maxUnlocked = fase1Gyldig ? 4 : 1;

  // Prosjekt field updater
  const updP = useCallback(<K extends keyof SHAProsjekt>(key: K, val: SHAProsjekt[K]) => {
    setProsjekt((p) => ({ ...p, [key]: val }));
  }, []);

  // Risiko updater
  const updR = useCallback((id: string, key: keyof SHARisiko, val: unknown) => {
    setRisikoer((rs) => rs.map((r) => r.id === id ? { ...r, [key]: val } : r));
  }, []);

  // Fremdrift updater
  const updF = useCallback((id: string, key: keyof SHAFremdrift, val: string) => {
    setFremdrift((fs) => fs.map((f) => f.id === id ? { ...f, [key]: val } : f));
  }, []);

  // Import from Skaderisikovurdering (sessionStorage key: "skaderisiko-v3")
  const importerFraSkaderisiko = useCallback(() => {
    try {
      const raw = sessionStorage.getItem("skaderisiko-v3");
      if (!raw) { setImportStatus("Ingen data funnet i Risikovurdering-verktøyet. Fyll ut Risikovurdering først."); return; }
      const data = JSON.parse(raw);
      const hendelser = data?.hendelser ?? data;
      if (!Array.isArray(hendelser) || hendelser.length === 0) {
        setImportStatus("Ingen hendelser funnet i Risikovurdering-data."); return;
      }
      const importerte: SHARisiko[] = hendelser.map((h: {
        type?: string; beskrivelse?: string; sVerdi?: number; kVerdier?: number[];
        sVerdiNy?: number; kVerdierNy?: number[]; ansvarlig?: string; frist?: string;
      }) => {
        const s = h.sVerdi ?? 3;
        const k = Array.isArray(h.kVerdier) && h.kVerdier.length > 0
          ? Math.max(...h.kVerdier.filter((x: number) => x > 0))
          : 3;
        return {
          id: uid(),
          arbeidsfase: h.type ?? "",
          farekilder: "",
          risikobeskrivelse: h.beskrivelse ?? "",
          s, k,
          tiltak: "",
          ansvarlig: h.ansvarlig ?? "",
          frist: h.frist ?? "",
          status: "åpen" as const,
        };
      });
      setRisikoer((prev) => [...prev.filter((r) => r.arbeidsfase || r.risikobeskrivelse), ...importerte]);
      setImportStatus(`✓ Importerte ${importerte.length} hendelse${importerte.length !== 1 ? "r" : ""} fra Risikovurdering.`);
    } catch {
      setImportStatus("Feil ved import — kontroller at data er gyldig JSON.");
    }
    setTimeout(() => setImportStatus(null), 4000);
  }, []);

  // PDF export
  const genererPDF = useCallback(() => {
    const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
    const TW = 190;
    const pageW = 210;
    let y = 15;

    // Header
    doc.setFillColor(0, 81, 71);
    doc.rect(0, 0, pageW, 36, "F");
    drawPDFLogo(doc, pageW - 15 - 20 * PDF_LOGO_RATIO - 6, 5, 20);
    doc.setTextColor(255, 255, 255);
    doc.setFontSize(16);
    doc.setFont("helvetica", "bold");
    doc.text("SHA-PLAN", 15, 14);
    doc.setFontSize(9);
    doc.setFont("helvetica", "normal");
    doc.text("iht. Byggherreforskriften 2009 (FOR-2009-08-03-1028)", 15, 21);
    doc.setFontSize(11);
    doc.setFont("helvetica", "bold");
    doc.text(prosjekt.prosjektnavn || "(Prosjektnavn mangler)", 15, 30);
    y = 45;

    // Project info table
    doc.setTextColor(30, 41, 59);
    doc.setFontSize(11);
    doc.setFont("helvetica", "bold");
    doc.text("1. PROSJEKTINFORMASJON", 15, y);
    y += 5;

    const infoRows: [string, string][] = [
      ["Prosjektnavn", prosjekt.prosjektnavn],
      ["Adresse", prosjekt.adresse],
      ["Byggherre", prosjekt.byggherre + (prosjekt.byggherreOrgnr ? ` (org.nr: ${prosjekt.byggherreOrgnr})` : "")],
      ["Byggherre kontakt", `${prosjekt.byggherreKontakt}${prosjekt.byggherreEpost ? " · " + prosjekt.byggherreEpost : ""}`],
      ["SHA-koordinator (prosjektering)", `${prosjekt.shaKoordProsjektering}${prosjekt.shaKoordProsjekteringTlf ? " · " + prosjekt.shaKoordProsjekteringTlf : ""}`],
      ["SHA-koordinator (utførelse)", `${prosjekt.shaKoordUtforelse}${prosjekt.shaKoordUtforelseTlf ? " · " + prosjekt.shaKoordUtforelseTlf : ""}`],
      ["Planlagt oppstart", prosjekt.oppstart],
      ["Planlagt ferdigstillelse", prosjekt.ferdigstillelse],
      ["Kontrakttype", prosjekt.kontrakttype],
      ["Utarbeidet av", prosjekt.utarbeidetAv],
      ["Dato", prosjekt.utarbeidetDato],
    ];
    autoTable(doc, {
      startY: y, margin: { left: 15, right: 15 },
      head: [],
      body: infoRows.map(([k, v]) => [k, v]),
      theme: "grid",
      styles: { fontSize: 8.5, cellPadding: 2.5 },
      columnStyles: { 0: { fontStyle: "bold", cellWidth: 65, fillColor: [248, 250, 252] }, 1: { cellWidth: TW - 65 } },
    });
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    y = (doc as any).lastAutoTable.finalY + 8;

    // Prosjektbeskrivelse
    if (prosjekt.prosjektbeskrivelse) {
      if (y > 240) { doc.addPage(); y = 20; }
      doc.setFontSize(11); doc.setFont("helvetica", "bold"); doc.setTextColor(30, 41, 59);
      doc.text("Prosjektbeskrivelse", 15, y); y += 5;
      const lines = doc.splitTextToSize(prosjekt.prosjektbeskrivelse, TW);
      doc.setFontSize(9); doc.setFont("helvetica", "normal");
      doc.text(lines, 15, y);
      y += lines.length * 4.5 + 8;
    }

    // Risk section
    if (y > 220) { doc.addPage(); y = 20; }
    doc.setFontSize(11); doc.setFont("helvetica", "bold"); doc.setTextColor(30, 41, 59);
    doc.text("2. RISIKOANALYSE (SHA-risiko)", 15, y); y += 4;

    const risikoHead = [["Arbeidsfase", "Farekilder", "Risikobeskrivelse", "S", "K", "R", "Risikonivå"]];
    const risikoBody = risikoer.map((r) => {
      const prod = r.s * r.k;
      return [r.arbeidsfase, r.farekilder, r.risikobeskrivelse, String(r.s), String(r.k), String(prod), riskLabel(prod)];
    });
    autoTable(doc, {
      startY: y, margin: { left: 15, right: 15 },
      head: risikoHead,
      body: risikoBody,
      theme: "grid",
      headStyles: { fillColor: [0, 81, 71], textColor: 255, fontSize: 8, fontStyle: "bold" },
      styles: { fontSize: 7.5, cellPadding: 2 },
      columnStyles: {
        0: { cellWidth: 30 }, 1: { cellWidth: 28 }, 2: { cellWidth: 72 },
        3: { cellWidth: 8, halign: "center" }, 4: { cellWidth: 8, halign: "center" },
        5: { cellWidth: 8, halign: "center" }, 6: { cellWidth: 22, halign: "center" },
      },
      didParseCell: (data) => {
        if (data.section === "body" && data.column.index === 6) {
          const val = String(data.cell.raw);
          if (val === "Høy") { data.cell.styles.fillColor = [254, 226, 226]; data.cell.styles.textColor = [185, 28, 28]; }
          else if (val === "Moderat") { data.cell.styles.fillColor = [254, 243, 199]; data.cell.styles.textColor = [146, 64, 14]; }
          else { data.cell.styles.fillColor = [209, 250, 229]; data.cell.styles.textColor = [5, 95, 70]; }
        }
        if (data.section === "body" && data.column.index === 5) {
          const prod = Number(data.cell.raw);
          if (prod >= 15) { data.cell.styles.fontStyle = "bold"; data.cell.styles.textColor = [185, 28, 28]; }
          else if (prod >= 6) { data.cell.styles.fontStyle = "bold"; data.cell.styles.textColor = [146, 64, 14]; }
        }
      },
    });
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    y = (doc as any).lastAutoTable.finalY + 8;

    // Vernetiltak section
    if (y > 220) { doc.addPage(); y = 20; }
    doc.setFontSize(11); doc.setFont("helvetica", "bold"); doc.setTextColor(30, 41, 59);
    doc.text("3. VERNETILTAK OG RUTINER", 15, y); y += 4;

    const tiltakHead = [["Risikobeskrivelse", "Vernetiltak", "Ansvarlig", "Frist", "Status"]];
    const tiltakBody = risikoer.map((r) => [r.risikobeskrivelse, r.tiltak, r.ansvarlig, r.frist, r.status]);
    autoTable(doc, {
      startY: y, margin: { left: 15, right: 15 },
      head: tiltakHead,
      body: tiltakBody,
      theme: "grid",
      headStyles: { fillColor: [0, 81, 71], textColor: 255, fontSize: 8, fontStyle: "bold" },
      styles: { fontSize: 7.5, cellPadding: 2 },
      columnStyles: {
        0: { cellWidth: 60 }, 1: { cellWidth: 62 }, 2: { cellWidth: 28 },
        3: { cellWidth: 22 }, 4: { cellWidth: 18, halign: "center" },
      },
    });
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    y = (doc as any).lastAutoTable.finalY + 8;

    // Fremdrift section
    if (y > 220) { doc.addPage(); y = 20; }
    doc.setFontSize(11); doc.setFont("helvetica", "bold"); doc.setTextColor(30, 41, 59);
    doc.text("4. FREMDRIFTSPLAN", 15, y); y += 4;

    const fremdriftHead = [["Arbeidsfase / aktivitet", "Oppstart", "Ferdig", "Ansvarlig", "Notat"]];
    const fremdriftBody = fremdrift.map((f) => [f.arbeidsfase, f.startdato, f.sluttdato, f.ansvarlig, f.notat]);
    autoTable(doc, {
      startY: y, margin: { left: 15, right: 15 },
      head: fremdriftHead,
      body: fremdriftBody,
      theme: "grid",
      headStyles: { fillColor: [0, 81, 71], textColor: 255, fontSize: 8, fontStyle: "bold" },
      styles: { fontSize: 7.5, cellPadding: 2 },
      columnStyles: {
        0: { cellWidth: 55 }, 1: { cellWidth: 22 }, 2: { cellWidth: 22 },
        3: { cellWidth: 35 }, 4: { cellWidth: 56 },
      },
    });

    // Footer on all pages
    const pageCount = doc.getNumberOfPages();
    for (let i = 1; i <= pageCount; i++) {
      doc.setPage(i);
      doc.setDrawColor(226, 232, 240);
      doc.line(15, 282, pageW - 15, 282);
      doc.setFontSize(7); doc.setFont("helvetica", "normal"); doc.setTextColor(100, 116, 139);
      doc.text("ByggNexus · SHA-Plan iht. Byggherreforskriften 2009", 15, 287);
      doc.text(`Side ${i} av ${pageCount}`, pageW - 15, 287, { align: "right" });
    }

    const filnavn = `sha-plan-${(prosjekt.prosjektnavn || "ukjent").replace(/\s+/g, "-").toLowerCase()}.pdf`;
    doc.save(filnavn);
  }, [prosjekt, risikoer, fremdrift]);

  const nullstill = useCallback(() => {
    if (!confirm("Nullstill hele SHA-planen? All data slettes.")) return;
    setProsjekt(DEFAULT_PROSJEKT);
    setRisikoer([newRisiko()]);
    setFremdrift([newFremdrift()]);
    setFase(1);
  }, []);

  // ── Render ────────────────────────────────────────────────────────────────

  return (
    <div style={{ maxWidth: "56rem", margin: "0 auto", padding: "1.5rem 1rem 4rem", fontFamily: "var(--font-sans)" }}>

      {/* Top bar */}
      <div style={{
        display: "flex", alignItems: "center", gap: "0.625rem", flexWrap: "wrap",
        background: "#fff", border: "1px solid #e2e8f0", borderRadius: "0.875rem",
        padding: "0.75rem 1rem", marginBottom: "1.5rem",
        position: "sticky", top: 0, zIndex: 10,
        boxShadow: "0 2px 12px rgba(0,0,0,0.06)",
      }}>
        <div style={{ display: "flex", alignItems: "center", gap: "0.5rem", flex: 1 }}>
          <span className="material-symbols-outlined" style={{ fontSize: "20px", color: "#0d9488" }}>gavel</span>
          <span style={{ fontWeight: 700, fontSize: "0.9375rem", color: "#1e293b" }}>SHA-Plan Generator</span>
          <span style={{ background: "#d1fae5", color: "#005147", fontSize: "0.6rem", fontWeight: 700, padding: "0.2rem 0.5rem", borderRadius: "9999px", textTransform: "uppercase" }}>
            Byggherreforskriften 2009
          </span>
        </div>
        <button
          onClick={genererPDF}
          disabled={!fase1Gyldig}
          style={{
            display: "flex", alignItems: "center", gap: "0.375rem",
            background: fase1Gyldig ? "#005147" : "#94a3b8", color: "#fff",
            border: "none", borderRadius: "0.5rem", padding: "0.5rem 0.875rem",
            fontSize: "0.8rem", fontWeight: 700, cursor: fase1Gyldig ? "pointer" : "not-allowed",
          }}
        >
          <span className="material-symbols-outlined" style={{ fontSize: "15px" }}>picture_as_pdf</span>
          Eksporter PDF
        </button>
        <button
          onClick={nullstill}
          style={{
            display: "flex", alignItems: "center", gap: "0.375rem",
            background: "#fee2e2", color: "#b91c1c",
            border: "none", borderRadius: "0.5rem", padding: "0.5rem 0.875rem",
            fontSize: "0.8rem", fontWeight: 700, cursor: "pointer",
          }}
        >
          <span className="material-symbols-outlined" style={{ fontSize: "15px" }}>delete_sweep</span>
          Nullstill
        </button>
      </div>

      {/* Phase tabs */}
      <FaseIndikator fase={fase} setFase={setFase} maxUnlocked={maxUnlocked} />

      {/* ── FASE 1: Prosjektinformasjon ───────────────────────────────────── */}
      {fase === 1 && (
        <div>
          <SeksjonKort title="Prosjektinformasjon" icon="business">
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(14rem, 1fr))", gap: "1rem" }}>
              <Field label="Prosjektnavn" value={prosjekt.prosjektnavn} onChange={(v) => updP("prosjektnavn", v)} placeholder="f.eks. Nybygg Storgata 12" required />
              <Field label="Adresse / lokasjon" value={prosjekt.adresse} onChange={(v) => updP("adresse", v)} placeholder="Gateadresse, postnummer, sted" required />
              <Field label="Kontrakttype" value={prosjekt.kontrakttype} onChange={(v) => updP("kontrakttype", v)} placeholder="f.eks. NS 8405 / NS 8406 / NS 8407" />
              <Field label="Planlagt oppstart" value={prosjekt.oppstart} onChange={(v) => updP("oppstart", v)} type="date" />
              <Field label="Planlagt ferdigstillelse" value={prosjekt.ferdigstillelse} onChange={(v) => updP("ferdigstillelse", v)} type="date" />
            </div>
          </SeksjonKort>

          <SeksjonKort title="Byggherre" icon="account_circle">
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(14rem, 1fr))", gap: "1rem" }}>
              <Field label="Byggherre (navn / firma)" value={prosjekt.byggherre} onChange={(v) => updP("byggherre", v)} placeholder="Firma AS eller Fornavn Etternavn" />
              <Field label="Org.nr (valgfritt)" value={prosjekt.byggherreOrgnr} onChange={(v) => updP("byggherreOrgnr", v)} placeholder="999 999 999" />
              <Field label="Kontaktperson" value={prosjekt.byggherreKontakt} onChange={(v) => updP("byggherreKontakt", v)} placeholder="Navn + telefon" />
              <Field label="E-post byggherre" value={prosjekt.byggherreEpost} onChange={(v) => updP("byggherreEpost", v)} type="email" placeholder="post@firma.no" />
            </div>
          </SeksjonKort>

          <SeksjonKort title="SHA-koordinatorer" icon="supervisor_account">
            <div style={{ marginBottom: "0.75rem" }}>
              <p style={{ fontSize: "0.8rem", color: "#64748b", margin: "0 0 0.875rem" }}>
                <strong>§ 13 Byggherreforskriften:</strong> Byggherre skal utpeke SHA-koordinator for prosjekteringsfasen og utførelsesfasen.
              </p>
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(14rem, 1fr))", gap: "1rem", marginBottom: "1rem" }}>
              <div style={{ gridColumn: "1 / -1" }}>
                <p style={{ fontSize: "0.75rem", fontWeight: 700, color: "#0d9488", margin: "0 0 0.5rem", textTransform: "uppercase", letterSpacing: "0.05em" }}>
                  Prosjekteringsfasen (KP)
                </p>
              </div>
              <Field label="Navn" value={prosjekt.shaKoordProsjektering} onChange={(v) => updP("shaKoordProsjektering", v)} placeholder="Fornavn Etternavn" />
              <Field label="Telefon" value={prosjekt.shaKoordProsjekteringTlf} onChange={(v) => updP("shaKoordProsjekteringTlf", v)} placeholder="+47 xxx xx xxx" />
              <Field label="E-post" value={prosjekt.shaKoordProsjekteringEpost} onChange={(v) => updP("shaKoordProsjekteringEpost", v)} type="email" placeholder="post@firma.no" />
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(14rem, 1fr))", gap: "1rem" }}>
              <div style={{ gridColumn: "1 / -1" }}>
                <p style={{ fontSize: "0.75rem", fontWeight: 700, color: "#0d9488", margin: "0 0 0.5rem", textTransform: "uppercase", letterSpacing: "0.05em" }}>
                  Utførelsesfasen (KU) <span style={{ color: "#ef4444" }}>*</span>
                </p>
              </div>
              <Field label="Navn" value={prosjekt.shaKoordUtforelse} onChange={(v) => updP("shaKoordUtforelse", v)} placeholder="Fornavn Etternavn" required />
              <Field label="Telefon" value={prosjekt.shaKoordUtforelseTlf} onChange={(v) => updP("shaKoordUtforelseTlf", v)} placeholder="+47 xxx xx xxx" />
              <Field label="E-post" value={prosjekt.shaKoordUtforeseEpost} onChange={(v) => updP("shaKoordUtforeseEpost", v)} type="email" placeholder="post@firma.no" />
            </div>
          </SeksjonKort>

          <SeksjonKort title="Prosjektbeskrivelse og utarbeidelse" icon="description">
            <div style={{ display: "grid", gap: "1rem" }}>
              <TextArea
                label="Prosjektbeskrivelse"
                value={prosjekt.prosjektbeskrivelse}
                onChange={(v) => updP("prosjektbeskrivelse", v)}
                placeholder="Beskriv prosjektet, omfang, arbeidsoperasjoner og eventuelle spesielle risikoforhold..."
                rows={4}
              />
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(14rem, 1fr))", gap: "1rem" }}>
                <Field label="Utarbeidet av" value={prosjekt.utarbeidetAv} onChange={(v) => updP("utarbeidetAv", v)} placeholder="Navn på utarbeider" />
                <Field label="Dato" value={prosjekt.utarbeidetDato} onChange={(v) => updP("utarbeidetDato", v)} type="date" />
              </div>
            </div>
          </SeksjonKort>

          {/* Valideringsstatus */}
          {!fase1Gyldig && (
            <div style={{ background: "#fef3c7", border: "1px solid #fbbf24", borderRadius: "0.625rem", padding: "0.75rem 1rem", marginBottom: "1rem", fontSize: "0.8125rem", color: "#92400e" }}>
              <span className="material-symbols-outlined" style={{ fontSize: "15px", verticalAlign: "middle", marginRight: "0.375rem" }}>warning</span>
              Fyll ut <strong>Prosjektnavn</strong>, <strong>Adresse</strong> og <strong>SHA-koordinator (utførelse)</strong> for å låse opp neste fase.
            </div>
          )}

          <div style={{ display: "flex", justifyContent: "flex-end" }}>
            <button
              onClick={() => fase1Gyldig && setFase(2)}
              disabled={!fase1Gyldig}
              style={{
                display: "flex", alignItems: "center", gap: "0.5rem",
                background: fase1Gyldig ? "#005147" : "#94a3b8", color: "#fff",
                border: "none", borderRadius: "0.625rem", padding: "0.75rem 1.5rem",
                fontSize: "0.9rem", fontWeight: 700, cursor: fase1Gyldig ? "pointer" : "not-allowed",
              }}
            >
              Neste: Risikoanalyse
              <span className="material-symbols-outlined" style={{ fontSize: "18px" }}>arrow_forward</span>
            </button>
          </div>
        </div>
      )}

      {/* ── FASE 2: Risikoanalyse ─────────────────────────────────────────── */}
      {fase === 2 && (
        <div>
          <SeksjonKort title="SHA-risikoer" icon="warning">
            {/* Import button */}
            <div style={{ display: "flex", gap: "0.75rem", marginBottom: "1.25rem", flexWrap: "wrap", alignItems: "center" }}>
              <button
                onClick={importerFraSkaderisiko}
                style={{
                  display: "flex", alignItems: "center", gap: "0.5rem",
                  background: "#d1fae5", color: "#005147", border: "1px solid #5eead4",
                  borderRadius: "0.5rem", padding: "0.5rem 0.875rem",
                  fontSize: "0.8125rem", fontWeight: 700, cursor: "pointer",
                }}
              >
                <span className="material-symbols-outlined" style={{ fontSize: "15px" }}>download</span>
                Importer fra Risikovurdering (NS 5815:2006)
              </button>
              {importStatus && (
                <span style={{ fontSize: "0.8rem", color: importStatus.startsWith("✓") ? "#005147" : "#b91c1c", fontWeight: 600 }}>
                  {importStatus}
                </span>
              )}
            </div>

            {/* Risk legend */}
            <div style={{ display: "flex", gap: "0.875rem", marginBottom: "1rem", flexWrap: "wrap" }}>
              {[{ label: "Lav R≤5", bg: "#d1fae5", color: "#065f46" }, { label: "Moderat R 6–14", bg: "#fef3c7", color: "#92400e" }, { label: "Høy R≥15", bg: "#fee2e2", color: "#b91c1c" }].map((l) => (
                <div key={l.label} style={{ display: "flex", alignItems: "center", gap: "0.375rem" }}>
                  <div style={{ width: "10px", height: "10px", borderRadius: "3px", background: l.bg, border: `1.5px solid ${l.color}` }} />
                  <span style={{ fontSize: "0.73rem", color: "#64748b", fontWeight: 600 }}>{l.label}</span>
                </div>
              ))}
            </div>

            {/* Risk table */}
            <div style={{ overflowX: "auto" }}>
              <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "0.8125rem" }}>
                <thead>
                  <tr style={{ background: "#f8fafc" }}>
                    {["Arbeidsfase", "Farekilder", "Risikobeskrivelse", "S", "K", "R", ""].map((h) => (
                      <th key={h} style={{ padding: "0.5rem 0.5rem", textAlign: "left", fontWeight: 700, color: "#475569", fontSize: "0.73rem", textTransform: "uppercase", letterSpacing: "0.04em", borderBottom: "2px solid #e2e8f0", whiteSpace: "nowrap" }}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {risikoer.map((r) => {
                    const prod = r.s * r.k;
                    return (
                      <tr key={r.id} style={{ borderBottom: "1px solid #f1f5f9" }}>
                        <td style={{ padding: "0.375rem 0.375rem", verticalAlign: "middle" }}>
                          <input value={r.arbeidsfase} onChange={(e) => updR(r.id, "arbeidsfase", e.target.value)}
                            placeholder="Graving, stillas…"
                            style={{ width: "100%", minWidth: "7rem", padding: "0.375rem 0.5rem", border: "1px solid #e2e8f0", borderRadius: "0.375rem", fontSize: "0.8rem" }} />
                        </td>
                        <td style={{ padding: "0.375rem 0.375rem", verticalAlign: "middle" }}>
                          <input value={r.farekilder} onChange={(e) => updR(r.id, "farekilder", e.target.value)}
                            placeholder="Fall, klem…"
                            style={{ width: "100%", minWidth: "7rem", padding: "0.375rem 0.5rem", border: "1px solid #e2e8f0", borderRadius: "0.375rem", fontSize: "0.8rem" }} />
                        </td>
                        <td style={{ padding: "0.375rem 0.375rem", verticalAlign: "middle" }}>
                          <input value={r.risikobeskrivelse} onChange={(e) => updR(r.id, "risikobeskrivelse", e.target.value)}
                            placeholder="Beskriv risikoen…"
                            style={{ width: "100%", minWidth: "10rem", padding: "0.375rem 0.5rem", border: "1px solid #e2e8f0", borderRadius: "0.375rem", fontSize: "0.8rem" }} />
                        </td>
                        <td style={{ padding: "0.375rem 0.25rem", verticalAlign: "middle", textAlign: "center" }}>
                          <select value={r.s} onChange={(e) => updR(r.id, "s", Number(e.target.value))}
                            style={{ padding: "0.375rem 0.25rem", border: "1px solid #e2e8f0", borderRadius: "0.375rem", fontSize: "0.8rem", width: "3rem" }}>
                            {[1,2,3,4,5].map((n) => <option key={n} value={n}>{n}</option>)}
                          </select>
                        </td>
                        <td style={{ padding: "0.375rem 0.25rem", verticalAlign: "middle", textAlign: "center" }}>
                          <select value={r.k} onChange={(e) => updR(r.id, "k", Number(e.target.value))}
                            style={{ padding: "0.375rem 0.25rem", border: "1px solid #e2e8f0", borderRadius: "0.375rem", fontSize: "0.8rem", width: "3rem" }}>
                            {[1,2,3,4,5].map((n) => <option key={n} value={n}>{n}</option>)}
                          </select>
                        </td>
                        <td style={{ padding: "0.375rem 0.375rem", verticalAlign: "middle", textAlign: "center" }}>
                          <span style={{
                            display: "inline-flex", alignItems: "center", justifyContent: "center",
                            width: "2rem", height: "2rem", borderRadius: "0.375rem",
                            background: riskBg(prod), color: riskColor(prod),
                            fontWeight: 800, fontSize: "0.875rem",
                          }}>{prod}</span>
                        </td>
                        <td style={{ padding: "0.375rem 0.25rem", verticalAlign: "middle", textAlign: "center" }}>
                          <button onClick={() => setRisikoer((rs) => rs.filter((x) => x.id !== r.id))}
                            style={{ background: "none", border: "none", cursor: "pointer", color: "#94a3b8", padding: "0.25rem", borderRadius: "0.25rem" }}>
                            <span className="material-symbols-outlined" style={{ fontSize: "16px" }}>delete</span>
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <button
              onClick={() => setRisikoer((rs) => [...rs, newRisiko()])}
              style={{
                display: "flex", alignItems: "center", gap: "0.375rem", marginTop: "0.875rem",
                background: "#f0fdf4", color: "#005147", border: "1.5px dashed #5eead4",
                borderRadius: "0.5rem", padding: "0.5rem 1rem", fontSize: "0.8125rem", fontWeight: 700, cursor: "pointer",
              }}
            >
              <span className="material-symbols-outlined" style={{ fontSize: "15px" }}>add</span>
              Legg til risiko
            </button>
          </SeksjonKort>

          <div style={{ display: "flex", justifyContent: "space-between" }}>
            <button onClick={() => setFase(1)} style={{ display: "flex", alignItems: "center", gap: "0.5rem", background: "#f1f5f9", color: "#334155", border: "none", borderRadius: "0.625rem", padding: "0.75rem 1.25rem", fontSize: "0.875rem", fontWeight: 600, cursor: "pointer" }}>
              <span className="material-symbols-outlined" style={{ fontSize: "16px" }}>arrow_back</span> Tilbake
            </button>
            <button onClick={() => setFase(3)} style={{ display: "flex", alignItems: "center", gap: "0.5rem", background: "#005147", color: "#fff", border: "none", borderRadius: "0.625rem", padding: "0.75rem 1.5rem", fontSize: "0.9rem", fontWeight: 700, cursor: "pointer" }}>
              Neste: Vernetiltak <span className="material-symbols-outlined" style={{ fontSize: "18px" }}>arrow_forward</span>
            </button>
          </div>
        </div>
      )}

      {/* ── FASE 3: Vernetiltak ───────────────────────────────────────────── */}
      {fase === 3 && (
        <div>
          <SeksjonKort title="Vernetiltak og rutiner" icon="health_and_safety">
            <p style={{ fontSize: "0.8rem", color: "#64748b", margin: "0 0 1rem" }}>
              Fyll ut tiltak, ansvarlig og frist for hver risiko fra Fase 2. Disse kobles direkte til SHA-planen.
            </p>
            <div style={{ display: "flex", flexDirection: "column", gap: "0.875rem" }}>
              {risikoer.map((r, i) => {
                const prod = r.s * r.k;
                return (
                  <div key={r.id} style={{
                    border: "1px solid #e2e8f0", borderRadius: "0.75rem", padding: "1rem",
                    borderLeft: `4px solid ${riskColor(prod)}`,
                    background: "#fafafa",
                  }}>
                    <div style={{ display: "flex", alignItems: "flex-start", gap: "0.75rem", marginBottom: "0.75rem" }}>
                      <span style={{ background: riskBg(prod), color: riskColor(prod), fontWeight: 800, fontSize: "0.875rem", padding: "0.25rem 0.5rem", borderRadius: "0.375rem", flexShrink: 0 }}>
                        R={prod} {riskLabel(prod)}
                      </span>
                      <div>
                        <div style={{ fontWeight: 700, fontSize: "0.8125rem", color: "#1e293b" }}>
                          {i + 1}. {r.arbeidsfase || "(Arbeidsfase ikke angitt)"} {r.farekilder ? `— ${r.farekilder}` : ""}
                        </div>
                        {r.risikobeskrivelse && (
                          <div style={{ fontSize: "0.75rem", color: "#64748b", marginTop: "0.125rem" }}>{r.risikobeskrivelse}</div>
                        )}
                      </div>
                    </div>
                    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(12rem, 1fr))", gap: "0.75rem" }}>
                      <div style={{ gridColumn: "1 / -1" }}>
                        <TextArea
                          label="Vernetiltak / forebyggende tiltak"
                          value={r.tiltak}
                          onChange={(v) => updR(r.id, "tiltak", v)}
                          placeholder="Beskriv konkrete tiltak som reduserer risikoen…"
                          rows={2}
                        />
                      </div>
                      <Field label="Ansvarlig" value={r.ansvarlig} onChange={(v) => updR(r.id, "ansvarlig", v)} placeholder="Navn / funksjon" />
                      <Field label="Frist" value={r.frist} onChange={(v) => updR(r.id, "frist", v)} type="date" />
                      <div>
                        <label style={{ display: "block", fontSize: "0.75rem", fontWeight: 600, color: "#475569", marginBottom: "0.375rem" }}>Status</label>
                        <select
                          value={r.status}
                          onChange={(e) => updR(r.id, "status", e.target.value)}
                          style={{ width: "100%", padding: "0.5625rem 0.75rem", borderRadius: "0.5rem", border: "1.5px solid #e2e8f0", fontSize: "0.875rem", color: "#1e293b", background: "#fff" }}
                        >
                          <option value="åpen">Åpen</option>
                          <option value="pågår">Pågår</option>
                          <option value="lukket">Lukket</option>
                        </select>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
            {risikoer.length === 0 && (
              <p style={{ fontSize: "0.875rem", color: "#94a3b8", textAlign: "center", padding: "2rem" }}>
                Ingen risikoer lagt til i Fase 2. Gå tilbake og legg til risikoer.
              </p>
            )}
          </SeksjonKort>

          <div style={{ display: "flex", justifyContent: "space-between" }}>
            <button onClick={() => setFase(2)} style={{ display: "flex", alignItems: "center", gap: "0.5rem", background: "#f1f5f9", color: "#334155", border: "none", borderRadius: "0.625rem", padding: "0.75rem 1.25rem", fontSize: "0.875rem", fontWeight: 600, cursor: "pointer" }}>
              <span className="material-symbols-outlined" style={{ fontSize: "16px" }}>arrow_back</span> Tilbake
            </button>
            <button onClick={() => setFase(4)} style={{ display: "flex", alignItems: "center", gap: "0.5rem", background: "#005147", color: "#fff", border: "none", borderRadius: "0.625rem", padding: "0.75rem 1.5rem", fontSize: "0.9rem", fontWeight: 700, cursor: "pointer" }}>
              Neste: Fremdrift & PDF <span className="material-symbols-outlined" style={{ fontSize: "18px" }}>arrow_forward</span>
            </button>
          </div>
        </div>
      )}

      {/* ── FASE 4: Fremdrift & PDF ───────────────────────────────────────── */}
      {fase === 4 && (
        <div>
          <SeksjonKort title="Fremdriftsplan" icon="calendar_today">
            <p style={{ fontSize: "0.8rem", color: "#64748b", margin: "0 0 1rem" }}>
              Legg inn alle arbeidsfaser med oppstart, ferdigstillelse og ansvarlig.
            </p>
            <div style={{ overflowX: "auto" }}>
              <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "0.8125rem" }}>
                <thead>
                  <tr style={{ background: "#f8fafc" }}>
                    {["Arbeidsfase / aktivitet", "Oppstart", "Ferdig", "Ansvarlig", "Notat", ""].map((h) => (
                      <th key={h} style={{ padding: "0.5rem 0.5rem", textAlign: "left", fontWeight: 700, color: "#475569", fontSize: "0.73rem", textTransform: "uppercase", letterSpacing: "0.04em", borderBottom: "2px solid #e2e8f0", whiteSpace: "nowrap" }}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {fremdrift.map((f) => (
                    <tr key={f.id} style={{ borderBottom: "1px solid #f1f5f9" }}>
                      <td style={{ padding: "0.375rem 0.375rem", verticalAlign: "middle" }}>
                        <input value={f.arbeidsfase} onChange={(e) => updF(f.id, "arbeidsfase", e.target.value)}
                          placeholder="Grunnarbeider…"
                          style={{ width: "100%", minWidth: "9rem", padding: "0.375rem 0.5rem", border: "1px solid #e2e8f0", borderRadius: "0.375rem", fontSize: "0.8rem" }} />
                      </td>
                      <td style={{ padding: "0.375rem 0.375rem", verticalAlign: "middle" }}>
                        <input type="date" value={f.startdato} onChange={(e) => updF(f.id, "startdato", e.target.value)}
                          style={{ padding: "0.375rem 0.4rem", border: "1px solid #e2e8f0", borderRadius: "0.375rem", fontSize: "0.8rem" }} />
                      </td>
                      <td style={{ padding: "0.375rem 0.375rem", verticalAlign: "middle" }}>
                        <input type="date" value={f.sluttdato} onChange={(e) => updF(f.id, "sluttdato", e.target.value)}
                          style={{ padding: "0.375rem 0.4rem", border: "1px solid #e2e8f0", borderRadius: "0.375rem", fontSize: "0.8rem" }} />
                      </td>
                      <td style={{ padding: "0.375rem 0.375rem", verticalAlign: "middle" }}>
                        <input value={f.ansvarlig} onChange={(e) => updF(f.id, "ansvarlig", e.target.value)}
                          placeholder="Navn / firma"
                          style={{ width: "100%", minWidth: "7rem", padding: "0.375rem 0.5rem", border: "1px solid #e2e8f0", borderRadius: "0.375rem", fontSize: "0.8rem" }} />
                      </td>
                      <td style={{ padding: "0.375rem 0.375rem", verticalAlign: "middle" }}>
                        <input value={f.notat} onChange={(e) => updF(f.id, "notat", e.target.value)}
                          placeholder="Notat…"
                          style={{ width: "100%", minWidth: "8rem", padding: "0.375rem 0.5rem", border: "1px solid #e2e8f0", borderRadius: "0.375rem", fontSize: "0.8rem" }} />
                      </td>
                      <td style={{ padding: "0.375rem 0.25rem", verticalAlign: "middle", textAlign: "center" }}>
                        <button onClick={() => setFremdrift((fs) => fs.filter((x) => x.id !== f.id))}
                          style={{ background: "none", border: "none", cursor: "pointer", color: "#94a3b8" }}>
                          <span className="material-symbols-outlined" style={{ fontSize: "16px" }}>delete</span>
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <button
              onClick={() => setFremdrift((fs) => [...fs, newFremdrift()])}
              style={{
                display: "flex", alignItems: "center", gap: "0.375rem", marginTop: "0.875rem",
                background: "#f0fdf4", color: "#005147", border: "1.5px dashed #5eead4",
                borderRadius: "0.5rem", padding: "0.5rem 1rem", fontSize: "0.8125rem", fontWeight: 700, cursor: "pointer",
              }}
            >
              <span className="material-symbols-outlined" style={{ fontSize: "15px" }}>add</span>
              Legg til fase
            </button>
          </SeksjonKort>

          {/* PDF summary card */}
          <div style={{ background: "linear-gradient(135deg, #004038 0%, #006b5e 100%)", borderRadius: "1rem", padding: "1.75rem", marginBottom: "1.25rem", color: "#fff" }}>
            <div style={{ display: "flex", alignItems: "flex-start", gap: "1rem", flexWrap: "wrap" }}>
              <div style={{ flex: 1 }}>
                <h3 style={{ fontSize: "1.0625rem", fontWeight: 800, margin: "0 0 0.375rem" }}>Klar til å eksportere SHA-planen</h3>
                <p style={{ fontSize: "0.8125rem", color: "rgba(255,255,255,0.82)", margin: 0 }}>
                  PDF-dokumentet inneholder alle 4 seksjoner: prosjektinformasjon, risikoanalyse, vernetiltak og fremdriftsplan — klart til å levere iht. Byggherreforskriften § 8.
                </p>
                <div style={{ display: "flex", gap: "1.5rem", marginTop: "0.875rem", flexWrap: "wrap" }}>
                  <div style={{ fontSize: "0.8rem", color: "rgba(255,255,255,0.7)" }}>
                    <strong style={{ color: "#fff" }}>{risikoer.length}</strong> SHA-risikoer
                  </div>
                  <div style={{ fontSize: "0.8rem", color: "rgba(255,255,255,0.7)" }}>
                    <strong style={{ color: "#fff" }}>{risikoer.filter((r) => r.s * r.k >= 15).length}</strong> høyrisikoer
                  </div>
                  <div style={{ fontSize: "0.8rem", color: "rgba(255,255,255,0.7)" }}>
                    <strong style={{ color: "#fff" }}>{fremdrift.length}</strong> fremdriftsfaser
                  </div>
                </div>
              </div>
              <button
                onClick={genererPDF}
                style={{
                  display: "flex", alignItems: "center", gap: "0.5rem",
                  background: "#fff", color: "#005147", border: "none",
                  borderRadius: "0.625rem", padding: "0.875rem 1.5rem",
                  fontSize: "0.9375rem", fontWeight: 800, cursor: "pointer",
                  flexShrink: 0,
                }}
              >
                <span className="material-symbols-outlined" style={{ fontSize: "20px" }}>picture_as_pdf</span>
                Last ned SHA-plan PDF
              </button>
            </div>
          </div>

          <div style={{ display: "flex", justifyContent: "flex-start" }}>
            <button onClick={() => setFase(3)} style={{ display: "flex", alignItems: "center", gap: "0.5rem", background: "#f1f5f9", color: "#334155", border: "none", borderRadius: "0.625rem", padding: "0.75rem 1.25rem", fontSize: "0.875rem", fontWeight: 600, cursor: "pointer" }}>
              <span className="material-symbols-outlined" style={{ fontSize: "16px" }}>arrow_back</span> Tilbake
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
