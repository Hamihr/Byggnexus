"use client";
import { useState, useCallback } from "react";
import { InlineMath, BlockMath } from "react-katex";
import NS5815Tracker from "./calculators/NS5815Tracker";
import HendelsesTreKalkulator from "./calculators/HendelsesTreKalkulator";
import StandardPERTKalkulator from "./calculators/StandardPERTKalkulator";
import AvansertPERTKalkulator from "./calculators/AvansertPERTKalkulator";
import KostnadstabellHMS from "./calculators/KostnadstabellHMS";

// ── Risikomatrise-konstanter ──────────────────────────────────────────────────

const COLS = [1, 2, 3, 4, 5];
const ROWS = [5, 4, 3, 2, 1];

function riskColor(r: number): string {
  if (r <= 4)  return "#c8e6c9";
  if (r <= 8)  return "#fff9c4";
  if (r <= 12) return "#ffe0b2";
  if (r <= 16) return "#ffccbc";
  return "#ef9a9a";
}
function riskTextColor(r: number): string {
  if (r <= 4)  return "#1b5e20";
  if (r <= 8)  return "#f57f17";
  if (r <= 12) return "#e65100";
  if (r <= 16) return "#bf360c";
  return "#b71c1c";
}
function riskLabel(r: number): string {
  if (r <= 4)  return "Lav";
  if (r <= 8)  return "Middels";
  if (r <= 12) return "Betydelig";
  if (r <= 16) return "Høy";
  return "Kritisk";
}
function riskAction(r: number): string {
  if (r <= 4)  return "Akseptabel. Dokumenter og overvåk.";
  if (r <= 8)  return "Vurder tiltak. Håndteres av ansvarlig.";
  if (r <= 12) return "Tiltak nødvendig. Beskriv i HMS-plan.";
  if (r <= 16) return "Krever umiddelbare tiltak. Ledelse varsles.";
  return "Stopp arbeid! SJA påkrevd. Eskaleres til KP.";
}

// Konsekvens-etiketter K1–K5 (NS 5815)
const K_LABEL: Record<number, string> = {
  1: "Ubetydelig",
  2: "Liten",
  3: "Moderat",
  4: "Alvorlig",
  5: "Katastrofal",
};

// ── Koblet risikomatrise ──────────────────────────────────────────────────────

