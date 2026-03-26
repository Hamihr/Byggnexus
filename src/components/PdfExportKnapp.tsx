"use client";

export default function PdfExportKnapp() {
  return (
    <button
      onClick={() => window.print()}
      style={{
        display: "inline-flex",
        alignItems: "center",
        gap: "0.5rem",
        background: "none",
        border: "1.5px solid var(--color-outline-variant)",
        borderRadius: "0.75rem",
        padding: "0.5rem 1rem",
        cursor: "pointer",
        fontSize: "0.875rem",
        fontWeight: 600,
        color: "var(--color-on-surface-variant)",
        fontFamily: "Manrope, sans-serif",
        transition: "border-color 150ms, color 150ms",
      }}
      onMouseEnter={(e) => {
        (e.currentTarget as HTMLButtonElement).style.borderColor = "var(--color-primary)";
        (e.currentTarget as HTMLButtonElement).style.color = "var(--color-primary)";
      }}
      onMouseLeave={(e) => {
        (e.currentTarget as HTMLButtonElement).style.borderColor = "var(--color-outline-variant)";
        (e.currentTarget as HTMLButtonElement).style.color = "var(--color-on-surface-variant)";
      }}
    >
      <span className="material-symbols-outlined" style={{ fontSize: "1.125rem" }}>print</span>
      Eksporter som PDF
    </button>
  );
}
