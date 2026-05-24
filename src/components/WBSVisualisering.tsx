"use client";
import { useState, useEffect, useCallback, useMemo, useRef } from "react";
import { onAuthStateChanged, type User } from "firebase/auth";
import { auth } from "@/lib/firebase";
import { useFirestoreDraft, type DraftStatus } from "@/hooks/useFirestoreDraft";
import { TransformWrapper, TransformComponent } from "react-zoom-pan-pinch";

/* ─── Types ─────────────────────────────────────────────── */
type Status = "todo" | "doing" | "done";

interface WBSNode {
  id: string;
  name: string;
  wbsCode: string;
  hours: number;
  budget: number;
  status: Status;
  children: WBSNode[];
}

/* ─── Konstanter ─────────────────────────────────────────── */
const NODE_W = 184;
const NODE_H = 84;
const H_GAP  = 32;
const V_GAP  = 88;

const STATUS_FARGE: Record<Status, { bg: string; label: string }> = {
  todo:  { bg: "#94a3b8", label: "Ikke startet" },
  doing: { bg: "#f59e0b", label: "Pågår"        },
  done:  { bg: "#10b981", label: "Fullført"      },
};

/* ─── Auto WBS-koder ─────────────────────────────────────── */
function assignWbsCodes(node: WBSNode, code = "0"): WBSNode {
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

/* ─── Roll-up ────────────────────────────────────────────── */
function sumHours(node: WBSNode): number {
  if (node.children.length === 0) return node.hours;
  return node.children.reduce((s, c) => s + sumHours(c), 0);
}
function sumBudget(node: WBSNode): number {
  if (node.children.length === 0) return node.budget;
  return node.children.reduce((s, c) => s + sumBudget(c), 0);
}

/* ─── Hjelpefunksjoner ───────────────────────────────────── */
function lagNode(name = "Ny oppgave"): WBSNode {
  return {
    id: Math.random().toString(36).slice(2) + Date.now().toString(36),
    name, wbsCode: "?", hours: 0, budget: 0, status: "todo", children: [],
  };
}
function hentLøvnoder(node: WBSNode): WBSNode[] {
  if (node.children.length === 0) return [node];
  return node.children.flatMap(hentLøvnoder);
}
function hentAlleNoder(node: WBSNode): WBSNode[] {
  return [node, ...node.children.flatMap(hentAlleNoder)];
}

/* ─── Tre-mutasjoner ─────────────────────────────────────── */
function oppdaterNode(root: WBSNode, id: string, update: Partial<WBSNode>): WBSNode {
  if (root.id === id) return { ...root, ...update };
  return { ...root, children: root.children.map((c) => oppdaterNode(c, id, update)) };
}
function fjernNode(root: WBSNode, id: string): WBSNode | null {
  if (root.id === id) return null;
  return { ...root, children: root.children.map((c) => fjernNode(c, id)).filter(Boolean) as WBSNode[] };
}
function leggTilBarn(root: WBSNode, parentId: string, barn: WBSNode): WBSNode {
  if (root.id === parentId) return { ...root, children: [...root.children, barn] };
  return { ...root, children: root.children.map((c) => leggTilBarn(c, parentId, barn)) };
}

/* ─── SVG Layout ─────────────────────────────────────────── */
interface LayoutNode { node: WBSNode; x: number; y: number; subtreeW: number; }

function shiftX(items: LayoutNode[], delta: number) {
  for (const item of items) item.x += delta;
}

function computeLayout(node: WBSNode, depth = 0): { item: LayoutNode; all: LayoutNode[] } {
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
const STANDARD_TRE: WBSNode = assignWbsCodes({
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

/* ─── Knapp-stiler ───────────────────────────────────────── */
const inputStyle: React.CSSProperties = {
  padding: "0.5rem 0.75rem", borderRadius: "0.5rem",
  border: "1px solid rgba(13,148,136,0.22)",
  fontSize: "0.875rem", fontFamily: "Manrope, sans-serif",
  outline: "none", width: "100%", boxSizing: "border-box", backgroundColor: "white",
};
const btnPrimary: React.CSSProperties  = { flex: 1, padding: "0.625rem", borderRadius: "0.625rem", border: "none", background: "#0d9488", color: "white", fontWeight: 700, fontSize: "0.875rem", fontFamily: "Manrope, sans-serif", cursor: "pointer" };
const btnOutline: React.CSSProperties  = { padding: "0.625rem 0.875rem", borderRadius: "0.625rem", border: "1.5px solid #0d9488", backgroundColor: "white", color: "#0d9488", fontWeight: 600, fontSize: "0.8125rem", fontFamily: "Manrope, sans-serif", cursor: "pointer" };
const btnDanger: React.CSSProperties   = { padding: "0.625rem 0.875rem", borderRadius: "0.625rem", border: "1.5px solid #dc2626", backgroundColor: "white", color: "#dc2626", fontWeight: 600, fontSize: "0.8125rem", fontFamily: "Manrope, sans-serif", cursor: "pointer" };
const btnGhost: React.CSSProperties    = { padding: "0.625rem 0.875rem", borderRadius: "0.625rem", border: "1px solid #cbd5e1", backgroundColor: "white", color: "#64748b", fontSize: "0.8125rem", fontFamily: "Manrope, sans-serif", cursor: "pointer" };

/* ─── EditModal ──────────────────────────────────────────── */
function EditModal({ node, onSave, onClose, onAddChild, onDelete }: {
  node: WBSNode;
  onSave: (u: Partial<WBSNode>) => void;
  onClose: () => void;
  onAddChild: () => void;
  onDelete: () => void;
}) {
  const [name,   setName]   = useState(node.name);
  const [hours,  setHours]  = useState(node.hours);
  const [budget, setBudget] = useState(node.budget);
  const [status, setStatus] = useState<Status>(node.status);
  const isParent     = node.children.length > 0;
  const rolledHours  = sumHours(node);
  const rolledBudget = sumBudget(node);

  return (
    <div style={{ position: "fixed", inset: 0, zIndex: 1000, backgroundColor: "rgba(0,0,0,0.45)", backdropFilter: "blur(4px)", display: "flex", alignItems: "center", justifyContent: "center", padding: "1rem" }}>
      <div style={{ backgroundColor: "#fdfcfb", borderRadius: "1.25rem", padding: "1.75rem", width: "100%", maxWidth: "28rem", boxShadow: "0 20px 60px rgba(0,0,0,0.18)", border: "1.5px solid rgba(13,148,136,0.15)" }}>
        <div style={{ display: "flex", alignItems: "center", gap: "0.625rem", marginBottom: "1.25rem" }}>
          <span style={{ backgroundColor: "rgba(13,148,136,0.1)", color: "#0d9488", borderRadius: "0.5rem", padding: "0.2rem 0.625rem", fontSize: "0.75rem", fontWeight: 700, fontFamily: "Manrope, sans-serif" }}>{node.wbsCode}</span>
          <h3 style={{ fontSize: "1.05rem", fontWeight: 800, color: "#0d9488", margin: 0 }}>{isParent ? "Rediger fase" : "Rediger arbeidspakke"}</h3>
        </div>

        <label style={{ display: "flex", flexDirection: "column", gap: "0.25rem", marginBottom: "0.875rem" }}>
          <span style={{ fontSize: "0.7rem", fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.06em", color: "#64748b" }}>Navn</span>
          <input type="text" value={name} onChange={(e) => setName(e.target.value)} style={inputStyle} autoFocus />
        </label>

        <label style={{ display: "flex", flexDirection: "column", gap: "0.25rem", marginBottom: "0.875rem" }}>
          <span style={{ fontSize: "0.7rem", fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.06em", color: "#64748b" }}>
            Estimerte timer{isParent && <span style={{ color: "#0d9488", marginLeft: "0.375rem" }}>— sum fra under-oppgaver</span>}
          </span>
          <input type="number" value={isParent ? rolledHours : hours} disabled={isParent}
            onChange={(e) => !isParent && setHours(Math.max(0, Number(e.target.value)))}
            style={{ ...inputStyle, ...(isParent ? { backgroundColor: "#f1f5f9", color: "#64748b", cursor: "not-allowed" } : {}) }} />
        </label>

        <label style={{ display: "flex", flexDirection: "column", gap: "0.25rem", marginBottom: isParent ? "1.25rem" : "0.875rem" }}>
          <span style={{ fontSize: "0.7rem", fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.06em", color: "#64748b" }}>
            Budsjett (NOK){isParent && <span style={{ color: "#0d9488", marginLeft: "0.375rem" }}>— sum fra under-oppgaver</span>}
          </span>
          <input type="number" value={isParent ? rolledBudget : budget} disabled={isParent}
            onChange={(e) => !isParent && setBudget(Math.max(0, Number(e.target.value)))}
            style={{ ...inputStyle, ...(isParent ? { backgroundColor: "#f1f5f9", color: "#64748b", cursor: "not-allowed" } : {}) }} />
        </label>

        {!isParent && (
          <label style={{ display: "flex", flexDirection: "column", gap: "0.25rem", marginBottom: "1.25rem" }}>
            <span style={{ fontSize: "0.7rem", fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.06em", color: "#64748b" }}>Status</span>
            <select value={status} onChange={(e) => setStatus(e.target.value as Status)} style={inputStyle}>
              <option value="todo">Ikke startet</option>
              <option value="doing">Pågår</option>
              <option value="done">Fullført</option>
            </select>
          </label>
        )}

        <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap" }}>
          <button onClick={() => { onSave({ name, hours: isParent ? node.hours : hours, budget: isParent ? node.budget : budget, status: isParent ? node.status : status }); onClose(); }} style={btnPrimary}>Lagre</button>
          <button onClick={() => { onAddChild(); onClose(); }} style={btnOutline}>+ Under-oppgave</button>
          {node.id !== "root" && <button onClick={() => { onDelete(); onClose(); }} style={btnDanger}>Slett</button>}
          <button onClick={onClose} style={btnGhost}>Avbryt</button>
        </div>
      </div>
    </div>
  );
}

/* ─── SVG-tre ────────────────────────────────────────────── */
function WBSTre({ root, onNodeClick, onAddChild }: {
  root: WBSNode;
  onNodeClick: (node: WBSNode) => void;
  onAddChild: (parentId: string) => void;
}) {
  const { all: allNodes } = computeLayout(root);
  const minX = Math.min(...allNodes.map((n) => n.x)) - 28;
  const maxX = Math.max(...allNodes.map((n) => n.x + NODE_W)) + 28;
  const maxY = Math.max(...allNodes.map((n) => n.y + NODE_H)) + 40;
  const svgW = maxX - minX;
  const svgH = maxY;

  const nodeMap = new Map<string, LayoutNode>();
  for (const ln of allNodes) nodeMap.set(ln.node.id, ln);

  const edges: { x1: number; y1: number; x2: number; y2: number }[] = [];
  function buildEdges(node: WBSNode) {
    const parentLn = nodeMap.get(node.id);
    if (!parentLn) return;
    for (const child of node.children) {
      const childLn = nodeMap.get(child.id);
      if (!childLn) continue;
      edges.push({ x1: parentLn.x - minX + NODE_W / 2, y1: parentLn.y + NODE_H, x2: childLn.x - minX + NODE_W / 2, y2: childLn.y });
      buildEdges(child);
    }
  }
  buildEdges(root);

  return (
    <svg width={svgW} height={svgH} style={{ display: "block", overflow: "visible" }}>
      <defs>
        <filter id="wbs-shadow" x="-25%" y="-25%" width="150%" height="150%">
          <feDropShadow dx="0" dy="2" stdDeviation="3.5" floodColor="rgba(0,0,0,0.09)" />
        </filter>
      </defs>

      {/* Kanter tegnes bak nodene */}
      {edges.map((e, i) => {
        const segY = e.y1 + Math.round(V_GAP * 0.42);
        return (
          <path key={i}
            d={`M ${e.x1} ${e.y1} L ${e.x1} ${segY} L ${e.x2} ${segY} L ${e.x2} ${e.y2}`}
            fill="none" stroke="rgba(13,148,136,0.38)" strokeWidth={1.5}
            strokeLinecap="round" strokeLinejoin="round"
          />
        );
      })}

      {allNodes.map(({ node, x, y }) => {
        const nx          = x - minX;
        const totalH      = sumHours(node);
        const totalB      = sumBudget(node);
        const st          = STATUS_FARGE[node.status];
        const isRoot      = node.id === root.id;
        const isLevel1    = /^\d+\.0$/.test(node.wbsCode) && !isRoot;
        const nodeFill    = isRoot ? "#0d9488" : isLevel1 ? "#f0fdfa" : "white";
        const nodeBorder  = isRoot ? "#0b7a71" : isLevel1 ? "#5eead4" : "rgba(71,85,105,0.18)";
        const nameColor   = isRoot ? "white" : "#1e293b";
        const codeColor   = isRoot ? "rgba(255,255,255,0.72)" : "#0d9488";
        const statColor   = isRoot ? "rgba(255,255,255,0.72)" : "#64748b";
        const løvUnder    = node.children.length > 0 ? hentLøvnoder(node) : [];
        const donePct     = løvUnder.length > 0 ? løvUnder.filter((n) => n.status === "done").length / løvUnder.length : 0;
        const barW        = NODE_W - 22;

        return (
          <g key={node.id}>
            <rect x={nx} y={y} width={NODE_W} height={NODE_H} rx={10} ry={10}
              fill={nodeFill} stroke={nodeBorder} strokeWidth={isRoot ? 0 : isLevel1 ? 1.5 : 1}
              filter="url(#wbs-shadow)" onClick={() => onNodeClick(node)} style={{ cursor: "pointer" }} />

            {/* WBS-kode */}
            <text x={nx + 10} y={y + 19} fontSize={8.5} fill={codeColor}
              fontFamily="Manrope, sans-serif" fontWeight={700}
              onClick={() => onNodeClick(node)} style={{ cursor: "pointer", userSelect: "none" }}>
              {node.wbsCode}
            </text>

            {/* Status-badge */}
            <rect x={nx + NODE_W - 64} y={y + 7} width={56} height={15} rx={7.5} fill={st.bg}
              onClick={() => onNodeClick(node)} style={{ cursor: "pointer" }} />
            <text x={nx + NODE_W - 36} y={y + 17.5} fontSize={7.5} fill="white" textAnchor="middle"
              fontFamily="Manrope, sans-serif" fontWeight={700}
              onClick={() => onNodeClick(node)} style={{ cursor: "pointer", userSelect: "none" }}>
              {st.label}
            </text>

            {/* Navn */}
            <text x={nx + 10} y={y + 37} fontSize={11} fill={nameColor}
              fontFamily="Manrope, sans-serif" fontWeight={700}
              onClick={() => onNodeClick(node)} style={{ cursor: "pointer", userSelect: "none" }}>
              {node.name.length > 20 ? node.name.slice(0, 19) + "…" : node.name}
            </text>

            {/* Timer + budsjett */}
            {(totalH > 0 || totalB > 0) && (
              <>
                <text x={nx + 10} y={y + 53} fontSize={8} fill={statColor}
                  fontFamily="Manrope, sans-serif"
                  onClick={() => onNodeClick(node)} style={{ cursor: "pointer", userSelect: "none" }}>
                  {totalH}t
                </text>
                {totalB > 0 && (
                  <text x={nx + 48} y={y + 53} fontSize={8} fill={statColor}
                    fontFamily="Manrope, sans-serif"
                    onClick={() => onNodeClick(node)} style={{ cursor: "pointer", userSelect: "none" }}>
                    NOK {totalB.toLocaleString("no")}
                  </text>
                )}
              </>
            )}

            {/* Fremdriftslinje */}
            {node.children.length > 0 && (
              <>
                <rect x={nx + 10} y={y + 65} width={barW} height={4} rx={2}
                  fill={isRoot ? "rgba(255,255,255,0.2)" : "rgba(13,148,136,0.12)"} />
                <rect x={nx + 10} y={y + 65} width={barW * donePct} height={4} rx={2}
                  fill={isRoot ? "rgba(255,255,255,0.75)" : "#0d9488"} />
              </>
            )}

            {/* «+» — skjult i PDF via klassen wbs-plus-btn */}
            <circle className="wbs-plus-btn"
              cx={nx + NODE_W - 13} cy={y + NODE_H - 13} r={10}
              fill={isRoot ? "rgba(255,255,255,0.18)" : "rgba(13,148,136,0.1)"}
              stroke={isRoot ? "rgba(255,255,255,0.5)" : "#0d9488"} strokeWidth={1}
              onClick={(e) => { e.stopPropagation(); onAddChild(node.id); }}
              style={{ cursor: "pointer" }}
            />
            <text className="wbs-plus-btn"
              x={nx + NODE_W - 13} y={y + NODE_H - 9}
              fontSize={13} fill={isRoot ? "white" : "#0d9488"}
              textAnchor="middle" fontFamily="Manrope, sans-serif" fontWeight={700}
              onClick={(e) => { e.stopPropagation(); onAddChild(node.id); }}
              style={{ cursor: "pointer", userSelect: "none" }}>
              +
            </text>
          </g>
        );
      })}
    </svg>
  );
}

/* ─── CPM-modal ──────────────────────────────────────────── */
function CPMEksportModal({ antall, onClose }: { antall: number; onClose: () => void }) {
  return (
    <div style={{ position: "fixed", inset: 0, zIndex: 1000, backgroundColor: "rgba(0,0,0,0.45)", backdropFilter: "blur(4px)", display: "flex", alignItems: "center", justifyContent: "center" }}>
      <div style={{ backgroundColor: "#fdfcfb", borderRadius: "1rem", padding: "2rem", maxWidth: "26rem", width: "100%", textAlign: "center", boxShadow: "0 20px 60px rgba(0,0,0,0.18)", border: "1.5px solid rgba(13,148,136,0.15)" }}>
        <div style={{ fontSize: "2.5rem", marginBottom: "0.75rem" }}>✅</div>
        <h3 style={{ fontSize: "1.1rem", fontWeight: 800, color: "#0d9488", marginBottom: "0.5rem" }}>{antall} arbeidspakker klargjort</h3>
        <p style={{ fontSize: "0.8125rem", color: "#64748b", marginBottom: "1.5rem" }}>Løvnodene er klargjort for kritisk linje-beregning i CPM-kalkulatoren.</p>
        <div style={{ display: "flex", gap: "0.75rem" }}>
          <button onClick={onClose} style={{ flex: 1, padding: "0.625rem", border: "1px solid #cbd5e1", borderRadius: "0.625rem", backgroundColor: "white", color: "#64748b", fontFamily: "Manrope, sans-serif", cursor: "pointer" }}>Lukk</button>
          <a href="/cpm" style={{ flex: 1, textDecoration: "none" }}>
            <button style={{ width: "100%", padding: "0.625rem", border: "none", borderRadius: "0.625rem", backgroundColor: "#0d9488", color: "white", fontWeight: 700, fontFamily: "Manrope, sans-serif", cursor: "pointer" }}>Gå til CPM →</button>
          </a>
        </div>
      </div>
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════
   PDF-HJELPER: rendrer HTML til canvas via html2canvas
   — nettleseren håndterer UTF-8 (æ/ø/å) perfekt
   ═══════════════════════════════════════════════════════════ */
async function htmlTilCanvas(html: string, bredde: number): Promise<HTMLCanvasElement> {
  const html2canvas = (await import("html2canvas")).default;
  const container = document.createElement("div");
  container.style.cssText = `
    position:fixed; left:-9999px; top:0; z-index:-1;
    width:${bredde}px; font-family:Manrope,-apple-system,sans-serif;
    background:white;
  `;
  container.innerHTML = html;
  document.body.appendChild(container);
  const canvas = await html2canvas(container, {
    backgroundColor: "white", scale: 2, useCORS: true, logging: false,
  });
  document.body.removeChild(container);
  return canvas;
}

/* ─── Hoved-komponent ────────────────────────────────────── */
export default function WBSVisualisering() {
  const [tre, setTre]                   = useState<WBSNode>(STANDARD_TRE);
  const [valgtNode, setValgtNode]       = useState<WBSNode | null>(null);
  const [visCPMModal, setVisCPMModal]   = useState(false);
  const [prosjektNavn, setProsjektNavn] = useState("Nytt Prosjekt");
  const [eksporterer, setEksporterer]   = useState(false);
  const [user, setUser] = useState<User | null>(null);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, setUser);
    return () => unsub();
  }, []);

  const draftData = useMemo(() => tre, [tre]);

  const handleDraftLoad = useCallback((draft: Partial<WBSNode>) => {
    if (draft.id !== undefined) {
      setTre(assignWbsCodes(draft as WBSNode));
      if ((draft as WBSNode).name) setProsjektNavn((draft as WBSNode).name);
    }
  }, []);

  const draftStatus: DraftStatus = useFirestoreDraft("wbs", user?.uid ?? null, draftData, handleDraftLoad);

  // pdfCaptureRef: wrapper med padding → unngår avkutting av kanter
  const pdfCaptureRef  = useRef<HTMLDivElement>(null);
  const svgContainerRef = useRef<HTMLDivElement>(null);

  /* sessionStorage */
  useEffect(() => {
    const lagret = sessionStorage.getItem("bn-wbs-data");
    if (lagret) {
      try {
        const parsed: WBSNode = JSON.parse(lagret);
        setTre(assignWbsCodes(parsed));
        if (parsed.name) setProsjektNavn(parsed.name);
      } catch { /* ignorer */ }
    }
  }, []);

  useEffect(() => {
    sessionStorage.setItem("bn-wbs-data", JSON.stringify(tre));
  }, [tre]);

  /* Mutasjon-wrapper — reberegner alltid WBS-koder */
  const muterTre = useCallback((fn: (prev: WBSNode) => WBSNode | null) => {
    setTre((prev) => { const r = fn(prev); return r ? assignWbsCodes(r) : prev; });
  }, []);

  const oppdater        = useCallback((id: string, u: Partial<WBSNode>) => muterTre((t) => oppdaterNode(t, id, u)), [muterTre]);
  const fjern           = useCallback((id: string) => { if (id !== "root") muterTre((t) => fjernNode(t, id)); }, [muterTre]);
  const leggTilBarnNode = useCallback((parentId: string) => muterTre((t) => leggTilBarn(t, parentId, lagNode())), [muterTre]);

  /* ─ PDF-EKSPORT (ren html2canvas — ingen jsPDF.text() med norske bokstaver) ─ */
  const eksporterPDF = useCallback(async () => {
    if (!pdfCaptureRef.current || !svgContainerRef.current) return;
    setEksporterer(true);

    try {
      const html2canvas = (await import("html2canvas")).default;
      const { jsPDF }   = await import("jspdf");

      /* ── 1. Skjul «+»-knapper midlertidig (SVG DOM-manipulasjon) ── */
      const plusEls = svgContainerRef.current.querySelectorAll<SVGElement>(".wbs-plus-btn");
      plusEls.forEach((el) => el.setAttribute("visibility", "hidden"));

      /* ── 2. Fang SVG-treet med padding-wrapper ── */
      const treeCanvas = await html2canvas(pdfCaptureRef.current, {
        backgroundColor: "#fdfcfb", scale: 2, useCORS: true, logging: false,
      });

      /* ── 3. Gjenopprett «+»-knapper ── */
      plusEls.forEach((el) => el.removeAttribute("visibility"));

      const treeW       = treeCanvas.width  / 2;
      const treeH       = treeCanvas.height / 2;
      const isLandscape = treeW > treeH * 1.2;
      // A4: portrait=794px, landscape=1123px (ved 96dpi)
      const pdfBreddePx = isLandscape ? 1060 : 754;

      /* ── 4. Bygg side 1 HTML: header + tre-bilde ── */
      const today  = new Date().toLocaleDateString("no-NO", { year: "numeric", month: "long", day: "numeric" });
      const totH   = sumHours(tre);
      const totB   = sumBudget(tre);
      const løvAnt = hentLøvnoder(tre).length;
      const treeImgSrc = treeCanvas.toDataURL("image/png");

      const side1Html = `
        <div style="background:#0d9488;color:white;padding:18px 24px 14px;">
          <div style="font-size:22px;font-weight:800;letter-spacing:-0.02em;margin-bottom:4px;">ByggNexus — WBS-rapport</div>
          <div style="font-size:12px;opacity:0.9;">Prosjekt: ${prosjektNavn} &nbsp;·&nbsp; Generert: ${today}</div>
          <div style="font-size:10px;opacity:0.75;margin-top:3px;">${løvAnt} arbeidspakker &nbsp;·&nbsp; ${totH} timer &nbsp;·&nbsp; NOK ${totB.toLocaleString("no")}</div>
        </div>
        <div style="background:#fdfcfb;padding:20px;">
          <img src="${treeImgSrc}" style="width:100%;display:block;border-radius:8px;" />
        </div>
      `;
      const side1Canvas = await htmlTilCanvas(side1Html, pdfBreddePx);

      /* ── 5. Bygg side 2 HTML: detaljert arbeidspakke-tabell ── */
      const løvnoder = hentAlleNoder(tre).filter((n) => n.children.length === 0);
      const totalH2  = løvnoder.reduce((s, n) => s + n.hours,  0);
      const totalB2  = løvnoder.reduce((s, n) => s + n.budget, 0);

      const raderHtml = løvnoder.map((n, idx) => `
        <tr style="background:${idx % 2 === 0 ? "white" : "#f8fafc"};">
          <td style="padding:7px 10px;border:1px solid #e2e8f0;color:#0d9488;font-weight:700;white-space:nowrap;width:70px;">${n.wbsCode}</td>
          <td style="padding:7px 10px;border:1px solid #e2e8f0;">${n.name}</td>
          <td style="padding:7px 10px;border:1px solid #e2e8f0;width:110px;text-align:center;">
            <span style="background:${STATUS_FARGE[n.status].bg};color:white;padding:2px 8px;border-radius:20px;font-size:10px;font-weight:700;">${STATUS_FARGE[n.status].label}</span>
          </td>
          <td style="padding:7px 10px;border:1px solid #e2e8f0;text-align:right;font-variant-numeric:tabular-nums;width:70px;">${n.hours}</td>
          <td style="padding:7px 10px;border:1px solid #e2e8f0;text-align:right;font-variant-numeric:tabular-nums;width:130px;">${n.budget.toLocaleString("no")}</td>
        </tr>
      `).join("");

      const side2Html = `
        <div style="background:#0d9488;color:white;padding:18px 24px 14px;">
          <div style="font-size:20px;font-weight:800;letter-spacing:-0.02em;margin-bottom:4px;">WBS — Arbeidspakker (detaljert)</div>
          <div style="font-size:11px;opacity:0.9;">Prosjekt: ${prosjektNavn} &nbsp;·&nbsp; ${today}</div>
        </div>
        <div style="padding:16px;">
          <table style="width:100%;border-collapse:collapse;font-size:12px;">
            <thead>
              <tr style="background:#0d9488;color:white;">
                <th style="padding:9px 10px;text-align:left;font-weight:700;width:70px;">WBS-kode</th>
                <th style="padding:9px 10px;text-align:left;font-weight:700;">Arbeidspakke</th>
                <th style="padding:9px 10px;text-align:center;font-weight:700;width:110px;">Status</th>
                <th style="padding:9px 10px;text-align:right;font-weight:700;width:70px;">Timer</th>
                <th style="padding:9px 10px;text-align:right;font-weight:700;width:130px;">Budsjett (NOK)</th>
              </tr>
            </thead>
            <tbody>
              ${raderHtml}
              <tr style="background:#f0fdfa;border-top:2px solid #0d9488;">
                <td style="padding:9px 10px;border:1px solid #e2e8f0;"></td>
                <td style="padding:9px 10px;border:1px solid #e2e8f0;font-weight:800;color:#0d9488;">TOTALT</td>
                <td style="padding:9px 10px;border:1px solid #e2e8f0;"></td>
                <td style="padding:9px 10px;border:1px solid #e2e8f0;text-align:right;font-weight:800;font-variant-numeric:tabular-nums;">${totalH2}</td>
                <td style="padding:9px 10px;border:1px solid #e2e8f0;text-align:right;font-weight:800;font-variant-numeric:tabular-nums;">${totalB2.toLocaleString("no")}</td>
              </tr>
            </tbody>
          </table>
        </div>
      `;
      const side2Canvas = await htmlTilCanvas(side2Html, 754); // alltid portrait for tabell

      /* ── 6. Sett sammen PDF ── */
      const pdf  = new jsPDF({ orientation: isLandscape ? "landscape" : "portrait", unit: "mm", format: "a4" });
      const pW   = pdf.internal.pageSize.getWidth();
      const pH   = pdf.internal.pageSize.getHeight();

      // Side 1: skaler til paginert side
      const s1AR   = side1Canvas.height / side1Canvas.width;
      const s1H    = Math.min(pW * s1AR, pH);
      pdf.addImage(side1Canvas.toDataURL("image/png"), "PNG", 0, 0, pW, s1H);

      // Side 2: alltid A4 portrait
      pdf.addPage("a4", "portrait");
      const pW2  = pdf.internal.pageSize.getWidth();
      const pH2  = pdf.internal.pageSize.getHeight();
      const s2AR = side2Canvas.height / side2Canvas.width;
      const s2H  = Math.min(pW2 * s2AR, pH2);
      pdf.addImage(side2Canvas.toDataURL("image/png"), "PNG", 0, 0, pW2, s2H);

      // Filnavn: ByggNexus_WBS_[Prosjektnavn]_[Dato].pdf
      const dato = new Date().toISOString().split("T")[0];
      pdf.save(`ByggNexus_WBS_${prosjektNavn.replace(/\s+/g, "_")}_${dato}.pdf`);

    } catch (err) {
      console.error("PDF-eksport feilet:", err);
      alert("Kunne ikke generere PDF. Se konsoll for detaljer.");
    } finally {
      setEksporterer(false);
    }
  }, [tre, prosjektNavn]);

  /* CPM-eksport */
  const eksporterCPM = useCallback(() => {
    const løvnoder = hentLøvnoder(tre);
    sessionStorage.setItem("cpm-import-wbs", JSON.stringify(
      løvnoder.map((n) => ({ name: `${n.wbsCode} ${n.name}`, duration: n.hours, resource: "" }))
    ));
    setVisCPMModal(true);
  }, [tre]);

  const nullstill = useCallback(() => {
    if (confirm("Nullstille WBS-treet? All data slettes.")) {
      setTre(STANDARD_TRE);
      setProsjektNavn("Nytt Prosjekt");
      sessionStorage.removeItem("bn-wbs-data");
    }
  }, []);

  /* Sanntids-statistikk */
  const stats = useMemo(() => {
    const løv = hentLøvnoder(tre);
    return {
      timer:    sumHours(tre),
      budsjett: sumBudget(tre),
      pakker:   løv.length,
      fremdrift: løv.length > 0 ? Math.round((løv.filter((n) => n.status === "done").length / løv.length) * 100) : 0,
    };
  }, [tre]);

  return (
    <>
      {valgtNode && (
        <EditModal node={valgtNode}
          onSave={(u) => oppdater(valgtNode.id, u)}
          onClose={() => setValgtNode(null)}
          onAddChild={() => leggTilBarnNode(valgtNode.id)}
          onDelete={() => fjern(valgtNode.id)}
        />
      )}
      {visCPMModal && <CPMEksportModal antall={hentLøvnoder(tre).length} onClose={() => setVisCPMModal(false)} />}

      <div style={{ maxWidth: "100%", padding: "2rem 2rem 4rem" }}>

        {/* ── Topplinje ── */}
        <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", flexWrap: "wrap", gap: "1rem", marginBottom: "1.75rem" }}>
          <div>
            <input value={prosjektNavn}
              onChange={(e) => { setProsjektNavn(e.target.value); oppdater("root", { name: e.target.value }); }}
              style={{ fontSize: "clamp(1.25rem,3vw,1.75rem)", fontWeight: 800, color: "#0d9488", border: "none", background: "transparent", fontFamily: "Manrope, sans-serif", letterSpacing: "-0.02em", padding: 0, outline: "none" }}
            />
            <p style={{ fontSize: "0.8125rem", color: "#64748b", marginTop: "0.25rem" }}>
              Interaktiv WBS · Klikk node for å redigere · «+» for å legge til under-oppgave
            </p>
          </div>
          <div style={{ display: "flex", gap: "0.625rem", flexWrap: "wrap", alignItems: "center" }}>
            {user && draftStatus !== "idle" && (
              <span style={{ fontSize: "0.65rem", color: draftStatus === "saved" ? "#16a34a" : "#94a3b8", display: "flex", alignItems: "center", gap: "0.25rem" }}>
                <span className="material-symbols-outlined" style={{ fontSize: "13px" }}>
                  {draftStatus === "saved" ? "cloud_done" : "cloud_sync"}
                </span>
                {draftStatus === "saving" ? "Lagrer kladd…" : "Kladd lagret"}
              </span>
            )}
            <button onClick={nullstill} style={{ padding: "0.5rem 1rem", borderRadius: "0.625rem", border: "1.5px solid #dc2626", backgroundColor: "white", color: "#dc2626", fontWeight: 600, fontSize: "0.8125rem", fontFamily: "Manrope, sans-serif", cursor: "pointer" }}>Nullstill</button>
            <button onClick={eksporterCPM} style={{ padding: "0.5rem 1rem", borderRadius: "0.625rem", border: "1.5px solid #0d9488", backgroundColor: "white", color: "#0d9488", fontWeight: 600, fontSize: "0.8125rem", fontFamily: "Manrope, sans-serif", cursor: "pointer" }}>Send til CPM</button>
            <button onClick={eksporterPDF} disabled={eksporterer}
              style={{ padding: "0.5rem 1.25rem", borderRadius: "0.625rem", background: eksporterer ? "#94a3b8" : "linear-gradient(135deg,#0d9488,#0f766e)", border: "none", color: "white", fontWeight: 700, fontSize: "0.8125rem", fontFamily: "Manrope, sans-serif", cursor: eksporterer ? "wait" : "pointer", display: "flex", alignItems: "center", gap: "0.375rem" }}>
              <span className="material-symbols-outlined" style={{ fontSize: "15px" }}>picture_as_pdf</span>
              {eksporterer ? "Genererer PDF…" : "Last ned PDF"}
            </button>
          </div>
        </div>

        {/* ── Statistikk-bar ── */}
        <div style={{ display: "flex", gap: "1rem", marginBottom: "1.5rem", flexWrap: "wrap" }}>
          {([
            { label: "Totale timer",  val: `${stats.timer}t`,                            ikon: "schedule"     },
            { label: "Totalbudsjett", val: `NOK ${stats.budsjett.toLocaleString("no")}`, ikon: "payments"     },
            { label: "Arbeidspakker", val: `${stats.pakker} stk`,                        ikon: "account_tree" },
            { label: "Fremdrift",     val: `${stats.fremdrift}%`,                        ikon: "task_alt"     },
          ] as const).map((s) => (
            <div key={s.label} style={{ display: "flex", alignItems: "center", gap: "0.625rem", padding: "0.625rem 1rem", borderRadius: "0.75rem", backgroundColor: "white", border: "1px solid rgba(13,148,136,0.13)", boxShadow: "0 1px 4px rgba(0,0,0,0.05)" }}>
              <span className="material-symbols-outlined" style={{ fontSize: "18px", color: "#0d9488" }}>{s.ikon}</span>
              <div>
                <div style={{ fontSize: "0.6875rem", color: "#64748b", textTransform: "uppercase", letterSpacing: "0.05em", fontWeight: 600 }}>{s.label}</div>
                <div style={{ fontSize: "0.9375rem", fontWeight: 800, color: "#1e293b" }}>{s.val}</div>
              </div>
            </div>
          ))}
        </div>

        {/* ── SVG-tre med pan/zoom ── */}
        <div style={{ border: "1.5px solid rgba(13,148,136,0.13)", borderRadius: "1.25rem", backgroundColor: "#fdfcfb", overflow: "hidden", height: "70vh", position: "relative" }}>
          <TransformWrapper initialScale={0.85} minScale={0.2} maxScale={2.5} centerOnInit>
            {({ zoomIn, zoomOut, resetTransform }) => (
              <>
                <TransformComponent wrapperStyle={{ width: "100%", height: "100%" }} contentStyle={{ padding: "2.5rem" }}>
                  {/*
                    pdfCaptureRef: wrapper med 24px padding — hindrer at kant-bokser kuttes i PDF
                    svgContainerRef: brukes til å finne og skjule «+»-knapper midlertidig
                  */}
                  <div ref={pdfCaptureRef} style={{ display: "inline-block", padding: "24px", backgroundColor: "#fdfcfb", borderRadius: "12px" }}>
                    <div ref={svgContainerRef} style={{ display: "inline-block" }}>
                      <WBSTre root={tre}
                        onNodeClick={(node) => {
                          const fersk = hentAlleNoder(tre).find((n) => n.id === node.id);
                          if (fersk) setValgtNode(fersk);
                        }}
                        onAddChild={leggTilBarnNode}
                      />
                    </div>
                  </div>
                </TransformComponent>

                {/* Zoom-kontroller */}
                <div style={{ position: "absolute", bottom: "1rem", right: "1rem", display: "flex", flexDirection: "column", gap: "0.375rem", zIndex: 10 }}>
                  {([
                    { fn: () => zoomIn(),         ikon: "add",                 title: "Zoom inn"      },
                    { fn: () => zoomOut(),        ikon: "remove",              title: "Zoom ut"       },
                    { fn: () => resetTransform(), ikon: "center_focus_strong", title: "Tilbakestill"  },
                  ] as const).map((ctrl) => (
                    <button key={ctrl.ikon} onClick={ctrl.fn} title={ctrl.title}
                      style={{ width: "2.25rem", height: "2.25rem", borderRadius: "0.625rem", border: "1px solid rgba(13,148,136,0.2)", backgroundColor: "white", boxShadow: "0 2px 8px rgba(0,0,0,0.1)", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center" }}>
                      <span className="material-symbols-outlined" style={{ fontSize: "18px", color: "#0d9488" }}>{ctrl.ikon}</span>
                    </button>
                  ))}
                </div>
              </>
            )}
          </TransformWrapper>
        </div>

        {/* ── Forklaring ── */}
        <div style={{ display: "flex", gap: "1rem", marginTop: "1rem", flexWrap: "wrap", alignItems: "center" }}>
          {Object.entries(STATUS_FARGE).map(([k, v]) => (
            <div key={k} style={{ display: "flex", alignItems: "center", gap: "0.375rem" }}>
              <div style={{ width: "8px", height: "8px", borderRadius: "2px", backgroundColor: v.bg }} />
              <span style={{ fontSize: "0.75rem", color: "#64748b" }}>{v.label}</span>
            </div>
          ))}
          <span style={{ fontSize: "0.75rem", color: "#94a3b8", marginLeft: "0.5rem" }}>
            · Teal = prosjektrot &nbsp;·&nbsp; Lys teal = fasemål &nbsp;·&nbsp; Hvit = arbeidspakke
          </span>
        </div>
      </div>
    </>
  );
}