function KobletRisikomatrise({
  autoS,
  pSvikt,
}: {
  autoS: number | null;
  pSvikt: number | null;
}) {
  const [manuellK, setManuellK] = useState<number | null>(null);

  const effectiveS = autoS ?? null;
  const r = effectiveS && manuellK ? effectiveS * manuellK : null;

  return (
    <div>
      <p style={{ fontSize: "0.8125rem", color: "var(--color-on-surface-variant)", marginBottom: "1rem", lineHeight: 1.6 }}>
        <strong>S</strong> beregnes automatisk fra hendelsestreet.{" "}
        Velg <strong>konsekvens K</strong> (1–5) for å se risiko.
      </p>

      {/* Auto-S indikator */}
      {effectiveS !== null && (
        <div
          style={{
            marginBottom: "1rem",
            padding: "0.625rem 0.875rem",
            backgroundColor: "var(--color-secondary-container)",
            borderRadius: "0.75rem",
            display: "flex",
            alignItems: "center",
            gap: "0.875rem",
          }}
        >
          <div>
            <p className="section-label" style={{ marginBottom: "0.125rem" }}>Sannsynlighet fra ETA</p>
            <p style={{ fontSize: "1.5rem", fontWeight: 800, color: "var(--color-primary)", lineHeight: 1 }}>
              S = {effectiveS}
            </p>
          </div>
          {pSvikt !== null && (
            <div style={{ fontSize: "0.7rem", color: "var(--color-on-surface-variant)" }}>
              <InlineMath math={`P_{svikt} = ${pSvikt.toLocaleString("nb-NO", { maximumFractionDigits: 4 })}`} />
            </div>
          )}
        </div>
      )}
      {effectiveS === null && (
        <div
          style={{
            marginBottom: "1rem",
            padding: "0.625rem 0.875rem",
            backgroundColor: "var(--color-surface-low)",
            borderRadius: "0.75rem",
            fontSize: "0.8125rem",
            color: "var(--color-outline)",
          }}
        >
          Fyll inn barrierer i hendelsestreet for å beregne S automatisk.
        </div>
      )}

      {/* Konsekvens-knapper */}
      <p className="section-label" style={{ marginBottom: "0.5rem" }}>Velg konsekvens (K)</p>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(5, 1fr)", gap: "0.375rem", marginBottom: "1rem" }}>
        {COLS.map((k) => {
          const sel = manuellK === k;
          const r_ = effectiveS ? effectiveS * k : k * 3;
          return (
            <button
              key={k}
              onClick={() => setManuellK(sel ? null : k)}
              style={{
                padding: "0.5rem 0.25rem",
                borderRadius: "0.625rem",
                border: sel ? `2px solid ${riskTextColor(r_)}` : "2px solid transparent",
                backgroundColor: sel ? riskColor(r_) : "var(--color-surface-container)",
                cursor: "pointer",
                textAlign: "center",
                fontFamily: "Manrope, sans-serif",
                transition: "all 150ms",
              }}
            >
              <p style={{ fontSize: "0.875rem", fontWeight: 800, color: sel ? riskTextColor(r_) : "var(--color-on-surface-variant)" }}>K{k}</p>
              <p style={{ fontSize: "0.6rem", color: sel ? riskTextColor(r_) : "var(--color-outline)", marginTop: "0.1rem", lineHeight: 1.2 }}>{K_LABEL[k]}</p>
            </button>
          );
        })}
      </div>

      {/* 5×5 matrise — uthev aktiv rad */}
      <div style={{ overflowX: "auto" }}>
        <table
          style={{
            borderCollapse: "separate",
            borderSpacing: "3px",
            margin: "0 auto",
            tableLayout: "fixed",
            width: "100%",
          }}
        >
          <thead>
            <tr>
              <th style={{ fontSize: "0.6rem", fontWeight: 700, color: "var(--color-outline)", textTransform: "uppercase", letterSpacing: "0.04em", padding: "0.2rem", width: "36px", textAlign: "right" }}>
                S↓/K→
              </th>
              {COLS.map((k) => (
                <th key={k} style={{ fontSize: "0.65rem", fontWeight: 700, color: manuellK === k ? "var(--color-primary)" : "var(--color-on-surface-variant)", textAlign: "center", padding: "0.2rem" }}>
                  K{k}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {ROWS.map((s) => {
              const isActiveRow = effectiveS === s;
              return (
                <tr key={s}>
                  <td style={{ fontSize: "0.65rem", fontWeight: isActiveRow ? 800 : 700, color: isActiveRow ? "var(--color-primary)" : "var(--color-on-surface-variant)", textAlign: "right", paddingRight: "0.375rem" }}>
                    S{s}
                  </td>
                  {COLS.map((k) => {
                    const risk = s * k;
                    const isHighlighted = isActiveRow && manuellK === k;
                    return (
                      <td
                        key={k}
                        style={{
                          backgroundColor: riskColor(risk),
                          borderRadius: "0.375rem",
                          textAlign: "center",
                          padding: "0.375rem 0.125rem",
                          fontWeight: 800,
                          fontSize: "0.75rem",
                          color: riskTextColor(risk),
                          outline: isHighlighted ? `3px solid ${riskTextColor(risk)}` : isActiveRow ? "1px solid rgba(0,81,71,0.3)" : "3px solid transparent",
                          outlineOffset: "1px",
                          opacity: isActiveRow ? 1 : 0.75,
                          transition: "all 150ms",
                          transform: isHighlighted ? "scale(1.1)" : "scale(1)",
                        }}
                      >
                        {risk}
                      </td>
                    );
                  })}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Resultat */}
      {r !== null && effectiveS && manuellK && (
        <div
          style={{
            marginTop: "1rem",
            padding: "0.875rem 1rem",
            backgroundColor: riskColor(r),
            borderRadius: "0.75rem",
            borderLeft: `4px solid ${riskTextColor(r)}`,
          }}
        >
          <p className="section-label" style={{ marginBottom: "0.25rem" }}>Risikovurdering</p>
          <div style={{ color: riskTextColor(r) }}>
            <BlockMath math={`R = S \\times K = ${effectiveS} \\times ${manuellK} = ${r}`} />
          </div>
          <p style={{ fontSize: "0.875rem", fontWeight: 700, color: riskTextColor(r), marginTop: "0.25rem" }}>
            {riskLabel(r)} risiko
          </p>
          <p style={{ fontSize: "0.75rem", color: riskTextColor(r), marginTop: "0.25rem" }}>
            {riskAction(r)}
          </p>
        </div>
      )}

      {!manuellK && effectiveS && (
        <p style={{ fontSize: "0.75rem", color: "var(--color-outline)", marginTop: "0.875rem", textAlign: "center" }}>
          Velg en konsekvensgrad K for å se R = S × K
        </p>
      )}

      {/* Legend */}
      <div style={{ display: "flex", gap: "0.5rem", marginTop: "0.875rem", flexWrap: "wrap" }}>
        {[
          { c: "#c8e6c9", t: "Lav (1–4)",      tc: "#1b5e20" },
          { c: "#fff9c4", t: "Middels (5–8)",   tc: "#f57f17" },
          { c: "#ffe0b2", t: "Betyd. (9–12)",   tc: "#e65100" },
          { c: "#ffccbc", t: "Høy (13–16)",     tc: "#bf360c" },
          { c: "#ef9a9a", t: "Kritisk (17–25)", tc: "#b71c1c" },
        ].map(({ c, t, tc }) => (
          <div key={t} style={{ display: "flex", alignItems: "center", gap: "0.25rem" }}>
            <div style={{ width: "0.625rem", height: "0.625rem", backgroundColor: c, borderRadius: "0.2rem", flexShrink: 0 }} />
            <span style={{ fontSize: "0.625rem", color: tc, fontWeight: 600 }}>{t}</span>
          </div>
        ))}
      </div>
      <p style={{ fontSize: "0.65rem", color: "var(--color-outline)", marginTop: "0.625rem" }}>
        Kilde: NS 5815:2006 · <InlineMath math="R = S \times K" />
      </p>
    </div>
  );
}

// ── Hoved-komponent ───────────────────────────────────────────────────────────

export default function HMSModul() {
  const [pSvikt, setPSvikt] = useState<number | null>(null);
  const [sKategori, setSKategori] = useState<number | null>(null);

  const handlePSviktChange = useCallback((p: number, s: number) => {
    setPSvikt(p);
    setSKategori(s);
  }, []);

  return (
    <div style={{ padding: "1.5rem", maxWidth: "1400px", margin: "0 auto" }}>

      {/* ── Side-header ── */}
      <div style={{ marginBottom: "2rem" }}>
        <div style={{ display: "flex", alignItems: "center", gap: "0.75rem", marginBottom: "0.375rem" }}>
          <div
            style={{
              width: "2.5rem",
              height: "2.5rem",
              borderRadius: "0.875rem",
              background: "linear-gradient(135deg, #005147, #4e8f87)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              flexShrink: 0,
              boxShadow: "0 4px 12px rgba(0,81,71,0.25)",
            }}
          >
            <span className="material-symbols-outlined" style={{ color: "white", fontSize: "1.25rem" }}>shield</span>
          </div>
          <h1 style={{ fontSize: "1.75rem", fontWeight: 800, letterSpacing: "-0.03em", color: "var(--color-on-surface)", lineHeight: 1 }}>
            HMS & Sikkerhet
          </h1>
        </div>
        <p style={{ fontSize: "0.875rem", color: "var(--color-on-surface-variant)", paddingLeft: "3.25rem" }}>
          Systematisk risikovurdering etter NS 5815:2006 — hendelsestre-analyse, risikomatrise og barrierestyring
        </p>
      </div>

      {/* ── Bento-grid ── */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(12, 1fr)", gap: "1.5rem" }}>

        {/* RAD 1: NS 5815 Prosess-tracker (12 kol) */}
        <div
          className="card"
          style={{ gridColumn: "span 12" }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "0.5rem", marginBottom: "1.25rem" }}>
            <span className="material-symbols-outlined" style={{ color: "var(--color-primary)", fontSize: "1.125rem" }}>route</span>
            <p className="section-label">Systematisk risikostyring (NS 5815:2006) — 5 trinn</p>
          </div>
          <NS5815Tracker />
        </div>

        {/* RAD 2 VENSTRE: ETA-kalkulator (8 kol på desktop, 12 på mobil) */}
        <div
          className="card bento-skurve"
          id="eta-kalkulator"
        >
          <div style={{ display: "flex", alignItems: "center", gap: "0.5rem", marginBottom: "1.25rem" }}>
            <span className="material-symbols-outlined" style={{ color: "var(--color-primary)", fontSize: "1.125rem" }}>account_tree</span>
            <p className="section-label">Hendelsestre-kalkulator (ETA)</p>
          </div>
          <HendelsesTreKalkulator onPSviktChange={handlePSviktChange} />
        </div>

        {/* RAD 2 HØYRE: PERT-stack (4 kol på desktop, 12 på mobil) */}
        <div className="bento-risiko" style={{ display: "flex", flexDirection: "column", gap: "1.5rem" }}>

          {/* Standard PERT */}
          <div className="card" style={{ flex: 1 }}>
            <div style={{ display: "flex", alignItems: "center", gap: "0.5rem", marginBottom: "1.25rem" }}>
              <span className="material-symbols-outlined" style={{ color: "var(--color-primary)", fontSize: "1.125rem" }}>bar_chart</span>
              <p className="section-label">Standard PERT (L, T, H)</p>
            </div>
            <StandardPERTKalkulator />
          </div>

          {/* Avansert PERT */}
          <div className="card" style={{ flex: 1 }}>
            <div style={{ display: "flex", alignItems: "center", gap: "0.5rem", marginBottom: "1.25rem" }}>
              <span className="material-symbols-outlined" style={{ color: "var(--color-accent)", fontSize: "1.125rem" }}>stacked_line_chart</span>
              <p className="section-label">Avansert PERT (P₁/P₉₉)</p>
            </div>
            <AvansertPERTKalkulator />
          </div>

        </div>

        {/* RAD 3: Risikomatrise (12 kol) */}
        <div
          className="card"
          style={{ gridColumn: "span 12" }}
          id="risikomatrise"
        >
          <div style={{ display: "flex", alignItems: "center", gap: "0.5rem", marginBottom: "1.25rem" }}>
            <span className="material-symbols-outlined" style={{ color: "var(--color-primary)", fontSize: "1.125rem" }}>grid_on</span>
            <p className="section-label">Risikomatrise (S × K)</p>
          </div>
          <KobletRisikomatrise autoS={sKategori} pSvikt={pSvikt} />
        </div>

        {/* RAD 4: Interaktiv kostnadsberegning (12 kol) */}
        <div
          className="card"
          style={{ gridColumn: "span 12" }}
          id="kostnadsberegning"
        >
          <div style={{ display: "flex", alignItems: "center", gap: "0.5rem", marginBottom: "1.25rem" }}>
            <span className="material-symbols-outlined" style={{ color: "var(--color-primary)", fontSize: "1.125rem" }}>calculate</span>
            <p className="section-label">Interaktiv kostnadsberegning & risikoavsetning</p>
          </div>
          <KostnadstabellHMS />
        </div>

      </div>
    </div>
  );
}
