"use client";
import { useState } from "react";

const COLS = [1, 2, 3, 4, 5]; // Konsekvens
const ROWS = [5, 4, 3, 2, 1]; // Sannsynlighet (høyest øverst)

function riskColor(r: number): string {
  if (r <= 4)  return "#c8e6c9";  // Grønn — Lav
  if (r <= 8)  return "#fff9c4";  // Gul — Middels
  if (r <= 12) return "#ffe0b2";  // Oransje — Betydelig
  if (r <= 16) return "#ffccbc";  // Lys rød — Høy
  return "#ef9a9a";               // Rød — Kritisk
}

function riskTextColor(r: number): string {
  if (r <= 4) return "#1b5e20";
  if (r <= 8) return "#f57f17";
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

export default function RisikomatriseInteraktiv() {
  const [selected, setSelected] = useState<{ s: number; k: number } | null>(null);

  const r = selected ? selected.s * selected.k : null;

  return (
    <div
      style={{
        backgroundColor: "var(--color-surface-lowest)",
        borderRadius: "1.5rem",
        padding: "1.5rem",
        boxShadow: "var(--shadow-card)",
      }}
    >
      <p className="section-label" style={{ marginBottom: "0.25rem" }}>
        Interaktiv risikomatrise (5 × 5)
      </p>
      <p style={{ fontSize: "0.8125rem", color: "var(--color-on-surface-variant)", marginBottom: "1.25rem" }}>
        Klikk på en celle for å se risikonivå og anbefalt tiltak.
      </p>

      <div style={{ overflowX: "auto" }}>
        <table
          style={{
            borderCollapse: "separate",
            borderSpacing: "3px",
            margin: "0 auto",
            tableLayout: "fixed",
            width: "100%",
            maxWidth: "420px",
          }}
        >
          {/* Column headers — Konsekvens */}
          <thead>
            <tr>
              <th
                style={{
                  fontSize: "0.7rem",
                  fontWeight: 700,
                  color: "var(--color-outline)",
                  textTransform: "uppercase",
                  letterSpacing: "0.05em",
                  padding: "0.25rem",
                  width: "64px",
                  textAlign: "right",
                  paddingRight: "0.5rem",
                }}
              >
                S ↓ / K →
              </th>
              {COLS.map((k) => (
                <th
                  key={k}
                  style={{
                    fontSize: "0.75rem",
                    fontWeight: 700,
                    color: "var(--color-on-surface-variant)",
                    textAlign: "center",
                    padding: "0.25rem",
                  }}
                >
                  K = {k}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {ROWS.map((s) => (
              <tr key={s}>
                {/* Row header — Sannsynlighet */}
                <td
                  style={{
                    fontSize: "0.75rem",
                    fontWeight: 700,
                    color: "var(--color-on-surface-variant)",
                    textAlign: "right",
                    paddingRight: "0.5rem",
                    paddingTop: "0.25rem",
                  }}
                >
                  S = {s}
                </td>
                {COLS.map((k) => {
                  const risk = s * k;
                  const isSelected = selected?.s === s && selected?.k === k;
                  return (
                    <td
                      key={k}
                      onClick={() =>
                        setSelected(isSelected ? null : { s, k })
                      }
                      style={{
                        backgroundColor: riskColor(risk),
                        borderRadius: "0.5rem",
                        textAlign: "center",
                        padding: "0.5rem 0.25rem",
                        cursor: "pointer",
                        fontWeight: 800,
                        fontSize: "0.875rem",
                        color: riskTextColor(risk),
                        transition: "all 150ms",
                        outline: isSelected
                          ? `3px solid ${riskTextColor(risk)}`
                          : "3px solid transparent",
                        outlineOffset: "1px",
                        userSelect: "none",
                        minWidth: "3rem",
                      }}
                    >
                      {risk}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Result panel */}
      {selected && r !== null ? (
        <div
          style={{
            marginTop: "1.25rem",
            padding: "1rem 1.25rem",
            backgroundColor: riskColor(r),
            borderRadius: "0.75rem",
            borderLeft: `4px solid ${riskTextColor(r)}`,
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "1rem", flexWrap: "wrap" }}>
            <div>
              <p className="section-label" style={{ marginBottom: "0.125rem" }}>Risikovurdering</p>
              <p
                style={{
                  fontSize: "1.5rem",
                  fontWeight: 800,
                  color: riskTextColor(r),
                  lineHeight: 1.1,
                }}
              >
                R = {selected.s} × {selected.k} = {r}
              </p>
              <p
                style={{
                  fontSize: "0.875rem",
                  fontWeight: 700,
                  color: riskTextColor(r),
                  marginTop: "0.125rem",
                }}
              >
                {riskLabel(r)} risiko
              </p>
            </div>
            <div style={{ flex: 1, minWidth: "160px" }}>
              <p className="section-label" style={{ marginBottom: "0.25rem" }}>Tiltak</p>
              <p style={{ fontSize: "0.8125rem", color: "var(--color-on-surface)", fontWeight: 500 }}>
                {riskAction(r)}
              </p>
            </div>
          </div>
        </div>
      ) : (
        <div
          style={{
            marginTop: "1.25rem",
            padding: "0.875rem 1.25rem",
            backgroundColor: "var(--color-surface-low)",
            borderRadius: "0.75rem",
            textAlign: "center",
          }}
        >
          <p style={{ fontSize: "0.8125rem", color: "var(--color-outline)" }}>
            Velg en celle for å se risikonivå og tiltak
          </p>
        </div>
      )}

      {/* Legend */}
      <div
        style={{
          display: "flex",
          gap: "0.625rem",
          marginTop: "1rem",
          flexWrap: "wrap",
        }}
      >
        {[
          { color: "#c8e6c9", text: "Lav (1–4)", tc: "#1b5e20" },
          { color: "#fff9c4", text: "Middels (5–8)", tc: "#f57f17" },
          { color: "#ffe0b2", text: "Betydelig (9–12)", tc: "#e65100" },
          { color: "#ffccbc", text: "Høy (13–16)", tc: "#bf360c" },
          { color: "#ef9a9a", text: "Kritisk (17–25)", tc: "#b71c1c" },
        ].map(({ color, text, tc }) => (
          <div key={text} style={{ display: "flex", alignItems: "center", gap: "0.3rem" }}>
            <div
              style={{
                width: "0.75rem",
                height: "0.75rem",
                backgroundColor: color,
                borderRadius: "0.2rem",
                flexShrink: 0,
              }}
            />
            <span style={{ fontSize: "0.7rem", color: tc, fontWeight: 600 }}>{text}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
