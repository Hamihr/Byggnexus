"use client";

import { useEffect } from "react";

export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        minHeight: "60vh",
        gap: "1.25rem",
        textAlign: "center",
        padding: "2rem",
      }}
    >
      <span
        className="material-symbols-outlined"
        style={{ fontSize: 48, color: "#005147" }}
      >
        error
      </span>
      <p style={{ fontSize: "1rem", color: "#374151", maxWidth: 400 }}>
        Noe gikk galt. Prøv igjen eller last inn siden på nytt.
      </p>
      <button
        onClick={reset}
        style={{
          padding: "0.5rem 1.5rem",
          backgroundColor: "#005147",
          color: "#fff",
          border: "none",
          borderRadius: 6,
          cursor: "pointer",
          fontSize: "0.875rem",
          fontWeight: 600,
        }}
      >
        Prøv igjen
      </button>
    </div>
  );
}
