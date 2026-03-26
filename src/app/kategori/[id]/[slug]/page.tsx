import { getArticle, getArticlesByCategory, CATEGORIES } from "@/lib/content";
import { notFound } from "next/navigation";
import ArticleContent from "@/components/ArticleContent";
import Link from "next/link";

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
    </div>
  );
}
