"use client";
import { useState, useEffect, useCallback, useRef } from "react";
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

/* ─── Helpers ────────────────────────────────────────────── */
function lagNode(name = "Ny arbeidspakke", wbsCode = "1.0"): WBSNode {
  return { id: Math.random().toString(36).slice(2), name, wbsCode, hours: 0, budget: 0, status: "todo", children: [] };
}

const STANDARD_TRE: WBSNode = {
  id: "root",
  name: "Nytt Prosjekt",
  wbsCode: "0",
  hours: 0, budget: 0, status: "todo",
  children: [
    {
      id: "n1", name: "1.0 Rigging", wbsCode: "1.0", hours: 0, budget: 0, status: "todo",
      children: [
        lagNode("1.1 Brakkerigg", "1.1"),
        lagNode("1.2 Stillas", "1.2"),
      ],
    },
    {
      id: "n2", name: "2.0 Bygging", wbsCode: "2.0", hours: 0, budget: 0, status: "todo",
      children: [
        lagNode("2.1 Grunnarbeider", "2.1"),
        lagNode("2.2 Råbygg", "2.2"),
      ],
    },
    { id: "n3", name: "3.0 Avslutning", wbsCode: "3.0", hours: 0, budget: 0, status: "todo", children: [] },
  ],
};

const STATUS_FARGE: Record<Status, { bg: string; text: string; label: string }> = {
  todo: { bg: "#94a3b8", text: "white", label: "Ikke startet" },
  doing: { bg: "#f59e0b", text: "white", label: "Pågår" },
  done: { bg: "#005147", text: "white", label: "Fullført" },
};

/* ─── Roll-up ────────────────────────────────────────────── */
function sumHours(node: WBSNode): number {
  if (node.children.length === 0) return node.hours;
  return node.children.reduce((s, c) => s + sumHours(c), 0);
}
function sumBudget(node: WBSNode): number {
  if (node.children.length === 0) return node.budget;
  return node.children.reduce((s, c) => s + sumBudget(c), 0);
}

/* ─── Løvnoder ───────────────────────────────────────────── */
function hentLøvnoder(node: WBSNode): WBSNode[] {
  if (node.children.length === 0) return [node];
  return node.children.flatMap(hentLøvnoder);
}

/* ─── SVG Layout ─────────────────────────────────────────── */
const NODE_W = 160;
const NODE_H = 70;
const H_GAP = 24;
const V_GAP = 70;

interface LayoutNode {
  node: WBSNode;
  x: number;
  y: number;
  subtreeW: number;
}

function computeLayout(node: WBSNode, depth = 0): LayoutNode & { all: LayoutNode[] } {
  if (node.children.length === 0) {
    const item: LayoutNode = { node, x: 0, y: depth * (NODE_H + V_GAP), subtreeW: NODE_W };
    return { ...item, all: [item] };
  }
  const childLayouts = node.children.map((c) => computeLayout(c, depth + 1));
  const totalChildW = childLayouts.reduce((s, c) => s + c.subtreeW, 0) + H_GAP * (childLayouts.length - 1);
  const subtreeW = Math.max(NODE_W, totalChildW);

  // Position children
  let cx = (subtreeW - totalChildW) / 2;
  for (const cl of childLayouts) {
    const shift = cx - cl.x + cl.subtreeW / 2 - cl.subtreeW / 2;
    shiftX(cl.all, shift + cx - cl.x + (cl.subtreeW - NODE_W) / 2);
    cx += cl.subtreeW + H_GAP;
  }

  // Re-center children properly
  let offset = 0;
  for (let i = 0; i < childLayouts.length; i++) {
    const cl = childLayouts[i];
    const targetX = offset + (cl.subtreeW - NODE_W) / 2;
    const delta = targetX - (cl.all[0].x);
    shiftX(cl.all, delta);
    offset += cl.subtreeW + H_GAP;
  }

  const allChildren = childLayouts.flatMap((cl) => cl.all);
  const childXs = childLayouts.map((cl) => cl.all[0].x);
  const myX = (childXs[0] + childXs[childXs.length - 1] + NODE_W) / 2 - NODE_W / 2;

  const item: LayoutNode = { node, x: myX, y: depth * (NODE_H + V_GAP), subtreeW };
  return { ...item, all: [item, ...allChildren] };
}

