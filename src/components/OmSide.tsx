"use client";
import Link from "next/link";

export default function OmSide() {
  return (
    <div
      style={{
        maxWidth: "48rem",
        margin: "0 auto",
        padding: "2.5rem 1.5rem 4rem",
        display: "flex",
        flexDirection: "column",
        gap: "2.5rem",
      }}
    >
      {/* ── 1. Om ByggNexus ── */}
      <section>
        <div style={{ display: "flex", alignItems: "center", gap: "0.75rem", marginBottom: "1.25rem" }}>
          <div
            style={{
              width: "2.5rem",
              height: "2.5rem",
              borderRadius: "0.75rem",
              background: "linear-gradient(135deg, var(--color-primary), var(--color-primary-container))",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              flexShrink: 0,
            }}
          >
            <span style={{ color: "white", fontSize: "0.8rem", fontWeight: 800 }}>BN</span>
          </div>
          <div>
            <p style={{ fontSize: "0.7rem", fontWeight: 700, letterSpacing: "0.1em", color: "var(--color-outline)", textTransform: "uppercase", marginBottom: "0.2rem" }}>
              Digital Presisjon i Byggfag
            </p>
            <h1
              style={{
                fontSize: "1.75rem",
                fontWeight: 800,
                letterSpacing: "-0.03em",
                color: "var(--color-on-surface)",
                lineHeight: 1.1,
              }}
            >
              Om ByggNexus
            </h1>
          </div>
        </div>

        <div
          style={{
            backgroundColor: "var(--color-surface-lowest)",
            borderRadius: "1rem",
            padding: "1.75rem",
            boxShadow: "var(--shadow-card)",
          }}
        >
          <p
            style={{
              fontSize: "0.9375rem",
              lineHeight: 1.75,
              color: "var(--color-on-surface-variant)",
            }}
          >
            ByggNexus er en spesialisert digital verktøykasse utviklet for å forenkle og kvalitetssikre
            komplekse ingeniøroppgaver. Plattformen fokuserer på kritiske fagområder som konstruksjon,
            statikk, materiallære og risikostyring.
          </p>
          <p
            style={{
              fontSize: "0.9375rem",
              lineHeight: 1.75,
              color: "var(--color-on-surface-variant)",
              marginTop: "1rem",
            }}
          >
            Målet er å fjerne menneskelige feil, øke effektiviteten og sikre full sporbarhet gjennom
            profesjonelle beregninger og rapporter — alt samlet på ett sted, tilgjengelig for studenter
            og fagfolk i en moderne byggehverdag.
          </p>

          {/* Feature-chips */}
          <div style={{ display: "flex", flexWrap: "wrap", gap: "0.5rem", marginTop: "1.5rem" }}>
            {[
              { ikon: "calculate",       label: "Ingeniørkalkulatorer" },
              { ikon: "shield_check",    label: "NS 5814 / SJA" },
              { ikon: "layers",          label: "U-verdi & TEK17" },
              { ikon: "assignment",      label: "SINTEF Tilstandsgrad" },
              { ikon: "area_chart",      label: "EVM & Prosjektstyring" },
              { ikon: "picture_as_pdf",  label: "PDF-rapporter" },
            ].map(({ ikon, label }) => (
              <span
                key={label}
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "0.375rem",
                  padding: "0.35rem 0.75rem",
                  borderRadius: "9999px",
                  backgroundColor: "var(--color-surface-low)",
                  fontSize: "0.75rem",
                  fontWeight: 600,
                  color: "var(--color-on-surface-variant)",
                }}
              >
                <span className="material-symbols-outlined" style={{ fontSize: "14px", color: "var(--color-primary)" }}>
                  {ikon}
                </span>
                {label}
              </span>
            ))}
          </div>
        </div>
      </section>

      {/* ── 2. Utvikler-profil ── */}
      <section>
        <p style={{ fontSize: "0.7rem", fontWeight: 700, letterSpacing: "0.1em", color: "var(--color-outline)", textTransform: "uppercase", marginBottom: "1rem" }}>
          Utviklet av fagfolk for fremtiden
        </p>

        <div
          style={{
            backgroundColor: "var(--color-surface-lowest)",
            borderRadius: "1rem",
            padding: "1.75rem",
            boxShadow: "var(--shadow-card)",
            display: "flex",
            gap: "1.5rem",
            alignItems: "flex-start",
          }}
        >
          {/* Avatar */}
          <div
            style={{
              width: "3.5rem",
              height: "3.5rem",
              borderRadius: "50%",
              background: "linear-gradient(135deg, var(--color-primary), var(--color-secondary))",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              flexShrink: 0,
              color: "white",
              fontWeight: 800,
              fontSize: "1.1rem",
              letterSpacing: "-0.02em",
            }}
          >
            HI
          </div>

          <div style={{ flex: 1 }}>
            <h2 style={{ fontSize: "1.1rem", fontWeight: 800, color: "var(--color-on-surface)", letterSpacing: "-0.02em", marginBottom: "0.25rem" }}>
              Hamim Ihrari
            </h2>
            <p style={{ fontSize: "0.8rem", color: "var(--color-primary)", fontWeight: 600, marginBottom: "0.75rem" }}>
              Byggfagstudent · Fagskolen i Oslo
            </p>

            <p style={{ fontSize: "0.9rem", lineHeight: 1.75, color: "var(--color-on-surface-variant)" }}>
              Med en dyp forståelse for konstruksjon, statikk og norske byggeregler, er ByggNexus
              designet for å være det studenter og fagfolk trenger: Et pålitelig verktøy som fjerner
              tvil, reduserer manuelle feilkilder og genererer klare, faglige rapporter for en moderne
              byggehverdag.
            </p>

            <a
              href="mailto:hamimihrari@gmail.com"
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: "0.4rem",
                marginTop: "1rem",
                fontSize: "0.8125rem",
                fontWeight: 600,
                color: "var(--color-primary)",
                textDecoration: "none",
              }}
              onMouseEnter={(e) => ((e.currentTarget as HTMLAnchorElement).style.textDecoration = "underline")}
              onMouseLeave={(e) => ((e.currentTarget as HTMLAnchorElement).style.textDecoration = "none")}
            >
              <span className="material-symbols-outlined" style={{ fontSize: "15px" }}>mail</span>
              hamimihrari@gmail.com
            </a>
          </div>
        </div>
      </section>

      {/* ── 3. Viktig merknad ── */}
      <section>
        <div
          style={{
            borderRadius: "1rem",
            padding: "1.5rem 1.75rem",
            backgroundColor: "#fffbeb",
            border: "1.5px solid #f59e0b",
            boxShadow: "0 4px 16px rgba(245,158,11,0.08)",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "0.625rem", marginBottom: "0.75rem" }}>
            <span className="material-symbols-outlined" style={{ fontSize: "20px", color: "#d97706" }}>
              warning
            </span>
            <h2 style={{ fontSize: "1rem", fontWeight: 800, color: "#92400e", letterSpacing: "-0.01em" }}>
              Viktig merknad
            </h2>
          </div>
          <p style={{ fontSize: "0.875rem", lineHeight: 1.75, color: "#78350f" }}>
            Dette er et <strong>pedagogisk verktøy</strong> utviklet for studenter. Verktøyet er ment
            som støtte i læringsprosessen og for akademiske oppgaver. Alle kritiske beregninger i
            reelle prosjekter må kontrolleres mot gjeldende standarder (NS, Eurokoder, NS&nbsp;5814
            etc.) og skal alltid utføres og godkjennes av ansvarlig prosjekterende i henhold til{" "}
            <em>plan- og bygningsloven</em>.
          </p>
        </div>
      </section>

      {/* ── 4. Andre prosjekter ── */}
      <section>
        <p style={{ fontSize: "0.7rem", fontWeight: 700, letterSpacing: "0.1em", color: "var(--color-outline)", textTransform: "uppercase", marginBottom: "1rem" }}>
          Utforsk også
        </p>

        <div
          style={{
            backgroundColor: "var(--color-surface-lowest)",
            borderRadius: "1rem",
            padding: "1.5rem 1.75rem",
            boxShadow: "var(--shadow-card)",
            display: "flex",
            alignItems: "center",
            gap: "1rem",
          }}
        >
          <span className="material-symbols-outlined" style={{ fontSize: "2rem", color: "var(--color-primary)", flexShrink: 0 }}>
            straighten
          </span>
          <div>
            <h3 style={{ fontSize: "1rem", fontWeight: 700, color: "var(--color-on-surface)", marginBottom: "0.3rem" }}>
              ByggKalk Pro
            </h3>
            <p style={{ fontSize: "0.875rem", color: "var(--color-on-surface-variant)", lineHeight: 1.6 }}>
              For arealoppmåling (BRA/BYA) i henhold til NS&nbsp;3940:2023, besøk gjerne
              søsterplattformen{" "}
              <a
                href="https://byggkalk.pro/"
                target="_blank"
                rel="noopener noreferrer"
                style={{ fontWeight: 600, color: "var(--color-primary)", textDecoration: "none" }}
                onMouseEnter={(e) => ((e.currentTarget as HTMLAnchorElement).style.textDecoration = "underline")}
                onMouseLeave={(e) => ((e.currentTarget as HTMLAnchorElement).style.textDecoration = "none")}
              >ByggKalk Pro</a>.
            </p>
          </div>
        </div>
      </section>

      {/* ── Tilbake-lenke ── */}
      <div>
        <Link
          href="/"
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: "0.375rem",
            fontSize: "0.8125rem",
            fontWeight: 600,
            color: "var(--color-outline)",
            textDecoration: "none",
          }}
          onMouseEnter={(e) => ((e.currentTarget as HTMLAnchorElement).style.color = "var(--color-primary)")}
          onMouseLeave={(e) => ((e.currentTarget as HTMLAnchorElement).style.color = "var(--color-outline)")}
        >
          <span className="material-symbols-outlined" style={{ fontSize: "15px" }}>arrow_back</span>
          Tilbake til hjem
        </Link>
      </div>
    </div>
  );
}
