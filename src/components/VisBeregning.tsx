"use client";
import { useState } from "react";

interface Props {
  children: React.ReactNode;
  label?: string;
}

export default function VisBeregning({ children, label = "Vis beregning" }: Props) {
  const [open, setOpen] = useState(false);

  return (
    <div style={{ marginTop: "1rem" }}>
      <button
        onClick={() => setOpen((v) => !v)}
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
      </button>

      {/* vis-beregning-innhold: shown via @media print even when closed */}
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
        {children}
      </div>
    </div>
  );
}
