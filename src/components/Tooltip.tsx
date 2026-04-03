"use client";
import { useState, useRef } from "react";

/* ─── Fagordbok ──────────────────────────────────────────────────────────── */
const ORDBOK: Record<string, string> = {
  "ALARP-prinsippet":
    "«As Low As Reasonably Practicable» — risikoen skal reduseres så langt det er praktisk mulig, uten at tiltakskostnadene blir urimelig høye i forhold til gevinsten. Kravet følger av arbeidsmiljøloven og NS 5814.",
  "Restrisiko":
    "Den risikoen som gjenstår etter at alle planlagte risikoreduserende tiltak er implementert og evaluert. Restrisikoen må dokumenteres og aksepteres av ansvarlig leder.",
  "Betinget sannsynlighet":
    "Sannsynligheten for at en hendelse B inntreffer, gitt at hendelse A allerede har skjedd — P(B|A). Sentralt i hendelsestre (ETA) og Bow Tie-analyse.",
  "Sannsynlighetsgrad":
    "En kategorisering (1–5) av hvor ofte man forventer at en uønsket hendelse vil oppstå. 1 = svært sjelden (< én gang per 100 år), 5 = svært sannsynlig (oftere enn én gang per år).",
  "Topphendelse":
    "Den uønskede sentrale hendelsen som analyseres i en Bow Tie-modell. Valg av topphendelse er avgjørende for analysens kvalitet og omfang (NS 5814 §6.3).",
  "Initierende hendelse":
    "Den utløsende årsaken eller trusselen som kan føre til topphendelsen. Kalles også «farekilden» i ROS-terminologi.",
  "Barriere":
    "Et tiltak — teknisk eller administrativt — som skal forhindre at en hendelse inntreffer (forebyggende) eller begrense konsekvensene etter at den har skjedd (reaktiv). Barrierer er kjernen i Bow Tie-metoden.",
  "NS 5814":
    "Norsk Standard 5814:2021 «Krav til risikovurderinger» — den gjeldende norske standarden for gjennomføring av risikoanalyser i bygg, anlegg og industri.",
  "ISO 31000":
    "Internasjonal standard for risikostyring. Gir overordnede prinsipper og retningslinjer for systematisk risikoarbeid, og er referansegrunnlaget for NS 5814.",
  "Konsekvensgrad":
    "En kategorisering (1–5) av alvorlighetsgraden dersom en uønsket hendelse inntreffer. 1 = ubetydelig, 5 = katastrofal (tap av liv, store miljøskader eller store verdier).",
};

/* ─── Komponent ──────────────────────────────────────────────────────────── */
interface TooltipProps {
  term: string;
  children: React.ReactNode;
}

export default function Tooltip({ term, children }: TooltipProps) {
  const [vis, setVis] = useState(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const forklaring = ORDBOK[term];

  /* Hvis termen ikke er i ordboken, vis bare children uendret */
  if (!forklaring) return <>{children}</>;

  function visTooltip() {
    if (timerRef.current) clearTimeout(timerRef.current);
    setVis(true);
  }
  function skjulTooltip() {
    timerRef.current = setTimeout(() => setVis(false), 80);
  }

  return (
    <span
      style={{ position: "relative", display: "inline" }}
      onMouseEnter={visTooltip}
      onMouseLeave={skjulTooltip}
      onFocus={visTooltip}
      onBlur={skjulTooltip}
    >
      <span
        style={{
          borderBottom: "1.5px dashed #005147",
          cursor: "help",
          color: "inherit",
        }}
      >
        {children}
      </span>

      {/* Tooltip-boble */}
      {vis && (
        <span
          role="tooltip"
          onMouseEnter={visTooltip}
          onMouseLeave={skjulTooltip}
          style={{
            position: "absolute",
            bottom: "calc(100% + 8px)",
            left: "50%",
            transform: "translateX(-50%)",
            zIndex: 9999,
            minWidth: "220px",
            maxWidth: "300px",
            backgroundColor: "#0f2922",
            color: "#e8f5f2",
            fontSize: "0.78rem",
            lineHeight: 1.55,
            padding: "0.625rem 0.875rem",
            borderRadius: "0.625rem",
            boxShadow: "0 8px 24px rgba(0,0,0,0.22), 0 0 0 1px rgba(0,81,71,0.4)",
            pointerEvents: "auto",
            animation: "tooltip-fade 120ms ease forwards",
            whiteSpace: "normal",
            textAlign: "left",
          }}
        >
          {/* Term-header */}
          <span style={{ display: "block", fontWeight: 700, color: "#6ee7b7", marginBottom: "0.25rem", fontSize: "0.72rem", letterSpacing: "0.04em" }}>
            {term}
          </span>
          {forklaring}

          {/* Pil ned */}
          <span style={{
            position: "absolute",
            bottom: "-6px",
            left: "50%",
            transform: "translateX(-50%)",
            width: 0, height: 0,
            borderLeft: "6px solid transparent",
            borderRight: "6px solid transparent",
            borderTop: "6px solid #0f2922",
          }} />
        </span>
      )}

      <style>{`
        @keyframes tooltip-fade {
          from { opacity: 0; transform: translateX(-50%) translateY(4px); }
          to   { opacity: 1; transform: translateX(-50%) translateY(0); }
        }
      `}</style>
    </span>
  );
}
