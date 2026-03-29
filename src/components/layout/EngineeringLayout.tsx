"use client";
import { ReactNode } from "react";
import Link from "next/link";

interface Props {
  title: string;
  subtitle?: string;
  standard?: string;       // e.g. "NS-EN ISO 6946"
  category?: string;       // e.g. "Tekniske beregninger"
  categoryHref?: string;
  guide: ReactNode;
  children: ReactNode;
}

export default function EngineeringLayout({
  title, subtitle, standard, category, categoryHref, guide, children,
}: Props) {
  return (
    <div style={{ maxWidth: "100%", padding: "2rem 2rem 4rem" }}>

      {/* ── Page header ── */}
      <div style={{ marginBottom: "1.75rem" }}>
        {category && (
          <div style={{ display: "flex", alignItems: "center", gap: "0.5rem", marginBottom: "0.5rem" }}>
            {categoryHref ? (
              <Link href={categoryHref} style={{
                fontSize: "0.6875rem", fontWeight: 700, letterSpacing: "0.08em",
                textTransform: "uppercase", color: "#64748b", textDecoration: "none",
              }}>
                {category}
              </Link>
            ) : (
              <span style={{ fontSize: "0.6875rem", fontWeight: 700, letterSpacing: "0.08em", textTransform: "uppercase", color: "#64748b" }}>
                {category}
              </span>
            )}
            {standard && (
              <>
                <span style={{ color: "#cbd5e1", fontSize: "0.75rem" }}>·</span>
                <span style={{ fontSize: "0.6875rem", color: "#94a3b8", fontFamily: "monospace" }}>{standard}</span>
              </>
            )}
          </div>
        )}
        <h1 style={{
          fontSize: "clamp(1.25rem, 3vw, 1.75rem)",
          fontWeight: 800, letterSpacing: "-0.025em",
          color: "#005147", marginBottom: subtitle ? "0.25rem" : 0,
        }}>
          {title}
        </h1>
        {subtitle && (
          <p style={{ fontSize: "0.8125rem", color: "#64748b" }}>{subtitle}</p>
        )}
      </div>

      {/* ── 2-column grid ── */}
      <div style={{
        display: "grid",
        gridTemplateColumns: "1fr",
        gap: "1.75rem",
      }}
        className="eng-layout-grid"
      >
        {/* Left: Tool */}
        <div style={{ minWidth: 0 }} className="eng-layout-left">
          {children}
        </div>

        {/* Right: Faglig Veileder */}
        <div className="eng-layout-right" style={{ minWidth: 0 }}>
          <div style={{ position: "sticky", top: "1.5rem" }}>
            <div style={{
              backgroundColor: "white",
              borderRadius: "1rem",
              borderLeft: "3px solid #005147",
              boxShadow: "0 1px 6px rgba(0,81,71,0.07)",
              overflow: "hidden",
            }}>
              <div style={{ padding: "1.125rem 1.25rem 0.875rem", borderBottom: "1px solid rgba(0,81,71,0.08)" }}>
                <p style={{
                  fontSize: "0.6875rem", fontWeight: 700, letterSpacing: "0.08em",
                  textTransform: "uppercase", color: "#005147",
                }}>
                  Faglig Veileder
                </p>
              </div>
              <div style={{ padding: "1.125rem 1.25rem 1.375rem" }}>
                {guide}
              </div>
            </div>
          </div>
        </div>
      </div>

      <style>{`
        @media (min-width: 1024px) {
          .eng-layout-grid {
            grid-template-columns: 1fr 300px !important;
          }
        }
        @media (min-width: 1280px) {
          .eng-layout-grid {
            grid-template-columns: 1fr 320px !important;
          }
        }
      `}</style>
    </div>
  );
}

/* ── Shared Veileder building blocks ── */

export function GuideSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div style={{ marginBottom: "1.125rem" }}>
      <p style={{ fontSize: "0.6875rem", fontWeight: 700, letterSpacing: "0.07em", textTransform: "uppercase", color: "#64748b", marginBottom: "0.375rem" }}>
        {title}
      </p>
      <div style={{ fontSize: "0.8125rem", color: "#334155", lineHeight: 1.65 }}>
        {children}
      </div>
    </div>
  );
}

export function GuideFormula({ children }: { children: ReactNode }) {
  return (
    <div style={{
      backgroundColor: "rgba(0,81,71,0.04)", borderRadius: "0.625rem",
      padding: "0.75rem 0.875rem", marginBottom: "1rem",
      border: "1px solid rgba(0,81,71,0.1)",
    }}>
      {children}
    </div>
  );
}

export function GuideExampleButton({ onClick, label = "Last inn eksempel" }: { onClick: () => void; label?: string }) {
  return (
    <button
      onClick={onClick}
      style={{
        width: "100%", padding: "0.625rem 0.875rem", borderRadius: "0.625rem",
        border: "1.5px solid rgba(0,81,71,0.25)", backgroundColor: "transparent",
        color: "#005147", fontWeight: 600, fontSize: "0.8125rem",
        fontFamily: "Manrope, sans-serif", cursor: "pointer",
        display: "flex", alignItems: "center", justifyContent: "center", gap: "0.5rem",
        transition: "background 150ms",
        marginTop: "0.5rem",
      }}
      onMouseEnter={(e) => (e.currentTarget.style.backgroundColor = "rgba(0,81,71,0.06)")}
      onMouseLeave={(e) => (e.currentTarget.style.backgroundColor = "transparent")}
    >
      <span className="material-symbols-outlined" style={{ fontSize: "15px" }}>science</span>
      {label}
    </button>
  );
}
