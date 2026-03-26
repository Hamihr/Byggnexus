import Link from "next/link";
import { CATEGORIES, getArticlesByCategory } from "@/lib/content";
import SiteFooter from "@/components/SiteFooter";

export default function HomePage() {
  return (
    <div style={{ maxWidth: "64rem", margin: "0 auto", padding: "2.5rem 2rem" }}>
      {/* Hero */}
      <div style={{ marginBottom: "2.5rem" }}>
        <h1 style={{ fontSize: "2.25rem", fontWeight: 800, letterSpacing: "-0.025em", color: "var(--color-on-surface)", marginBottom: "0.5rem" }}>
          ByggNexus
        </h1>
        <p style={{ fontSize: "1.125rem", color: "var(--color-on-surface-variant)", maxWidth: "36rem" }}>
          Interaktiv læringsportal for bygningsfysikk, overvannshåndtering, HMS og kostnadsestimering.
        </p>
      </div>

      {/* Category cards */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(2, 1fr)", gap: "1.25rem" }}>
        {CATEGORIES.map((cat) => {
          const articles = getArticlesByCategory(cat.id);
          return (
            <Link key={cat.id} href={`/kategori/${cat.id}`} style={{ display: "block", textDecoration: "none" }}>
              <div className="card" style={{ transition: "box-shadow 200ms", cursor: "pointer" }}>
                <div style={{ display: "flex", alignItems: "flex-start", gap: "1rem" }}>
                  <div style={{ width: "2.5rem", height: "2.5rem", borderRadius: "0.75rem", backgroundColor: "var(--color-secondary-container)", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                    <span className="material-symbols-outlined" style={{ color: "var(--color-primary)", fontSize: "1.25rem" }}>{cat.icon}</span>
                  </div>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <h2 style={{ fontSize: "1rem", fontWeight: 700, color: "var(--color-on-surface)", letterSpacing: "-0.01em", marginBottom: "0.25rem" }}>{cat.label}</h2>
                    <p style={{ fontSize: "0.875rem", color: "var(--color-on-surface-variant)" }}>{cat.description}</p>
                    <p style={{ fontSize: "0.75rem", color: "var(--color-outline)", marginTop: "0.5rem" }}>{articles.length} artikler</p>
                  </div>
                </div>
              </div>
            </Link>
          );
        })}
      </div>

      {/* Quick stats */}
      <div style={{ marginTop: "2rem", padding: "1.25rem", backgroundColor: "var(--color-surface-low)", borderRadius: "0.75rem", display: "flex", gap: "2rem" }}>
        <div>
          <p style={{ fontSize: "1.5rem", fontWeight: 800, color: "var(--color-primary)" }}>
            {CATEGORIES.reduce((sum, cat) => sum + getArticlesByCategory(cat.id).length, 0)}
          </p>
          <p style={{ fontSize: "0.75rem", color: "var(--color-outline)", marginTop: "0.125rem" }}>Artikler</p>
        </div>
        <div>
          <p style={{ fontSize: "1.5rem", fontWeight: 800, color: "var(--color-primary)" }}>4</p>
          <p style={{ fontSize: "0.75rem", color: "var(--color-outline)", marginTop: "0.125rem" }}>Emner</p>
        </div>
        <div>
          <p style={{ fontSize: "1.5rem", fontWeight: 800, color: "var(--color-primary)" }}>2</p>
          <p style={{ fontSize: "0.75rem", color: "var(--color-outline)", marginTop: "0.125rem" }}>Kalkulatorer</p>
        </div>
      </div>

      <SiteFooter />
    </div>
  );
}
