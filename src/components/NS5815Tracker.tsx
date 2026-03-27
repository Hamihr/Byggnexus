"use client";
import { useState } from "react";
import { InlineMath } from "react-katex";

const TRINN = [
  {
    id: 1,
    label: "Kontekst",
    icon: "my_location",
    ref: "NS 5815 §4.1",
    kort: "Definer omfang og akseptkriterier",
    innhold: (
      <div>
        <p style={{ marginBottom: "0.625rem" }}>
          <strong>Hva gjør vi?</strong> Fastsett rammene for risikovurderingen — hva er inkludert, hva er ekskludert, og hvilke mål skal oppfylles.
        </p>
        <ul style={{ paddingLeft: "1.25rem", display: "flex", flexDirection: "column", gap: "0.375rem" }}>
          <li>Definer prosjektets omfang og fysiske grenser</li>
          <li>Identifiser interessenter og lovkrav (Arbeidsmiljøloven §3-1)</li>
          <li>Fastsett <strong>akseptkriterier</strong> — hvilken risiko er akseptabel?</li>
          <li>Velg metode: kvalitativ, semikvanitativ eller kvantitativ</li>
        </ul>
        <div
          style={{
            marginTop: "0.75rem",
            padding: "0.625rem 0.875rem",
            backgroundColor: "rgba(0,81,71,0.06)",
            borderRadius: "0.625rem",
            fontSize: "0.75rem",
            color: "var(--color-on-surface-variant)",
          }}
        >
          <strong style={{ color: "var(--color-primary)" }}>Eksempel:</strong> Risikovurdering av stillas på fasade, 3. etasje. Akseptkriterium: R ≤ 4 uten tiltak.
        </div>
      </div>
    ),
  },
  {
    id: 2,
    label: "Identifisering",
    icon: "search",
    ref: "NS 5815 §4.2",
    kort: "Finn farekilder og uønskede hendelser",
    innhold: (
      <div>
        <p style={{ marginBottom: "0.625rem" }}>
          <strong>Hva kan gå galt?</strong> Systematisk gjennomgang av alle farekilder tilknyttet arbeidet.
        </p>
        <ul style={{ paddingLeft: "1.25rem", display: "flex", flexDirection: "column", gap: "0.375rem" }}>
          <li>Bruk sjekkliste (f.eks. SJA-skjema) eller HAZID-metode</li>
          <li>Identifiser uønskede hendelser: fall, klemt, kollaps, brann …</li>
          <li>For hvert fareemne: beskriv scenariet og de eksponerte personene</li>
          <li>Dokumenter funn — alle hendelser skal registreres, uavhengig av antatt sannsynlighet</li>
        </ul>
        <div
          style={{
            marginTop: "0.75rem",
            padding: "0.625rem 0.875rem",
            backgroundColor: "rgba(114,53,33,0.06)",
            borderRadius: "0.625rem",
            fontSize: "0.75rem",
            color: "var(--color-on-surface-variant)",
          }}
        >
          <strong style={{ color: "var(--color-accent)" }}>Eksempel:</strong> Hendelse 1 — «Fall fra stillas». Hendelse 2 — «Fallende gjenstander». Hendelse 3 — «Stillasets kollaps».
        </div>
      </div>
    ),
  },
  {
    id: 3,
    label: "Analyse",
    icon: "analytics",
    ref: "NS 5815 §4.3",
    kort: "Fastsett sannsynlighet og konsekvens",
    innhold: (
      <div>
        <p style={{ marginBottom: "0.625rem" }}>
          <strong>Hvor sannsynlig, og hvor alvorlig?</strong> Bruk hendelsestre (ETA) og risikomatrise for å tallfeste risiko.
        </p>
        <div style={{ marginBottom: "0.5rem" }}>
          <InlineMath math="R = S \times K" />
          <span style={{ marginLeft: "0.5rem", fontSize: "0.8125rem", color: "var(--color-outline)" }}>der S = sannsynlighet (1–5) og K = konsekvens (1–5)</span>
        </div>
        <ul style={{ paddingLeft: "1.25rem", display: "flex", flexDirection: "column", gap: "0.375rem" }}>
          <li>S1 = Svært sjelden · S5 = Nesten sikkert</li>
          <li>K1 = Ubetydelig · K5 = Katastrofal (dødelig)</li>
          <li>Bruk hendelsestreet nedenfor for å beregne <InlineMath math="P_{svikt}" /> med barrierer</li>
        </ul>
        <div
          style={{
            marginTop: "0.75rem",
            padding: "0.625rem 0.875rem",
            backgroundColor: "rgba(0,81,71,0.06)",
            borderRadius: "0.625rem",
            fontSize: "0.75rem",
            color: "var(--color-on-surface-variant)",
          }}
        >
          <strong style={{ color: "var(--color-primary)" }}>Eksempel:</strong> Fall fra stillas — S = 3 (mulig), K = 4 (alvorlig) → <InlineMath math="R = 3 \times 4 = 12" /> (Betydelig)
        </div>
      </div>
    ),
  },
  {
    id: 4,
    label: "Evaluering",
    icon: "balance",
    ref: "NS 5815 §4.4",
    kort: "Sammenlign mot akseptkriterier",
    innhold: (
      <div>
        <p style={{ marginBottom: "0.625rem" }}>
          <strong>Er risikoen akseptabel?</strong> Sammenlign beregnet <InlineMath math="R" /> mot de fastsatte akseptkriteriene fra Kontekst-trinnet.
        </p>
        <table style={{ width: "100%", fontSize: "0.75rem", borderCollapse: "collapse" }}>
          <thead>
            <tr style={{ backgroundColor: "var(--color-surface-container)" }}>
              <th style={{ padding: "0.375rem 0.5rem", textAlign: "left", borderRadius: "0.375rem 0 0 0" }}>R-verdi</th>
              <th style={{ padding: "0.375rem 0.5rem", textAlign: "left" }}>Nivå</th>
              <th style={{ padding: "0.375rem 0.5rem", textAlign: "left", borderRadius: "0 0.375rem 0 0" }}>Beslutning</th>
            </tr>
          </thead>
          <tbody>
            {[
              { r: "1–4",  nivå: "Lav",       bkg: "#c8e6c9", tc: "#1b5e20", beslutning: "Akseptabel — dokumenter og overvåk" },
              { r: "5–8",  nivå: "Middels",    bkg: "#fff9c4", tc: "#f57f17", beslutning: "Vurder tiltak. Ansvarlig håndterer." },
              { r: "9–12", nivå: "Betydelig",  bkg: "#ffe0b2", tc: "#e65100", beslutning: "Tiltak nødvendig. Inn i HMS-plan." },
              { r: "13–16",nivå: "Høy",        bkg: "#ffccbc", tc: "#bf360c", beslutning: "Umiddelbare tiltak. Varsle ledelse." },
              { r: "17–25",nivå: "Kritisk",    bkg: "#ef9a9a", tc: "#b71c1c", beslutning: "Stopp arbeid! SJA påkrevd." },
            ].map((row) => (
              <tr key={row.r} style={{ backgroundColor: row.bkg }}>
                <td style={{ padding: "0.375rem 0.5rem", fontWeight: 800, color: row.tc }}>{row.r}</td>
                <td style={{ padding: "0.375rem 0.5rem", fontWeight: 600, color: row.tc }}>{row.nivå}</td>
                <td style={{ padding: "0.375rem 0.5rem", color: row.tc, fontSize: "0.7rem" }}>{row.beslutning}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    ),
  },
  {
    id: 5,
    label: "Behandling",
    icon: "build",
    ref: "NS 5815 §4.5",
    kort: "Innfør barrierer og tiltak",
    innhold: (
      <div>
        <p style={{ marginBottom: "0.625rem" }}>
          <strong>Hva gjør vi med risikoen?</strong> For uakseptabel risiko velges ett eller flere av fire strategier (ALARP-prinsippet):
        </p>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "0.5rem" }}>
          {[
            { strategi: "Unngå", ikon: "block", tekst: "Eliminer aktiviteten som skaper faren." },
            { strategi: "Reduser", ikon: "trending_down", tekst: "Legg til barrierer (rekkverk, sele, nett)." },
            { strategi: "Overfør", ikon: "swap_horiz", tekst: "Forsikring, kontraktuell ansvarsdeling." },
            { strategi: "Aksepter", ikon: "check_circle", tekst: "Kun for lav restrisiko. Dokumentér." },
          ].map(({ strategi, ikon, tekst }) => (
            <div
              key={strategi}
              style={{
                padding: "0.625rem 0.75rem",
                backgroundColor: "rgba(0,81,71,0.06)",
                borderRadius: "0.625rem",
                display: "flex",
                gap: "0.5rem",
                alignItems: "flex-start",
              }}
            >
              <span className="material-symbols-outlined" style={{ fontSize: "1rem", color: "var(--color-primary)", marginTop: "0.125rem", flexShrink: 0 }}>{ikon}</span>
              <div>
                <p style={{ fontWeight: 700, fontSize: "0.75rem", color: "var(--color-primary)" }}>{strategi}</p>
                <p style={{ fontSize: "0.7rem", color: "var(--color-on-surface-variant)", marginTop: "0.1rem" }}>{tekst}</p>
              </div>
            </div>
          ))}
        </div>
        <p style={{ fontSize: "0.7rem", color: "var(--color-outline)", marginTop: "0.75rem" }}>
          Etter tiltak: gjenta trinn 3–4 for å verifisere at restrisikoen er akseptabel. Dokumentér i SJA eller HMS-plan.
        </p>
      </div>
    ),
  },
];

export default function NS5815Tracker() {
  const [aktivt, setAktivt] = useState<number | null>(null);

  return (
    <div>
      {/* Steg-rad */}
      <div
        style={{
          display: "flex",
          alignItems: "stretch",
          gap: 0,
          overflowX: "auto",
        }}
      >
        {TRINN.map((t, idx) => {
          const erAktiv = aktivt === t.id;
          const erSiste = idx === TRINN.length - 1;
          return (
            <div key={t.id} style={{ display: "flex", alignItems: "center", flex: erSiste ? "0 0 auto" : 1 }}>
              <button
                onClick={() => setAktivt(erAktiv ? null : t.id)}
                style={{
                  flex: 1,
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "center",
                  gap: "0.375rem",
                  padding: "0.75rem 0.5rem",
                  border: "none",
                  cursor: "pointer",
                  backgroundColor: erAktiv ? "var(--color-secondary-container)" : "transparent",
                  borderRadius: "1rem",
                  transition: "all 180ms",
                  fontFamily: "Manrope, sans-serif",
                  minWidth: "80px",
                }}
                onMouseEnter={(e) => {
                  if (!erAktiv) e.currentTarget.style.backgroundColor = "var(--color-surface-container)";
                }}
                onMouseLeave={(e) => {
                  if (!erAktiv) e.currentTarget.style.backgroundColor = "transparent";
                }}
              >
                <div
                  style={{
                    width: "2.5rem",
                    height: "2.5rem",
                    borderRadius: "9999px",
                    backgroundColor: erAktiv ? "var(--color-primary)" : "var(--color-surface-container)",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    transition: "all 180ms",
                    boxShadow: erAktiv ? "0 4px 12px rgba(0,81,71,0.25)" : "none",
                  }}
                >
                  <span
                    className="material-symbols-outlined"
                    style={{ fontSize: "1.125rem", color: erAktiv ? "white" : "var(--color-outline)" }}
                  >
                    {t.icon}
                  </span>
                </div>
                <div style={{ textAlign: "center" }}>
                  <p style={{ fontSize: "0.625rem", fontWeight: 700, color: "var(--color-outline)", textTransform: "uppercase", letterSpacing: "0.05em" }}>
                    {t.id}.
                  </p>
                  <p
                    style={{
                      fontSize: "0.75rem",
                      fontWeight: erAktiv ? 700 : 500,
                      color: erAktiv ? "var(--color-primary)" : "var(--color-on-surface-variant)",
                      lineHeight: 1.2,
                      whiteSpace: "nowrap",
                    }}
                  >
                    {t.label}
                  </p>
                </div>
              </button>

              {/* Pil mellom steg */}
              {!erSiste && (
                <div style={{ display: "flex", alignItems: "center", flexShrink: 0, padding: "0 0.25rem" }}>
                  <span
                    className="material-symbols-outlined"
                    style={{ fontSize: "1.125rem", color: "var(--color-outline-variant)" }}
                  >
                    chevron_right
                  </span>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Info-panel under aktivt trinn */}
      {aktivt !== null && (() => {
        const t = TRINN.find((x) => x.id === aktivt)!;
        return (
          <div
            style={{
              marginTop: "0.75rem",
              padding: "1.25rem 1.5rem",
              backgroundColor: "var(--color-surface-low)",
              borderRadius: "1rem",
              borderLeft: "4px solid var(--color-primary)",
              animation: "fadeInStep 180ms ease",
            }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: "0.875rem", flexWrap: "wrap", gap: "0.5rem" }}>
              <div>
                <p className="section-label" style={{ marginBottom: "0.125rem" }}>Trinn {t.id} — {t.label}</p>
                <p style={{ fontSize: "0.8125rem", fontWeight: 600, color: "var(--color-on-surface)" }}>{t.kort}</p>
              </div>
              <span
                style={{
                  fontSize: "0.65rem",
                  fontWeight: 700,
                  padding: "0.2rem 0.6rem",
                  borderRadius: "9999px",
                  backgroundColor: "var(--color-secondary-container)",
                  color: "var(--color-primary)",
                }}
              >
                {t.ref}
              </span>
            </div>
            <div style={{ fontSize: "0.8125rem", color: "var(--color-on-surface-variant)", lineHeight: 1.7 }}>
              {t.innhold}
            </div>
          </div>
        );
      })()}

      {/* Kilde */}
      <p style={{ fontSize: "0.65rem", color: "var(--color-outline)", marginTop: "0.75rem" }}>
        Kilde: NS 5815:2006 — Risikovurdering · Arbeidsmiljøloven §3-1
      </p>
    </div>
  );
}
