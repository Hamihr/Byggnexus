"use client";
import { useState } from "react";
import Link from "next/link";

interface Kategori {
  id: string;
  label: string;
  icon: string;
  description: string;
}

interface Props {
  categories: Kategori[];
  articleCounts: Record<string, number>;
  totalArticles: number;
}

export default function HomeDashboard({ categories, articleCounts }: Props) {
  const [ctaHover, setCtaHover] = useState(false);

  return (
    <div style={{ maxWidth: "80rem", margin: "0 auto", padding: "2.5rem 2rem 4rem" }}>

      {/* ── Hero-modul ── */}
      <div style={{
        marginBottom: "2.5rem",
        borderRadius: "1.5rem",
        background: "linear-gradient(135deg, #004038 0%, #006b5e 100%)",
        padding: "3rem 2.5rem",
        position: "relative",
        overflow: "hidden",
      }}>
        {/* Subtil rutenett-overlay */}
        <div style={{
          position: "absolute", inset: 0, borderRadius: "1.5rem", pointerEvents: "none",
          backgroundImage: "linear-gradient(rgba(255,255,255,0.04) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.04) 1px, transparent 1px)",
          backgroundSize: "48px 48px",
        }} />

        <h1 style={{
          fontSize: "clamp(1.5rem, 4vw, 2.25rem)",
          fontWeight: 800,
          letterSpacing: "-0.025em",
          color: "white",
          marginBottom: "0.875rem",
          lineHeight: 1.2,
          position: "relative",
        }}>
          ByggNexus – Din digitale fagportal
        </h1>

        <p style={{
          fontSize: "clamp(0.875rem, 2vw, 1rem)",
          color: "rgba(255,255,255,0.88)",
          maxWidth: "44rem",
          lineHeight: 1.75,
          marginBottom: "1.875rem",
          position: "relative",
        }}>
          ByggNexus er en profesjonell verktøykasse for tekniske beregninger, risikostyring og HMS
          etter NS 5815. Portalen er utviklet av Hamim Ihrari, en byggfagstudent ved Fagskolen i Oslo,
          for å støtte studenter og fagfolk med presise verktøy som forenkler komplekse beregninger
          i hverdagen.
        </p>

        <Link href="/kalkulatorer" style={{ textDecoration: "none", display: "inline-block", position: "relative" }}>
          <div
            onMouseEnter={() => setCtaHover(true)}
            onMouseLeave={() => setCtaHover(false)}
            style={{
              display: "inline-flex", alignItems: "center", gap: "0.5rem",
              padding: "0.75rem 1.5rem",
              backgroundColor: "white",
              color: "#005147",
              borderRadius: "0.75rem",
              fontSize: "0.9375rem",
              fontWeight: 700,
              fontFamily: "Manrope, sans-serif",
              cursor: "pointer",
              transition: "transform 200ms, box-shadow 200ms",
              transform: ctaHover ? "translateY(-2px)" : "translateY(0)",
              boxShadow: ctaHover ? "0 8px 24px rgba(0,0,0,0.22)" : "0 2px 8px rgba(0,0,0,0.12)",
            }}>
            Utforsk Kalkulator-huben
            <span className="material-symbols-outlined" style={{ fontSize: "1.125rem" }}>arrow_forward</span>
          </div>
        </Link>
      </div>

      {/* ── Hurtigaksess-kort (Verktøy) ── */}
      <div style={{ marginBottom: "2rem" }}>
        <p style={{
          fontSize: "0.65rem", fontWeight: 700, letterSpacing: "0.1em",
          color: "var(--color-outline)", marginBottom: "0.75rem",
          textTransform: "uppercase",
        }}>Verktøy</p>
        <div style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 16rem), 1fr))",
          gap: "0.875rem",
        }}>
          {[
            {
              href: "/sja",
              ikon: "shield_check",
              tittel: "SJA-Generator",
              besk: "Sikker Jobb Analyse iht. NS 5814 — risikovurdering med PDF-eksport",
              farge: "#005147",
            },
            {
              href: "/wbs",
              ikon: "account_tree",
              tittel: "WBS-Visualisering",
              besk: "Interaktiv Work Breakdown Structure med SVG-tre, budsjett-roll-up og CPM-eksport",
              farge: "#005147",
            },
            {
              href: "/tg",
              ikon: "assignment",
              tittel: "TG-Bibliotek",
              besk: "SINTEF Tilstandsgrader (TG0–TG3) — NS 3424 vurdering med Uldal 20550 U-verdi kalkulator",
              farge: "#005147",
            },
          ].map((kort) => (
            <Link key={kort.href} href={kort.href} style={{ textDecoration: "none" }}>
              <div
                style={{
                  display: "flex", alignItems: "flex-start", gap: "0.875rem",
                  padding: "1.125rem 1.25rem",
                  backgroundColor: "white",
                  border: "1.5px solid rgba(0,81,71,0.15)",
                  borderRadius: "1rem",
                  boxShadow: "0 1px 4px rgba(0,0,0,0.05)",
                  cursor: "pointer",
                  transition: "box-shadow 200ms, transform 200ms, border-color 200ms",
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.boxShadow = "0 8px 24px rgba(0,81,71,0.12)";
                  e.currentTarget.style.transform = "translateY(-2px)";
                  e.currentTarget.style.borderColor = "#005147";
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.boxShadow = "0 1px 4px rgba(0,0,0,0.05)";
                  e.currentTarget.style.transform = "";
                  e.currentTarget.style.borderColor = "rgba(0,81,71,0.15)";
                }}
              >
                <div style={{
                  width: "2.25rem", height: "2.25rem", borderRadius: "0.625rem",
                  backgroundColor: "rgba(0,81,71,0.08)",
                  display: "flex", alignItems: "center", justifyContent: "center",
                  flexShrink: 0,
                }}>
                  <span className="material-symbols-outlined" style={{ fontSize: "1.125rem", color: kort.farge }}>{kort.ikon}</span>
                </div>
                <div>
                  <div style={{ fontWeight: 700, fontSize: "0.9rem", color: "#1e293b", marginBottom: "0.25rem" }}>{kort.tittel}</div>
                  <div style={{ fontSize: "0.75rem", color: "#64748b", lineHeight: 1.5 }}>{kort.besk}</div>
                </div>
              </div>
            </Link>
          ))}
        </div>
      </div>

      {/* ── Kategori-kort ── */}
      <div style={{
        display: "grid",
        gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 14rem), 1fr))",
        gap: "1.25rem",
        marginBottom: "2.5rem",
      }}>
        {categories.map((cat) => (
          <Link key={cat.id} href={`/kategori/${cat.id}`} style={{ textDecoration: "none" }}>
            <div
              className="card"
              style={{ cursor: "pointer", height: "100%", transition: "box-shadow 200ms" }}
              onMouseEnter={(e) => (e.currentTarget.style.boxShadow = "var(--shadow-card-hover)")}
              onMouseLeave={(e) => (e.currentTarget.style.boxShadow = "var(--shadow-card)")}
            >
              <div style={{
                width: "2.5rem", height: "2.5rem", borderRadius: "0.75rem",
                backgroundColor: "var(--color-secondary-container)",
                display: "flex", alignItems: "center", justifyContent: "center",
                marginBottom: "0.875rem",
              }}>
                <span className="material-symbols-outlined" style={{ color: "var(--color-primary)", fontSize: "1.25rem" }}>
                  {cat.icon}
                </span>
              </div>
              <h2 style={{ fontSize: "0.9375rem", fontWeight: 700, color: "var(--color-on-surface)", letterSpacing: "-0.01em", marginBottom: "0.375rem" }}>
                {cat.label}
              </h2>
              <p style={{ fontSize: "0.8125rem", color: "var(--color-on-surface-variant)", lineHeight: 1.5 }}>
                {cat.description}
              </p>
              <p style={{ fontSize: "0.75rem", color: "var(--color-outline)", marginTop: "0.75rem" }}>
                {articleCounts[cat.id] ?? 0} artikler
              </p>
            </div>
          </Link>
        ))}
      </div>

      {/* ── Ansvarsfraskrivelse ── */}
      <div style={{
        padding: "1rem 1.25rem",
        backgroundColor: "var(--color-surface-low)",
        borderRadius: "0.875rem",
        borderLeft: "3px solid var(--color-outline-variant)",
        marginBottom: "2rem",
      }}>
        <p style={{ fontSize: "0.75rem", color: "var(--color-outline)", lineHeight: 1.7 }}>
          <strong style={{ color: "var(--color-on-surface-variant)" }}>Merk:</strong>{" "}
          Dette er et pedagogisk verktøy for studenter. Alle kritiske beregninger i reelle
          prosjekter må kontrolleres mot gjeldende standarder og utføres av ansvarlig
          prosjekterende.
        </p>
      </div>

      {/* ── Footer ── */}
      <footer style={{
        paddingTop: "1.5rem",
        borderTop: "1px solid rgba(188, 201, 198, 0.2)",
        display: "flex",
        justifyContent: "space-between",
        alignItems: "center",
        flexWrap: "wrap",
        gap: "1rem",
      }}>
        <p style={{ fontSize: "0.75rem", color: "var(--color-outline)", letterSpacing: "0.02em" }}>
          Hamim Ihrari &nbsp;·&nbsp; hamimihrari@gmail.com &nbsp;·&nbsp; Student · Fagskolen Oslo · Bygg og anlegg
        </p>
        <p style={{ fontSize: "0.75rem", color: "var(--color-outline)" }}>© 2026 ByggNexus</p>
      </footer>
    </div>
  );
}
