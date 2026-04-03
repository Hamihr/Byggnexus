"use client";
import dynamic from "next/dynamic";
import Link from "next/link";
import { BlockMath, InlineMath } from "react-katex";

const NS5814Flytskjema      = dynamic(() => import("@/components/NS5814Flytskjema"), { ssr: false });
const NS5815Tracker         = dynamic(() => import("@/components/calculators/NS5815Tracker"), { ssr: false });
const RisikomatriseInteraktiv = dynamic(() => import("@/components/RisikomatriseInteraktiv"), { ssr: false });
const KostnadstabellHMS     = dynamic(() => import("@/components/calculators/KostnadstabellHMS"), { ssr: false });

const TEAL   = "#005147";
const SIENNA = "#723521";

// ── Stillas-case data ─────────────────────────────────────────────────────────
const BARRIERER = [
  { id: "b1", navn: "Rød lapp (arbeidstillatelse)", p: 0.70, farge: TEAL },
  { id: "b2", navn: "Rapporteringskultur",           p: 0.60, farge: TEAL },
  { id: "b3", navn: "Opplæring / Risikoforståelse",  p: 0.40, farge: TEAL },
  { id: "b4", navn: "Teknisk svikt stillas",         p: 0.50, farge: SIENNA },
  { id: "b5", navn: "Ryddig arbeidsområde",          p: 0.60, farge: TEAL },
  { id: "b6", navn: "Hjelm med hakestropp",          p: 0.70, farge: TEAL },
] as const;

const K_SERIE: number[] = BARRIERER.reduce<number[]>((acc, b) => {
  const prev = acc.length === 0 ? 1.0 : acc[acc.length - 1];
  acc.push(prev * (1 - b.p));
  return acc;
}, []);

const VERKTØY_KORT = [
  {
    href: "/ros",
    ikon: "analytics",
    tittel: "ROS-analyse",
    besk: "Risiko og Sårbarhetsanalyse med interaktiv tabell, automatisk S×K risikotall og fargekodede celler iht. NS 5814:2021.",
    farge: "#dbeafe",
    tekstfarge: "#1d4ed8",
  },
  {
    href: "/bowtie",
    ikon: "hub",
    tittel: "Bow Tie-analyse",
    besk: "Sløyfemodell med SVG-piler — visualiser årsaker, forebyggende og reaktive barrierer rundt én topphendelse.",
    farge: "#ede9fe",
    tekstfarge: "#5b21b6",
  },
  {
    href: "/sja",
    ikon: "shield_check",
    tittel: "SJA-Generator",
    besk: "Sikker Jobb Analyse iht. NS 5814 med mal-modal, risikomatrise og PDF-eksport.",
    farge: "#fee2e2",
    tekstfarge: "#991b1b",
  },
  {
    href: "/eta",
    ikon: "lan",
    tittel: "ETA – Hendelsestre",
    besk: "Interaktiv barriere-analyse med kumulativ sviktsannsynlighet og ALARP-vurdering.",
    farge: "#fef3c7",
    tekstfarge: "#92400e",
  },
  {
    href: "/tg",
    ikon: "assignment",
    tittel: "TG-Bibliotek",
    besk: "SINTEF Tilstandsgrader TG0–TG3, Uldal 20550 U-verdi og NS 3424 sjekkpunkter.",
    farge: "#d1fae5",
    tekstfarge: "#065f46",
  },
];

