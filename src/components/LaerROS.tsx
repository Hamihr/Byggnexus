"use client";
import Link from "next/link";
import { InlineMath } from "react-katex";
import Tooltip from "@/components/Tooltip";

/* ─── Hjelpere ───────────────────────────────────────────────────────────── */
function risikofarge(r: number): { bg: string; text: string } {
  if (r >= 15) return { bg: "#dc2626", text: "white" };
  if (r >= 8)  return { bg: "#d97706", text: "white" };
  return             { bg: "#16a34a", text: "white" };
}

const TEAL = "#005147";

/* ─── Statiske eksempeldata ──────────────────────────────────────────────── */
const EKSEMPEL_RADER = [
  { aktivitet: "Arbeid i høyden", fare: "Fall fra stillas", s: 2, k: 5, tiltak: "Fallsikring + verneutstyr", ansvarlig: "Arbeidsleder", frist: "01.05.2026" },
  { aktivitet: "Gravearbeid", fare: "Ras av grøftekant", s: 3, k: 4, tiltak: "Gravedybde < 1 m uten sikring", ansvarlig: "HMS-leder", frist: "Løpende" },
  { aktivitet: "Kranløft", fare: "Last faller ned", s: 1, k: 5, tiltak: "Avsperret sone, sertifisert operatør", ansvarlig: "Kranfører", frist: "Før oppstart" },
  { aktivitet: "El-arbeid", fare: "Elektrisk støt", s: 2, k: 3, tiltak: "Rød lapp, kontrollutstyr", ansvarlig: "Elektroansvarlig", frist: "Løpende" },
];

/* ─── Fase-data ──────────────────────────────────────────────────────────── */
const FASER = [
  {
    nr: "01",
    tittel: "Etablering av grunnlag",
    ikon: "foundation",
    tekst: "Definer omfang, formål og kontekst for analysen. Kartlegg relevante standarder (NS 5814, ISO 31000), interesseparter og akseptkriterier for risiko.",
    punkter: ["Hvilken aktivitet eller prosess analyseres?", "Hvem er berørte parter?", "Hva er akseptable risikoterskler?"],
    farge: "#dbeafe",
    accent: "#1d4ed8",
  },
  {
    nr: "02",
    tittel: "Identifikasjon av farer",
    ikon: "search",
    tekst: "Systematisk gjennomgang av alle mulige farekilder og uønskede hendelser. Bruk metoder som HAZOP, sjekklister eller erfaringsbasert brainstorming.",
    punkter: ["Hva kan gå galt?", "Hva er årsaken?", "Hvem eller hva kan bli skadet?"],
    farge: "#fef3c7",
    accent: "#d97706",
  },
  {
    nr: "03",
    tittel: "Analyse og evaluering",
    ikon: "analytics",
    tekst: "Beregn risikotall for hvert faremoment. Plasser dem i risikomatrisen og vurder om risikoen er akseptabel, ALARP-tolerabel eller uakseptabel.",
    punkter: ["R = S × K for hvert faremoment", "Plassering i risikomatrise", "Sammenlign mot akseptkriterier"],
    farge: "#fce7f3",
    accent: "#be185d",
  },
  {
    nr: "04",
    tittel: "Behandling av risiko",
    ikon: "verified_user",
    tekst: "Definer og implementer tiltak som reduserer risikoen til et akseptabelt nivå. Tildel ansvar og frist — uten dette er analysen ufullstendig.",
    punkter: ["Velg tiltak (unngå, redusere, overføre, akseptere)", "Tildel ansvarlig person og frist", "Dokumenter restrisiko"],
    farge: "#dcfce7",
    accent: "#16a34a",
  },
];

