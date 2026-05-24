import type { Metadata } from "next";
import { CATEGORIES, getArticlesByCategory } from "@/lib/content";
import HomeDashboard from "@/components/HomeDashboard";

export const metadata: Metadata = {
  title: "Dashboard · ByggNexus",
  description: "Ditt personlige dashboard i ByggNexus — oversikt over lagrede kalkyler, prosjekter og aktivitet.",
  alternates: { canonical: "/dashboard" },
};

export default function DashboardPage() {
  const articleCounts = Object.fromEntries(
    CATEGORIES.map((cat) => [cat.id, getArticlesByCategory(cat.id).length])
  );
  const totalArticles = Object.values(articleCounts).reduce((a, b) => a + b, 0);

  return (
    <HomeDashboard
      categories={CATEGORIES}
      articleCounts={articleCounts}
      totalArticles={totalArticles}
    />
  );
}
