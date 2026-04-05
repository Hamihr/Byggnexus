import { CATEGORIES, getArticlesByCategory } from "@/lib/content";
import HomeDashboard from "@/components/HomeDashboard";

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
