/* WBS – tre-, summerings- og kodefunksjoner (flyttet ordrett fra WBSVisualisering.tsx). */

export type Status = "todo" | "doing" | "done";

export interface WBSNode {
  id: string;
  name: string;
  wbsCode: string;
  hours: number;
  budget: number;
  status: Status;
  children: WBSNode[];
}

/* ─── Layout-konstanter ──────────────────────────────────── */
export const NODE_W = 184;
export const NODE_H = 84;
export const H_GAP  = 32;
export const V_GAP  = 88;

/* ─── Auto WBS-koder ─────────────────────────────────────── */
export function assignWbsCodes(node: WBSNode, code = "0"): WBSNode {
  const children = node.children.map((child, i) => {
    let childCode: string;
    if (code === "0") {
      childCode = `${i + 1}.0`;
    } else if (/^\d+\.0$/.test(code)) {
      childCode = `${code.split(".")[0]}.${i + 1}`;
    } else {
      childCode = `${code}.${i + 1}`;
    }
    return assignWbsCodes(child, childCode);
  });
  return { ...node, wbsCode: code, children };
}

/** Nivå 1-node (fase): kode på formen «n.0» og ikke roten. */
export function erNivå1(wbsCode: string, isRoot: boolean): boolean {
  return /^\d+\.0$/.test(wbsCode) && !isRoot;
}

/* ─── Roll-up ────────────────────────────────────────────── */
export function sumHours(node: WBSNode): number {
  if (node.children.length === 0) return node.hours;
  return node.children.reduce((s, c) => s + sumHours(c), 0);
}
export function sumBudget(node: WBSNode): number {
  if (node.children.length === 0) return node.budget;
  return node.children.reduce((s, c) => s + sumBudget(c), 0);
}

/* ─── Hjelpefunksjoner ───────────────────────────────────── */
export function lagNode(name = "Ny oppgave"): WBSNode {
  return {
    id: Math.random().toString(36).slice(2) + Date.now().toString(36),
    name, wbsCode: "?", hours: 0, budget: 0, status: "todo", children: [],
  };
}
export function hentLøvnoder(node: WBSNode): WBSNode[] {
  if (node.children.length === 0) return [node];
  return node.children.flatMap(hentLøvnoder);
}
export function hentAlleNoder(node: WBSNode): WBSNode[] {
  return [node, ...node.children.flatMap(hentAlleNoder)];
}

/** Andel fullførte løvnoder under en node (0–1). Løvnoder selv gir 0. */
export function fremdriftAndel(node: WBSNode): number {
  const løvUnder = node.children.length > 0 ? hentLøvnoder(node) : [];
  return løvUnder.length > 0 ? løvUnder.filter((n) => n.status === "done").length / løvUnder.length : 0;
}

/** Sanntids-statistikk for hele treet. */
export function beregnStatistikk(tre: WBSNode): { timer: number; budsjett: number; pakker: number; fremdrift: number } {
  const løv = hentLøvnoder(tre);
  return {
    timer:    sumHours(tre),
    budsjett: sumBudget(tre),
    pakker:   løv.length,
    fremdrift: løv.length > 0 ? Math.round((løv.filter((n) => n.status === "done").length / løv.length) * 100) : 0,
  };
}

/** PDF side 2: løvnoder (via hentAlleNoder) og totaler for timer/budsjett. */
export function pdfLøvTabell(tre: WBSNode): { løvnoder: WBSNode[]; totalH2: number; totalB2: number } {
  const løvnoder = hentAlleNoder(tre).filter((n) => n.children.length === 0);
  const totalH2  = løvnoder.reduce((s, n) => s + n.hours,  0);
  const totalB2  = løvnoder.reduce((s, n) => s + n.budget, 0);
  return { løvnoder, totalH2, totalB2 };
}

/* ─── Tre-mutasjoner ─────────────────────────────────────── */
export function oppdaterNode(root: WBSNode, id: string, update: Partial<WBSNode>): WBSNode {
  if (root.id === id) return { ...root, ...update };
  return { ...root, children: root.children.map((c) => oppdaterNode(c, id, update)) };
}
export function fjernNode(root: WBSNode, id: string): WBSNode | null {
  if (root.id === id) return null;
  return { ...root, children: root.children.map((c) => fjernNode(c, id)).filter(Boolean) as WBSNode[] };
}
export function leggTilBarn(root: WBSNode, parentId: string, barn: WBSNode): WBSNode {
  if (root.id === parentId) return { ...root, children: [...root.children, barn] };
  return { ...root, children: root.children.map((c) => leggTilBarn(c, parentId, barn)) };
}

/* ─── SVG Layout ─────────────────────────────────────────── */
export interface LayoutNode { node: WBSNode; x: number; y: number; subtreeW: number; }

function shiftX(items: LayoutNode[], delta: number) {
  for (const item of items) item.x += delta;
}

export function computeLayout(node: WBSNode, depth = 0): { item: LayoutNode; all: LayoutNode[] } {
  if (node.children.length === 0) {
    const item: LayoutNode = { node, x: 0, y: depth * (NODE_H + V_GAP), subtreeW: NODE_W };
    return { item, all: [item] };
  }
  const childResults = node.children.map((c) => computeLayout(c, depth + 1));
  let cursor = 0;
  for (const res of childResults) { shiftX(res.all, cursor - res.item.x); cursor += res.item.subtreeW + H_GAP; }
  const totalChildW = cursor - H_GAP;
  const subtreeW = Math.max(NODE_W, totalChildW);
  const childOffset = (subtreeW - totalChildW) / 2;
  if (childOffset > 0) for (const res of childResults) shiftX(res.all, childOffset);
  const firstX = childResults[0].item.x;
  const lastX  = childResults[childResults.length - 1].item.x;
  const myX    = (firstX + lastX + NODE_W) / 2 - NODE_W / 2;
  const item: LayoutNode = { node, x: myX, y: depth * (NODE_H + V_GAP), subtreeW };
  return { item, all: [item, ...childResults.flatMap((r) => r.all)] };
}

/* ─── Standard tre ───────────────────────────────────────── */
export const STANDARD_TRE: WBSNode = assignWbsCodes({
  id: "root", name: "Nytt Prosjekt", wbsCode: "0",
  hours: 0, budget: 0, status: "todo",
  children: [
    { id: "n1", name: "Rigging",    wbsCode: "1.0", hours: 0, budget: 0, status: "todo",
      children: [lagNode("Brakkerigg"), lagNode("Stillas")] },
    { id: "n2", name: "Bygging",    wbsCode: "2.0", hours: 0, budget: 0, status: "todo",
      children: [lagNode("Grunnarbeider"), lagNode("Råbygg")] },
    { id: "n3", name: "Avslutning", wbsCode: "3.0", hours: 0, budget: 0, status: "todo", children: [] },
  ],
});

/** Escaper tekst som settes inn i PDF-HTML-malen (navn med «<» eller «&» ødela tidligere PDF-en). */
export function escHtml(t: string): string {
  return t.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}
