"use client";
import { useEffect, useRef } from "react";

const CHART = `
flowchart TD
    A["🔍 Identifiser arbeidsoperasjon"] --> B["⚠️ Kartlegg farer og risiko"]
    B --> C{"Beregn risiko\\nR = S × K"}
    C -->|"R 1–4\\nGrønn"| D["✅ Beskriv forebyggende tiltak"]
    C -->|"R 5–14\\nGul"| E["📋 Fastsett risikoreduserende\\ntiltak før oppstart"]
    C -->|"R ≥ 15\\nRød"| F["⛔ Stopp arbeid!\\nEskaler til KP / ledelse"]
    D --> G["👥 SJA-møte med arbeidslaget"]
    E --> G
    F --> H["🔄 Ny risikovurdering\\netter tiltak er innført"]
    H --> C
    G --> I["✍️ Signer SJA-skjema\\n(KU og KP)"]
    I --> J["🏗️ Gjennomfør arbeid\\nmed tiltak i kraft"]
    J --> K["📊 Evaluering etter arbeid\\nErfaringsoverføring"]

    style A fill:#e6f2f1,stroke:#00685f,color:#171c1f
    style B fill:#fff3e0,stroke:#e65100,color:#171c1f
    style C fill:#fdfcfb,stroke:#6d7a77,color:#171c1f
    style D fill:#c8e6c9,stroke:#388e3c,color:#1b5e20
    style E fill:#fff9c4,stroke:#f9a825,color:#e65100
    style F fill:#ffcdd2,stroke:#d32f2f,color:#b71c1c
    style G fill:#e6f2f1,stroke:#00685f,color:#171c1f
    style H fill:#fff3e0,stroke:#e65100,color:#171c1f
    style I fill:#c2ebe3,stroke:#00685f,color:#004d40
    style J fill:#e6f2f1,stroke:#00685f,color:#171c1f
    style K fill:#fdfcfb,stroke:#6d7a77,color:#3d4947
`;

export default function SJAFlytskjema() {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let cancelled = false;
    import("mermaid").then((m) => {
      if (cancelled) return;
      m.default.initialize({
        startOnLoad: false,
        theme: "base",
        themeVariables: {
          primaryColor: "#e6f2f1",
          primaryTextColor: "#171c1f",
          primaryBorderColor: "#00685f",
          lineColor: "#6d7a77",
          secondaryColor: "#c2ebe3",
          background: "#fdfcfb",
          fontSize: "13px",
        },
        flowchart: { curve: "basis", diagramPadding: 16 },
      });
      m.default
        .render("sja-flytskjema-svg", CHART)
        .then(({ svg }) => {
          if (!cancelled && ref.current) {
            ref.current.innerHTML = svg;
            const svgEl = ref.current.querySelector("svg");
            if (svgEl) {
              svgEl.style.width = "100%";
              svgEl.style.height = "auto";
              svgEl.style.maxWidth = "520px";
              svgEl.style.margin = "0 auto";
              svgEl.style.display = "block";
            }
          }
        })
        .catch(() => {
          if (!cancelled && ref.current) {
            ref.current.innerHTML =
              '<p style="color:#6d7a77;font-size:0.875rem;text-align:center">Flytskjema lastes...</p>';
          }
        });
    });
    return () => { cancelled = true; };
  }, []);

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
        SJA-prosessen — flytskjema
      </p>
      <p
        style={{
          fontSize: "0.8125rem",
          color: "var(--color-on-surface-variant)",
          marginBottom: "1.25rem",
        }}
      >
        Sikker Jobb Analyse (SJA) er påkrevd når R ≥ 15. Ansvarsfordeling mellom{" "}
        <strong>KP</strong> (Kontrollerende Prosjekterende) og{" "}
        <strong>KU</strong> (Kontrollerende Utførende) er definert i SHA-planen.
      </p>
      <div ref={ref} style={{ minHeight: "200px" }}>
        <p
          style={{
            color: "var(--color-outline)",
            fontSize: "0.875rem",
            textAlign: "center",
            paddingTop: "2rem",
          }}
        >
          Laster flytskjema…
        </p>
      </div>
    </div>
  );
}
