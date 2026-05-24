"use client";

import { useState, useEffect } from "react";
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

// ─── Topp-6 verktøy (fast) ────────────────────────────────────────────────────
const HURTIGAKSESS = [
  { href: "/ros",        ikon: "analytics",     label: "ROS-Analyse",      sub: "NS 5814:2021",       bg: "#d1fae5", color: "#005147" },
  { href: "/sha-plan",   ikon: "gavel",         label: "SHA-Plan",         sub: "Byggherreforskriften",bg: "#d1fae5", color: "#005147" },
  { href: "/sja",        ikon: "verified_user", label: "SJA-Generator",    sub: "Sikker Jobb Analyse", bg: "#d1fae5", color: "#005147" },
  { href: "/wbs",        ikon: "device_hub",    label: "WBS",              sub: "Prosjektstruktur",    bg: "#f1f5f9", color: "#334155" },
  { href: "/u-verdi",    ikon: "layers",        label: "U-verdi",          sub: "NS-EN ISO 6946",      bg: "#fef3c7", color: "#92400e" },
  { href: "/overvann",   ikon: "water_drop",    label: "Overvann",         sub: "SVV V110",            bg: "#e0f2fe", color: "#0369a1" },
];

// ─── Kategori-farger ──────────────────────────────────────────────────────────
const KAT_STIL: Record<string, { bg: string; border: string; chipBg: string; chipColor: string; iconColor: string }> = {
  "enok":    { bg: "#f0fdf4", border: "#bbf7d0", chipBg: "#d1fae5", chipColor: "#065f46", iconColor: "#15803d" },
  "loh":     { bg: "#f0f9ff", border: "#bae6fd", chipBg: "#e0f2fe", chipColor: "#0369a1", iconColor: "#0369a1" },
  "hms":     { bg: "#f0fdf4", border: "#bbf7d0", chipBg: "#d1fae5", chipColor: "#065f46", iconColor: "#005147" },
};

// ─── Hilsen basert på tid ─────────────────────────────────────────────────────
function getHilsen(): string {
  const h = new Date().getHours();
  if (h < 5)  return "God natt 🌙";
  if (h < 10) return "God morgen 👋";
  if (h < 12) return "God formiddag 👋";
  if (h < 14) return "God middag 👋";
  if (h < 18) return "God ettermiddag 👋";
  return "God kveld 👋";
}

function getDatoStreng(): string {
  return new Date().toLocaleDateString("nb-NO", { weekday: "long", day: "numeric", month: "long" });
}

