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
import Link from "next/link";

// Slugs → which calculator to embed after article text
// Note: Risikoavsetning_og_Budsjett, Rasjonell_Formel_Dimensjonering and Varmetap_og_Klimaskall
// now direct users to the Kalkulator-hub instead of embedding a calculator here.
const PERT_SLUGS = new Set(["Trippelanslag_og_Forventningsverdi"]);
const QDIM_SLUGS = new Set(["Den_Rasjonelle_Formel"]);

// Slugs that get a "Åpne i Kalkulator-huben" CTA instead of embedded calculator
const HUB_LINK_SLUGS: Record<string, string> = {
  Varmetap_og_Klimaskall: "byggteknikk",
  Rasjonell_Formel_Dimensjonering: "byggteknikk",
  Risikoavsetning_og_Budsjett: "prosjekt",
};

// U-verdi slugs → direct link to /u-verdi instead of embedding
const UVERDI_SLUGS = new Set(["Varmetap_og_U_verdi", "NS3031_og_TEK17"]);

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
          <Link href="/u-verdi" style={{ textDecoration: "none" }}>
            <div style={{
              display: "inline-flex", alignItems: "center", gap: "0.75rem",
              padding: "1rem 1.5rem",
              borderRadius: "1rem",
              background: "linear-gradient(135deg, rgba(0,81,71,0.08), rgba(0,81,71,0.03))",
              border: "1px solid rgba(0,81,71,0.15)",
            }}>
              <span className="material-symbols-outlined" style={{ color: "var(--color-primary)", fontSize: "1.5rem" }}>thermostat</span>
              <div>
                <p style={{ fontSize: "0.875rem", fontWeight: 700, color: "var(--color-primary)" }}>
                  Åpne U-verdi Kalkulator →
                </p>
                <p style={{ fontSize: "0.75rem", color: "var(--color-on-surface-variant)", marginTop: "0.125rem" }}>
                  Lag-for-lag U-verdi beregning iht. NS-EN ISO 6946 og TEK17.
                </p>
              </div>
            </div>
          </Link>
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

      {/* Hub-lenke for sider der kalkulatoren er flyttet */}
      {HUB_LINK_SLUGS[slug] && (
        <div style={{ marginTop: "2.5rem" }}>
          <Link
            href={`/kalkulatorer?tab=${HUB_LINK_SLUGS[slug]}`}
            style={{ textDecoration: "none" }}
          >
            <div style={{
              display: "inline-flex", alignItems: "center", gap: "0.75rem",
              padding: "1rem 1.5rem",
              borderRadius: "1rem",
              background: "linear-gradient(135deg, rgba(0,81,71,0.08), rgba(0,81,71,0.03))",
              border: "1px solid rgba(0,81,71,0.15)",
              transition: "border-color 200ms",
            }}>
              <span className="material-symbols-outlined" style={{ color: "var(--color-primary)", fontSize: "1.5rem" }}>calculate</span>
              <div>
                <p style={{ fontSize: "0.875rem", fontWeight: 700, color: "var(--color-primary)" }}>
                  Åpne i Kalkulator-huben →
                </p>
                <p style={{ fontSize: "0.75rem", color: "var(--color-on-surface-variant)", marginTop: "0.125rem" }}>
                  Kalkulatoren for dette emnet er tilgjengelig i den sentraliserte Kalkulator-huben.
                </p>
              </div>
            </div>
          </Link>
        </div>
      )}

    </div>
  );
}