export default function HMSTeoriSide() {
  return (
    <div style={{ maxWidth: "52rem", margin: "0 auto", padding: "2.5rem 2rem 4rem" }}>

      {/* ── Overskrift ── */}
      <div style={{ marginBottom: "2rem" }}>
        <div style={{ display: "flex", alignItems: "center", gap: "0.75rem", marginBottom: "0.5rem" }}>
          <div style={{
            width: "2.5rem", height: "2.5rem", borderRadius: "0.75rem",
            background: `linear-gradient(135deg, ${TEAL}, #4e8f87)`,
            display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0,
          }}>
            <span className="material-symbols-outlined" style={{ color: "white", fontSize: "1.25rem" }}>shield</span>
          </div>
          <div>
            <h1 style={{ fontSize: "1.375rem", fontWeight: 800, letterSpacing: "-0.025em", color: "var(--color-on-surface)" }}>
              HMS &amp; Risikostyring
            </h1>
            <p style={{ fontSize: "0.75rem", color: "var(--color-outline)", marginTop: "0.125rem" }}>
              Teorigrunnlag etter NS 5814:2021 — hendelsestre, barriereteori og ALARP
            </p>
          </div>
        </div>
      </div>

      {/* ── NS 5814 Flytskjema ── */}
      <section style={{ marginBottom: "3rem" }}>
        <div className="card" style={{ padding: "1.5rem" }}>
          <NS5814Flytskjema />
        </div>
      </section>

      {/* ── Stillas-case: barriereteori ── */}
      <section style={{ marginBottom: "3rem" }}>
        <h2 style={{ fontSize: "1.0625rem", fontWeight: 800, color: "var(--color-on-surface)", letterSpacing: "-0.015em", marginBottom: "0.375rem" }}>
          Kasusstudie: Fall fra usikkert stillas
        </h2>
        <p style={{ fontSize: "0.875rem", color: "var(--color-on-surface-variant)", lineHeight: 1.7, marginBottom: "1.5rem" }}>
          Et stillas uten godkjent rød lapp, manglende verneutstyr og dårlig rapporteringskultur
          representerer en typisk høyrisikosituasjon i byggebransjen. Vi modellerer hendelsesforløpet
          med seks uavhengige barrierer og beregner den kumulative sannsynligheten for at den
          verste konsekvensen inntreffer — dvs. at <em>alle</em> barrierene svikter.
        </p>

        {/* Formel */}
        <div className="card" style={{ padding: "1.25rem 1.5rem", marginBottom: "1.5rem" }}>
          <p style={{ fontSize: "0.8125rem", fontWeight: 700, color: "var(--color-on-surface)", marginBottom: "0.75rem" }}>
            Kumulativ sviktformel
          </p>
          <BlockMath math={String.raw`K_n = K_{n-1} \times (1 - p_n), \quad K_0 = 1{,}000`} />
          <p style={{ fontSize: "0.75rem", color: "var(--color-outline)", marginTop: "0.5rem", lineHeight: 1.6 }}>
            Der <InlineMath math="p_n" /> er sannsynligheten for at barriere&nbsp;
            <InlineMath math="n" /> fungerer, og <InlineMath math="K_n" /> er
            den gjenstående risikosannsynligheten etter&nbsp;
            <InlineMath math="n" /> barrierer.
          </p>
        </div>

        {/* Barriere-tabell */}
        <div className="card" style={{ padding: 0, overflow: "hidden", marginBottom: "1.5rem" }}>
          <table style={{ width: "100%", borderCollapse: "collapse" }}>
            <thead>
              <tr style={{ backgroundColor: "var(--color-surface-low)" }}>
                {["#", "Barriere", "p (fungerer)", "1 − p (svikter)", "Kumulativ K_n"].map((h, i) => (
                  <th key={i} style={{
                    padding: "0.625rem 0.875rem", textAlign: i === 0 ? "center" : "left",
                    fontSize: "0.7rem", fontWeight: 700, letterSpacing: "0.06em",
                    color: "var(--color-outline)", textTransform: "uppercase",
                    borderBottom: "1px solid var(--color-outline-variant)",
                  }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {BARRIERER.map((b, i) => (
                <tr key={b.id} style={{ borderBottom: "1px solid var(--color-outline-variant)" }}>
                  <td style={{ padding: "0.625rem 0.875rem", textAlign: "center", fontSize: "0.8125rem", fontWeight: 700, color: b.farge }}>
                    {i + 1}
                  </td>
                  <td style={{ padding: "0.625rem 0.875rem", fontSize: "0.8125rem", color: "var(--color-on-surface)" }}>
                    {b.navn}
                  </td>
                  <td style={{ padding: "0.625rem 0.875rem", fontSize: "0.8125rem", color: "#1b5e20", fontWeight: 600 }}>
                    {b.p.toFixed(2)}
                  </td>
                  <td style={{ padding: "0.625rem 0.875rem", fontSize: "0.8125rem", color: SIENNA, fontWeight: 600 }}>
                    {(1 - b.p).toFixed(2)}
                  </td>
                  <td style={{ padding: "0.625rem 0.875rem" }}>
                    <span style={{
                      display: "inline-block",
                      padding: "0.125rem 0.625rem",
                      borderRadius: "999px",
                      fontSize: "0.8125rem",
                      fontWeight: 700,
                      backgroundColor: K_SERIE[i] < 0.01 ? "#e8f5e9" : K_SERIE[i] < 0.05 ? "#fff8e1" : "#fbe9e7",
                      color: K_SERIE[i] < 0.01 ? "#1b5e20" : K_SERIE[i] < 0.05 ? "#e65100" : SIENNA,
                    }}>
                      {K_SERIE[i].toFixed(5)}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Steg-for-steg KaTeX */}
        <div className="card" style={{ padding: "1.25rem 1.5rem", marginBottom: "1.5rem" }}>
          <p style={{ fontSize: "0.8125rem", fontWeight: 700, color: "var(--color-on-surface)", marginBottom: "1rem" }}>
            Analytisk beregning — trinn for trinn
          </p>
          {BARRIERER.map((b, i) => {
            const prev = i === 0 ? "K_0 = 1{,}000" : `K_${i} = ${K_SERIE[i-1].toFixed(5)}`;
            const latex = String.raw`K_{${i+1}} = ${prev.split("=")[1].trim()} \times (1 - ${b.p.toFixed(2)}) = ${K_SERIE[i].toFixed(5)}`;
            return (
              <div key={b.id} style={{ marginBottom: "0.375rem" }}>
                <BlockMath math={latex} />
              </div>
            );
          })}
          <div style={{
            marginTop: "0.5rem", paddingTop: "0.875rem",
            borderTop: `1px solid ${TEAL}22`,
          }}>
            <p style={{ fontSize: "0.75rem", color: "var(--color-on-surface-variant)", lineHeight: 1.7 }}>
              Med seks fungerende barrierer reduseres sannsynligheten for verste utfall fra{" "}
              <strong>100 %</strong> til <strong>{(K_SERIE[5] * 100).toFixed(3)} %</strong> — en
              reduksjon på faktor{" "}
              <InlineMath math={`\\approx ${Math.round(1 / K_SERIE[5])}`} />.
              Dette illustrerer <em>defence-in-depth</em>-prinsippet: overlappende barrierer gir
              eksponentiell risikoreduksjon.
            </p>
          </div>
        </div>

        {/* ALARP-note */}
        <div style={{
          padding: "1rem 1.25rem",
          backgroundColor: "var(--color-surface-low)",
          borderRadius: "0.875rem",
          borderLeft: `3px solid ${TEAL}`,
        }}>
          <p style={{ fontSize: "0.8125rem", fontWeight: 700, color: TEAL, marginBottom: "0.25rem" }}>
            ALARP-prinsippet (NS 5814 § 6.2)
          </p>
          <p style={{ fontSize: "0.8125rem", color: "var(--color-on-surface-variant)", lineHeight: 1.7, margin: 0 }}>
            Risiko skal reduseres til «As Low As Reasonably Practicable». Selv om
            <InlineMath math={` K_6 = ${K_SERIE[5].toFixed(5)}`} /> er lav, krever NS 5814
            at man dokumenterer at ytterligere risikoreduksjon ville vært urimelig kostbart
            relativt til gevinsten. Bruk ETA-kalkulatoren til å simulere effekten av å
            legge til eller styrke barrierer.
          </p>
        </div>
      </section>

      {/* ── NS 5815 Tracker ── */}
      <section style={{ marginBottom: "3rem" }}>
        <h2 style={{ fontSize: "1.0625rem", fontWeight: 800, color: "var(--color-on-surface)", letterSpacing: "-0.015em", marginBottom: "1rem" }}>
          NS 5815 Sjekkliste
        </h2>
        <div className="card" style={{ padding: "1.5rem" }}>
          <NS5815Tracker />
        </div>
      </section>

      {/* ── Risikomatrise ── */}
      <section style={{ marginBottom: "3rem" }}>
        <h2 style={{ fontSize: "1.0625rem", fontWeight: 800, color: "var(--color-on-surface)", letterSpacing: "-0.015em", marginBottom: "1rem" }}>
          Risikomatrise 5×5
        </h2>
        <div className="card" style={{ padding: "1.5rem" }}>
          <RisikomatriseInteraktiv />
        </div>
      </section>

      {/* ── Kostnadstabell HMS ── */}
      <section style={{ marginBottom: "3rem" }}>
        <h2 style={{ fontSize: "1.0625rem", fontWeight: 800, color: "var(--color-on-surface)", letterSpacing: "-0.015em", marginBottom: "1rem" }}>
          HMS-kostnadstabell
        </h2>
        <div className="card" style={{ padding: "1.5rem" }}>
          <KostnadstabellHMS />
        </div>
      </section>

      {/* ── Verktøy-velger ── */}
      <section>
        <h2 style={{ fontSize: "1.0625rem", fontWeight: 800, color: "var(--color-on-surface)", letterSpacing: "-0.015em", marginBottom: "0.375rem" }}>
          Spesialiserte HMS-verktøy
        </h2>
        <p style={{ fontSize: "0.875rem", color: "var(--color-on-surface-variant)", lineHeight: 1.7, marginBottom: "1.25rem" }}>
          Gå direkte til de interaktive verktøyene for risikoanalyse, tilstandsvurdering og sikker jobbanalyse.
        </p>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(min(100%, 220px), 1fr))", gap: "1rem" }}>
          {VERKTØY_KORT.map((v) => (
            <Link key={v.href} href={v.href} style={{ textDecoration: "none" }}>
              <div
                style={{
                  backgroundColor: "white",
                  border: "1.5px solid rgba(0,81,71,0.12)",
                  borderRadius: "1rem",
                  padding: "1.25rem",
                  height: "100%",
                  cursor: "pointer",
                  transition: "box-shadow 200ms, transform 200ms, border-color 200ms",
                  display: "flex", flexDirection: "column",
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.boxShadow = "0 8px 24px rgba(0,81,71,0.12)";
                  e.currentTarget.style.transform = "translateY(-2px)";
                  e.currentTarget.style.borderColor = TEAL;
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.boxShadow = "";
                  e.currentTarget.style.transform = "";
                  e.currentTarget.style.borderColor = "rgba(0,81,71,0.12)";
                }}
              >
                <div style={{ display: "flex", alignItems: "center", gap: "0.75rem", marginBottom: "0.75rem" }}>
                  <div style={{
                    width: "2.25rem", height: "2.25rem", borderRadius: "0.625rem",
                    backgroundColor: v.farge, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0,
                  }}>
                    <span className="material-symbols-outlined" style={{ fontSize: "1.125rem", color: v.tekstfarge }}>{v.ikon}</span>
                  </div>
                  <span style={{ fontWeight: 800, fontSize: "0.9rem", color: "#1e293b" }}>{v.tittel}</span>
                </div>
                <p style={{ fontSize: "0.775rem", color: "#64748b", lineHeight: 1.55, flex: 1, margin: 0 }}>{v.besk}</p>
                <div style={{ marginTop: "0.875rem", display: "flex", alignItems: "center", gap: "0.25rem", color: TEAL, fontSize: "0.75rem", fontWeight: 600 }}>
                  Åpne verktøy
                  <span className="material-symbols-outlined" style={{ fontSize: "13px" }}>arrow_forward</span>
                </div>
              </div>
            </Link>
          ))}
        </div>
      </section>

    </div>
  );
}