function shiftX(items: LayoutNode[], delta: number) {
  for (const item of items) item.x += delta;
}

/* ─── Edit Modal ─────────────────────────────────────────── */
function EditModal({
  node, onSave, onClose, onAddChild, onDelete,
}: {
  node: WBSNode;
  onSave: (updated: Partial<WBSNode>) => void;
  onClose: () => void;
  onAddChild: () => void;
  onDelete: () => void;
}) {
  const [name, setName] = useState(node.name);
  const [wbsCode, setWbsCode] = useState(node.wbsCode);
  const [hours, setHours] = useState(node.hours);
  const [budget, setBudget] = useState(node.budget);
  const [status, setStatus] = useState<Status>(node.status);

  return (
    <div style={{
      position: "fixed", inset: 0, zIndex: 1000,
      backgroundColor: "rgba(0,0,0,0.4)", backdropFilter: "blur(3px)",
      display: "flex", alignItems: "center", justifyContent: "center", padding: "1rem",
    }}>
      <div style={{
        backgroundColor: "#fdfcfb", borderRadius: "1.25rem",
        padding: "1.75rem", width: "100%", maxWidth: "28rem",
        boxShadow: "0 20px 56px rgba(0,0,0,0.15)",
        border: "1.5px solid rgba(0,81,71,0.12)",
      }}>
        <h3 style={{ fontSize: "1.1rem", fontWeight: 800, color: "#005147", marginBottom: "1.25rem" }}>
          Rediger arbeidspakke
        </h3>

        {([
          ["WBS-kode", "text", wbsCode, setWbsCode],
          ["Navn", "text", name, setName],
          ["Estimerte timer", "number", hours, (v: string) => setHours(Number(v))],
          ["Budsjett (kr)", "number", budget, (v: string) => setBudget(Number(v))],
        ] as [string, string, string | number, (v: string) => void][]).map(([lbl, type, val, setter]) => (
          <label key={lbl} style={{ display: "flex", flexDirection: "column", gap: "0.25rem", marginBottom: "0.875rem" }}>
            <span style={{ fontSize: "0.7rem", fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.06em", color: "#64748b" }}>{lbl}</span>
            <input type={type} value={val}
              onChange={(e) => setter(e.target.value)}
              style={{
                padding: "0.5rem 0.75rem", borderRadius: "0.5rem",
                border: "1px solid rgba(0,81,71,0.2)",
                fontSize: "0.875rem", fontFamily: "Manrope, sans-serif",
              }} />
          </label>
        ))}

        <label style={{ display: "flex", flexDirection: "column", gap: "0.25rem", marginBottom: "1.25rem" }}>
          <span style={{ fontSize: "0.7rem", fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.06em", color: "#64748b" }}>Status</span>
          <select value={status} onChange={(e) => setStatus(e.target.value as Status)}
            style={{
              padding: "0.5rem 0.75rem", borderRadius: "0.5rem",
              border: "1px solid rgba(0,81,71,0.2)",
              fontSize: "0.875rem", fontFamily: "Manrope, sans-serif",
            }}>
            <option value="todo">Ikke startet</option>
            <option value="doing">Pågår</option>
            <option value="done">Fullført</option>
          </select>
        </label>

        <div style={{ display: "flex", gap: "0.625rem", flexWrap: "wrap" }}>
          <button onClick={() => { onSave({ name, wbsCode, hours, budget, status }); onClose(); }}
            style={{ flex: 1, padding: "0.625rem", borderRadius: "0.625rem", border: "none", background: "#005147", color: "white", fontWeight: 700, fontSize: "0.875rem", fontFamily: "Manrope, sans-serif", cursor: "pointer" }}>
            Lagre
          </button>
          <button onClick={() => { onAddChild(); onClose(); }}
            style={{ padding: "0.625rem 0.875rem", borderRadius: "0.625rem", border: "1.5px solid #005147", backgroundColor: "white", color: "#005147", fontWeight: 600, fontSize: "0.8125rem", fontFamily: "Manrope, sans-serif", cursor: "pointer" }}>
            + Barn
          </button>
          <button onClick={() => { onDelete(); onClose(); }}
            style={{ padding: "0.625rem 0.875rem", borderRadius: "0.625rem", border: "1.5px solid #723521", backgroundColor: "white", color: "#723521", fontWeight: 600, fontSize: "0.8125rem", fontFamily: "Manrope, sans-serif", cursor: "pointer" }}>
            Slett
          </button>
          <button onClick={onClose}
            style={{ padding: "0.625rem 0.875rem", borderRadius: "0.625rem", border: "1px solid #cbd5e1", backgroundColor: "white", color: "#64748b", fontSize: "0.8125rem", fontFamily: "Manrope, sans-serif", cursor: "pointer" }}>
            Avbryt
          </button>
        </div>
      </div>
    </div>
  );
}

/* ─── Tre-oppdatering helpers ─────────────────────────────── */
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

/* ─── SVG-tre komponent ──────────────────────────────────── */
function WBSTre({
  root,
  onNodeClick,
}: {
  root: WBSNode;
  onNodeClick: (node: WBSNode) => void;
}) {
  const layout = computeLayout(root);
  const allNodes = layout.all;

  const minX = Math.min(...allNodes.map((n) => n.x)) - 20;
  const maxX = Math.max(...allNodes.map((n) => n.x + NODE_W)) + 20;
  const maxY = Math.max(...allNodes.map((n) => n.y + NODE_H)) + 30;
  const svgW = maxX - minX;
  const svgH = maxY;

  const nodeMap = new Map<string, LayoutNode>();
  for (const ln of allNodes) nodeMap.set(ln.node.id, ln);

  // Build edges
  const edges: { x1: number; y1: number; x2: number; y2: number }[] = [];
  function buildEdges(node: WBSNode) {
    const parent = nodeMap.get(node.id);
    if (!parent) return;
    for (const child of node.children) {
      const childLn = nodeMap.get(child.id);
      if (!childLn) continue;
      const px = parent.x - minX + NODE_W / 2;
      const py = parent.y + NODE_H;
      const cx = childLn.x - minX + NODE_W / 2;
      const cy = childLn.y;
      const midY = (py + cy) / 2;
      edges.push({ x1: px, y1: py, x2: cx, y2: cy });
      buildEdges(child);
    }
  }
  buildEdges(root);

  return (
    <svg width={svgW} height={svgH} style={{ display: "block" }}>
      {/* Edges */}
      {edges.map((e, i) => {
        const midY = (e.y1 + e.y2) / 2;
        return (
          <path key={i}
            d={`M ${e.x1} ${e.y1} L ${e.x1} ${midY} L ${e.x2} ${midY} L ${e.x2} ${e.y2}`}
            fill="none" stroke="rgba(0,81,71,0.3)" strokeWidth={1.5}
          />
        );
      })}

      {/* Nodes */}
      {allNodes.map(({ node, x, y }) => {
        const nx = x - minX;
        const totalH = sumHours(node);
        const totalB = sumBudget(node);
        const st = STATUS_FARGE[node.status];
        const isRoot = node.id === root.id;

        return (
          <g key={node.id}
            onClick={() => onNodeClick(node)}
            style={{ cursor: "pointer" }}
          >
            {/* Node bg */}
            <rect
              x={nx} y={y} width={NODE_W} height={NODE_H}
              rx={10} ry={10}
              fill={isRoot ? "#004038" : "white"}
              stroke={isRoot ? "#005147" : "rgba(0,81,71,0.25)"}
              strokeWidth={isRoot ? 2 : 1.5}
              filter="url(#shadow)"
            />
            {/* Status badge */}
            <rect x={nx + NODE_W - 54} y={y + 7} width={46} height={14} rx={7}
              fill={st.bg} />
            <text x={nx + NODE_W - 31} y={y + 17.5}
              fontSize={8} fill={st.text} textAnchor="middle"
              fontFamily="Manrope, sans-serif" fontWeight={700}>
              {st.label}
            </text>
            {/* WBS code */}
            <text x={nx + 10} y={y + 18}
              fontSize={9} fill={isRoot ? "rgba(255,255,255,0.7)" : "#005147"}
              fontFamily="Manrope, sans-serif" fontWeight={700}>
              {node.wbsCode}
            </text>
            {/* Name */}
            <text x={nx + 10} y={y + 34}
              fontSize={10} fill={isRoot ? "white" : "#1e293b"}
              fontFamily="Manrope, sans-serif" fontWeight={600}>
              {node.name.length > 18 ? node.name.slice(0, 17) + "…" : node.name}
            </text>
            {/* Stats */}
            {(totalH > 0 || totalB > 0) && (
              <>
                <text x={nx + 10} y={y + 51}
                  fontSize={8} fill={isRoot ? "rgba(255,255,255,0.8)" : "#64748b"}
                  fontFamily="Manrope, sans-serif">
                  ⏱ {totalH}t
                </text>
                <text x={nx + 60} y={y + 51}
                  fontSize={8} fill={isRoot ? "rgba(255,255,255,0.8)" : "#64748b"}
                  fontFamily="Manrope, sans-serif">
                  {totalB > 0 ? `kr ${totalB.toLocaleString("no")}` : ""}
                </text>
              </>
            )}
            {/* Hover outline */}
            <rect x={nx} y={y} width={NODE_W} height={NODE_H} rx={10} ry={10}
              fill="transparent" stroke="transparent" strokeWidth={3}
              className="wbs-hover-rect"
            />
          </g>
        );
      })}

      {/* SVG filter */}
      <defs>
        <filter id="shadow" x="-20%" y="-20%" width="140%" height="140%">
          <feDropShadow dx="0" dy="2" stdDeviation="4" floodColor="rgba(0,0,0,0.08)" />
        </filter>
      </defs>
    </svg>
  );
}

/* ─── CPM-eksport bekreftelse ─────────────────────────────── */
function CPMEksportModal({ antall, onClose }: { antall: number; onClose: () => void }) {
  return (
    <div style={{
      position: "fixed", inset: 0, zIndex: 1000,
      backgroundColor: "rgba(0,0,0,0.4)", backdropFilter: "blur(3px)",
      display: "flex", alignItems: "center", justifyContent: "center",
    }}>
      <div style={{
        backgroundColor: "#fdfcfb", borderRadius: "1rem", padding: "2rem",
        maxWidth: "26rem", width: "100%", textAlign: "center",
        boxShadow: "0 20px 56px rgba(0,0,0,0.15)",
        border: "1.5px solid rgba(0,81,71,0.12)",
      }}>
        <div style={{ fontSize: "2.5rem", marginBottom: "0.75rem" }}>✅</div>
        <h3 style={{ fontSize: "1.1rem", fontWeight: 800, color: "#005147", marginBottom: "0.5rem" }}>
          {antall} arbeidspakker klargjort
        </h3>
        <p style={{ fontSize: "0.8125rem", color: "#64748b", marginBottom: "1.5rem" }}>
          Løvnodene fra WBS er klargjort for tidsplanlegging og kritisk linje-beregning i CPM-kalkulatoren.
        </p>
        <div style={{ display: "flex", gap: "0.75rem" }}>
          <button onClick={onClose} style={{
            flex: 1, padding: "0.625rem", border: "1px solid #cbd5e1",
            borderRadius: "0.625rem", backgroundColor: "white",
            color: "#64748b", fontFamily: "Manrope, sans-serif", cursor: "pointer",
          }}>Lukk</button>
          <a href="/cpm" style={{ flex: 1, textDecoration: "none" }}>
            <button style={{
              width: "100%", padding: "0.625rem", border: "none",
              borderRadius: "0.625rem", backgroundColor: "#005147",
              color: "white", fontWeight: 700, fontFamily: "Manrope, sans-serif", cursor: "pointer",
            }}>Gå til CPM →</button>
          </a>
        </div>
      </div>
    </div>
  );
}

/* ─── Hoved-komponent ────────────────────────────────────── */
export default function WBSVisualisering() {
  const [tre, setTre] = useState<WBSNode>(STANDARD_TRE);
  const [valgtNode, setValgtNode] = useState<WBSNode | null>(null);
  const [visCPMModal, setVisCPMModal] = useState(false);
  const [prosjektNavn, setProsjektNavn] = useState("Nytt Prosjekt");
  const svgContainerRef = useRef<HTMLDivElement>(null);

  // localStorage
  useEffect(() => {
    const lagret = localStorage.getItem("wbs-data");
    if (lagret) {
      try { setTre(JSON.parse(lagret)); } catch { /* ignore */ }
    }
  }, []);

  useEffect(() => {
    localStorage.setItem("wbs-data", JSON.stringify(tre));
  }, [tre]);

  const oppdater = useCallback((id: string, update: Partial<WBSNode>) => {
    setTre((t) => oppdaterNode(t, id, update));
  }, []);

  const fjern = useCallback((id: string) => {
    if (id === "root") return;
    setTre((t) => fjernNode(t, id) ?? t);
  }, []);

  const leggTilBarnNode = useCallback((parentId: string) => {
    const barn = lagNode();
    setTre((t) => leggTilBarn(t, parentId, barn));
  }, []);

  const eksporterPNG = useCallback(async () => {
    const { default: html2canvas } = await import("html2canvas");
    if (!svgContainerRef.current) return;
    const canvas = await html2canvas(svgContainerRef.current, {
      backgroundColor: "#fdfcfb", scale: 2,
    });
    const a = document.createElement("a");
    a.href = canvas.toDataURL("image/png");
    a.download = `WBS_${prosjektNavn}_${new Date().toISOString().split("T")[0]}.png`;
    a.click();
  }, [prosjektNavn]);

  const eksporterCPM = useCallback(() => {
    const løvnoder = hentLøvnoder(tre);
    // Lagre i localStorage for CPM å hente
    localStorage.setItem("cpm-import-wbs", JSON.stringify(løvnoder.map((n) => ({
      name: `${n.wbsCode} ${n.name}`, duration: n.hours, resource: "",
    }))));
    setVisCPMModal(true);
  }, [tre]);

  const nullstill = useCallback(() => {
    if (confirm("Nullstille WBS-treet?")) {
      setTre(STANDARD_TRE);
      localStorage.removeItem("wbs-data");
    }
  }, []);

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
        {/* Header */}
        <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", flexWrap: "wrap", gap: "1rem", marginBottom: "1.75rem" }}>
          <div style={{ display: "flex", flexDirection: "column", gap: "0.375rem" }}>
            <input
              value={prosjektNavn}
              onChange={(e) => { setProsjektNavn(e.target.value); oppdater("root", { name: e.target.value }); }}
              style={{
                fontSize: "clamp(1.25rem, 3vw, 1.75rem)", fontWeight: 800,
                color: "#005147", border: "none", background: "transparent",
                fontFamily: "Manrope, sans-serif", letterSpacing: "-0.02em",
                padding: 0, outline: "none", width: "100%",
              }}
            />
            <p style={{ fontSize: "0.8125rem", color: "#64748b" }}>
              Interaktiv Work Breakdown Structure · Klikk en node for å redigere
            </p>
          </div>
          <div style={{ display: "flex", gap: "0.625rem", flexWrap: "wrap" }}>
            <button onClick={nullstill}
              style={{ padding: "0.5rem 1rem", borderRadius: "0.625rem", border: "1.5px solid #723521", backgroundColor: "white", color: "#723521", fontWeight: 600, fontSize: "0.8125rem", fontFamily: "Manrope, sans-serif", cursor: "pointer" }}>
              Nullstill
            </button>
            <button onClick={eksporterCPM}
              style={{ padding: "0.5rem 1rem", borderRadius: "0.625rem", border: "1.5px solid #005147", backgroundColor: "white", color: "#005147", fontWeight: 600, fontSize: "0.8125rem", fontFamily: "Manrope, sans-serif", cursor: "pointer", display: "flex", alignItems: "center", gap: "0.375rem" }}>
              <span className="material-symbols-outlined" style={{ fontSize: "15px" }}>schedule</span>
              Send til CPM
            </button>
            <button onClick={eksporterPNG}
              style={{ padding: "0.5rem 1.25rem", borderRadius: "0.625rem", background: "linear-gradient(135deg, #005147, #006b5e)", border: "none", color: "white", fontWeight: 700, fontSize: "0.8125rem", fontFamily: "Manrope, sans-serif", cursor: "pointer", display: "flex", alignItems: "center", gap: "0.375rem" }}>
              <span className="material-symbols-outlined" style={{ fontSize: "15px" }}>image</span>
              Last ned PNG
            </button>
          </div>
        </div>

        {/* Statistikk-bar */}
        <div style={{ display: "flex", gap: "1rem", marginBottom: "1.5rem", flexWrap: "wrap" }}>
          {[
            { label: "Totale timer", val: `${sumHours(tre)}t`, ikon: "schedule" },
            { label: "Totalbudsjett", val: `kr ${sumBudget(tre).toLocaleString("no")}`, ikon: "payments" },
            { label: "Arbeidspakker", val: `${hentLøvnoder(tre).length} løvnoder`, ikon: "account_tree" },
          ].map((s) => (
            <div key={s.label} style={{
              display: "flex", alignItems: "center", gap: "0.625rem",
              padding: "0.625rem 1rem", borderRadius: "0.75rem",
              backgroundColor: "white", border: "1px solid rgba(0,81,71,0.12)",
              boxShadow: "0 1px 4px rgba(0,0,0,0.05)",
            }}>
              <span className="material-symbols-outlined" style={{ fontSize: "18px", color: "#005147" }}>{s.ikon}</span>
              <div>
                <div style={{ fontSize: "0.6875rem", color: "#64748b", textTransform: "uppercase", letterSpacing: "0.05em", fontWeight: 600 }}>{s.label}</div>
                <div style={{ fontSize: "0.9375rem", fontWeight: 800, color: "#1e293b" }}>{s.val}</div>
              </div>
            </div>
          ))}
        </div>

        {/* SVG-tre med pan/zoom */}
        <div style={{
          border: "1.5px solid rgba(0,81,71,0.12)",
          borderRadius: "1.25rem",
          backgroundColor: "#fdfcfb",
          overflow: "hidden",
          height: "70vh",
          position: "relative",
        }}>
          <TransformWrapper
            initialScale={0.9}
            minScale={0.3}
            maxScale={2}
            centerOnInit
          >
            {({ zoomIn, zoomOut, resetTransform }) => (
              <>
                <TransformComponent
                  wrapperStyle={{ width: "100%", height: "100%" }}
                  contentStyle={{ padding: "2rem" }}
                >
                  <div ref={svgContainerRef} style={{ display: "inline-block" }}>
                    <WBSTre root={tre} onNodeClick={setValgtNode} />
                  </div>
                </TransformComponent>

                {/* Zoom-kontroller */}
                <div style={{
                  position: "absolute", bottom: "1rem", right: "1rem",
                  display: "flex", flexDirection: "column", gap: "0.375rem",
                  zIndex: 10,
                }}>
                  {[
                    { fn: () => zoomIn(), ikon: "add", label: "Zoom inn" },
                    { fn: () => zoomOut(), ikon: "remove", label: "Zoom ut" },
                    { fn: () => resetTransform(), ikon: "center_focus_strong", label: "Tilbakestill" },
                  ].map((ctrl) => (
                    <button key={ctrl.ikon} onClick={ctrl.fn} title={ctrl.label} style={{
                      width: "2.25rem", height: "2.25rem",
                      borderRadius: "0.625rem",
                      border: "1px solid rgba(0,81,71,0.2)",
                      backgroundColor: "white",
                      boxShadow: "0 2px 8px rgba(0,0,0,0.1)",
                      cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center",
                    }}>
                      <span className="material-symbols-outlined" style={{ fontSize: "18px", color: "#005147" }}>{ctrl.ikon}</span>
                    </button>
                  ))}
                </div>
              </>
            )}
          </TransformWrapper>
        </div>

        {/* Status-forklaring */}
        <div style={{ display: "flex", gap: "1rem", marginTop: "1rem", flexWrap: "wrap" }}>
          {Object.entries(STATUS_FARGE).map(([k, v]) => (
            <div key={k} style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
              <div style={{ width: "0.75rem", height: "0.75rem", borderRadius: "0.25rem", backgroundColor: v.bg }} />
              <span style={{ fontSize: "0.75rem", color: "#64748b" }}>{v.label}</span>
            </div>
          ))}
          <span style={{ fontSize: "0.75rem", color: "#94a3b8" }}>· Klikk en node for å redigere</span>
        </div>
      </div>
    </>
  );
}
