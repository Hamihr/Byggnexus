"use client";
import { useState, useEffect, useCallback, useRef, useMemo } from "react";
import { onAuthStateChanged, type User } from "firebase/auth";
import { auth } from "@/lib/firebase";
import { useFirestoreDraft, type DraftStatus } from "@/hooks/useFirestoreDraft";

/* ─── Types ─────────────────────────────────────────────── */
interface SJARad {
  id: string;
  operasjon: string;
  fare: string;
  s: number;
  k: number;
  tiltak: string;
  restS: number;
  restK: number;
  ansvarlig: string;
  nsRef: string;
}

interface SJAHeader {
  prosjekt: string;
  dato: string;
  sted: string;
  ansvarlig: string;
  leder: string;
}

type Mal = "tom" | "stilas" | "graving" | "elektro";

/* ─── Risiko-helpers ─────────────────────────────────────── */
function riskFarge(r: number): string {
  if (r <= 5) return "#16a34a";
  if (r <= 12) return "#d97706";
  return "#dc2626";
}
function riskLabel(r: number): string {
  if (r <= 5) return "Lav";
  if (r <= 12) return "Middels";
  return "Høy";
}

/* ─── Mal-data ───────────────────────────────────────────── */
const MAL_DATA: Record<Mal, Partial<SJARad>[]> = {
  tom: [],
  stilas: [
    { operasjon: "Montere stilas", fare: "Fall fra høyde", s: 3, k: 5, tiltak: "Sikkerhetsele og fallsikring", restS: 2, restK: 3, ansvarlig: "Arbeidsleder", nsRef: "AML §4-4" },
    { operasjon: "Kontroll av rød lapp", fare: "Bruk av godkjent stilas", s: 2, k: 4, tiltak: "Visuell kontroll og sjekkliste", restS: 1, restK: 2, ansvarlig: "HMS-ansvarlig", nsRef: "NS 5814" },
    { operasjon: "Sikring av verktøy", fare: "Fallende gjenstander", s: 3, k: 4, tiltak: "Verktøynett og sikkerhetsline", restS: 1, restK: 3, ansvarlig: "Arbeidstaker", nsRef: "AML §4-4" },
  ],
  graving: [
    { operasjon: "Grøftegraving", fare: "Rasefare – ras av grøftekanter", s: 4, k: 5, tiltak: "Spunt eller skråing iht. NGF-norm", restS: 2, restK: 3, ansvarlig: "Maskinfører", nsRef: "Byggherreforskriften §17" },
    { operasjon: "Kabelpåvisning", fare: "Skade på kabler og ledninger", s: 4, k: 4, tiltak: "Innhent kart fra Geomatikk, manuell avsøking", restS: 1, restK: 3, ansvarlig: "Arbeidsleder", nsRef: "Graveforskriften" },
    { operasjon: "Adgangskontroll til grøft", fare: "Uvedkommende i faresone", s: 2, k: 5, tiltak: "Gjerde og skilting av arbeidsone", restS: 1, restK: 2, ansvarlig: "HMS-ansvarlig", nsRef: "AML §4-1" },
  ],
  elektro: [
    { operasjon: "Spenningstesting", fare: "Elektrisk støt", s: 4, k: 5, tiltak: "Bruk av spenningsdetektor og verneutstyr", restS: 2, restK: 3, ansvarlig: "Elinstallatør", nsRef: "NEK 400" },
    { operasjon: "Låsing av tavle (LOTO)", fare: "Uventet spenningssetting", s: 4, k: 5, tiltak: "Lås og merk prosedyre (LMKB)", restS: 1, restK: 2, ansvarlig: "Fagleder elektro", nsRef: "FSE §11" },
    { operasjon: "Sluttkontroll etter arbeid", fare: "Feil i anlegg etter kopling", s: 3, k: 4, tiltak: "Funksjonstest og dokumentasjon iht. NEK 405", restS: 1, restK: 2, ansvarlig: "Elinstallatør", nsRef: "NEK 405" },
  ],
};

