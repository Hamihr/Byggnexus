import { unified } from "unified";
import remarkParse from "remark-parse";
import remarkMath from "remark-math";
import remarkGfm from "remark-gfm";
import remarkRehype from "remark-rehype";
import rehypeKatex from "rehype-katex";
import rehypeRaw from "rehype-raw";
import rehypeStringify from "rehype-stringify";

/** Replace Unicode characters inside $...$ and $$...$$ blocks that KaTeX cannot parse */
function sanitizeMathBlocks(content: string): string {
  const replacements: [RegExp, string][] = [
    [/°C/g, "^{\\circ}C"],
    [/°/g, "^{\\circ}"],
    [/ → /g, " \\rightarrow "],
    [/→/g, "\\rightarrow"],
    [/ – /g, " - "],   // en-dash → minus
    [/–/g, "-"],
    [/ — /g, " - "],   // em-dash
    [/—/g, "-"],
    [/·/g, "\\cdot "],
    [/×/g, "\\times "],
    [/≥/g, "\\geq "],
    [/≤/g, "\\leq "],
    [/≈/g, "\\approx "],
    // Norwegian characters → \text{} wrappers
    [/å/g, "\\text{å}"],
    [/ø/g, "\\text{ø}"],
    [/æ/g, "\\text{æ}"],
    [/Å/g, "\\text{Å}"],
    [/Ø/g, "\\text{Ø}"],
    [/Æ/g, "\\text{Æ}"],
    // Strip emoji (leave surrounding text)
    [/\p{Emoji_Presentation}/gu, ""],
  ];

  // Apply only within $...$ and $$...$$ delimiters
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
  // Strip Obsidian wikilinks [[X|alias]] → alias, [[X]] → X
  const withoutLinks = content.replace(/\[\[([^\]|]+)(?:\|([^\]]+))?\]\]/g, (_m, target, alias) => alias || target);
  // Sanitize Unicode in math blocks before KaTeX sees them
  const cleaned = sanitizeMathBlocks(withoutLinks);
  const result = await unified()
    .use(remarkParse)
    .use(remarkMath)
    .use(remarkGfm)
    .use(remarkRehype, { allowDangerousHtml: true })
    .use(rehypeKatex)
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
