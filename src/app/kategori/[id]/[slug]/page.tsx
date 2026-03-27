import { getArticle, getArticlesByCategory, CATEGORIES } from "@/lib/content";
import { notFound } from "next/navigation";
import ArticleContent from "@/components/ArticleContent";
import PERTCalculator from "@/components/calculators/PERTCalculator";
import QDimCalculator from "@/components/QDimCalculator";
import TreTrinnsPyramide from "@/components/TreTrinnsPyramide";
import FordroyningSkisse from "@/components/FordroyningSkisse";
import SKurveGraf from "@/components/calculators/SKurveGraf";
import RisikomatriseInteraktiv from "@/components/RisikomatriseInteraktiv";
import SJAFlytskjema from "@/components/SJAFlytskjema";
import UverdiKalkulator from "@/components/UverdiKalkulator";
import PdfExportKnapp from "@/components/PdfExportKnapp";
import Link from "next/link";

// Slugs → which calculator to embed after article text
const PERT_SLUGS = new Set(["Trippelanslag_og_Forventningsverdi", "Risikoavsetning_og_Budsjett"]);
const QDIM_SLUGS = new Set(["Den_Rasjonelle_Formel", "Rasjonell_Formel_Dimensjonering"]);
const UVERDI_SLUGS = new Set(["Varmetap_og_U_verdi", "Varmetap_og_Klimaskall", "NS3031_og_TEK17"]);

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

  const showPERT        = PERT_SLUGS.has(slug);
  const showQDim        = QDIM_SLUGS.has(slug);
  const showUverdi      = UVERDI_SLUGS.has(slug);
  const showPyramide    = slug === "Tre_Trinns_Strategien" || slug === "LOH_3_Trinnsstrategi";
  const showFordroyning = slug === "Fordroyning_og_Magasinering" || slug === "Fordroyning_og_Volumberegning";
  const showSKurve      = slug === "WBS_og_Dynamisk_Excel";
  const showRisiko      = slug === "Risikobegrepet_og_Matrisen";
  const showSJA         = slug === "Risikovurdering_Nivaer_og_NS5815";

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

      {/* Article text */}
      <ArticleContent rawContent={article.rawContent} />

      {/* ── Inline visual components ── */}
      {showPyramide && (
        <div style={{ marginTop: "2.5rem" }}>
          <TreTrinnsPyramide />
        </div>
      )}

      {showFordroyning && (
        <div style={{ marginTop: "2.5rem" }}>
          <FordroyningSkisse />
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

      {showPERT && (
        <div style={{ marginTop: "2.5rem" }}>
          <div className="calculator-block-title">
            <span className="material-symbols-outlined" style={{ fontSize: "1.125rem" }}>calculate</span>
            Kalkulator: Trippelanslag (PERT)
          </div>
          <PERTCalculator />
        </div>
      )}

      {showUverdi && (
        <div style={{ marginTop: "2.5rem" }}>
          <div className="calculator-block-title">
            <span className="material-symbols-outlined" style={{ fontSize: "1.125rem" }}>thermostat</span>
            Kalkulator: U-verdi (lag-for-lag)
          </div>
          <UverdiKalkulator />
        </div>
      )}

      {showSKurve && (
        <div style={{ marginTop: "2.5rem" }}>
          <SKurveGraf />
        </div>
      )}

      {showRisiko && (
        <div style={{ marginTop: "2.5rem" }}>
          <RisikomatriseInteraktiv />
        </div>
      )}

      {showSJA && (
        <div style={{ marginTop: "2.5rem" }}>
          <SJAFlytskjema />
        </div>
      )}

      {/* PDF export button */}
      <div style={{ marginTop: "2.5rem", paddingTop: "1.5rem", borderTop: "1px solid var(--color-outline-variant)" }} className="print-hide">
        <PdfExportKnapp />
      </div>
    </div>
  );
}