function lagRad(partial: Partial<SJARad> = {}): SJARad {
  return {
    id: Math.random().toString(36).slice(2),
    operasjon: "", fare: "", s: 3, k: 3,
    tiltak: "", restS: 1, restK: 2,
    ansvarlig: "", nsRef: "NS 5814",
    ...partial,
  };
}

/* ─── Dropdown ───────────────────────────────────────────── */
function TallDropdown({ value, onChange }: { value: number; onChange: (v: number) => void }) {
  return (
    <select
      value={value}
      onChange={(e) => onChange(Number(e.target.value))}
      style={{
        width: "3rem", padding: "0.25rem", borderRadius: "0.375rem",
        border: "1px solid rgba(0,81,71,0.25)", backgroundColor: "white",
        fontSize: "0.8125rem", fontFamily: "Manrope, sans-serif",
        textAlign: "center", cursor: "pointer",
      }}
    >
      {[1, 2, 3, 4, 5].map((n) => <option key={n} value={n}>{n}</option>)}
    </select>
  );
}

/* ─── RisikoBadge ────────────────────────────────────────── */
function RisikoBadge({ s, k }: { s: number; k: number }) {
  const r = s * k;
  const farge = riskFarge(r);
  const label = riskLabel(r);
  return (
    <div style={{
      display: "flex", flexDirection: "column", alignItems: "center", gap: "0.125rem",
    }}>
      <span style={{
        fontWeight: 700, fontSize: "1rem",
        color: farge,
      }}>{r}</span>
      <span style={{
        fontSize: "0.625rem", fontWeight: 600, letterSpacing: "0.05em",
        color: farge, textTransform: "uppercase",
      }}>{label}</span>
    </div>
  );
}

