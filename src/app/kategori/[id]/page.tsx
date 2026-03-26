import { CATEGORIES, getArticlesByCategory } from "@/lib/content";
import Link from "next/link";
import { notFound } from "next/navigation";
import PERTCalculator from "@/components/PERTCalculator";
import QDimCalculator from "@/components/QDimCalculator";

export function generateStaticParams() {
  return CATEGORIES.map((cat) => ({ id: cat.id }));
}

export default async function CategoryPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const cat = CATEGORIES.find((c) => c.id === id);
  if (!cat) notFound();
  const articles = getArticlesByCategory(id);

  return (
    <div style={{ maxWidth: "56rem", margin: "0 auto", padding: "2.5rem 2rem" }}>
      <div style={{ display: "flex", alignItems: "center", gap: "0.75rem", marginBottom: "2rem" }}>
        <div style={{ width: "2.5rem", height: "2.5rem", borderRadius: "0.75rem", backgroundColor: "var(--color-secondary-container)", display: "flex", alignItems: "center", justifyContent: "center" }}>
          <span className="material-symbols-outlined" style={{ color: "var(--color-primary)", fontSize: "1.25rem" }}>{cat.icon}</span>
        </div>
        <div>
          <h1 style={{ fontSize: "1.5rem", fontWeight: 800, letterSpacing: "-0.025em", color: "var(--color-on-surface)" }}>{cat.label}</h1>
          <p style={{ fontSize: "0.875rem", color: "var(--color-on-surface-variant)" }}>{cat.description}</p>
        </div>
      </div>

      {/* Calculator for this category */}
      {id === "kost" && (
        <div style={{ marginBottom: "2rem" }}>
          <h2 style={{ fontSize: "1.125rem", fontWeight: 700, color: "var(--color-on-surface)", marginBottom: "1rem", display: "flex", alignItems: "center", gap: "0.5rem" }}>
            <span className="material-symbols-outlined" style={{ color: "var(--color-primary)" }}>calculate</span>
            Trippelanslagskalkulatoren (PERT)
          </h2>
          <PERTCalculator />
        </div>
      )}
      {id === "loh" && (
        <div style={{ marginBottom: "2rem" }}>
          <h2 style={{ fontSize: "1.125rem", fontWeight: 700, color: "var(--color-on-surface)", marginBottom: "1rem", display: "flex", alignItems: "center", gap: "0.5rem" }}>
            <span className="material-symbols-outlined" style={{ color: "var(--color-primary)" }}>water_drop</span>
            Q_dim Kalkulator
          </h2>
          <QDimCalculator />
        </div>
      )}

      {/* Articles list */}
      <p className="section-label" style={{ marginBottom: "1rem" }}>Artikler</p>
      <div style={{ display: "flex", flexDirection: "column", gap: "0.5rem" }}>
        {articles.map((article) => (
          <Link
            key={article.slug}
            href={`/kategori/${id}/${article.slug}`}
            style={{ textDecoration: "none" }}
          >
            <div className="card" style={{ display: "flex", alignItems: "center", gap: "1rem", padding: "1rem 1.5rem", cursor: "pointer", transition: "box-shadow 200ms" }}>
              <div style={{ flex: 1, minWidth: 0 }}>
                <p style={{ fontWeight: 600, color: "var(--color-on-surface)", fontSize: "0.875rem" }}>{article.title}</p>
              </div>
              <span className="material-symbols-outlined" style={{ color: "var(--color-outline)", fontSize: "1rem" }}>arrow_forward</span>
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}
