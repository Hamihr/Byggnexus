import { unified } from "unified";
import remarkParse from "remark-parse";
import remarkMath from "remark-math";
import remarkGfm from "remark-gfm";
import remarkRehype from "remark-rehype";
import rehypeKatex from "rehype-katex";
import rehypeRaw from "rehype-raw";
import rehypeStringify from "rehype-stringify";
import { buildSlugToRouteMap, cleanTitle } from "@/lib/content";

/** Replace Unicode characters inside $...$ and $$...$$ blocks that KaTeX cannot parse */
function sanitizeMathBlocks(content: string): string {
  const replacements: [RegExp, string][] = [
    [/°C/g, "^{\\circ}C"],
    [/°/g, "^{\\circ}"],
    [/ → /g, " \\rightarrow "],
    [/→/g, "\\rightarrow"],
    [/ – /g, " - "],
    [/–/g, "-"],
    [/ — /g, " - "],
    [/—/g, "-"],
    [/·/g, "\\cdot "],
    [/×/g, "\\times "],
    [/≥/g, "\\geq "],
    [/≤/g, "\\leq "],
    [/≈/g, "\\approx "],
    [/å/g, "\\text{å}"],
    [/ø/g, "\\text{ø}"],
    [/æ/g, "\\text{æ}"],
    [/Å/g, "\\text{Å}"],
    [/Ø/g, "\\text{Ø}"],
    [/Æ/g, "\\text{Æ}"],
    [/\p{Emoji_Presentation}/gu, ""],
  ];

  return content
    .replace(/\$\$[\s\S]+?\$\$/g, (match) => {
      let out = match;
      for (const [from, to] of replacements) out = out.replace(from, to);
      return out;
    })
    .replace(/\$[^$\n]+?\$/g, (match) => {
      let out = match;
      for (const [from, to] of replacements) out = out.replace(from, to);
      return out;
    });
}

async function renderMarkdown(content: string): Promise<string> {
  const slugToRoute = buildSlugToRouteMap();

  // Convert Obsidian wikilinks [[X|alias]] → [alias](route) or [X](route)
  const withLinks = content.replace(
    /\[\[([^\]|]+)(?:\|([^\]]+))?\]\]/g,
    (_m, target: string, alias?: string) => {
      const display = alias ?? cleanTitle(target);
      const route = slugToRoute[target.trim()];
      return route ? `[${display}](${route})` : display;
    }
  );

  const cleaned = sanitizeMathBlocks(withLinks);

  const result = await unified()
    .use(remarkParse)
    .use(remarkMath)
    .use(remarkGfm)
    .use(remarkRehype, { allowDangerousHtml: true })
    .use(rehypeKatex, { throwOnError: false, strict: "ignore" as const, output: "html" as const })
    .use(rehypeRaw)
    .use(rehypeStringify)
    .process(cleaned);

  return result.toString();
}

export default async function ArticleContent({ rawContent }: { rawContent: string }) {
  const html = await renderMarkdown(rawContent);
  return (
    <article
      className="prose-bygg"
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}