// ─── Hoved-komponent ──────────────────────────────────────────────────────────
export default function HomeDashboard({ categories, articleCounts, totalArticles }: Props) {
  const [hilsen, setHilsen] = useState("Hei 👋");
  const [dato, setDato] = useState("");

  useEffect(() => {
    setHilsen(getHilsen());
    setDato(getDatoStreng());
  }, []);

  return (
    <div style={{ maxWidth: "72rem", margin: "0 auto", padding: "2rem 1.5rem 5rem", fontFamily: "var(--font-sans)" }}>

      {/* ══════════════════════════════════════════════════════════════════
          HERO — mørk command-center header
      ══════════════════════════════════════════════════════════════════ */}
      <div style={{
        borderRadius: "1.25rem",
        background: "linear-gradient(135deg, #004038 0%, #006b5e 100%)",
        padding: "2rem 2rem 1.75rem",
        marginBottom: "1.75rem",
        position: "relative",
        overflow: "hidden",
      }}>
        {/* Grid-overlay */}
        <div style={{
          position: "absolute", inset: 0, pointerEvents: "none", borderRadius: "1.25rem",
          backgroundImage: "linear-gradient(rgba(255,255,255,0.03) 1px,transparent 1px),linear-gradient(90deg,rgba(255,255,255,0.03) 1px,transparent 1px)",
          backgroundSize: "40px 40px",
        }} />

        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", flexWrap: "wrap", gap: "1.25rem", position: "relative" }}>
          {/* Venstre: velkomst */}
          <div>
            <div style={{ fontSize: "0.7rem", fontWeight: 700, color: "#5eead4", textTransform: "capitalize", letterSpacing: "0.04em", marginBottom: "0.375rem" }}>
              {dato}
            </div>
            <h1 style={{ fontSize: "clamp(1.125rem, 3vw, 1.625rem)", fontWeight: 900, color: "#fff", margin: "0 0 0.375rem", letterSpacing: "-0.025em" }}>
              {hilsen}
            </h1>
            <p style={{ fontSize: "0.8125rem", color: "rgba(255,255,255,0.65)", margin: 0 }}>
              Hva skal beregnes i dag?
            </p>
          </div>

          {/* Høyre: stats */}
          <div style={{ display: "flex", gap: "0.625rem", flexWrap: "wrap" }}>
            {[
              { val: "18", label: "Verktøy" },
              { val: String(totalArticles), label: "Artikler" },
              { val: "3", label: "Kategorier" },
            ].map(({ val, label }) => (
              <div key={label} style={{
                background: "rgba(255,255,255,0.1)", borderRadius: "0.625rem",
                padding: "0.5rem 0.875rem", textAlign: "center", backdropFilter: "blur(4px)",
              }}>
                <div style={{ fontSize: "1.125rem", fontWeight: 900, color: "#fff", lineHeight: 1 }}>{val}</div>
                <div style={{ fontSize: "0.65rem", color: "rgba(255,255,255,0.65)", fontWeight: 600, marginTop: "0.2rem" }}>{label}</div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* ══════════════════════════════════════════════════════════════════
          HURTIGAKSESS — 6 faste verktøy + Se alle
      ══════════════════════════════════════════════════════════════════ */}
      <div style={{ marginBottom: "2rem" }}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "0.875rem" }}>
          <p style={{ fontSize: "0.68rem", fontWeight: 700, letterSpacing: "0.09em", color: "#94a3b8", textTransform: "uppercase", margin: 0 }}>
            Hurtigaksess
          </p>
          <Link href="/hub" style={{ fontSize: "0.75rem", fontWeight: 700, color: "#0d9488", textDecoration: "none" }}>
            Se alle 18 →
          </Link>
        </div>

        <div style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fill, minmax(9rem, 1fr))",
          gap: "0.625rem",
        }}>
          {HURTIGAKSESS.map((v) => (
            <Link key={v.href} href={v.href} style={{ textDecoration: "none" }}>
              <div
                style={{
                  background: "#fff",
                  border: "1.5px solid #e2e8f0",
                  borderRadius: "0.875rem",
                  padding: "0.875rem 0.75rem",
                  display: "flex", flexDirection: "column", alignItems: "center",
                  gap: "0.5rem", textAlign: "center", cursor: "pointer",
                  transition: "all 150ms",
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.borderColor = "#0d9488";
                  e.currentTarget.style.boxShadow = "0 4px 16px rgba(0,81,71,0.1)";
                  e.currentTarget.style.transform = "translateY(-2px)";
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.borderColor = "#e2e8f0";
                  e.currentTarget.style.boxShadow = "none";
                  e.currentTarget.style.transform = "";
                }}
              >
                <div style={{
                  width: "2.5rem", height: "2.5rem", borderRadius: "0.625rem",
                  background: v.bg, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0,
                }}>
                  <span className="material-symbols-outlined" style={{ fontSize: "20px", color: v.color }}>{v.ikon}</span>
                </div>
                <div>
                  <div style={{ fontSize: "0.8rem", fontWeight: 700, color: "#1e293b", lineHeight: 1.2 }}>{v.label}</div>
                  <div style={{ fontSize: "0.65rem", color: "#94a3b8", marginTop: "0.2rem" }}>{v.sub}</div>
                </div>
              </div>
            </Link>
          ))}
        </div>
      </div>

      {/* ══════════════════════════════════════════════════════════════════
          KATEGORI-SEKSJON
      ══════════════════════════════════════════════════════════════════ */}
      <div style={{ marginBottom: "2rem" }}>
        <p style={{ fontSize: "0.68rem", fontWeight: 700, letterSpacing: "0.09em", color: "#94a3b8", textTransform: "uppercase", margin: "0 0 0.875rem" }}>
          Fagkategorier
        </p>
        <div style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(14rem, 1fr))",
          gap: "0.75rem",
        }}>
          {categories.map((cat) => {
            const stil = KAT_STIL[cat.id] ?? { bg: "#f8fafc", border: "#e2e8f0", chipBg: "#f1f5f9", chipColor: "#334155", iconColor: "#334155" };
            return (
              <Link key={cat.id} href={`/kategori/${cat.id}`} style={{ textDecoration: "none" }}>
                <div
                  style={{
                    background: stil.bg,
                    border: `1.5px solid ${stil.border}`,
                    borderRadius: "1rem",
                    padding: "1.125rem 1.25rem",
                    cursor: "pointer",
                    transition: "all 150ms",
                    height: "100%",
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.boxShadow = "0 4px 20px rgba(0,0,0,0.08)";
                    e.currentTarget.style.transform = "translateY(-2px)";
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.boxShadow = "none";
                    e.currentTarget.style.transform = "";
                  }}
                >
                  <div style={{ display: "flex", alignItems: "center", gap: "0.625rem", marginBottom: "0.75rem" }}>
                    <div style={{
                      width: "2rem", height: "2rem", borderRadius: "0.5rem",
                      background: stil.chipBg, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0,
                    }}>
                      <span className="material-symbols-outlined" style={{ fontSize: "16px", color: stil.iconColor }}>{cat.icon}</span>
                    </div>
                    <h2 style={{ fontSize: "0.875rem", fontWeight: 800, color: "#1e293b", margin: 0, letterSpacing: "-0.01em" }}>
                      {cat.label}
                    </h2>
                  </div>
                  <p style={{ fontSize: "0.75rem", color: "#64748b", lineHeight: 1.6, margin: "0 0 0.75rem" }}>
                    {cat.description}
                  </p>
                  <div style={{
                    display: "inline-flex", alignItems: "center", gap: "0.25rem",
                    background: stil.chipBg, color: stil.chipColor,
                    fontSize: "0.68rem", fontWeight: 700, padding: "0.2rem 0.625rem",
                    borderRadius: "9999px",
                  }}>
                    <span className="material-symbols-outlined" style={{ fontSize: "11px" }}>menu_book</span>
                    {articleCounts[cat.id] ?? 0} artikler
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
      </div>

      {/* ══════════════════════════════════════════════════════════════════
          LÆRINGSARTIKLER — 3 anbefalte
      ══════════════════════════════════════════════════════════════════ */}
      <div style={{ marginBottom: "2rem" }}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "0.875rem" }}>
          <p style={{ fontSize: "0.68rem", fontWeight: 700, letterSpacing: "0.09em", color: "#94a3b8", textTransform: "uppercase", margin: 0 }}>
            Anbefalte artikler
          </p>
          <Link href="/kategori/hms" style={{ fontSize: "0.75rem", fontWeight: 700, color: "#0d9488", textDecoration: "none" }}>
            Se alle →
          </Link>
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(16rem, 1fr))", gap: "0.75rem" }}>
          {[
            { href: "/kategori/hms",  ikon: "shield",       tittel: "Risikobegrepet og risikomatrisen",       sub: "HMS & Risiko",        bg: "#d1fae5", color: "#005147" },
            { href: "/kategori/enok", ikon: "thermostat",   tittel: "U-verdier og klimaskall",                sub: "ENØK & Bygningsfysikk",bg: "#fef3c7", color: "#92400e" },
            { href: "/kategori/loh",  ikon: "water_drop",   tittel: "Den rasjonelle formel",                  sub: "Overvannshåndtering",  bg: "#e0f2fe", color: "#0369a1" },
          ].map((a) => (
            <Link key={a.href} href={a.href} style={{ textDecoration: "none" }}>
              <div
                style={{
                  background: "#fff", border: "1.5px solid #e2e8f0", borderRadius: "0.875rem",
                  padding: "1rem 1.125rem", display: "flex", alignItems: "center", gap: "0.875rem",
                  cursor: "pointer", transition: "all 150ms",
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.borderColor = "#0d9488";
                  e.currentTarget.style.boxShadow = "0 4px 16px rgba(0,81,71,0.08)";
                  e.currentTarget.style.transform = "translateY(-1px)";
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.borderColor = "#e2e8f0";
                  e.currentTarget.style.boxShadow = "none";
                  e.currentTarget.style.transform = "";
                }}
              >
                <div style={{
                  width: "2.25rem", height: "2.25rem", borderRadius: "0.5rem",
                  background: a.bg, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0,
                }}>
                  <span className="material-symbols-outlined" style={{ fontSize: "17px", color: a.color }}>{a.ikon}</span>
                </div>
                <div>
                  <div style={{ fontSize: "0.8125rem", fontWeight: 700, color: "#1e293b", lineHeight: 1.3, marginBottom: "0.2rem" }}>{a.tittel}</div>
                  <div style={{ fontSize: "0.68rem", color: "#94a3b8", fontWeight: 600 }}>{a.sub}</div>
                </div>
                <span className="material-symbols-outlined" style={{ fontSize: "14px", color: "#cbd5e1", marginLeft: "auto", flexShrink: 0 }}>arrow_forward</span>
              </div>
            </Link>
          ))}
        </div>
      </div>

      {/* ══════════════════════════════════════════════════════════════════
          ANSVARSFRASKRIVELSE
      ══════════════════════════════════════════════════════════════════ */}
      <div style={{
        padding: "0.875rem 1.125rem",
        background: "#f8fafc",
        borderRadius: "0.75rem",
        borderLeft: "3px solid #e2e8f0",
        marginBottom: "2rem",
      }}>
        <p style={{ fontSize: "0.73rem", color: "#94a3b8", lineHeight: 1.7, margin: 0 }}>
          <strong style={{ color: "#64748b" }}>Merk:</strong> Dette er et pedagogisk fagverktøy.
          Alle kritiske beregninger i reelle prosjekter må kontrolleres mot gjeldende standarder og
          utføres av ansvarlig prosjekterende.
        </p>
      </div>

      {/* ══════════════════════════════════════════════════════════════════
          FOOTER
      ══════════════════════════════════════════════════════════════════ */}
      <footer style={{
        paddingTop: "1.25rem",
        borderTop: "1px solid #f1f5f9",
        display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "0.5rem",
      }}>
        <p style={{ fontSize: "0.7rem", color: "#cbd5e1", margin: 0 }}>
          ByggNexus · Hamim Ihrari
        </p>
        <p style={{ fontSize: "0.7rem", color: "#cbd5e1", margin: 0 }}>© 2026</p>
      </footer>

    </div>
  );
}
