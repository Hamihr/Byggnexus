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
}: {
  categories: Category[];
  articles: Article[];
}) {
  const pathname = usePathname();
  const [query, setQuery] = useState("");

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
      {/* Logo — no border, generous padding creates separation */}
      <div style={{ padding: "1.5rem 1.5rem 1rem" }}>
        <Link href="/" style={{ display: "flex", alignItems: "center", gap: "0.625rem", textDecoration: "none" }}>
          <div
            style={{
              width: "2rem",
              height: "2rem",
              borderRadius: "0.625rem",
              background: "linear-gradient(135deg, var(--color-primary), var(--color-primary-container))",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              flexShrink: 0,
            }}
          >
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

      {/* Search box */}
      <div style={{ padding: "0 0.75rem 0.75rem", position: "relative" }}>
        <div style={{ position: "relative" }}>
          <span
            className="material-symbols-outlined"
            style={{
              position: "absolute",
              left: "0.75rem",
              top: "50%",
              transform: "translateY(-50%)",
              fontSize: "1rem",
              color: "var(--color-outline)",
              pointerEvents: "none",
            }}
          >
            search
          </span>
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Søk i artikler…"
            className="input-field"
            style={{ paddingLeft: "2.25rem", fontSize: "0.8125rem" }}
          />
        </div>

        {/* Search results */}
        {results.length > 0 && (
          <div
            style={{
              marginTop: "0.375rem",
              backgroundColor: "var(--color-surface-lowest)",
              borderRadius: "0.625rem",
              boxShadow: "0 8px 24px rgba(23,28,31,0.10)",
              overflow: "hidden",
            }}
          >
            {results.map((a) => (
              <Link
                key={a.slug}
                href={`/kategori/${a.category}/${a.slug}`}
                onClick={() => setQuery("")}
                style={{ display: "block", textDecoration: "none" }}
              >
                <div
                  style={{ padding: "0.5rem 0.875rem", fontSize: "0.8125rem", color: "var(--color-on-surface)", transition: "background 120ms" }}
                  onMouseEnter={(e) => (e.currentTarget.style.backgroundColor = "var(--color-surface-low)")}
                  onMouseLeave={(e) => (e.currentTarget.style.backgroundColor = "")}
                >
                  <span style={{ fontWeight: 500 }}>{a.title}</span>
                  <span style={{ fontSize: "0.7rem", color: "var(--color-outline)", marginLeft: "0.5rem" }}>
                    {a.categoryLabel}
                  </span>
                </div>
              </Link>
            ))}
          </div>
        )}
      </div>

      {/* Nav */}
      <nav style={{ flex: 1, padding: "0 0.75rem" }}>
        <p className="section-label" style={{ padding: "0 0.75rem", marginBottom: "0.5rem" }}>Emner</p>
        <div style={{ display: "flex", flexDirection: "column", gap: "0.25rem" }}>
          {categories.map((cat) => {
            const isActive = pathname.startsWith(`/kategori/${cat.id}`);
            return (
              <Link
                key={cat.id}
                href={`/kategori/${cat.id}`}
                className={`nav-link${isActive ? " nav-link-active" : ""}`}
              >
                <span className="material-symbols-outlined" style={{ fontSize: "18px" }}>
                  {cat.icon}
                </span>
                <span style={{ fontSize: "0.8125rem", lineHeight: "1.25" }}>{cat.label}</span>
              </Link>
            );
          })}
        </div>
      </nav>

      {/* Footer — top spacing replaces the border */}
      <div style={{ padding: "1.5rem 1.5rem 1.25rem" }}>
        <p style={{ fontSize: "0.7rem", color: "var(--color-outline)", lineHeight: 1.6 }}>
          Basert på Obsidian-vault
          <br />
          Oslo-klima · GD 3 666 Kd
        </p>
      </div>
    </aside>
  );
}
