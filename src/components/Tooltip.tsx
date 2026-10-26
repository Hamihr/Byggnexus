"use client";
import { useId, useState, useRef } from "react";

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
  const id = useId();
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
      className="relative inline"
      onMouseEnter={visTooltip}
      onMouseLeave={skjulTooltip}
      onFocus={visTooltip}
      onBlur={skjulTooltip}
      onKeyDown={e => { if (e.key === "Escape") setVis(false); }}
    >
      {/* Fokuserbar slik at tastaturbrukere også får forklaringen */}
      <span
        tabIndex={0}
        aria-describedby={vis ? id : undefined}
        onClick={() => setVis((v) => !v)}
        className="cursor-help rounded-sm border-b-[1.5px] border-dashed border-blue"
      >
        {children}
      </span>

      {vis && (
        <span
          id={id}
          role="tooltip"
          onMouseEnter={visTooltip}
          onMouseLeave={skjulTooltip}
          className="bn-tooltip absolute bottom-[calc(100%+8px)] left-1/2 z-50 block w-max min-w-[220px] max-w-[min(300px,80vw)] -translate-x-1/2 whitespace-normal rounded-md bg-navy px-3 py-2 text-left text-[0.75rem] font-normal normal-case leading-relaxed tracking-normal text-white shadow-pop"
        >
          <span className="mb-1 block text-[0.72rem] font-bold tracking-[0.04em] text-orange">
            {term}
          </span>
          {forklaring}
          {/* Pil ned */}
          <span aria-hidden className="absolute -bottom-1.5 left-1/2 h-0 w-0 -translate-x-1/2 border-x-[6px] border-t-[6px] border-x-transparent border-t-navy" />
        </span>
      )}

      <style>{`
        .bn-tooltip { animation: bn-tooltip-fade 120ms ease forwards; }
        @keyframes bn-tooltip-fade { from { opacity: 0; } to { opacity: 1; } }
        @media (prefers-reduced-motion: reduce) { .bn-tooltip { animation: none; } }
      `}</style>
    </span>
  );
}