/* ─── Komponent ──────────────────────────────────────────────────────────── */
export default function LaerROS() {
  return (
    <div style={{ maxWidth: "72rem", margin: "0 auto", padding: "2.5rem 2rem 5rem" }}>

      {/* ── Hero ── */}
      <div style={{
        borderRadius: "1.5rem",
        background: "linear-gradient(135deg, #004038 0%, #006b5e 100%)",
        padding: "3rem 2.5rem",
        marginBottom: "3rem",
        position: "relative", overflow: "hidden",
      }}>
        <div style={{
          position: "absolute", inset: 0, borderRadius: "1.5rem", pointerEvents: "none",
          backgroundImage: "linear-gradient(rgba(255,255,255,0.03) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.03) 1px, transparent 1px)",
          backgroundSize: "48px 48px",
        }} />
        <div style={{ position: "relative" }}>
          <div style={{ display: "inline-flex", alignItems: "center", gap: "0.5rem", backgroundColor: "rgba(255,255,255,0.12)", borderRadius: "999px", padding: "0.25rem 0.875rem", marginBottom: "1.25rem" }}>
            <span className="material-symbols-outlined" style={{ fontSize: "14px", color: "#86efac" }}>auto_stories</span>
            <span style={{ fontSize: "0.72rem", fontWeight: 700, color: "#86efac", letterSpacing: "0.08em", textTransform: "uppercase" }}>NS 5814:2021 · ISO 31000</span>
          </div>
          <h1 style={{ fontSize: "clamp(1.5rem, 4vw, 2.25rem)", fontWeight: 800, color: "white", letterSpacing: "-0.025em", marginBottom: "1rem", lineHeight: 1.15 }}>
            ROS-analyse —<br />Teori og metode
          </h1>
          <p style={{ fontSize: "clamp(0.875rem, 2vw, 1.0625rem)", color: "rgba(255,255,255,0.88)", maxWidth: "52rem", lineHeight: 1.8 }}>
            En <strong style={{ color: "white" }}>Risiko- og Sårbarhetsanalyse (ROS)</strong> er det viktigste verktøyet for systematisk risikoarbeid i bygg og anlegg.
            Metoden gir det overordnede bildet av hvilke farer som finnes, og beregner et risikotall{" "}
            <span style={{ backgroundColor: "rgba(255,255,255,0.15)", borderRadius: "0.375rem", padding: "0.125rem 0.5rem", fontWeight: 700 }}>
              <InlineMath math="R = S \times K" />
            </span>{" "}
            (Sannsynlighet × Konsekvens) for hvert faremoment.
          </p>
        </div>
      </div>

      {/* ── Definisjon-boks ── */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 280px), 1fr))", gap: "1rem", marginBottom: "3rem" }}>
        {[
          { label: "S — Sannsynlighetsgrad", verdi: "1–5", besk: "Kategoriserer hvor ofte en uønsket hendelse forventes å inntreffe. 1 = svært sjelden, 5 = svært sannsynlig.", acc: TEAL },
          { label: "K — Konsekvensgrad", verdi: "1–5", besk: "Kategoriserer alvorlighetsgraden av hendelsen. 1 = ubetydelig, 5 = katastrofal (tap av liv eller store verdier).", acc: "#7c3aed" },
          { label: "R — Risikotall", verdi: "S × K", besk: "Produktet av sannsynlighet og konsekvens. Plasserer fareforholdet i risikomatrisen og styrer prioritering av tiltak.", acc: "#dc2626" },
        ].map((k) => (
          <div key={k.label} style={{ backgroundColor: "white", border: "1.5px solid rgba(0,81,71,0.12)", borderRadius: "1rem", padding: "1.375rem 1.5rem" }}>
            <div style={{ display: "flex", alignItems: "center", gap: "0.75rem", marginBottom: "0.625rem" }}>
              <div style={{ fontSize: "1.5rem", fontWeight: 900, color: k.acc, letterSpacing: "-0.04em", minWidth: "2.5rem" }}>{k.verdi}</div>
              <div style={{ fontSize: "0.8rem", fontWeight: 700, color: "#1e293b" }}>{k.label}</div>
            </div>
            <p style={{ fontSize: "0.8rem", color: "#64748b", lineHeight: 1.6 }}>{k.besk}</p>
          </div>
        ))}
      </div>

      {/* ── De 4 fasene ── */}
      <div style={{ marginBottom: "3.5rem" }}>
        <h2 style={{ fontSize: "1.25rem", fontWeight: 800, color: "#1e293b", letterSpacing: "-0.02em", marginBottom: "0.375rem" }}>
          De fire fasene i en ROS-analyse
        </h2>
        <p style={{ fontSize: "0.875rem", color: "#64748b", marginBottom: "1.5rem", lineHeight: 1.6 }}>
          NS 5814:2021 beskriver en strukturert prosess i fire steg. Alle steg må gjennomføres — en ufullstendig analyse gir et ufullstendig risikobilde.
        </p>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 300px), 1fr))", gap: "1rem" }}>
          {FASER.map((fase) => (
            <div key={fase.nr} style={{ backgroundColor: fase.farge, border: `1.5px solid ${fase.accent}33`, borderRadius: "1rem", padding: "1.5rem" }}>
              <div style={{ display: "flex", alignItems: "center", gap: "0.75rem", marginBottom: "0.875rem" }}>
                <div style={{ width: "2.25rem", height: "2.25rem", borderRadius: "0.625rem", backgroundColor: fase.accent, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                  <span className="material-symbols-outlined" style={{ fontSize: "18px", color: "white" }}>{fase.ikon}</span>
                </div>
                <div>
                  <div style={{ fontSize: "0.625rem", fontWeight: 700, color: fase.accent, letterSpacing: "0.1em", textTransform: "uppercase" }}>Fase {fase.nr}</div>
                  <div style={{ fontSize: "0.9375rem", fontWeight: 700, color: "#1e293b" }}>{fase.tittel}</div>
                </div>
              </div>
              <p style={{ fontSize: "0.825rem", color: "#374151", lineHeight: 1.65, marginBottom: "0.875rem" }}>{fase.tekst}</p>
              <ul style={{ margin: 0, padding: 0, listStyle: "none", display: "flex", flexDirection: "column", gap: "0.375rem" }}>
                {fase.punkter.map((p) => (
                  <li key={p} style={{ display: "flex", alignItems: "flex-start", gap: "0.5rem", fontSize: "0.78rem", color: "#475569" }}>
                    <span style={{ color: fase.accent, fontWeight: 700, flexShrink: 0, marginTop: "1px" }}>→</span>
                    {p}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </div>

      {/* ── 5×5 Risikomatrise ── */}
      <div style={{ marginBottom: "3.5rem" }}>
        <h2 style={{ fontSize: "1.25rem", fontWeight: 800, color: "#1e293b", letterSpacing: "-0.02em", marginBottom: "0.375rem" }}>
          5×5 Risikomatrise
        </h2>
        <p style={{ fontSize: "0.875rem", color: "#64748b", marginBottom: "1.25rem", lineHeight: 1.6 }}>
          Matrisen plasserer hvert faremoment basert på{" "}
          <Tooltip term="Sannsynlighetsgrad">sannsynlighetsgrad</Tooltip> (S) og konsekvensgrad (K).
          Risikotallet <InlineMath math="R = S \times K" /> bestemmer hvilken fargede sone fareforholdet havner i.
          Alle røde og gule celler krever tiltak for å oppnå{" "}
          <Tooltip term="ALARP-prinsippet">ALARP</Tooltip>.
        </p>

        <div style={{ backgroundColor: "white", border: "1.5px solid rgba(0,81,71,0.12)", borderRadius: "1rem", padding: "1.75rem", overflowX: "auto" }}>
          {/* Y-akse label */}
          <div style={{ display: "flex", alignItems: "flex-start", gap: "0.875rem" }}>
            <div style={{ display: "flex", flexDirection: "column", alignItems: "center", paddingTop: "2.5rem" }}>
              <span style={{ fontSize: "0.65rem", color: "#64748b", fontWeight: 700, letterSpacing: "0.1em", textTransform: "uppercase", writingMode: "vertical-rl", transform: "rotate(180deg)" }}>
                Sannsynlighet (S) →
              </span>
            </div>
            <div style={{ flex: 1 }}>
              {/* Topp-rad: K-header */}
              <div style={{ display: "grid", gridTemplateColumns: "3rem repeat(5, 1fr)", gap: "3px", marginBottom: "3px" }}>
                <div />
                {[1, 2, 3, 4, 5].map((k) => (
                  <div key={k} style={{ textAlign: "center", fontSize: "0.72rem", fontWeight: 700, color: "#64748b", paddingBottom: "4px" }}>
                    K={k}
                  </div>
                ))}
              </div>
              {/* Rader */}
              {[1, 2, 3, 4, 5].map((s) => (
                <div key={s} style={{ display: "grid", gridTemplateColumns: "3rem repeat(5, 1fr)", gap: "3px", marginBottom: "3px" }}>
                  <div style={{ display: "flex", alignItems: "center", justifyContent: "center", fontSize: "0.72rem", fontWeight: 700, color: "#64748b" }}>
                    S={s}
                  </div>
                  {[1, 2, 3, 4, 5].map((k) => {
                    const r = s * k;
                    const f = risikofarge(r);
                    return (
                      <div key={k} style={{
                        backgroundColor: f.bg,
                        color: f.text,
                        borderRadius: "0.375rem",
                        padding: "0.5rem 0.25rem",
                        textAlign: "center",
                        fontWeight: 800,
                        fontSize: "0.875rem",
                        minHeight: "2.5rem",
                        display: "flex", alignItems: "center", justifyContent: "center",
                        transition: "transform 120ms, box-shadow 120ms",
                        cursor: "default",
                      }}
                        onMouseEnter={(e) => { e.currentTarget.style.transform = "scale(1.07)"; e.currentTarget.style.boxShadow = "0 4px 12px rgba(0,0,0,0.15)"; e.currentTarget.style.zIndex = "1"; e.currentTarget.style.position = "relative"; }}
                        onMouseLeave={(e) => { e.currentTarget.style.transform = ""; e.currentTarget.style.boxShadow = ""; }}
                      >
                        {r}
                      </div>
                    );
                  })}
                </div>
              ))}
            </div>
          </div>

          {/* Konsekvens-akse label */}
          <div style={{ textAlign: "center", fontSize: "0.65rem", color: "#64748b", fontWeight: 700, letterSpacing: "0.1em", textTransform: "uppercase", marginTop: "0.625rem", paddingLeft: "3.875rem" }}>
            Konsekvens (K) →
          </div>

          {/* Legend */}
          <div style={{ display: "flex", gap: "1.5rem", marginTop: "1.25rem", flexWrap: "wrap" }}>
            {[
              { bg: "#16a34a", label: "LAV — R 1–7", besk: "Akseptabel risiko" },
              { bg: "#d97706", label: "MIDDELS — R 8–14", besk: "Tiltak bør vurderes (ALARP)" },
              { bg: "#dc2626", label: "HØY — R 15–25", besk: "Uakseptabel — tiltak påkrevd" },
            ].map((l) => (
              <div key={l.label} style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
                <div style={{ width: "14px", height: "14px", borderRadius: "0.25rem", backgroundColor: l.bg, flexShrink: 0 }} />
                <div>
                  <span style={{ fontSize: "0.75rem", fontWeight: 700, color: "#1e293b" }}>{l.label}</span>
                  <span style={{ fontSize: "0.72rem", color: "#64748b", marginLeft: "0.375rem" }}>{l.besk}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* ── Eksempel-tabell ── */}
      <div style={{ marginBottom: "3.5rem" }}>
        <h2 style={{ fontSize: "1.25rem", fontWeight: 800, color: "#1e293b", letterSpacing: "-0.02em", marginBottom: "0.375rem" }}>
          Eksempel på ROS-tabell
        </h2>
        <p style={{ fontSize: "0.875rem", color: "#64748b", marginBottom: "1.25rem", lineHeight: 1.6 }}>
          En fullverdig ROS-tabell inkluderer kolonnene <strong>Ansvarlig</strong> og <strong>Frist</strong>.
          Uten tydelig ansvarsfordeling forblir tiltak en intensjon — ikke en realitet.
          <Tooltip term="Restrisiko"> Restrisiko</Tooltip> etter tiltak skal alltid dokumenteres.
        </p>
        <div style={{ backgroundColor: "white", border: "1.5px solid rgba(0,81,71,0.12)", borderRadius: "1rem", overflow: "hidden" }}>
          <div style={{ overflowX: "auto" }}>
            <table style={{ width: "100%", borderCollapse: "collapse", minWidth: "700px" }}>
              <thead>
                <tr style={{ backgroundColor: TEAL }}>
                  {["Aktivitet", "Faremoment", "S", "K", "R", "Tiltak", "Ansvarlig", "Frist"].map((h) => (
                    <th key={h} style={{
                      padding: "0.75rem 0.875rem", textAlign: ["S", "K", "R"].includes(h) ? "center" : "left",
                      fontSize: "0.72rem", fontWeight: 700, color: "white",
                      letterSpacing: "0.06em", textTransform: "uppercase", whiteSpace: "nowrap",
                    }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {EKSEMPEL_RADER.map((rad, i) => {
                  const r = rad.s * rad.k;
                  const f = risikofarge(r);
                  return (
                    <tr key={i} style={{ backgroundColor: i % 2 === 0 ? "white" : "rgba(0,81,71,0.02)", borderBottom: "1px solid rgba(0,81,71,0.07)" }}>
                      <td style={{ padding: "0.625rem 0.875rem", fontSize: "0.8125rem", color: "#1e293b", fontWeight: 500 }}>{rad.aktivitet}</td>
                      <td style={{ padding: "0.625rem 0.875rem", fontSize: "0.8125rem", color: "#374151" }}>{rad.fare}</td>
                      <td style={{ padding: "0.625rem 0.5rem", textAlign: "center", fontSize: "0.875rem", fontWeight: 700, color: TEAL }}>{rad.s}</td>
                      <td style={{ padding: "0.625rem 0.5rem", textAlign: "center", fontSize: "0.875rem", fontWeight: 700, color: TEAL }}>{rad.k}</td>
                      <td style={{ padding: "0.5rem 0.375rem", textAlign: "center" }}>
                        <span style={{ backgroundColor: f.bg, color: f.text, borderRadius: "0.375rem", padding: "0.2rem 0.5rem", fontWeight: 800, fontSize: "0.875rem" }}>{r}</span>
                      </td>
                      <td style={{ padding: "0.625rem 0.875rem", fontSize: "0.78rem", color: "#374151" }}>{rad.tiltak}</td>
                      <td style={{ padding: "0.625rem 0.875rem", fontSize: "0.78rem", color: "#374151", fontWeight: 600 }}>{rad.ansvarlig}</td>
                      <td style={{ padding: "0.625rem 0.875rem", fontSize: "0.78rem", color: "#374151" }}>{rad.frist}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <div style={{ padding: "0.875rem 1.25rem", backgroundColor: "rgba(0,81,71,0.04)", borderTop: "1px solid rgba(0,81,71,0.1)", fontSize: "0.75rem", color: "#64748b" }}>
            <strong>Merk:</strong> Kolonnene «Ansvarlig» og «Frist» er obligatoriske i en komplett analyse. De sikrer at tiltak faktisk gjennomføres og kan etterprøves.
          </div>
        </div>
      </div>

      {/* ── Faglig forklaring: ALARP + Restrisiko ── */}
      <div style={{
        backgroundColor: "white", border: "1.5px solid rgba(0,81,71,0.12)",
        borderRadius: "1rem", padding: "1.75rem 2rem", marginBottom: "3.5rem",
      }}>
        <h2 style={{ fontSize: "1.125rem", fontWeight: 800, color: "#1e293b", marginBottom: "1rem" }}>
          ALARP og Restrisiko
        </h2>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 260px), 1fr))", gap: "1.5rem" }}>
          <div>
            <h3 style={{ fontSize: "0.875rem", fontWeight: 700, color: TEAL, marginBottom: "0.5rem" }}>
              <Tooltip term="ALARP-prinsippet">ALARP-prinsippet</Tooltip>
            </h3>
            <p style={{ fontSize: "0.825rem", color: "#374151", lineHeight: 1.7 }}>
              Alle identifiserte risikoer skal reduseres «så langt det er rimelig praktisk mulig».
              Det betyr at man gjennomfører tiltak frem til kostnadene er klart uforholdsmessige i forhold til den risikoen som reduseres.
              Prinsippet er forankret i arbeidsmiljøloven og NS 5814.
            </p>
          </div>
          <div>
            <h3 style={{ fontSize: "0.875rem", fontWeight: 700, color: "#7c3aed", marginBottom: "0.5rem" }}>
              <Tooltip term="Restrisiko">Restrisiko</Tooltip>
            </h3>
            <p style={{ fontSize: "0.825rem", color: "#374151", lineHeight: 1.7 }}>
              Etter at tiltak er implementert gjenstår alltid en restrisiko. Denne skal dokumenteres eksplisitt og aksepteres formelt av ansvarlig leder eller byggherre.
              En ROS-analyse er ufullstendig uten en vurdering av restrisikoen.
            </p>
          </div>
        </div>
      </div>

      {/* ── CTA ── */}
      <div style={{
        background: "linear-gradient(135deg, #004038 0%, #006b5e 100%)",
        borderRadius: "1.5rem", padding: "2.5rem", textAlign: "center",
        position: "relative", overflow: "hidden",
      }}>
        <div style={{
          position: "absolute", inset: 0, borderRadius: "1.5rem", pointerEvents: "none",
          backgroundImage: "linear-gradient(rgba(255,255,255,0.03) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.03) 1px, transparent 1px)",
          backgroundSize: "48px 48px",
        }} />
        <h2 style={{ fontSize: "1.5rem", fontWeight: 800, color: "white", marginBottom: "0.75rem", position: "relative" }}>
          Klar til å gjennomføre din ROS-analyse?
        </h2>
        <p style={{ fontSize: "0.9375rem", color: "rgba(255,255,255,0.85)", marginBottom: "2rem", position: "relative" }}>
          Bruk det interaktive verktøyet med automatisk risikotall, fargekoding og PDF-eksport iht. NS 5814:2021.
        </p>
        <Link href="/ros" style={{ textDecoration: "none", position: "relative" }}>
          <div style={{
            display: "inline-flex", alignItems: "center", gap: "0.625rem",
            backgroundColor: "white", color: TEAL,
            padding: "0.875rem 2rem", borderRadius: "0.875rem",
            fontSize: "1rem", fontWeight: 700, fontFamily: "Manrope, sans-serif",
            boxShadow: "0 4px 16px rgba(0,0,0,0.2)",
            transition: "transform 200ms, box-shadow 200ms",
          }}
            onMouseEnter={(e) => { e.currentTarget.style.transform = "translateY(-2px)"; e.currentTarget.style.boxShadow = "0 8px 24px rgba(0,0,0,0.25)"; }}
            onMouseLeave={(e) => { e.currentTarget.style.transform = ""; e.currentTarget.style.boxShadow = "0 4px 16px rgba(0,0,0,0.2)"; }}
          >
            <span className="material-symbols-outlined" style={{ fontSize: "20px" }}>analytics</span>
            Gå til ROS-kalkulatoren for ditt prosjekt
            <span className="material-symbols-outlined" style={{ fontSize: "20px" }}>arrow_forward</span>
          </div>
        </Link>
      </div>

    </div>
  );
}