/* ─── Mal-modal ──────────────────────────────────────────── */
function MalModal({ onValg }: { onValg: (m: Mal) => void }) {
  const maler: { id: Mal; ikon: string; navn: string; besk: string }[] = [
    { id: "tom", ikon: "📋", navn: "Tom SJA", besk: "Tomt skjema — fyll inn selv" },
    { id: "stilas", ikon: "🏗️", navn: "Stilas / Høydearbeid", besk: "Forhåndsutfylt med typiske fallrisikoer" },
    { id: "graving", ikon: "🚜", navn: "Graving / Grøftearbeid", besk: "Rasefare, kabelpåvisning og adgangskontroll" },
    { id: "elektro", ikon: "⚡", navn: "Elektro / LOTO", besk: "Spenningstesting, låsing av tavle, sluttkontroll" },
  ];

  return (
    <div style={{
      position: "fixed", inset: 0, zIndex: 1000,
      backgroundColor: "rgba(0,0,0,0.45)", backdropFilter: "blur(4px)",
      display: "flex", alignItems: "center", justifyContent: "center", padding: "1rem",
    }}>
      <div style={{
        backgroundColor: "var(--color-surface-lowest, #fdfcfb)",
        borderRadius: "1.25rem",
        padding: "2rem",
        maxWidth: "32rem", width: "100%",
        boxShadow: "0 24px 64px rgba(0,0,0,0.18)",
      }}>
        <h2 style={{ fontSize: "1.25rem", fontWeight: 800, color: "#005147", marginBottom: "0.375rem" }}>
          Start ny SJA
        </h2>
        <p style={{ fontSize: "0.8125rem", color: "#64748b", marginBottom: "1.5rem" }}>
          Velg en mal eller start med tomt skjema.
        </p>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "0.75rem" }}>
          {maler.map((m) => (
            <button
              key={m.id}
              onClick={() => onValg(m.id)}
              style={{
                textAlign: "left", padding: "1rem", borderRadius: "0.875rem",
                border: `1.5px solid ${m.id === "tom" ? "#723521" : "#005147"}`,
                backgroundColor: "white",
                cursor: "pointer", fontFamily: "Manrope, sans-serif",
                transition: "transform 120ms, box-shadow 120ms",
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.transform = "translateY(-2px)";
                e.currentTarget.style.boxShadow = "0 8px 24px rgba(0,81,71,0.12)";
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.transform = "";
                e.currentTarget.style.boxShadow = "";
              }}
            >
              <div style={{ fontSize: "1.5rem", marginBottom: "0.5rem" }}>{m.ikon}</div>
              <div style={{ fontWeight: 700, fontSize: "0.875rem", color: m.id === "tom" ? "#723521" : "#005147" }}>{m.navn}</div>
              <div style={{ fontSize: "0.75rem", color: "#64748b", marginTop: "0.25rem" }}>{m.besk}</div>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

/* ─── Hoved-komponent ────────────────────────────────────── */
export default function SJAGenerator() {
  const [visModal, setVisModal] = useState(true);
  const [header, setHeader] = useState<SJAHeader>({
    prosjekt: "", dato: new Date().toISOString().split("T")[0],
    sted: "", ansvarlig: "Hamim Ihrari", leder: "",
  });
  const [rader, setRader] = useState<SJARad[]>([]);
  const tableRef = useRef<HTMLDivElement>(null);
  const [user, setUser] = useState<User | null>(null);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, setUser);
    return () => unsub();
  }, []);

  const draftData = useMemo(() => ({ header, rader }), [header, rader]);

  const handleDraftLoad = useCallback((draft: Partial<typeof draftData>) => {
    if (draft.header) setHeader(draft.header);
    if (Array.isArray(draft.rader) && draft.rader.length > 0) {
      setRader(draft.rader);
      setVisModal(false);
    }
  }, []);

  const draftStatus: DraftStatus = useFirestoreDraft("sja", user?.uid ?? null, draftData, handleDraftLoad);

  // sessionStorage persistering
  useEffect(() => {
    const lagret = sessionStorage.getItem("sja-data");
    if (lagret) {
      try {
        const data = JSON.parse(lagret);
        if (data.header) setHeader(data.header);
        if (data.rader?.length > 0) {
          setRader(data.rader);
          setVisModal(false);
        }
      } catch { /* ignore */ }
    }
  }, []);

  useEffect(() => {
    if (!visModal) {
      sessionStorage.setItem("sja-data", JSON.stringify({ header, rader }));
    }
  }, [header, rader, visModal]);

  const velgMal = useCallback((mal: Mal) => {
    const malRader = MAL_DATA[mal].map((r) => lagRad(r));
    if (malRader.length === 0) malRader.push(lagRad(), lagRad(), lagRad());
    setRader(malRader);
    setVisModal(false);
  }, []);

  const oppdaterHeader = (felt: keyof SJAHeader, val: string) =>
    setHeader((h) => ({ ...h, [felt]: val }));

  const oppdaterRad = (id: string, felt: keyof SJARad, val: string | number) =>
    setRader((rs) => rs.map((r) => r.id === id ? { ...r, [felt]: val } : r));

  const leggTilRad = () => setRader((rs) => [...rs, lagRad()]);
  const fjernRad = (id: string) => setRader((rs) => rs.filter((r) => r.id !== id));
  const nullstill = () => { setRader([]); setVisModal(true); sessionStorage.removeItem("sja-data"); };

  /* PDF-eksport */
  const eksporterPDF = useCallback(async () => {
    const { default: jsPDF } = await import("jspdf");
    const { default: autoTable } = await import("jspdf-autotable");
    const { drawPDFLogo } = await import("@/lib/pdfUtils");

    const doc = new jsPDF({ orientation: "landscape", unit: "mm", format: "a4" });
    const teal = [0, 81, 71] as [number, number, number];
    const sienna = [114, 53, 33] as [number, number, number];
    const W = doc.internal.pageSize.getWidth();

    // Header
    doc.setFillColor(...teal);
    doc.rect(0, 0, W, 22, "F");
    const logoW = drawPDFLogo(doc, 6, 2, 14);
    doc.setFontSize(14);
    doc.setFont("helvetica", "bold");
    doc.setTextColor(255, 255, 255);
    doc.text("SIKKER JOBB ANALYSE (SJA)", 6 + logoW + 4, 9);
    doc.setFontSize(9);
    doc.setFont("helvetica", "normal");
    doc.text("ByggNexus · Digital HMS-styring", 6 + logoW + 4, 15);

    // Dokument-ID
    const docId = `BN-SJA-${header.dato.replace(/-/g, "")}`;
    doc.setFontSize(8);
    doc.setTextColor(255, 255, 255);
    doc.text(`Dok-ID: ${docId}`, W - 14, 9, { align: "right" });

    // Metadata-blokk
    doc.setTextColor(30, 30, 30);
    doc.setFontSize(9);
    const meta = [
      ["Prosjekt:", header.prosjekt || "—", "Dato:", header.dato],
      ["Sted:", header.sted || "—", "Ansvarlig:", header.ansvarlig],
      ["Arbeidsleder:", header.leder || "—", "", ""],
    ];
    let y = 28;
    meta.forEach((row) => {
      doc.setFont("helvetica", "bold"); doc.text(row[0], 14, y);
      doc.setFont("helvetica", "normal"); doc.text(row[1], 38, y);
      if (row[2]) { doc.setFont("helvetica", "bold"); doc.text(row[2], 120, y); }
      if (row[3]) { doc.setFont("helvetica", "normal"); doc.text(row[3], 145, y); }
      y += 5;
    });

    // Separator
    doc.setDrawColor(...teal);
    doc.setLineWidth(0.5);
    doc.line(14, y + 1, W - 14, y + 1);

    // Tabell
    autoTable(doc, {
      startY: y + 5,
      head: [[
        "Arbeidsoperasjon", "Identifisert fare",
        "S", "K", "R",
        "Tiltak / Barrierer",
        "Rest-S", "Rest-K", "Rest-R",
        "Ansvarlig", "Ref."
      ]],
      body: rader.map((r) => {
        const ri = r.s * r.k;
        const rr = r.restS * r.restK;
        return [
          r.operasjon, r.fare,
          r.s, r.k, ri,
          r.tiltak,
          r.restS, r.restK, rr,
          r.ansvarlig, r.nsRef,
        ];
      }),
      headStyles: {
        fillColor: teal, textColor: [255, 255, 255],
        fontStyle: "bold", fontSize: 7.5,
      },
      bodyStyles: { fontSize: 7.5, font: "helvetica" },
      columnStyles: {
        2: { halign: "center", cellWidth: 8 },
        3: { halign: "center", cellWidth: 8 },
        4: { halign: "center", cellWidth: 12, fontStyle: "bold" },
        6: { halign: "center", cellWidth: 8 },
        7: { halign: "center", cellWidth: 8 },
        8: { halign: "center", cellWidth: 12, fontStyle: "bold" },
        10: { cellWidth: 18 },
      },
      didParseCell(data) {
        if (data.section === "body" && (data.column.index === 4 || data.column.index === 8)) {
          const val = Number(data.cell.raw);
          if (val >= 15) data.cell.styles.textColor = [220, 38, 38];
          else if (val >= 6) data.cell.styles.textColor = [217, 119, 6];
          else data.cell.styles.textColor = [22, 163, 74];
        }
      },
      alternateRowStyles: { fillColor: [248, 250, 249] },
      margin: { left: 14, right: 14 },
    });

    // Footer per side
    const sider = doc.getNumberOfPages();
    for (let i = 1; i <= sider; i++) {
      doc.setPage(i);
      doc.setFontSize(7.5);
      doc.setFont("helvetica", "normal");
      doc.setTextColor(100, 116, 139);
      const yF = doc.internal.pageSize.getHeight() - 6;
      doc.text("Utarbeidet iht. metodikk i NS 5814", 14, yF);
      doc.text(`Side ${i} av ${sider}`, W / 2, yF, { align: "center" });
      doc.setTextColor(...sienna);
      doc.text("ByggNexus v3 | Digital HMS-styring", W - 14, yF, { align: "right" });
    }

    doc.save(`SJA_${header.prosjekt || "ByggNexus"}_${header.dato}.pdf`);
  }, [header, rader]);

  const harAlarpAdvarsel = rader.some((r) => r.restS * r.restK >= 15);

  return (
    <>
      {visModal && <MalModal onValg={velgMal} />}

      <div style={{ maxWidth: "100%", padding: "2rem 2rem 4rem" }}>
        {/* Tittel-rad */}
        <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", flexWrap: "wrap", gap: "1rem", marginBottom: "1.75rem" }}>
          <div>
            <h1 style={{ fontSize: "clamp(1.25rem, 3vw, 1.75rem)", fontWeight: 800, color: "#005147", marginBottom: "0.25rem", letterSpacing: "-0.02em" }}>
              SJA-Generator
            </h1>
            <p style={{ fontSize: "0.8125rem", color: "#64748b" }}>
              Sikker Jobb Analyse iht. <strong>NS 5814</strong> · Risikovurdering per arbeidsoperasjon
            </p>
          </div>
          <div style={{ display: "flex", gap: "0.625rem", flexWrap: "wrap", alignItems: "center" }}>
            {user && draftStatus !== "idle" && (
              <span style={{ fontSize: "0.65rem", color: draftStatus === "saved" ? "#16a34a" : "#94a3b8", display: "flex", alignItems: "center", gap: "0.25rem" }}>
                <span className="material-symbols-outlined" style={{ fontSize: "13px" }}>
                  {draftStatus === "saved" ? "cloud_done" : "cloud_sync"}
                </span>
                {draftStatus === "saving" ? "Lagrer kladd…" : "Kladd lagret"}
              </span>
            )}
            <button
              onClick={nullstill}
              style={{
                padding: "0.5rem 1rem", borderRadius: "0.625rem",
                border: "1.5px solid #723521", backgroundColor: "white",
                color: "#723521", fontWeight: 600, fontSize: "0.8125rem",
                fontFamily: "Manrope, sans-serif", cursor: "pointer",
              }}
            >
              Ny SJA
            </button>
            <button
              onClick={eksporterPDF}
              style={{
                padding: "0.5rem 1.25rem", borderRadius: "0.625rem",
                background: "linear-gradient(135deg, #005147, #006b5e)",
                border: "none", color: "white",
                fontWeight: 700, fontSize: "0.8125rem",
                fontFamily: "Manrope, sans-serif", cursor: "pointer",
                display: "flex", alignItems: "center", gap: "0.375rem",
              }}
            >
              <span className="material-symbols-outlined" style={{ fontSize: "16px" }}>picture_as_pdf</span>
              Eksporter til PDF
            </button>
          </div>
        </div>

        {/* Header-seksjon */}
        <div style={{
          backgroundColor: "white",
          border: "1.5px solid rgba(0,81,71,0.15)",
          borderRadius: "1rem",
          padding: "1.25rem 1.5rem",
          marginBottom: "1.5rem",
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))",
          gap: "1rem",
        }}>
          {([
            ["prosjekt", "Prosjektnavn", "text"],
            ["dato", "Dato", "date"],
            ["sted", "Sted / Lokasjon", "text"],
            ["ansvarlig", "Ansvarlig (UTF.)", "text"],
            ["leder", "Arbeidsleder / HMS", "text"],
          ] as [keyof SJAHeader, string, string][]).map(([felt, label, type]) => (
            <label key={felt} style={{ display: "flex", flexDirection: "column", gap: "0.25rem" }}>
              <span style={{ fontSize: "0.6875rem", fontWeight: 700, letterSpacing: "0.06em", textTransform: "uppercase", color: "#64748b" }}>
                {label}
              </span>
              <input
                type={type}
                value={header[felt]}
                onChange={(e) => oppdaterHeader(felt, e.target.value)}
                style={{
                  padding: "0.5rem 0.75rem", borderRadius: "0.5rem",
                  border: "1px solid rgba(0,81,71,0.2)", backgroundColor: "#fdfcfb",
                  fontSize: "0.875rem", fontFamily: "Manrope, sans-serif",
                  color: "#1e293b",
                }}
              />
            </label>
          ))}
        </div>

        {/* ALARP-advarsel */}
        {harAlarpAdvarsel && (
          <div style={{
            backgroundColor: "#fef2f2", border: "1.5px solid #fca5a5",
            borderRadius: "0.75rem", padding: "0.875rem 1.25rem",
            marginBottom: "1rem", display: "flex", alignItems: "center", gap: "0.75rem",
          }}>
            <span style={{ fontSize: "1.25rem" }}>⚠️</span>
            <span style={{ fontSize: "0.8125rem", color: "#b91c1c", fontWeight: 600 }}>
              En eller flere rader har restrisiko ≥ 15 — Tiltak er utilstrekkelige iht. <strong>ALARP-prinsippet</strong>. Vurder ytterligere barrierer.
            </span>
          </div>
        )}

        {/* Tabell */}
        <div ref={tableRef} style={{ overflowX: "auto" }}>
          <table style={{
            width: "100%", borderCollapse: "separate", borderSpacing: 0,
            backgroundColor: "white",
            border: "1.5px solid rgba(0,81,71,0.12)",
            borderRadius: "1rem", overflow: "hidden",
          }}>
            <thead>
              <tr style={{ backgroundColor: "#005147" }}>
                {[
                  "Arbeidsoperasjon", "Identifisert fare",
                  "S", "K", "R (init)",
                  "Tiltak / Barrierer",
                  "Rest-S", "Rest-K", "Restrisiko",
                  "Ansvarlig", "NS-ref.", ""
                ].map((h, i) => (
                  <th key={i} style={{
                    padding: "0.75rem 0.625rem",
                    fontSize: "0.6875rem", fontWeight: 700,
                    letterSpacing: "0.05em", textTransform: "uppercase",
                    color: "white", textAlign: "center",
                    whiteSpace: "nowrap",
                  }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rader.map((rad, idx) => {
                const ri = rad.s * rad.k;
                const rr = rad.restS * rad.restK;
                const advarsel = rr >= 15;
                return (
                  <tr key={rad.id} style={{ backgroundColor: idx % 2 === 0 ? "white" : "#f8faf9" }}>
                    {/* Operasjon */}
                    <td style={{ padding: "0.5rem 0.625rem" }}>
                      <input value={rad.operasjon} onChange={(e) => oppdaterRad(rad.id, "operasjon", e.target.value)}
                        placeholder="Hva skal gjøres?" style={inputCellStyle} />
                    </td>
                    {/* Fare */}
                    <td style={{ padding: "0.5rem 0.625rem" }}>
                      <input value={rad.fare} onChange={(e) => oppdaterRad(rad.id, "fare", e.target.value)}
                        placeholder="Hva kan gå galt?" style={inputCellStyle} />
                    </td>
                    {/* S initial */}
                    <td style={{ padding: "0.5rem 0.375rem", textAlign: "center" }}>
                      <TallDropdown value={rad.s} onChange={(v) => oppdaterRad(rad.id, "s", v)} />
                    </td>
                    {/* K initial */}
                    <td style={{ padding: "0.5rem 0.375rem", textAlign: "center" }}>
                      <TallDropdown value={rad.k} onChange={(v) => oppdaterRad(rad.id, "k", v)} />
                    </td>
                    {/* R initial */}
                    <td style={{ padding: "0.5rem 0.375rem", textAlign: "center" }}>
                      <RisikoBadge s={rad.s} k={rad.k} />
                    </td>
                    {/* Tiltak */}
                    <td style={{ padding: "0.5rem 0.625rem" }}>
                      <input value={rad.tiltak} onChange={(e) => oppdaterRad(rad.id, "tiltak", e.target.value)}
                        placeholder="Beskriv tiltak..." style={{ ...inputCellStyle, minWidth: "160px" }} />
                    </td>
                    {/* Rest-S */}
                    <td style={{ padding: "0.5rem 0.375rem", textAlign: "center" }}>
                      <TallDropdown value={rad.restS} onChange={(v) => oppdaterRad(rad.id, "restS", v)} />
                    </td>
                    {/* Rest-K */}
                    <td style={{ padding: "0.5rem 0.375rem", textAlign: "center" }}>
                      <TallDropdown value={rad.restK} onChange={(v) => oppdaterRad(rad.id, "restK", v)} />
                    </td>
                    {/* Restrisiko */}
                    <td style={{ padding: "0.5rem 0.375rem", textAlign: "center", position: "relative" }}>
                      <RisikoBadge s={rad.restS} k={rad.restK} />
                      {advarsel && (
                        <span title="ALARP: restrisiko er ikke akseptabel" style={{ fontSize: "0.9rem", position: "absolute", top: "2px", right: "2px" }}>⚠️</span>
                      )}
                    </td>
                    {/* Ansvarlig */}
                    <td style={{ padding: "0.5rem 0.625rem" }}>
                      <input value={rad.ansvarlig} onChange={(e) => oppdaterRad(rad.id, "ansvarlig", e.target.value)}
                        placeholder="Navn / rolle" style={{ ...inputCellStyle, minWidth: "100px" }} />
                    </td>
                    {/* NS-ref */}
                    <td style={{ padding: "0.5rem 0.625rem" }}>
                      <input value={rad.nsRef} onChange={(e) => oppdaterRad(rad.id, "nsRef", e.target.value)}
                        style={{ ...inputCellStyle, minWidth: "80px" }} />
                    </td>
                    {/* Slett */}
                    <td style={{ padding: "0.25rem 0.5rem", textAlign: "center" }}>
                      <button onClick={() => fjernRad(rad.id)} style={{
                        background: "none", border: "none", cursor: "pointer",
                        color: "#723521", padding: "0.25rem", borderRadius: "0.375rem",
                        display: "flex", alignItems: "center",
                      }}
                        title="Slett rad"
                        onMouseEnter={(e) => (e.currentTarget.style.backgroundColor = "#fef2f2")}
                        onMouseLeave={(e) => (e.currentTarget.style.backgroundColor = "transparent")}
                      >
                        <span className="material-symbols-outlined" style={{ fontSize: "16px" }}>delete</span>
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* Legg til rad */}
        <button
          onClick={leggTilRad}
          style={{
            marginTop: "0.875rem",
            display: "flex", alignItems: "center", gap: "0.5rem",
            padding: "0.625rem 1.25rem",
            border: "1.5px dashed rgba(0,81,71,0.35)",
            borderRadius: "0.75rem", backgroundColor: "transparent",
            color: "#005147", fontWeight: 600, fontSize: "0.8125rem",
            fontFamily: "Manrope, sans-serif", cursor: "pointer",
            transition: "background 150ms",
          }}
          onMouseEnter={(e) => (e.currentTarget.style.backgroundColor = "rgba(0,81,71,0.06)")}
          onMouseLeave={(e) => (e.currentTarget.style.backgroundColor = "transparent")}
        >
          <span className="material-symbols-outlined" style={{ fontSize: "16px" }}>add</span>
          Legg til rad
        </button>

        {/* Forklaringstabell */}
        <div style={{
          marginTop: "2rem",
          backgroundColor: "rgba(0,81,71,0.04)",
          border: "1px solid rgba(0,81,71,0.1)",
          borderRadius: "0.875rem",
          padding: "1rem 1.25rem",
        }}>
          <p style={{ fontSize: "0.75rem", fontWeight: 700, color: "#005147", marginBottom: "0.625rem", textTransform: "uppercase", letterSpacing: "0.06em" }}>
            Risikomatrise — fargeskala (S × K)
          </p>
          <div style={{ display: "flex", gap: "1.25rem", flexWrap: "wrap" }}>
            {[
              { farge: "#16a34a", label: "Lav (R ≤ 5)", bg: "#dcfce7" },
              { farge: "#d97706", label: "Middels (R 6–12)", bg: "#fef3c7" },
              { farge: "#dc2626", label: "Høy (R ≥ 15) — ALARP-krav", bg: "#fee2e2" },
            ].map((item) => (
              <div key={item.label} style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
                <div style={{ width: "1rem", height: "1rem", borderRadius: "0.25rem", backgroundColor: item.bg, border: `2px solid ${item.farge}` }} />
                <span style={{ fontSize: "0.75rem", color: "#475569" }}>{item.label}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </>
  );
}

const inputCellStyle: React.CSSProperties = {
  width: "100%", padding: "0.375rem 0.5rem",
  border: "1px solid rgba(0,81,71,0.15)",
  borderRadius: "0.375rem", backgroundColor: "transparent",
  fontSize: "0.8125rem", fontFamily: "Manrope, sans-serif",
  color: "#1e293b",
};
