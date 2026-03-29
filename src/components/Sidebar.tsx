"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, useMemo } from "react";
import type { Article } from "@/lib/content";

interface Category {
  id: string;
  label: string;
  icon: string;
  description: string;
}

export default function Sidebar({
  categories,
  articles,
  onClose,
}: {
  categories: Category[];
  articles: Article[];
  onClose?: () => void;
}) {
  const pathname = usePathname();
  const [query, setQuery] = useState("");
  const [emnerOpen, setEmnerOpen] = useState(true);

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return [];
    return articles
      .filter((a) => a.title.toLowerCase().includes(q) || a.slug.toLowerCase().includes(q))
      .slice(0, 8);
  }, [query, articles]);

  return (
    <aside
      style={{
        width: "16rem",
        flexShrink: 0,
        display: "flex",
        flexDirection: "column",
        height: "100%",
        overflowY: "auto",
        backgroundColor: "var(--color-surface-lowest)",
        boxShadow: "var(--shadow-card)",
      }}
    >
      {/* Lukkeknapp (kun mobil) */}
      {onClose && (
        <div style={{ display: "flex", justifyContent: "flex-end", padding: "0.75rem 0.75rem 0" }}>
          <button
            onClick={onClose}
            aria-label="Lukk meny"
            style={{
              background: "none", border: "none", cursor: "pointer",
              padding: "0.375rem", borderRadius: "0.5rem", display: "flex", alignItems: "center",
            }}
            onMouseEnter={(e) => (e.currentTarget.style.backgroundColor = "var(--color-surface-low)")}
            onMouseLeave={(e) => (e.currentTarget.style.backgroundColor = "transparent")}
          >
            <span className="material-symbols-outlined" style={{ fontSize: "1.25rem", color: "var(--color-on-surface-variant)" }}>close</span>
          </button>
        </div>
      )}

      {/* Logo */}
      <div style={{ padding: "1.5rem 1.5rem 1rem" }}>
        <Link href="/" style={{ display: "flex", alignItems: "center", gap: "0.625rem", textDecoration: "none" }}>
          <div style={{
            width: "2rem", height: "2rem", borderRadius: "0.625rem",
            background: "linear-gradient(135deg, var(--color-primary), var(--color-primary-container))",
            display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0,
          }}>
            <span style={{ color: "white", fontSize: "0.7rem", fontWeight: 800, letterSpacing: "-0.02em" }}>BN</span>
          </div>
          <span style={{ fontSize: "1.125rem", fontWeight: 800, letterSpacing: "-0.025em", color: "var(--color-on-surface)" }}>
            ByggNexus
          </span>
        </Link>
        <p style={{ fontSize: "0.7rem", color: "var(--color-outline)", marginTop: "0.25rem", paddingLeft: "2.625rem" }}>
          Læringsportal for byggfag
        </p>
      </div>

      {/* Søk */}
      <div style={{ padding: "0 0.75rem 0.75rem", position: "relative" }}>
        <div style={{ position: "relative" }}>
          <span className="material-symbols-outlined" style={{
            position: "absolute", left: "0.75rem", top: "50%", transform: "translateY(-50%)",
            fontSize: "1rem", color: "var(--color-outline)", pointerEvents: "none",
          }}>search</span>
          <input
            type="search" value={query} onChange={(e) => setQuery(e.target.value)}
            placeholder="Søk i artikler…" className="input-field"
            style={{ paddingLeft: "2.25rem", fontSize: "0.8125rem" }}
          />
        </div>
        {results.length > 0 && (
          <div style={{
            marginTop: "0.375rem", backgroundColor: "var(--color-surface-lowest)",
            borderRadius: "0.625rem", boxShadow: "0 8px 24px rgba(23,28,31,0.10)", overflow: "hidden",
          }}>
            {results.map((a) => (
              <Link key={a.slug} href={`/kategori/${a.category}/${a.slug}`}
                onClick={() => setQuery("")} style={{ display: "block", textDecoration: "none" }}>
                <div
                  style={{ padding: "0.5rem 0.875rem", fontSize: "0.8125rem", color: "var(--color-on-surface)", transition: "background 120ms" }}
                  onMouseEnter={(e) => (e.currentTarget.style.backgroundColor = "var(--color-surface-low)")}
                  onMouseLeave={(e) => (e.currentTarget.style.backgroundColor = "")}>
                  <span style={{ fontWeight: 500 }}>{a.title}</span>
                  <span style={{ fontSize: "0.7rem", color: "var(--color-outline)", marginLeft: "0.5rem" }}>{a.categoryLabel}</span>
                </div>
              </Link>
            ))}
          </div>
        )}
      </div>

      {/* Nav */}
      <nav style={{ flex: 1, padding: "0 0.75rem" }}>

        {/* Primær navigasjon */}
        <div style={{ display: "flex", flexDirection: "column", gap: "0.25rem" }}>

          {/* Hjem */}
          <Link href="/" className={`nav-link${pathname === "/" ? " nav-link-active" : ""}`}>
            <span className="material-symbols-outlined" style={{ fontSize: "18px" }}>home</span>
            <span style={{ fontSize: "0.8125rem", lineHeight: "1.25" }}>Hjem</span>
          </Link>

          {/* Emner — ekspanderbar */}
          <div>
            <button
              onClick={() => setEmnerOpen((v) => !v)}
              style={{
                width: "100%", display: "flex", alignItems: "center", gap: "0.625rem",
                padding: "0.5rem 0.75rem", borderRadius: "0.75rem", border: "none",
                background: "none", cursor: "pointer", fontFamily: "Manrope, sans-serif",
                color: "var(--color-on-surface-variant)",
                transition: "background 120ms",
              }}
              onMouseEnter={(e) => (e.currentTarget.style.backgroundColor = "var(--color-surface-low)")}
              onMouseLeave={(e) => (e.currentTarget.style.backgroundColor = "transparent")}
            >
              <span className="material-symbols-outlined" style={{ fontSize: "18px" }}>book</span>
              <span style={{ fontSize: "0.8125rem", fontWeight: 500, flex: 1, textAlign: "left" }}>Emner</span>
              <span className="material-symbols-outlined" style={{ fontSize: "14px", transition: "transform 200ms", transform: emnerOpen ? "rotate(180deg)" : "rotate(0deg)" }}>
                expand_more
              </span>
            </button>

            {emnerOpen && (
              <div style={{ paddingLeft: "0.875rem", display: "flex", flexDirection: "column", gap: "0.125rem", marginTop: "0.125rem" }}>
                {categories.map((cat) => {
                  const isActive = pathname.startsWith(`/kategori/${cat.id}`);
                  return (
                    <Link key={cat.id} href={`/kategori/${cat.id}`}
                      className={`nav-link${isActive ? " nav-link-active" : ""}`}
                      style={{ fontSize: "0.8125rem" }}>
                      <span className="material-symbols-outlined" style={{ fontSize: "16px" }}>{cat.icon}</span>
                      <span style={{ fontSize: "0.8125rem", lineHeight: "1.25" }}>{cat.label}</span>
                    </Link>
                  );
                })}
              </div>
            )}
          </div>

          {/* HMS */}
          <Link href="/hms" className={`nav-link${pathname === "/hms" ? " nav-link-active" : ""}`}>
            <span className="material-symbols-outlined" style={{ fontSize: "18px" }}>shield</span>
            <span style={{ fontSize: "0.8125rem", lineHeight: "1.25" }}>HMS & Sikkerhet</span>
          </Link>

          {/* Oppgavebank */}
          <Link href="/oppgavebank" className={`nav-link${pathname === "/oppgavebank" ? " nav-link-active" : ""}`}>
            <span className="material-symbols-outlined" style={{ fontSize: "18px" }}>quiz</span>
            <span style={{ fontSize: "0.8125rem", lineHeight: "1.25" }}>Oppgavebank</span>
          </Link>
        </div>

        {/* VERKTØY-seksjon */}
        <div style={{ marginTop: "1rem", paddingTop: "0.75rem", borderTop: "1px solid rgba(188,201,198,0.15)" }}>
          <p style={{
            fontSize: "0.65rem", fontWeight: 700, letterSpacing: "0.1em",
            color: "var(--color-outline)", padding: "0 0.75rem", marginBottom: "0.5rem",
            textTransform: "uppercase",
          }}>Verktøy</p>

          <Link
            href="/kalkulatorer"
            className={`nav-link${pathname === "/kalkulatorer" ? " nav-link-active" : ""}`}
            style={{
              boxShadow: pathname !== "/kalkulatorer" ? "0 0 0 1px rgba(0,81,71,0.15)" : undefined,
              background: pathname !== "/kalkulatorer" ? "linear-gradient(135deg, rgba(0,81,71,0.07), rgba(0,81,71,0.02))" : undefined,
            }}
          >
            <span className="material-symbols-outlined" style={{ fontSize: "18px", color: "var(--color-primary)" }}>calculate</span>
            <span style={{ fontSize: "0.8125rem", lineHeight: "1.25", fontWeight: 700, color: "var(--color-primary)" }}>Kalkulatorer</span>
          </Link>

          {/* WBS */}
          <Link href="/wbs" className={`nav-link${pathname === "/wbs" ? " nav-link-active" : ""}`}>
            <span className="material-symbols-outlined" style={{ fontSize: "18px" }}>account_tree</span>
            <span style={{ fontSize: "0.8125rem", lineHeight: "1.25" }}>WBS-Visualisering</span>
          </Link>

          {/* SJA */}
          <Link href="/sja" className={`nav-link${pathname === "/sja" ? " nav-link-active" : ""}`}>
            <span className="material-symbols-outlined" style={{ fontSize: "18px" }}>shield_check</span>
            <span style={{ fontSize: "0.8125rem", lineHeight: "1.25" }}>SJA-Generator</span>
          </Link>

          {/* TG */}
          <Link href="/tg" className={`nav-link${pathname === "/tg" ? " nav-link-active" : ""}`}>
            <span className="material-symbols-outlined" style={{ fontSize: "18px" }}>assignment</span>
            <span style={{ fontSize: "0.8125rem", lineHeight: "1.25" }}>TG-Bibliotek</span>
          </Link>
        </div>
      </nav>

      {/* Footer */}
      <div style={{ padding: "1rem 1.5rem 1.25rem" }}>
        <p style={{ fontSize: "0.65rem", color: "var(--color-outline)", lineHeight: 1.5 }}>
          ByggNexus v3 &nbsp;·&nbsp; Hamim Ihrari
        </p>
      </div>
    </aside>
  );
}
