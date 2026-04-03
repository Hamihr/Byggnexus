"use client";
import { useState, useEffect, useCallback, useMemo, useRef } from "react";
import { TransformWrapper, TransformComponent } from "react-zoom-pan-pinch";

/* ─── Types ─────────────────────────────────────────────── */
type Status = "todo" | "doing" | "done";

interface WBSNode {
  id: string;
  name: string;
  wbsCode: string; // auto-beregnet
  hours: number;
  budget: number;
  status: Status;
  children: WBSNode[];
}

/* ─── Konstanter ─────────────────────────────────────────── */
const NODE_W = 184;
const NODE_H = 84;
const H_GAP = 32;
const V_GAP = 88;

const STATUS_FARGE: Record<Status, { bg: string; text: string; label: string }> = {
  todo:  { bg: "#94a3b8", text: "white", label: "Ikke startet" },
  doing: { bg: "#f59e0b", text: "white", label: "Pågår" },
  done:  { bg: "#10b981", text: "white", label: "Fullført" },
};

/* ─── Auto WBS-koder ─────────────────────────────────────── */
function assignWbsCodes(node: WBSNode, code = "0"): WBSNode {
  const children = node.children.map((child, i) => {
    let childCode: string;
    if (code === "0") {
      childCode = `${i + 1}.0`;
    } else if (/^\d+\.0$/.test(code)) {
      const base = code.split(".")[0];
      childCode = `${base}.${i + 1}`;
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
    name,
    wbsCode: "?",
    hours: 0,
    budget: 0,
    status: "todo",
    children: [],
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
  const children = root.children.map((c) => fjernNode(c, id)).filter(Boolean) as WBSNode[];
  return { ...root, children };
}
function leggTilBarn(root: WBSNode, parentId: string, barn: WBSNode): WBSNode {
  if (root.id === parentId) return { ...root, children: [...root.children, barn] };
  return { ...root, children: root.children.map((c) => leggTilBarn(c, parentId, barn)) };
}

/* ─── SVG Layout ─────────────────────────────────────────── */
interface LayoutNode {
  node: WBSNode;
  x: number;
  y: number;
  subtreeW: number;
}

function shiftX(items: LayoutNode[], delta: number) {
  for (const item of items) item.x += delta;
}

function computeLayout(node: WBSNode, depth = 0): { item: LayoutNode; all: LayoutNode[] } {
  if (node.children.length === 0) {
    const item: LayoutNode = { node, x: 0, y: depth * (NODE_H + V_GAP), subtreeW: NODE_W };
    return { item, all: [item] };
  }

  const childResults = node.children.map((c) => computeLayout(c, depth + 1));

  // Plasser barn venstre-til-høyre
  let cursor = 0;
  for (const res of childResults) {
    shiftX(res.all, cursor - res.item.x);
    cursor += res.item.subtreeW + H_GAP;
  }
  const totalChildW = cursor - H_GAP;
  const subtreeW = Math.max(NODE_W, totalChildW);

  // Sentrér barn-blokk innenfor subtreeW
  const childOffset = (subtreeW - totalChildW) / 2;
  if (childOffset > 0) {
    for (const res of childResults) shiftX(res.all, childOffset);
  }

  // Sentrér denne noden over barna
  const firstX = childResults[0].item.x;
  const lastX  = childResults[childResults.length - 1].item.x;
  const myX    = (firstX + lastX + NODE_W) / 2 - NODE_W / 2;

  const item: LayoutNode = { node, x: myX, y: depth * (NODE_H + V_GAP), subtreeW };
  const allChildren = childResults.flatMap((r) => r.all);
  return { item, all: [item, ...allChildren] };
}

/* ─── Standard tre ───────────────────────────────────────── */
const STANDARD_TRE: WBSNode = assignWbsCodes({
  id: "root",
  name: "Nytt Prosjekt",
  wbsCode: "0",
  hours: 0, budget: 0, status: "todo",
  children: [
    {
      id: "n1", name: "Rigging", wbsCode: "1.0",
      hours: 0, budget: 0, status: "todo",
      children: [lagNode("Brakkerigg"), lagNode("Stillas")],
    },
    {
      id: "n2", name: "Bygging", wbsCode: "2.0",
      hours: 0, budget: 0, status: "todo",
      children: [lagNode("Grunnarbeider"), lagNode("Råbygg")],
    },
    { id: "n3", name: "Avslutning", wbsCode: "3.0", hours: 0, budget: 0, status: "todo", children: [] },
  ],
});

/* ─── Button-stiler ──────────────────────────────────────── */
const inputStyle: React.CSSProperties = {
  padding: "0.5rem 0.75rem", borderRadius: "0.5rem",
  border: "1px solid rgba(13,148,136,0.22)",
  fontSize: "0.875rem", fontFamily: "Manrope, sans-serif",
  outline: "none", width: "100%", boxSizing: "border-box",
  backgroundColor: "white",
};
const btnPrimary: React.CSSProperties = {
  flex: 1, padding: "0.625rem", borderRadius: "0.625rem",
  border: "none", background: "#0d9488", color: "white",
  fontWeight: 700, fontSize: "0.875rem", fontFamily: "Manrope, sans-serif", cursor: "pointer",
};
const btnOutline: React.CSSProperties = {
  padding: "0.625rem 0.875rem", borderRadius: "0.625rem",
  border: "1.5px solid #0d9488", backgroundColor: "white",
  color: "#0d9488", fontWeight: 600, fontSize: "0.8125rem",
  fontFamily: "Manrope, sans-serif", cursor: "pointer",
};
const btnDanger: React.CSSProperties = {
  padding: "0.625rem 0.875rem", borderRadius: "0.625rem",
  border: "1.5px solid #dc2626", backgroundColor: "white",
  color: "#dc2626", fontWeight: 600, fontSize: "0.8125rem",
  fontFamily: "Manrope, sans-serif", cursor: "pointer",
};
const btnGhost: React.CSSProperties = {
  padding: "0.625rem 0.875rem", borderRadius: "0.625rem",
  border: "1px solid #cbd5e1", backgroundColor: "white",
  color: "#64748b", fontSize: "0.8125rem",
  fontFamily: "Manrope, sans-serif", cursor: "pointer",
};

/* ─── EditModal ──────────────────────────────────────────── */
function EditModal({
  node, onSave, onClose, onAddChild, onDelete,
}: {
  node: WBSNode;
  onSave: (updated: Partial<WBSNode>) => void;
  onClose: () => void;
  onAddChild: () => void;
  onDelete: () => void;
}) {
  const [name, setName]     = useState(node.name);
  const [hours, setHours]   = useState(node.hours);
  const [budget, setBudget] = useState(node.budget);
  const [status, setStatus] = useState<Status>(node.status);

  const isParent = node.children.length > 0;
  const rolledHours  = sumHours(node);
  const rolledBudget = sumBudget(node);

  return (
    <div style={{
      position: "fixed", inset: 0, zIndex: 1000,
      backgroundColor: "rgba(0,0,0,0.45)", backdropFilter: "blur(4px)",
      display: "flex", alignItems: "center", justifyContent: "center", padding: "1rem",
    }}>
      <div style={{
        backgroundColor: "#fdfcfb", borderRadius: "1.25rem",
        padding: "1.75rem", width: "100%", maxWidth: "28rem",
        boxShadow: "0 20px 60px rgba(0,0,0,0.18)",
        border: "1.5px solid rgba(13,148,136,0.15)",
      }}>
        {/* Tittel */}
        <div style={{ display: "flex", alignItems: "center", gap: "0.625rem", marginBottom: "1.25rem" }}>
          <span style={{
            backgroundColor: "rgba(13,148,136,0.1)", color: "#0d9488",
            borderRadius: "0.5rem", padding: "0.2rem 0.625rem",
            fontSize: "0.75rem", fontWeight: 700, fontFamily: "Manrope, sans-serif",
          }}>
            {node.wbsCode}
          </span>
          <h3 style={{ fontSize: "1.05rem", fontWeight: 800, color: "#0d9488", margin: 0 }}>
            {isParent ? "Rediger fase" : "Rediger arbeidspakke"}
          </h3>
        </div>

        {/* Navn */}
        <label style={{ display: "flex", flexDirection: "column", gap: "0.25rem", marginBottom: "0.875rem" }}>
          <span style={{ fontSize: "0.7rem", fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.06em", color: "#64748b" }}>Navn</span>
          <input type="text" value={name} onChange={(e) => setName(e.target.value)} style={inputStyle} autoFocus />
        </label>

        {/* Timer */}
        <label style={{ display: "flex", flexDirection: "column", gap: "0.25rem", marginBottom: "0.875rem" }}>
          <span style={{ fontSize: "0.7rem", fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.06em", color: "#64748b" }}>
            Estimerte timer
            {isParent && <span style={{ color: "#0d9488", fontWeight: 600, marginLeft: "0.375rem" }}>— automatisk sum fra under-oppgaver</span>}
          </span>
          <input
            type="number"
            value={isParent ? rolledHours : hours}
            disabled={isParent}
            onChange={(e) => !isParent && setHours(Math.max(0, Number(e.target.value)))}
            style={{
              ...inputStyle,
              ...(isParent ? { backgroundColor: "#f1f5f9", color: "#64748b", cursor: "not-allowed" } : {}),
            }}
          />
        </label>

        {/* Budsjett */}
        <label style={{ display: "flex", flexDirection: "column", gap: "0.25rem", marginBottom: isParent ? "1.25rem" : "0.875rem" }}>
          <span style={{ fontSize: "0.7rem", fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.06em", color: "#64748b" }}>
            Budsjett (NOK)
            {isParent && <span style={{ color: "#0d9488", fontWeight: 600, marginLeft: "0.375rem" }}>— automatisk sum fra under-oppgaver</span>}
          </span>
          <input
            type="number"
            value={isParent ? rolledBudget : budget}
            disabled={isParent}
            onChange={(e) => !isParent && setBudget(Math.max(0, Number(e.target.value)))}
            style={{
              ...inputStyle,
              ...(isParent ? { backgroundColor: "#f1f5f9", color: "#64748b", cursor: "not-allowed" } : {}),
            }}
          />
        </label>

        {/* Status — bare for løvnoder */}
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

        {/* Handlinger */}
        <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap" }}>
          <button
            onClick={() => {
              onSave({ name, hours: isParent ? node.hours : hours, budget: isParent ? node.budget : budget, status: isParent ? node.status : status });
              onClose();
            }}
            style={btnPrimary}
          >
            Lagre
          </button>
          <button onClick={() => { onAddChild(); onClose(); }} style={btnOutline}>
            + Under-oppgave
          </button>
          {node.id !== "root" && (
            <button onClick={() => { onDelete(); onClose(); }} style={btnDanger}>
              Slett
            </button>
          )}
          <button onClick={onClose} style={btnGhost}>Avbryt</button>
        </div>
      </div>
    </div>
  );
}

/* ─── SVG-tre ────────────────────────────────────────────── */
function WBSTre({
  root,
  onNodeClick,
  onAddChild,
}: {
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

  // Bygg kanter med rett-vinklet elbow-connector
  const edges: { x1: number; y1: number; x2: number; y2: number }[] = [];
  function buildEdges(node: WBSNode) {
    const parentLn = nodeMap.get(node.id);
    if (!parentLn) return;
    for (const child of node.children) {
      const childLn = nodeMap.get(child.id);
      if (!childLn) continue;
      edges.push({
        x1: parentLn.x - minX + NODE_W / 2,
        y1: parentLn.y + NODE_H,
        x2: childLn.x - minX + NODE_W / 2,
        y2: childLn.y,
      });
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

      {/* Kanter — tegnes FØR noder slik at linjer er bak boksene */}
      {edges.map((e, i) => {
        const segY = e.y1 + Math.round(V_GAP * 0.42);
        return (
          <path key={i}
            d={`M ${e.x1} ${e.y1} L ${e.x1} ${segY} L ${e.x2} ${segY} L ${e.x2} ${e.y2}`}
            fill="none"
            stroke="rgba(13,148,136,0.38)"
            strokeWidth={1.5}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        );
      })}

      {/* Noder */}
      {allNodes.map(({ node, x, y }) => {
        const nx = x - minX;
        const totalH = sumHours(node);
        const totalB = sumBudget(node);
        const st = STATUS_FARGE[node.status];
        const isRoot   = node.id === root.id;
        const isLevel1 = /^\d+\.0$/.test(node.wbsCode) && !isRoot;

        // Farger
        const nodeFill   = isRoot ? "#0d9488" : isLevel1 ? "#f0fdfa" : "white";
        const nodeBorder = isRoot ? "#0b7a71" : isLevel1 ? "#5eead4" : "rgba(71,85,105,0.18)";
        const strokeW    = isRoot ? 0 : isLevel1 ? 1.5 : 1;
        const nameColor  = isRoot ? "white" : "#1e293b";
        const codeColor  = isRoot ? "rgba(255,255,255,0.72)" : "#0d9488";
        const statColor  = isRoot ? "rgba(255,255,255,0.72)" : "#64748b";
        const plusFill   = isRoot ? "rgba(255,255,255,0.18)" : "rgba(13,148,136,0.1)";
        const plusStroke = isRoot ? "rgba(255,255,255,0.55)" : "#0d9488";
        const plusText   = isRoot ? "white" : "#0d9488";

        // Fremdrift (for foreldre-noder)
        const løvUnder = node.children.length > 0 ? hentLøvnoder(node) : [];
        const donePct  = løvUnder.length > 0
          ? løvUnder.filter((n) => n.status === "done").length / løvUnder.length
          : 0;
        const barW = NODE_W - 22;

        return (
          <g key={node.id}>
            {/* Node-bakgrunn */}
            <rect
              x={nx} y={y} width={NODE_W} height={NODE_H}
              rx={10} ry={10}
              fill={nodeFill} stroke={nodeBorder} strokeWidth={strokeW}
              filter="url(#wbs-shadow)"
              onClick={() => onNodeClick(node)}
              style={{ cursor: "pointer" }}
            />

            {/* WBS-kode */}
            <text x={nx + 10} y={y + 19}
              fontSize={8.5} fill={codeColor}
              fontFamily="Manrope, sans-serif" fontWeight={700}
              onClick={() => onNodeClick(node)} style={{ cursor: "pointer", userSelect: "none" }}>
              {node.wbsCode}
            </text>

            {/* Status-badge */}
            <rect x={nx + NODE_W - 64} y={y + 7} width={56} height={15} rx={7.5} fill={st.bg}
              onClick={() => onNodeClick(node)} style={{ cursor: "pointer" }} />
            <text x={nx + NODE_W - 36} y={y + 17.5}
              fontSize={7.5} fill="white" textAnchor="middle"
              fontFamily="Manrope, sans-serif" fontWeight={700}
              onClick={() => onNodeClick(node)} style={{ cursor: "pointer", userSelect: "none" }}>
              {st.label}
            </text>

            {/* Navn */}
            <text x={nx + 10} y={y + 37}
              fontSize={11} fill={nameColor}
              fontFamily="Manrope, sans-serif" fontWeight={700}
              onClick={() => onNodeClick(node)} style={{ cursor: "pointer", userSelect: "none" }}>
              {node.name.length > 20 ? node.name.slice(0, 19) + "…" : node.name}
            </text>

            {/* Timer + budsjett */}
            {(totalH > 0 || totalB > 0) && (
              <>
                <text x={nx + 10} y={y + 53}
                  fontSize={8} fill={statColor}
                  fontFamily="Manrope, sans-serif"
                  onClick={() => onNodeClick(node)} style={{ cursor: "pointer", userSelect: "none" }}>
                  ⏱ {totalH}t
                </text>
                {totalB > 0 && (
                  <text x={nx + 62} y={y + 53}
                    fontSize={8} fill={statColor}
                    fontFamily="Manrope, sans-serif"
                    onClick={() => onNodeClick(node)} style={{ cursor: "pointer", userSelect: "none" }}>
                    NOK {totalB.toLocaleString("no")}
                  </text>
                )}
              </>
            )}

            {/* Fremdriftslinje (kun foreldre-noder) */}
            {node.children.length > 0 && (
              <>
                <rect x={nx + 10} y={y + 65} width={barW} height={4} rx={2}
                  fill={isRoot ? "rgba(255,255,255,0.2)" : "rgba(13,148,136,0.12)"} />
                <rect x={nx + 10} y={y + 65} width={barW * donePct} height={4} rx={2}
                  fill={isRoot ? "rgba(255,255,255,0.75)" : "#0d9488"} />
              </>
            )}

            {/* «+» Legg til under-oppgave */}
            <circle
              cx={nx + NODE_W - 13} cy={y + NODE_H - 13} r={10}
              fill={plusFill} stroke={plusStroke} strokeWidth={1}
              onClick={(e) => { e.stopPropagation(); onAddChild(node.id); }}
              style={{ cursor: "pointer" }}
            />
            <text
              x={nx + NODE_W - 13} y={y + NODE_H - 9}
              fontSize={13} fill={plusText}
              textAnchor="middle" dominantBaseline="auto"
              fontFamily="Manrope, sans-serif" fontWeight={700}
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

/* ─── CPM-eksport bekreftelse ─────────────────────────────── */
function CPMEksportModal({ antall, onClose }: { antall: number; onClose: () => void }) {
  return (
    <div style={{
      position: "fixed", inset: 0, zIndex: 1000,
      backgroundColor: "rgba(0,0,0,0.45)", backdropFilter: "blur(4px)",
      display: "flex", alignItems: "center", justifyContent: "center",
    }}>
      <div style={{
        backgroundColor: "#fdfcfb", borderRadius: "1rem", padding: "2rem",
        maxWidth: "26rem", width: "100%", textAlign: "center",
        boxShadow: "0 20px 60px rgba(0,0,0,0.18)",
        border: "1.5px solid rgba(13,148,136,0.15)",
      }}>
        <div style={{ fontSize: "2.5rem", marginBottom: "0.75rem" }}>✅</div>
        <h3 style={{ fontSize: "1.1rem", fontWeight: 800, color: "#0d9488", marginBottom: "0.5rem" }}>
          {antall} arbeidspakker klargjort
        </h3>
        <p style={{ fontSize: "0.8125rem", color: "#64748b", marginBottom: "1.5rem" }}>
          Løvnodene er klargjort for kritisk linje-beregning i CPM-kalkulatoren.
        </p>
        <div style={{ display: "flex", gap: "0.75rem" }}>
          <button onClick={onClose} style={{ flex: 1, padding: "0.625rem", border: "1px solid #cbd5e1", borderRadius: "0.625rem", backgroundColor: "white", color: "#64748b", fontFamily: "Manrope, sans-serif", cursor: "pointer" }}>
            Lukk
          </button>
          <a href="/cpm" style={{ flex: 1, textDecoration: "none" }}>
            <button style={{ width: "100%", padding: "0.625rem", border: "none", borderRadius: "0.625rem", backgroundColor: "#0d9488", color: "white", fontWeight: 700, fontFamily: "Manrope, sans-serif", cursor: "pointer" }}>
              Gå til CPM →
            </button>
          </a>
        </div>
      </div>
    </div>
  );
}

/* ─── Hoved-komponent ────────────────────────────────────── */
export default function WBSVisualisering() {
  const [tre, setTre]               = useState<WBSNode>(STANDARD_TRE);
  const [valgtNode, setValgtNode]   = useState<WBSNode | null>(null);
  const [visCPMModal, setVisCPMModal] = useState(false);
  const [prosjektNavn, setProsjektNavn] = useState("Nytt Prosjekt");
  const [eksporterer, setEksporterer]   = useState(false);
  const svgContainerRef = useRef<HTMLDivElement>(null);

  /* localStorage: last inn */
  useEffect(() => {
    const lagret = localStorage.getItem("bn-wbs-data");
    if (lagret) {
      try {
        const parsed: WBSNode = JSON.parse(lagret);
        setTre(assignWbsCodes(parsed));
        if (parsed.name) setProsjektNavn(parsed.name);
      } catch { /* ignorer */ }
    }
  }, []);

  /* localStorage: lagre ved endring */
  useEffect(() => {
    localStorage.setItem("bn-wbs-data", JSON.stringify(tre));
  }, [tre]);

  /* Mutasjon-wrapper — oppdaterer alltid WBS-koder etter endring */
  const muterTre = useCallback((fn: (prev: WBSNode) => WBSNode | null) => {
    setTre((prev) => {
      const res = fn(prev);
      return res ? assignWbsCodes(res) : prev;
    });
  }, []);

  const oppdater = useCallback((id: string, update: Partial<WBSNode>) => {
    muterTre((t) => oppdaterNode(t, id, update));
  }, [muterTre]);

  const fjern = useCallback((id: string) => {
    if (id === "root") return;
    muterTre((t) => fjernNode(t, id));
  }, [muterTre]);

  const leggTilBarnNode = useCallback((parentId: string) => {
    muterTre((t) => leggTilBarn(t, parentId, lagNode()));
  }, [muterTre]);

  /* PDF-eksport */
  const eksporterPDF = useCallback(async () => {
    if (!svgContainerRef.current) return;
    setEksporterer(true);
    try {
      const html2canvas = (await import("html2canvas")).default;
      const { jsPDF }   = await import("jspdf");
      const autoTable   = (await import("jspdf-autotable")).default;

      const canvas = await html2canvas(svgContainerRef.current, {
        backgroundColor: "#fdfcfb",
        scale: 2,
        useCORS: true,
        logging: false,
      });

      const treeW = canvas.width  / 2;
      const treeH = canvas.height / 2;
      const isLandscape = treeW > treeH * 1.25;

      const pdf = new jsPDF({
        orientation: isLandscape ? "landscape" : "portrait",
        unit: "mm",
        format: "a4",
      });

      const pageW = pdf.internal.pageSize.getWidth();
      const pageH = pdf.internal.pageSize.getHeight();
      const headerH = 30;
      const today = new Date().toLocaleDateString("no-NO", { year: "numeric", month: "long", day: "numeric" });

      /* — Side 1: Tre — */
      // Header-stripe
      pdf.setFillColor(13, 148, 136);
      pdf.rect(0, 0, pageW, headerH, "F");

      pdf.setFontSize(15);
      pdf.setTextColor(255, 255, 255);
      pdf.setFont("helvetica", "bold");
      pdf.text("ByggNexus — WBS-rapport", 14, 13);

      pdf.setFontSize(9);
      pdf.setFont("helvetica", "normal");
      pdf.text(`Prosjekt: ${prosjektNavn}`, 14, 21);
      pdf.text(`Generert: ${today}`, pageW - 14, 21, { align: "right" });

      const totH   = sumHours(tre);
      const totB   = sumBudget(tre);
      const løvAnt = hentLøvnoder(tre).length;
      pdf.setFontSize(7.5);
      pdf.text(`${løvAnt} arbeidspakker  ·  ${totH} timer  ·  NOK ${totB.toLocaleString("no")}`, 14, 27);

      // Tre-bilde
      const imgData = canvas.toDataURL("image/png");
      const availW  = pageW - 16;
      const availH  = pageH - headerH - 8;
      const scale   = Math.min(availW / treeW, availH / treeH);
      const imgW    = treeW * scale;
      const imgH    = treeH * scale;
      const imgX    = (pageW - imgW) / 2;
      pdf.addImage(imgData, "PNG", imgX, headerH + 4, imgW, imgH);

      /* — Side 2: Arbeidspakke-tabell — */
      const løvnoder = hentAlleNoder(tre).filter((n) => n.children.length === 0);
      if (løvnoder.length > 0) {
        pdf.addPage();

        pdf.setFillColor(13, 148, 136);
        pdf.rect(0, 0, pageW, headerH, "F");
        pdf.setFontSize(14);
        pdf.setTextColor(255, 255, 255);
        pdf.setFont("helvetica", "bold");
        pdf.text("WBS — Arbeidspakker (detaljert)", 14, 13);
        pdf.setFontSize(9);
        pdf.setFont("helvetica", "normal");
        pdf.text(`${prosjektNavn}  ·  ${today}`, 14, 21);

        const rader = løvnoder.map((n) => [
          n.wbsCode,
          n.name,
          STATUS_FARGE[n.status].label,
          `${n.hours}`,
          `${n.budget.toLocaleString("no")}`,
        ]);

        const totalH2 = løvnoder.reduce((s, n) => s + n.hours,  0);
        const totalB2 = løvnoder.reduce((s, n) => s + n.budget, 0);
        rader.push(["", "TOTALT", "", `${totalH2}`, `${totalB2.toLocaleString("no")}`]);

        autoTable(pdf, {
          startY: headerH + 8,
          head: [["WBS-kode", "Arbeidspakke", "Status", "Timer", "Budsjett (NOK)"]],
          body: rader,
          theme: "grid",
          headStyles: {
            fillColor: [13, 148, 136],
            textColor: 255,
            fontStyle: "bold",
            fontSize: 8.5,
          },
          bodyStyles: { fontSize: 8 },
          columnStyles: {
            0: { cellWidth: 22 },
            1: { cellWidth: "auto" },
            2: { cellWidth: 30 },
            3: { cellWidth: 18, halign: "right" },
            4: { cellWidth: 36, halign: "right" },
          },
          didParseCell: (data) => {
            // Fet skrift for totallinje
            if (data.row.index === rader.length - 1) {
              data.cell.styles.fontStyle = "bold";
            }
          },
          margin: { left: 10, right: 10 },
        });
      }

      pdf.save(`WBS_${prosjektNavn.replace(/\s+/g, "_")}_${new Date().toISOString().split("T")[0]}.pdf`);
    } catch (err) {
      console.error("PDF-eksport feilet:", err);
      alert("Kunne ikke generere PDF. Sjekk konsollen for detaljer.");
    } finally {
      setEksporterer(false);
    }
  }, [tre, prosjektNavn]);

  /* CPM-eksport */
  const eksporterCPM = useCallback(() => {
    const løvnoder = hentLøvnoder(tre);
    localStorage.setItem("cpm-import-wbs", JSON.stringify(
      løvnoder.map((n) => ({ name: `${n.wbsCode} ${n.name}`, duration: n.hours, resource: "" }))
    ));
    setVisCPMModal(true);
  }, [tre]);

  /* Nullstill */
  const nullstill = useCallback(() => {
    if (confirm("Nullstille WBS-treet? All data slettes.")) {
      setTre(STANDARD_TRE);
      setProsjektNavn("Nytt Prosjekt");
      localStorage.removeItem("bn-wbs-data");
    }
  }, []);

  /* Oppsummering (useMemo for sanntids-kalkulering) */
  const stats = useMemo(() => {
    const løv = hentLøvnoder(tre);
    return {
      timer:        sumHours(tre),
      budsjett:     sumBudget(tre),
      pakker:       løv.length,
      fullfort:     løv.filter((n) => n.status === "done").length,
      fremdrift:    løv.length > 0
        ? Math.round((løv.filter((n) => n.status === "done").length / løv.length) * 100)
        : 0,
    };
  }, [tre]);

  return (
    <>
      {valgtNode && (
        <EditModal
          node={valgtNode}
          onSave={(u) => oppdater(valgtNode.id, u)}
          onClose={() => setValgtNode(null)}
          onAddChild={() => leggTilBarnNode(valgtNode.id)}
          onDelete={() => fjern(valgtNode.id)}
        />
      )}
      {visCPMModal && (
        <CPMEksportModal antall={hentLøvnoder(tre).length} onClose={() => setVisCPMModal(false)} />
      )}

      <div style={{ maxWidth: "100%", padding: "2rem 2rem 4rem" }}>
        {/* ── Topplinje ── */}
        <div style={{
          display: "flex", alignItems: "flex-start",
          justifyContent: "space-between", flexWrap: "wrap",
          gap: "1rem", marginBottom: "1.75rem",
        }}>
          <div>
            <input
              value={prosjektNavn}
              onChange={(e) => {
                setProsjektNavn(e.target.value);
                oppdater("root", { name: e.target.value });
              }}
              style={{
                fontSize: "clamp(1.25rem, 3vw, 1.75rem)", fontWeight: 800,
                color: "#0d9488", border: "none", background: "transparent",
                fontFamily: "Manrope, sans-serif", letterSpacing: "-0.02em",
                padding: 0, outline: "none",
              }}
            />
            <p style={{ fontSize: "0.8125rem", color: "#64748b", marginTop: "0.25rem" }}>
              Interaktiv WBS · Klikk node for redigering · «+» for å legge til under-oppgave
            </p>
          </div>

          <div style={{ display: "flex", gap: "0.625rem", flexWrap: "wrap" }}>
            <button onClick={nullstill} style={{ padding: "0.5rem 1rem", borderRadius: "0.625rem", border: "1.5px solid #dc2626", backgroundColor: "white", color: "#dc2626", fontWeight: 600, fontSize: "0.8125rem", fontFamily: "Manrope, sans-serif", cursor: "pointer" }}>
              Nullstill
            </button>
            <button onClick={eksporterCPM} style={{ padding: "0.5rem 1rem", borderRadius: "0.625rem", border: "1.5px solid #0d9488", backgroundColor: "white", color: "#0d9488", fontWeight: 600, fontSize: "0.8125rem", fontFamily: "Manrope, sans-serif", cursor: "pointer" }}>
              Send til CPM
            </button>
            <button
              onClick={eksporterPDF}
              disabled={eksporterer}
              style={{
                padding: "0.5rem 1.25rem", borderRadius: "0.625rem",
                background: eksporterer ? "#94a3b8" : "linear-gradient(135deg, #0d9488, #0f766e)",
                border: "none", color: "white", fontWeight: 700,
                fontSize: "0.8125rem", fontFamily: "Manrope, sans-serif",
                cursor: eksporterer ? "wait" : "pointer",
                display: "flex", alignItems: "center", gap: "0.375rem",
              }}
            >
              <span className="material-symbols-outlined" style={{ fontSize: "15px" }}>picture_as_pdf</span>
              {eksporterer ? "Genererer PDF…" : "Last ned PDF"}
            </button>
          </div>
        </div>

        {/* ── Statistikk-bar (sanntid) ── */}
        <div style={{ display: "flex", gap: "1rem", marginBottom: "1.5rem", flexWrap: "wrap" }}>
          {[
            { label: "Totale timer",   val: `${stats.timer}t`,                             ikon: "schedule"      },
            { label: "Totalbudsjett",  val: `NOK ${stats.budsjett.toLocaleString("no")}`,  ikon: "payments"      },
            { label: "Arbeidspakker",  val: `${stats.pakker} stk`,                         ikon: "account_tree"  },
            { label: "Fremdrift",      val: `${stats.fremdrift}%`,                         ikon: "task_alt"      },
          ].map((s) => (
            <div key={s.label} style={{
              display: "flex", alignItems: "center", gap: "0.625rem",
              padding: "0.625rem 1rem", borderRadius: "0.75rem",
              backgroundColor: "white", border: "1px solid rgba(13,148,136,0.13)",
              boxShadow: "0 1px 4px rgba(0,0,0,0.05)",
            }}>
              <span className="material-symbols-outlined" style={{ fontSize: "18px", color: "#0d9488" }}>{s.ikon}</span>
              <div>
                <div style={{ fontSize: "0.6875rem", color: "#64748b", textTransform: "uppercase", letterSpacing: "0.05em", fontWeight: 600 }}>{s.label}</div>
                <div style={{ fontSize: "0.9375rem", fontWeight: 800, color: "#1e293b" }}>{s.val}</div>
              </div>
            </div>
          ))}
        </div>

        {/* ── SVG-tre med pan/zoom ── */}
        <div style={{
          border: "1.5px solid rgba(13,148,136,0.13)",
          borderRadius: "1.25rem",
          backgroundColor: "#fdfcfb",
          overflow: "hidden",
          height: "70vh",
          position: "relative",
        }}>
          <TransformWrapper
            initialScale={0.85}
            minScale={0.2}
            maxScale={2.5}
            centerOnInit
          >
            {({ zoomIn, zoomOut, resetTransform }) => (
              <>
                <TransformComponent
                  wrapperStyle={{ width: "100%", height: "100%" }}
                  contentStyle={{ padding: "2.5rem" }}
                >
                  <div ref={svgContainerRef} style={{ display: "inline-block" }}>
                    <WBSTre
                      root={tre}
                      onNodeClick={(node) => {
                        // Hent fersk node fra treet (reflekterer siste roll-up)
                        const fersk = hentAlleNoder(tre).find((n) => n.id === node.id);
                        if (fersk) setValgtNode(fersk);
                      }}
                      onAddChild={leggTilBarnNode}
                    />
                  </div>
                </TransformComponent>

                {/* Zoom-kontroller */}
                <div style={{
                  position: "absolute", bottom: "1rem", right: "1rem",
                  display: "flex", flexDirection: "column", gap: "0.375rem", zIndex: 10,
                }}>
                  {[
                    { fn: () => zoomIn(),        ikon: "add",                  title: "Zoom inn"       },
                    { fn: () => zoomOut(),       ikon: "remove",               title: "Zoom ut"        },
                    { fn: () => resetTransform(), ikon: "center_focus_strong",  title: "Tilbakestill"  },
                  ].map((ctrl) => (
                    <button key={ctrl.ikon} onClick={ctrl.fn} title={ctrl.title} style={{
                      width: "2.25rem", height: "2.25rem", borderRadius: "0.625rem",
                      border: "1px solid rgba(13,148,136,0.2)", backgroundColor: "white",
                      boxShadow: "0 2px 8px rgba(0,0,0,0.1)", cursor: "pointer",
                      display: "flex", alignItems: "center", justifyContent: "center",
                    }}>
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
            · Teal boks = prosjektrot  ·  Grønn boks = fasemål  ·  Hvit boks = arbeidspakke
          </span>
        </div>
      </div>
    </>
  );
}
