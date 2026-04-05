"use client";
import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { generateByggNexusPDF } from "@/lib/pdfUtils";
import { useProjectSync } from "@/hooks/useProjectSync";
import { AnimatedTbody, AnimatedRow } from "@/components/AnimatedTable";
import { MotionButton } from "@/components/MotionButton";

/* ─── Typer ──────────────────────────────────────────────────────────────── */
interface ROSRad {
  id: string;
  aktivitet: string;
  faremoment: string;
  s: number;
  k: number;
  tiltak: string;
  ansvarlig: string;
}

/* ─── Hjelpere ───────────────────────────────────────────────────────────── */
function lagId() {
  return Math.random().toString(36).slice(2, 9);
}
function lagRad(overrides?: Partial<ROSRad>): ROSRad {
  return {
    id: lagId(),
    aktivitet: "",
    faremoment: "",
    s: 1,
    k: 1,
    tiltak: "",
    ansvarlig: "",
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


/* ─── Standardrad ────────────────────────────────────────────────────────── */
const STANDARD_RAD = lagRad({
  aktivitet: "Arbeid i høyden",
  faremoment: "Fall fra stillas",
  s: 2,
  k: 5,
  tiltak: "Fallsikring, sikkerhetsnett, verneutstyr",
  ansvarlig: "Arbeidsleder",
});

const TEAL = "#005147";
const TEAL_LIGHT = "rgba(0,81,71,0.07)";

/* ─── Komponent ──────────────────────────────────────────────────────────── */
export default function ROSAnalyse() {
  const router = useRouter();
  const { prosjektNavn, setNavn, prosjektDato, setDato } = useProjectSync();
  const [hydrated, setHydrated] = useState(false);
  const [ansvarlig, setAnsvarlig] = useState("Hamim Ihrari");
  const [rader, setRader] = useState<ROSRad[]>([STANDARD_RAD]);
  const [pdfLaster, setPdfLaster] = useState(false);

  /* ── localStorage load ── */
  useEffect(() => {
    try {
      const raw = localStorage.getItem("ros-data");
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed.ansvarlig) setAnsvarlig(parsed.ansvarlig);
        if (parsed.rader?.length) setRader(parsed.rader);
      }
    } catch { /* ignoreres */ }
    setHydrated(true);
  }, []);

  /* ── localStorage save ── */
  useEffect(() => {
    if (!hydrated) return;
    localStorage.setItem("ros-data", JSON.stringify({ ansvarlig, rader }));
  }, [hydrated, ansvarlig, rader]);

  /* ── Send til Bow Tie ── */
  function sendTilBowTie(rad: ROSRad) {
    localStorage.setItem("pending_bowtie_data", JSON.stringify({
      aktivitet: rad.aktivitet,
      faremoment: rad.faremoment,
    }));
    router.push("/bowtie");
  }

  /* ── PDF-eksport ── */
  async function eksporterPDF() {
    setPdfLaster(true);
    try {
      const safe = (s: string) => s.replace(/[^a-zA-Z0-9æøåÆØÅ]/g, "_").slice(0, 30);
      const høyRaderIdx = rader
        .map((r, i) => (r.s * r.k >= 15 ? i : -1))
        .filter((i) => i >= 0);
      await generateByggNexusPDF({
        title: "ROS-analyse",
        prosjekt: prosjektNavn || undefined,
        dato: prosjektDato,
        standard: "NS 5814:2021 · ISO 31000",
        orientation: "portrait",
        table: {
          columns: ["Aktivitet", "Faremoment", "S", "K", "R", "Risikonivå", "Tiltak", "Ansvarlig"],
          rows: rader.map((r) => {
            const risk = r.s * r.k;
            return [r.aktivitet, r.faremoment, r.s, r.k, risk, risikoLabel(risk), r.tiltak, r.ansvarlig];
          }),
          columnStyles: {
            2: { halign: "center", cellWidth: 8 },
            3: { halign: "center", cellWidth: 8 },
            4: { halign: "center", cellWidth: 8 },
            5: { halign: "center", cellWidth: 18 },
          },
          kritiskeRader: høyRaderIdx,
        },
        keyResults: [
          { label: "Totalt", value: String(rader.length) },
          { label: "Høy risiko", value: String(rader.filter((r) => r.s * r.k >= 15).length) },
          { label: "Middels risiko", value: String(rader.filter((r) => { const v = r.s * r.k; return v >= 8 && v < 15; }).length) },
          { label: "Lav risiko", value: String(rader.filter((r) => r.s * r.k < 8).length) },
        ],
        filename: `ByggNexus_ROS_${safe(prosjektNavn || "Ukjent")}_${prosjektDato}.pdf`,
      });
    } finally {
      setPdfLaster(false);
    }
  }

  /* ── Rad-operasjoner ── */
  function leggTilRad() {
    setRader((prev) => [...prev, lagRad()]);
  }
  function fjernRad(id: string) {
    setRader((prev) => prev.filter((r) => r.id !== id));
  }
  function oppdaterRad<K extends keyof ROSRad>(id: string, felt: K, val: ROSRad[K]) {
    setRader((prev) => prev.map((r) => (r.id === id ? { ...r, [felt]: val } : r)));
  }
  function nullstill() {
    setRader([{ ...STANDARD_RAD, id: lagId() }]);
    setAnsvarlig("Hamim Ihrari");
    localStorage.removeItem("ros-data");
  }

  /* ── Statistikk ── */
  const høyRisiko  = rader.filter((r) => r.s * r.k >= 15).length;
  const middelRisiko = rader.filter((r) => { const v = r.s * r.k; return v >= 8 && v < 15; }).length;
  const lavRisiko  = rader.filter((r) => r.s * r.k < 8).length;

  return (
    <div style={{ maxWidth: "90rem", margin: "0 auto", padding: "2.5rem 2rem 4rem" }}>

      {/* ── Hero ── */}
      <div style={{
        borderRadius: "1.5rem",
        background: `linear-gradient(135deg, #004038 0%, #006b5e 100%)`,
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
            <p style={{ fontSize: "0.9rem", color: "rgba(255,255,255,0.85)", maxWidth: "54rem", lineHeight: 1.75 }}>
              En <strong style={{ color: "white" }}>Risiko- og Sårbarhetsanalyse (ROS)</strong> gir det overordnede bildet av hvilke farer som er til stede i en aktivitet.
              Risikotallet <strong style={{ color: "white" }}>R = S × K</strong> (Sannsynlighet × Konsekvens) plasserer hvert faremoment i et risikonivå.
              Analysen følger <strong style={{ color: "white" }}>NS 5814:2021</strong> og <strong style={{ color: "white" }}>ISO 31000</strong> — tiltak skal redusere risikoen til eit ALARP-akseptabelt nivå.
            </p>
          </div>
          <div style={{ display: "flex", gap: "0.625rem", flexWrap: "wrap", alignItems: "center" }}>
            <MotionButton
              onClick={leggTilRad}
              style={{
                display: "inline-flex", alignItems: "center", gap: "0.375rem",
                padding: "0.625rem 1.25rem",
                backgroundColor: "white", color: TEAL,
                borderRadius: "0.75rem", border: "none",
                fontSize: "0.875rem", fontWeight: 700, fontFamily: "Manrope, sans-serif",
              }}
            >
              <span className="material-symbols-outlined" style={{ fontSize: "18px" }}>add</span>
              Legg til rad
            </MotionButton>
            <MotionButton
              onClick={eksporterPDF}
              disabled={pdfLaster}
              style={{
                display: "inline-flex", alignItems: "center", gap: "0.375rem",
                padding: "0.625rem 1.25rem",
                backgroundColor: "rgba(255,255,255,0.15)", color: "white",
                borderRadius: "0.75rem", border: "1.5px solid rgba(255,255,255,0.35)",
                fontSize: "0.875rem", fontWeight: 600, fontFamily: "Manrope, sans-serif",
                opacity: pdfLaster ? 0.7 : 1,
              }}
            >
              <span className="material-symbols-outlined" style={{ fontSize: "18px" }}>
                {pdfLaster ? "hourglass_empty" : "picture_as_pdf"}
              </span>
              {pdfLaster ? "Genererer PDF…" : "Eksporter PDF"}
            </MotionButton>
            <a
              href="/laer-ros"
              style={{
                display: "inline-flex", alignItems: "center", gap: "0.375rem",
                padding: "0.625rem 1rem",
                backgroundColor: "transparent", color: "rgba(255,255,255,0.75)",
                borderRadius: "0.75rem", border: "1.5px solid rgba(255,255,255,0.2)",
                fontSize: "0.8125rem", fontWeight: 500, fontFamily: "Manrope, sans-serif",
                textDecoration: "none",
              }}
            >
              <span className="material-symbols-outlined" style={{ fontSize: "16px" }}>auto_stories</span>
              Teori
            </a>
            <MotionButton
              onClick={nullstill}
              style={{
                display: "inline-flex", alignItems: "center", gap: "0.375rem",
                padding: "0.625rem 1rem",
                backgroundColor: "transparent", color: "rgba(255,255,255,0.65)",
                borderRadius: "0.75rem", border: "1.5px solid rgba(255,255,255,0.2)",
                fontSize: "0.8125rem", fontWeight: 500, fontFamily: "Manrope, sans-serif",
              }}
            >
              <span className="material-symbols-outlined" style={{ fontSize: "16px" }}>restart_alt</span>
              Nullstill
            </MotionButton>
          </div>
        </div>
      </div>

      {/* ── Statistikk-kort ── */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(140px, 1fr))", gap: "0.875rem", marginBottom: "2rem" }}>
        {[
          { label: "Totalt fareforhold", verdi: rader.length, bg: "white", accent: TEAL },
          { label: "HØY risiko (R ≥ 15)", verdi: høyRisiko, bg: "#fee2e2", accent: "#dc2626" },
          { label: "MIDDELS risiko", verdi: middelRisiko, bg: "#fef3c7", accent: "#d97706" },
          { label: "LAV risiko (R ≤ 7)", verdi: lavRisiko, bg: "#dcfce7", accent: "#16a34a" },
        ].map((k) => (
          <div key={k.label} style={{ backgroundColor: k.bg, borderRadius: "1rem", padding: "1.125rem 1.25rem", boxShadow: "0 1px 4px rgba(0,0,0,0.06)", border: "1.5px solid rgba(0,81,71,0.08)" }}>
            <div style={{ fontSize: "1.75rem", fontWeight: 800, color: k.accent, letterSpacing: "-0.04em", lineHeight: 1 }}>{k.verdi}</div>
            <div style={{ fontSize: "0.72rem", color: "#64748b", marginTop: "0.375rem", lineHeight: 1.4 }}>{k.label}</div>
          </div>
        ))}
      </div>

      {/* ── Prosjektinfo ── */}
      <div style={{
        backgroundColor: "white", borderRadius: "1rem",
        border: "1.5px solid rgba(0,81,71,0.12)", padding: "1.25rem 1.5rem",
        marginBottom: "1.5rem",
        display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: "1rem",
      }}>
        <div>
          <label style={{ display: "block", fontSize: "0.72rem", fontWeight: 700, color: "#64748b", letterSpacing: "0.06em", textTransform: "uppercase", marginBottom: "0.375rem" }}>
            Prosjektnavn <span style={{ color: TEAL, fontWeight: 500, textTransform: "none", letterSpacing: 0 }}>— synkronisert</span>
          </label>
          <input
            type="text"
            value={prosjektNavn}
            onChange={(e) => setNavn(e.target.value)}
            placeholder="F.eks. Nybygg Storgata 14"
            className="input-field"
            style={{ fontSize: "0.875rem" }}
          />
        </div>
        <div>
          <label style={{ display: "block", fontSize: "0.72rem", fontWeight: 700, color: "#64748b", letterSpacing: "0.06em", textTransform: "uppercase", marginBottom: "0.375rem" }}>
            Analysedato <span style={{ color: TEAL, fontWeight: 500, textTransform: "none", letterSpacing: 0 }}>— synkronisert</span>
          </label>
          <input
            type="date"
            value={prosjektDato}
            onChange={(e) => setDato(e.target.value)}
            className="input-field"
            style={{ fontSize: "0.875rem" }}
          />
        </div>
        <div>
          <label style={{ display: "block", fontSize: "0.72rem", fontWeight: 700, color: "#64748b", letterSpacing: "0.06em", textTransform: "uppercase", marginBottom: "0.375rem" }}>
            Ansvarlig person
          </label>
          <input
            type="text"
            value={ansvarlig}
            onChange={(e) => setAnsvarlig(e.target.value)}
            placeholder="Navn"
            className="input-field"
            style={{ fontSize: "0.875rem" }}
          />
        </div>
      </div>

      {/* ── ROS-tabell ── */}
      <div style={{
        backgroundColor: "white", borderRadius: "1rem",
        border: "1.5px solid rgba(0,81,71,0.12)",
        overflow: "hidden", marginBottom: "1.5rem",
      }}>
        <div style={{
          overflowX: "auto",
        }}>
          <table style={{ width: "100%", borderCollapse: "collapse", minWidth: "780px" }}>
            <thead>
              <tr style={{ backgroundColor: TEAL }}>
                {[
                  { label: "Aktivitet", w: "18%" },
                  { label: "Faremoment", w: "20%" },
                  { label: "S", w: "60px" },
                  { label: "K", w: "60px" },
                  { label: "R = S×K", w: "90px" },
                  { label: "Tiltak", w: "auto" },
                  { label: "Ansvarlig", w: "14%" },
                  { label: "", w: "40px" },
                  { label: "→ BowTie", w: "60px" },
                ].map((col) => (
                  <th key={col.label} style={{
                    padding: "0.75rem 0.875rem",
                    textAlign: col.label === "S" || col.label === "K" || col.label === "R = S×K" ? "center" : "left",
                    fontSize: "0.72rem", fontWeight: 700, color: "white",
                    letterSpacing: "0.06em", textTransform: "uppercase",
                    width: col.w, whiteSpace: "nowrap",
                  }}>
                    {col.label}
                  </th>
                ))}
              </tr>
            </thead>
            <AnimatedTbody animationKey={rader.length}>
              {rader.map((rad, idx) => {
                const risk = rad.s * rad.k;
                const farger = risikofarge(risk);
                const isEven = idx % 2 === 0;
                return (
                  <AnimatedRow key={rad.id} style={{ backgroundColor: isEven ? "white" : "rgba(0,81,71,0.02)" }}>
                    {/* Aktivitet */}
                    <td style={{ padding: "0.5rem 0.875rem" }}>
                      <input
                        value={rad.aktivitet}
                        onChange={(e) => oppdaterRad(rad.id, "aktivitet", e.target.value)}
                        placeholder="Beskriv aktivitet…"
                        style={{
                          width: "100%", border: "none", background: "transparent",
                          fontSize: "0.8125rem", fontFamily: "Manrope, sans-serif",
                          color: "#1e293b", outline: "none",
                        }}
                        onFocus={(e) => (e.currentTarget.style.backgroundColor = TEAL_LIGHT)}
                        onBlur={(e) => (e.currentTarget.style.backgroundColor = "transparent")}
                      />
                    </td>
                    {/* Faremoment */}
                    <td style={{ padding: "0.5rem 0.875rem" }}>
                      <input
                        value={rad.faremoment}
                        onChange={(e) => oppdaterRad(rad.id, "faremoment", e.target.value)}
                        placeholder="Identifiser fare…"
                        style={{
                          width: "100%", border: "none", background: "transparent",
                          fontSize: "0.8125rem", fontFamily: "Manrope, sans-serif",
                          color: "#1e293b", outline: "none",
                        }}
                        onFocus={(e) => (e.currentTarget.style.backgroundColor = TEAL_LIGHT)}
                        onBlur={(e) => (e.currentTarget.style.backgroundColor = "transparent")}
                      />
                    </td>
                    {/* S */}
                    <td style={{ padding: "0.5rem 0.25rem", textAlign: "center" }}>
                      <select
                        value={rad.s}
                        onChange={(e) => oppdaterRad(rad.id, "s", Number(e.target.value))}
                        style={{
                          width: "48px", textAlign: "center", border: "1.5px solid rgba(0,81,71,0.2)",
                          borderRadius: "0.5rem", padding: "0.25rem",
                          fontSize: "0.875rem", fontWeight: 700, fontFamily: "Manrope, sans-serif",
                          color: TEAL, backgroundColor: "white", cursor: "pointer",
                        }}
                      >
                        {[1, 2, 3, 4, 5].map((v) => <option key={v} value={v}>{v}</option>)}
                      </select>
                    </td>
                    {/* K */}
                    <td style={{ padding: "0.5rem 0.25rem", textAlign: "center" }}>
                      <select
                        value={rad.k}
                        onChange={(e) => oppdaterRad(rad.id, "k", Number(e.target.value))}
                        style={{
                          width: "48px", textAlign: "center", border: "1.5px solid rgba(0,81,71,0.2)",
                          borderRadius: "0.5rem", padding: "0.25rem",
                          fontSize: "0.875rem", fontWeight: 700, fontFamily: "Manrope, sans-serif",
                          color: TEAL, backgroundColor: "white", cursor: "pointer",
                        }}
                      >
                        {[1, 2, 3, 4, 5].map((v) => <option key={v} value={v}>{v}</option>)}
                      </select>
                    </td>
                    {/* R */}
                    <td style={{ padding: "0.5rem 0.25rem", textAlign: "center" }}>
                      <div style={{
                        display: "inline-flex", flexDirection: "column", alignItems: "center",
                        backgroundColor: farger.bg, color: farger.text,
                        borderRadius: "0.625rem", padding: "0.25rem 0.625rem",
                        minWidth: "72px",
                      }}>
                        <span style={{ fontSize: "1rem", fontWeight: 800, lineHeight: 1.1 }}>{risk}</span>
                        <span style={{ fontSize: "0.6rem", fontWeight: 700, letterSpacing: "0.06em" }}>{risikoLabel(risk)}</span>
                      </div>
                    </td>
                    {/* Tiltak */}
                    <td style={{ padding: "0.5rem 0.875rem" }}>
                      <input
                        value={rad.tiltak}
                        onChange={(e) => oppdaterRad(rad.id, "tiltak", e.target.value)}
                        placeholder="Beskriv tiltak…"
                        style={{
                          width: "100%", border: "none", background: "transparent",
                          fontSize: "0.8125rem", fontFamily: "Manrope, sans-serif",
                          color: "#1e293b", outline: "none",
                        }}
                        onFocus={(e) => (e.currentTarget.style.backgroundColor = TEAL_LIGHT)}
                        onBlur={(e) => (e.currentTarget.style.backgroundColor = "transparent")}
                      />
                    </td>
                    {/* Ansvarlig */}
                    <td style={{ padding: "0.5rem 0.875rem" }}>
                      <input
                        value={rad.ansvarlig}
                        onChange={(e) => oppdaterRad(rad.id, "ansvarlig", e.target.value)}
                        placeholder="Navn"
                        style={{
                          width: "100%", border: "none", background: "transparent",
                          fontSize: "0.8125rem", fontFamily: "Manrope, sans-serif",
                          color: "#1e293b", outline: "none",
                        }}
                        onFocus={(e) => (e.currentTarget.style.backgroundColor = TEAL_LIGHT)}
                        onBlur={(e) => (e.currentTarget.style.backgroundColor = "transparent")}
                      />
                    </td>
                    {/* Slett */}
                    <td style={{ padding: "0.5rem 0.25rem", textAlign: "center" }}>
                      <button
                        onClick={() => fjernRad(rad.id)}
                        style={{
                          background: "none", border: "none", cursor: "pointer",
                          padding: "0.25rem", borderRadius: "0.375rem",
                          display: "inline-flex", alignItems: "center",
                        }}
                        onMouseEnter={(e) => (e.currentTarget.style.backgroundColor = "#fee2e2")}
                        onMouseLeave={(e) => (e.currentTarget.style.backgroundColor = "transparent")}
                        title="Slett rad"
                      >
                        <span className="material-symbols-outlined" style={{ fontSize: "16px", color: "#ef4444" }}>delete</span>
                      </button>
                    </td>
                    {/* Send til Bow Tie */}
                    <td style={{ padding: "0.5rem 0.25rem", textAlign: "center" }}>
                      <button
                        onClick={() => sendTilBowTie(rad)}
                        title="Send til Bow Tie-analyse"
                        style={{
                          background: "none", border: "none", cursor: "pointer",
                          padding: "0.25rem", borderRadius: "0.375rem",
                          display: "inline-flex", alignItems: "center",
                          opacity: risk >= 15 ? 1 : 0.45,
                          transition: "opacity 150ms, background 150ms",
                        }}
                        onMouseEnter={(e) => { e.currentTarget.style.backgroundColor = TEAL_LIGHT; e.currentTarget.style.opacity = "1"; }}
                        onMouseLeave={(e) => { e.currentTarget.style.backgroundColor = "transparent"; e.currentTarget.style.opacity = risk >= 15 ? "1" : "0.45"; }}
                      >
                        <span className="material-symbols-outlined" style={{ fontSize: "16px", color: TEAL }}>hub</span>
                      </button>
                    </td>
                  </AnimatedRow>
                );
              })}
            </AnimatedTbody>
          </table>
        </div>

        {/* Tom-tilstand */}
        {rader.length === 0 && (
          <div style={{ padding: "3rem 2rem", textAlign: "center", color: "#94a3b8" }}>
            <span className="material-symbols-outlined" style={{ fontSize: "2.5rem", display: "block", marginBottom: "0.5rem" }}>table_rows</span>
            Ingen rader — klikk «Legg til rad» for å starte analysen
          </div>
        )}

        {/* Legg til-rad i bunnen */}
        <div
          onClick={leggTilRad}
          style={{
            display: "flex", alignItems: "center", gap: "0.5rem",
            padding: "0.75rem 1rem", cursor: "pointer",
            borderTop: "1.5px dashed rgba(0,81,71,0.15)",
            color: TEAL, fontSize: "0.8125rem", fontWeight: 600,
            transition: "background 150ms",
          }}
          onMouseEnter={(e) => (e.currentTarget.style.backgroundColor = TEAL_LIGHT)}
          onMouseLeave={(e) => (e.currentTarget.style.backgroundColor = "transparent")}
        >
          <span className="material-symbols-outlined" style={{ fontSize: "18px" }}>add_circle</span>
          Legg til ny rad
        </div>
      </div>

      {/* ── Risikomatrise-forklaring ── */}
      <div style={{
        backgroundColor: "white", borderRadius: "1rem",
        border: "1.5px solid rgba(0,81,71,0.12)",
        padding: "1.5rem", marginBottom: "2rem",
      }}>
        <h2 style={{ fontSize: "0.875rem", fontWeight: 700, color: "#1e293b", marginBottom: "1rem" }}>
          Risikomatrise — S × K
        </h2>
        <div style={{ overflowX: "auto" }}>
          <table style={{ borderCollapse: "collapse", fontSize: "0.75rem" }}>
            <thead>
              <tr>
                <th style={{ padding: "0.375rem 0.625rem", border: "1px solid rgba(0,81,71,0.15)", backgroundColor: "rgba(0,81,71,0.06)", color: TEAL, textAlign: "center" }}>S\K</th>
                {[1, 2, 3, 4, 5].map((k) => (
                  <th key={k} style={{ padding: "0.375rem 0.875rem", border: "1px solid rgba(0,81,71,0.15)", backgroundColor: "rgba(0,81,71,0.06)", color: TEAL, textAlign: "center", fontWeight: 700 }}>K={k}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {[1, 2, 3, 4, 5].map((s) => (
                <tr key={s}>
                  <td style={{ padding: "0.375rem 0.625rem", border: "1px solid rgba(0,81,71,0.15)", backgroundColor: "rgba(0,81,71,0.06)", color: TEAL, fontWeight: 700, textAlign: "center" }}>S={s}</td>
                  {[1, 2, 3, 4, 5].map((k) => {
                    const r = s * k;
                    const f = risikofarge(r);
                    return (
                      <td key={k} style={{
                        padding: "0.375rem 0.875rem", border: "1px solid rgba(0,81,71,0.15)",
                        backgroundColor: f.bg, color: f.text,
                        textAlign: "center", fontWeight: 700,
                      }}>
                        {r}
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
            { label: "LAV — R ≤ 7", bg: "#dcfce7", text: "#16a34a" },
            { label: "MIDDELS — R 8–14", bg: "#fef3c7", text: "#d97706" },
            { label: "HØY — R ≥ 15", bg: "#fee2e2", text: "#dc2626" },
          ].map((l) => (
            <div key={l.label} style={{ display: "flex", alignItems: "center", gap: "0.375rem" }}>
              <div style={{ width: "12px", height: "12px", borderRadius: "3px", backgroundColor: l.bg, border: `1.5px solid ${l.text}` }} />
              <span style={{ fontSize: "0.72rem", color: l.text, fontWeight: 600 }}>{l.label}</span>
            </div>
          ))}
        </div>
      </div>

      {/* ── Juridisk fotnote ── */}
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
