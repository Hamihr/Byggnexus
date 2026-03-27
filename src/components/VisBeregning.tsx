"use client";
import { useState } from "react";

interface Props {
  children?: React.ReactNode;
  label?: string;
  /** Steg-for-steg modus: hvert element vises ett av gangen */
  steps?: React.ReactNode[];
}

export default function VisBeregning({ children, label = "Vis beregning", steps }: Props) {
  const [open, setOpen] = useState(false);
  const [synligeSteg, setSynligeSteg] = useState(0);

  function handleToggle() {
    if (!open) {
      setOpen(true);
      setSynligeSteg(steps ? 1 : 0);
    } else {
      setOpen(false);
      setSynligeSteg(0);
    }
  }

  const totalSteg = steps?.length ?? 0;
  const alleStegSynlige = synligeSteg >= totalSteg;

  return (
    <div style={{ marginTop: "1rem" }}>
      <button
        onClick={handleToggle}
        style={{
          display: "flex",
          alignItems: "center",
          gap: "0.5rem",
          background: "none",
          border: "none",
          cursor: "pointer",
          color: "var(--color-primary)",
          fontSize: "0.8125rem",
          fontWeight: 700,
          fontFamily: "Manrope, sans-serif",
          padding: "0.375rem 0",
        }}
        aria-expanded={open}
      >
        <span
          style={{
            display: "inline-block",
            transition: "transform 200ms",
            transform: open ? "rotate(180deg)" : "rotate(0deg)",
            fontSize: "0.75rem",
          }}
        >
          ▼
        </span>
        {open ? "Skjul beregning" : label}
        {steps && !open && (
          <span style={{ fontSize: "0.65rem", backgroundColor: "var(--color-secondary-container)", color: "var(--color-primary)", padding: "0.1rem 0.4rem", borderRadius: "9999px", fontWeight: 700 }}>
            {totalSteg} steg
          </span>
        )}
      </button>

      <div
        className="vis-beregning-innhold"
        style={{
          display: open ? "block" : "none",
          marginTop: "0.625rem",
          padding: "1rem 1.25rem",
          backgroundColor: "var(--color-surface)",
          borderRadius: "0.75rem",
          fontFamily: "Manrope, monospace, sans-serif",
          fontSize: "0.8125rem",
          color: "var(--color-on-surface-variant)",
          lineHeight: 1.8,
        }}
      >
        {steps ? (
          <div>
            {/* Steg-header */}
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "0.875rem" }}>
              <p className="section-label">Trinnvis beregning</p>
              {synligeSteg > 0 && (
                <span style={{ fontSize: "0.7rem", color: "var(--color-outline)" }}>
                  Steg {Math.min(synligeSteg, totalSteg)} av {totalSteg}
                </span>
              )}
            </div>

            {/* Steg-liste */}
            <div style={{ display: "flex", flexDirection: "column", gap: "0.625rem" }}>
              {steps.slice(0, synligeSteg).map((steg, i) => (
                <div
                  key={i}
                  style={{
                    display: "flex",
                    gap: "0.75rem",
                    alignItems: "flex-start",
                    padding: "0.625rem 0.875rem",
                    backgroundColor: "var(--color-surface-lowest)",
                    borderRadius: "0.5rem",
                    borderLeft: `3px solid ${i === synligeSteg - 1 ? "var(--color-primary)" : "var(--color-outline-variant)"}`,
                    animation: "fadeInStep 200ms ease",
                  }}
                >
                  <span
                    style={{
                      minWidth: "1.375rem",
                      height: "1.375rem",
                      borderRadius: "9999px",
                      backgroundColor: i === synligeSteg - 1 ? "var(--color-primary)" : "var(--color-secondary-container)",
                      color: i === synligeSteg - 1 ? "white" : "var(--color-primary)",
                      fontSize: "0.625rem",
                      fontWeight: 800,
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      flexShrink: 0,
                      marginTop: "0.125rem",
                    }}
                  >
                    {i + 1}
                  </span>
                  <div style={{ flex: 1 }}>{steg}</div>
                </div>
              ))}
            </div>

            {/* Knapper */}
            <div style={{ display: "flex", gap: "0.5rem", marginTop: "0.875rem", flexWrap: "wrap" }}>
              {!alleStegSynlige && (
                <button
                  onClick={() => setSynligeSteg((v) => Math.min(v + 1, totalSteg))}
                  style={{
                    padding: "0.5rem 1rem",
                    borderRadius: "0.625rem",
                    border: "2px solid var(--color-primary)",
                    backgroundColor: "var(--color-primary)",
                    color: "white",
                    fontSize: "0.8125rem",
                    fontWeight: 700,
                    fontFamily: "Manrope, sans-serif",
                    cursor: "pointer",
                  }}
                >
                  Vis neste steg ▶ ({synligeSteg}/{totalSteg})
                </button>
              )}
              {!alleStegSynlige && synligeSteg < totalSteg && (
                <button
                  onClick={() => setSynligeSteg(totalSteg)}
                  style={{
                    padding: "0.5rem 1rem",
                    borderRadius: "0.625rem",
                    border: "none",
                    backgroundColor: "var(--color-surface-container)",
                    color: "var(--color-on-surface-variant)",
                    fontSize: "0.8125rem",
                    fontWeight: 600,
                    fontFamily: "Manrope, sans-serif",
                    cursor: "pointer",
                  }}
                >
                  Vis alle
                </button>
              )}
              {synligeSteg > 0 && (
                <button
                  onClick={() => setSynligeSteg(1)}
                  style={{
                    padding: "0.5rem 1rem",
                    borderRadius: "0.625rem",
                    border: "none",
                    backgroundColor: "transparent",
                    color: "var(--color-outline)",
                    fontSize: "0.8125rem",
                    fontWeight: 600,
                    fontFamily: "Manrope, sans-serif",
                    cursor: "pointer",
                  }}
                >
                  ↺ Start på nytt
                </button>
              )}
            </div>
          </div>
        ) : (
          children
        )}
      </div>
    </div>
  );
}
