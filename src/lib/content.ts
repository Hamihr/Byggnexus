import fs from "fs";
import path from "path";
import matter from "gray-matter";

const CONTENT_BASE = path.join(process.cwd(), "content");

export interface Article {
  slug: string;
  title: string;
  category: string;
  categoryLabel: string;
  rawContent: string;
}

export const CATEGORIES = [
  { id: "enok", label: "ENØK & Bygningsfysikk", icon: "thermostat", description: "U-verdier, klimaskall, energiberegning og TEK17" },
  { id: "loh", label: "Lokal Overvannshåndtering", icon: "water_drop", description: "Rasjonell formel, tre-trinns strategi og fordrøyning" },
  { id: "hms", label: "HMS & Risikostyring", icon: "health_and_safety", description: "R = S·K, risikomatrise og NS 5815" },
  { id: "kost", label: "Kostnadsestimering", icon: "calculate", description: "WBS, PERT-trippelanslag og risikoavsetning" },
];

const CATEGORY_FOLDERS: Record<string, string> = {
  enok: "ENOK_og_Bygningsfysikk",
  loh: "Overvannshandtering_LOH",
  hms: "HMS_og_Risikostyring",
  kost: "Kostnadsestimering_og_Okonomi",
};

function extractTitle(content: string, fallback: string): string {
  const match = content.split("\n").find((l) => l.startsWith("# "));
  return match ? match.replace(/^# /, "").trim() : fallback;
}

export function getArticlesByCategory(categoryId: string): Article[] {
  const folder = CATEGORY_FOLDERS[categoryId];
  if (!folder) return [];
  const dir = path.join(CONTENT_BASE, folder);
  if (!fs.existsSync(dir)) return [];
  const cat = CATEGORIES.find((c) => c.id === categoryId)!;
  return fs
    .readdirSync(dir)
    .filter((f) => f.endsWith(".md"))
    .map((filename) => {
      const raw = fs.readFileSync(path.join(dir, filename), "utf-8");
      const { content } = matter(raw);
      const slug = filename.replace(".md", "");
      const title = extractTitle(content, slug.replace(/_/g, " "));
      return { slug, title, category: categoryId, categoryLabel: cat.label, rawContent: content };
    });
}

export function getAllArticles(): Article[] {
  return Object.keys(CATEGORY_FOLDERS).flatMap(getArticlesByCategory);
}

export function buildSlugToRouteMap(): Record<string, string> {
  const map: Record<string, string> = {};
  for (const [categoryId, folder] of Object.entries(CATEGORY_FOLDERS)) {
    const dir = path.join(CONTENT_BASE, folder);
    if (!fs.existsSync(dir)) continue;
    for (const filename of fs.readdirSync(dir)) {
      if (!filename.endsWith(".md")) continue;
      const slug = filename.replace(".md", "");
      map[slug] = `/kategori/${categoryId}/${slug}`;
    }
  }
  return map;
}

export function cleanTitle(s: string): string {
  return s.replace(/_/g, " ");
}

export function getArticle(categoryId: string, slug: string): Article | null {
  const folder = CATEGORY_FOLDERS[categoryId];
  if (!folder) return null;
  const filePath = path.join(CONTENT_BASE, folder, `${slug}.md`);
  if (!fs.existsSync(filePath)) return null;
  const raw = fs.readFileSync(filePath, "utf-8");
  const { content } = matter(raw);
  const cat = CATEGORIES.find((c) => c.id === categoryId)!;
  const title = extractTitle(content, slug.replace(/_/g, " "));
  return { slug, title, category: categoryId, categoryLabel: cat.label, rawContent: content };
}
