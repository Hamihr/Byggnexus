import { getArticle, getArticlesByCategory, CATEGORIES } from "@/lib/content";
import { notFound } from "next/navigation";
import ArticleContent from "@/components/ArticleContent";
import PERTCalculator from "@/components/PERTCalculator";
import QDimCalculator from "@/components/QDimCalculator";
import Link from "next/link";

// Slugs that get an inline calculator after their article text
const PERT_SLUGS = new Set(["Trippelanslag_og_Forventningsverdi", "Risikoavsetning_og_Budsjett"]);
const QDIM_SLUGS = new Set(["Den_Rasjonelle_Formel", "Rasjonell_Formel_Dimensjonering"]);

export async function generateStaticParams() {
  const params: { id: string; slug: string }[] = [];
  for (const cat of CATEGORIES) {
    const articles = getArticlesByCategory(cat.id);
    for (const article of articles) {
      params.push({ id: cat.id, slug: article.slug });
    }
  }
  return params;
}

export default async function ArticlePage({ params }: { params: Promise<{ id: string; slug: string }> }) {
  const { id, slug } = await params;
  const article = getArticle(id, slug);
  if (!article) notFound();

  const showPERT = PERT_SLUGS.has(slug);
  const showQDim = QDIM_SLUGS.has(slug);

  return (
    <div style={{ maxWidth: "48rem", margin: "0 auto", padding: "2.5rem 2rem" }}>
      {/* Breadcrumb */}
      <div style={{ display: "flex", alignItems: "center", gap: "0.5rem", fontSize: "0.875rem", color: "var(--color-outline)", marginBottom: "1.5rem" }}>
        <Link href="/" style={{ color: "var(--color-outline)", textDecoration: "none" }}>Hjem</Link>
        <span>/</span>
        <Link href={`/kategori/${id}`} style={{ color: "var(--color-outline)", textDecoration: "none" }}>{article.categoryLabel}</Link>
        <span>/</span>
        <span style={{ color: "var(--color-on-surface-variant)" }}>{article.title}</span>
      </div>

      {/* Article */}
      <ArticleContent rawContent={article.rawContent} />

      {/* Inline calculator — rendered after the article theory */}
      {showPERT && (
        <div style={{ marginTop: "2.5rem" }}>
          <div className="calculator-block-title">
            <span className="material-symbols-outlined" style={{ fontSize: "1.125rem" }}>calculate</span>
            Kalkulator: Trippelanslag (PERT)
          </div>
          <PERTCalculator />
        </div>
      )}
      {showQDim && (
        <div style={{ marginTop: "2.5rem" }}>
          <div className="calculator-block-title">
            <span className="material-symbols-outlined" style={{ fontSize: "1.125rem" }}>water_drop</span>
            Kalkulator: Q_dim (Rasjonell formel)
          </div>
          <QDimCalculator />
        </div>
      )}
    </div>
  );
}
