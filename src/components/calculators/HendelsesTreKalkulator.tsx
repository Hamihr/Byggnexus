"use client";
import React, { useState, useMemo, useCallback, useEffect, useRef } from "react";
import { onAuthStateChanged, type User } from "firebase/auth";
import { auth } from "@/lib/firebase";
import { useFirestoreDraft, type DraftStatus } from "@/hooks/useFirestoreDraft";
import { BlockMath } from "react-katex";
import {
  DndContext,
  closestCenter,
  PointerSensor,
  useSensor,
  useSensors,
  DragEndEvent,
} from "@dnd-kit/core";
import {
  SortableContext,
  horizontalListSortingStrategy,
  useSortable,
  arrayMove,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import { drawPDFHeader } from "@/lib/pdfUtils";

// ── Konstanter ────────────────────────────────────────────────────────────────
const TEAL   = "#005147";
const SIENNA = "#723521";
const RED    = "#b71c1c";

// SVG layout
const START_COL = 120;
const COL_W     = 150;
const OUT_W     = 185;
const SLOT_H    = 64;
const NODE_H    = 38;
const NODE_W    = 128;

// ── Typer ─────────────────────────────────────────────────────────────────────
interface Barriere { id: string; navn: string }

interface NodeSetting {
  pJa: number;
  jaTerminates: boolean;
  neiTerminates: boolean;
  jaOutcomeLabel: string;
  neiOutcomeLabel: string;
  jaIsKritisk: boolean;
  neiIsKritisk: boolean;
}

type TreeSettings = Record<string, NodeSetting>;

interface Outcome {
  path: string;
  slot: number;
  prob: number;
  label: string;
  isKritisk: boolean;
}

// ── Standardverdi ─────────────────────────────────────────────────────────────
function defaultNode(): NodeSetting {
  return {
    pJa: 0.9,
    jaTerminates: false,
    neiTerminates: false,
    jaOutcomeLabel: "Sikker tilstand",
    neiOutcomeLabel: "Ulykke",
    jaIsKritisk: false,
    neiIsKritisk: true,
  };
}

// ── Rekursive hjelpefunksjoner ────────────────────────────────────────────────

function slotsFor(path: string, depth: number, N: number, ts: TreeSettings): number {
  if (depth === N) return 1;
  const s = ts[path] ?? defaultNode();
  return (s.jaTerminates ? 1 : slotsFor(path + "J", depth + 1, N, ts))
       + (s.neiTerminates ? 1 : slotsFor(path + "N", depth + 1, N, ts));
}

function firstSlot(path: string, depth: number, N: number, ts: TreeSettings): number {
  if (depth === 0) return 0;
  const parent = path.slice(0, -1);
  const isJa   = path[path.length - 1] === "J";
  const pFirst = firstSlot(parent, depth - 1, N, ts);
  if (isJa) return pFirst;
  const s = ts[parent] ?? defaultNode();
  return pFirst + (s.jaTerminates ? 1 : slotsFor(parent + "J", depth, N, ts));
}

function nodeYCenter(path: string, depth: number, N: number, ts: TreeSettings): number {
  if (depth < 0) return (slotsFor("", 0, N, ts) * SLOT_H) / 2;
  return (firstSlot(path, depth, N, ts) + slotsFor(path, depth, N, ts) / 2) * SLOT_H;
}

function nodeXCenter(depth: number): number {
  return START_COL + depth * COL_W + COL_W / 2;
}

// Enumererer alle aktive noder (path, depth)
function getActiveNodes(N: number, ts: TreeSettings): { path: string; depth: number }[] {
  const result: { path: string; depth: number }[] = [];
  function traverse(path: string, depth: number) {
    if (depth === N) return;
    result.push({ path, depth });
    const s = ts[path] ?? defaultNode();
    if (!s.jaTerminates) traverse(path + "J", depth + 1);
    if (!s.neiTerminates) traverse(path + "N", depth + 1);
  }
  traverse("", 0);
  return result;
}

// Enumererer alle sluttutfall
function getOutcomes(N: number, ts: TreeSettings): Outcome[] {
  const results: Outcome[] = [];
  let slotCounter = 0;
  function traverse(path: string, depth: number, prob: number) {
    if (depth === N) {
      results.push({ path, slot: slotCounter++, prob, label: "Alle barrierer passert", isKritisk: false });
      return;
    }
    const s = ts[path] ?? defaultNode();
    const pJa  = s.pJa;
    const pNei = 1 - pJa;
    if (s.jaTerminates) {
      results.push({ path: path + "J", slot: slotCounter++, prob: prob * pJa, label: s.jaOutcomeLabel, isKritisk: s.jaIsKritisk });
    } else {
      traverse(path + "J", depth + 1, prob * pJa);
    }
    if (s.neiTerminates) {
      results.push({ path: path + "N", slot: slotCounter++, prob: prob * pNei, label: s.neiOutcomeLabel, isKritisk: s.neiIsKritisk });
    } else {
      traverse(path + "N", depth + 1, prob * pNei);
    }
  }
  traverse("", 0, 1.0);
  return results;
}

function outcomeYCenter(slot: number): number {
  return (slot + 0.5) * SLOT_H;
}

function fmt4(n: number) { return n.toFixed(4); }
function fmtPct(n: number) { return (n * 100).toFixed(2) + " %"; }

// ── SortableBarriere (dnd-kit) ────────────────────────────────────────────────
function SortableBarriere({
  barriere, width, onRename, onDelete,
}: {
  barriere: Barriere;
  width: number;
  onRename: (id: string, name: string) => void;
  onDelete: (id: string) => void;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: barriere.id,
  });

  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(barriere.navn);

  const style: React.CSSProperties = {
    transform: CSS.Transform.toString(transform),
    transition,
    width,
    flexShrink: 0,
    opacity: isDragging ? 0.5 : 1,
    zIndex: isDragging ? 10 : 1,
  };

  return (
    <div ref={setNodeRef} style={style}>
      <div style={{
        margin: "0 4px",
        backgroundColor: TEAL,
        borderRadius: "0.5rem",
        padding: "0.375rem 0.5rem",
        display: "flex",
        alignItems: "center",
        gap: "0.25rem",
        cursor: isDragging ? "grabbing" : "grab",
      }}>
        {/* Drag handle */}
        <span {...attributes} {...listeners} style={{ cursor: "grab", color: "rgba(255,255,255,0.6)", fontSize: "14px", lineHeight: 1 }}>⠿</span>
        {editing ? (
          <input
            autoFocus
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onBlur={() => { onRename(barriere.id, draft || barriere.navn); setEditing(false); }}
            onKeyDown={(e) => { if (e.key === "Enter") { onRename(barriere.id, draft || barriere.navn); setEditing(false); } }}
            style={{
              flex: 1, fontSize: "0.7rem", fontWeight: 700, border: "none",
              background: "rgba(255,255,255,0.2)", color: "#fff",
              borderRadius: "0.25rem", padding: "1px 4px", fontFamily: "Manrope, sans-serif",
            }}
            onClick={(e) => e.stopPropagation()}
          />
        ) : (
          <span
            onClick={() => setEditing(true)}
            style={{
              flex: 1, fontSize: "0.7rem", fontWeight: 700, color: "#fff",
              overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap",
              cursor: "text",
            }}
            title="Klikk for å endre navn"
          >
            {barriere.navn}
          </span>
        )}
        <button
          onClick={(e) => { e.stopPropagation(); onDelete(barriere.id); }}
          style={{ background: "none", border: "none", cursor: "pointer", color: "rgba(255,255,255,0.6)", padding: 0, lineHeight: 1, fontSize: "14px" }}
          title="Fjern barriere"
        >×</button>
      </div>
    </div>
  );
}

// ── Redigeringspanel for node ─────────────────────────────────────────────────
function NodeEditPanel({
  path, depth, barriereNavn, setting,
  onChange, onClose,
}: {
  path: string;
  depth: number;
  barriereNavn: string;
  setting: NodeSetting;
  onChange: (s: NodeSetting) => void;
  onClose: () => void;
}) {
  const update = (partial: Partial<NodeSetting>) => onChange({ ...setting, ...partial });
  const pNei = 1 - setting.pJa;

  const S: Record<string, React.CSSProperties> = {
    label: { fontSize: "0.625rem", fontWeight: 700, letterSpacing: "0.07em", textTransform: "uppercase", color: "#64748b", marginBottom: "2px", display: "block" },
    input: { padding: "0.3rem 0.5rem", border: "1.5px solid #e2e8f0", borderRadius: "0.375rem", fontSize: "0.8rem", fontFamily: "Manrope, sans-serif", width: "100%", boxSizing: "border-box" },
    row: { display: "flex", gap: "0.5rem", alignItems: "flex-start", marginTop: "0.625rem" },
    check: { marginRight: "0.375rem", cursor: "pointer", accentColor: TEAL },
  };

  return (
    <div style={{
      backgroundColor: "#fff",
      borderRadius: "0.875rem",
      boxShadow: "0 4px 20px rgba(0,81,71,0.12)",
      padding: "1rem 1.25rem",
      border: "2px solid " + TEAL,
      marginTop: "0.75rem",
      position: "relative",
    }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "0.875rem" }}>
        <div>
          <span style={{ fontSize: "0.75rem", fontWeight: 800, color: TEAL }}>Rediger node</span>
          <span style={{ fontSize: "0.7rem", color: "#64748b", marginLeft: "0.5rem" }}>
            Barriere: <strong>{barriereNavn}</strong>
            {path.length > 0 && <> · Sti: <code style={{ fontSize: "0.65rem", background: "#f1f5f9", padding: "0 3px", borderRadius: "3px" }}>{path.split("").join("→")}</code></>}
          </span>
        </div>
        <button onClick={onClose} style={{ background: "none", border: "none", cursor: "pointer", fontSize: "18px", color: "#94a3b8", lineHeight: 1 }}>×</button>
      </div>

      {/* pJa */}
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "0.75rem" }}>
        <div>
          <label style={S.label}>P(Ja / Barriere holder)</label>
          <input
            type="number" step="0.01" min={0} max={1}
            value={setting.pJa}
            onChange={(e) => update({ pJa: Math.min(1, Math.max(0, parseFloat(e.target.value) || 0)) })}
            style={S.input}
          />
        </div>
        <div>
          <label style={S.label}>P(Nei / Barriere svikter)</label>
          <input readOnly value={pNei.toFixed(4)} style={{ ...S.input, background: "#f8fafc", color: "#64748b" }} />
        </div>
      </div>

      {/* Ja-gren */}
      <div style={{
        marginTop: "0.875rem", padding: "0.625rem 0.75rem",
        backgroundColor: "rgba(0,81,71,0.04)", borderRadius: "0.5rem",
        borderLeft: "3px solid " + TEAL,
      }}>
        <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
          <input type="checkbox" id={`ja-term-${path}`} checked={setting.jaTerminates}
            onChange={(e) => update({ jaTerminates: e.target.checked })} style={S.check} />
          <label htmlFor={`ja-term-${path}`} style={{ fontSize: "0.75rem", fontWeight: 700, color: TEAL, cursor: "pointer" }}>
            Ja-gren avsluttes her (hopper til utfall)
          </label>
        </div>
        {setting.jaTerminates && (
          <div style={{ ...S.row }}>
            <div style={{ flex: 1 }}>
              <label style={S.label}>Utfallsnavn</label>
              <input type="text" value={setting.jaOutcomeLabel}
                onChange={(e) => update({ jaOutcomeLabel: e.target.value })}
                style={S.input} />
            </div>
            <div style={{ paddingTop: "1rem" }}>
              <label style={{ display: "flex", alignItems: "center", gap: "0.375rem", fontSize: "0.75rem", cursor: "pointer" }}>
                <input type="checkbox" checked={setting.jaIsKritisk}
                  onChange={(e) => update({ jaIsKritisk: e.target.checked })} style={S.check} />
                Kritisk
              </label>
            </div>
          </div>
        )}
      </div>

      {/* Nei-gren */}
      <div style={{
        marginTop: "0.625rem", padding: "0.625rem 0.75rem",
        backgroundColor: "rgba(114,53,33,0.04)", borderRadius: "0.5rem",
        borderLeft: "3px solid " + SIENNA,
      }}>
        <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
          <input type="checkbox" id={`nei-term-${path}`} checked={setting.neiTerminates}
            onChange={(e) => update({ neiTerminates: e.target.checked })} style={S.check} />
          <label htmlFor={`nei-term-${path}`} style={{ fontSize: "0.75rem", fontWeight: 700, color: SIENNA, cursor: "pointer" }}>
            Nei-gren avsluttes her (hopper til utfall)
          </label>
        </div>
        {setting.neiTerminates && (
          <div style={{ ...S.row }}>
            <div style={{ flex: 1 }}>
              <label style={S.label}>Utfallsnavn</label>
              <input type="text" value={setting.neiOutcomeLabel}
                onChange={(e) => update({ neiOutcomeLabel: e.target.value })}
                style={S.input} />
            </div>
            <div style={{ paddingTop: "1rem" }}>
              <label style={{ display: "flex", alignItems: "center", gap: "0.375rem", fontSize: "0.75rem", cursor: "pointer" }}>
                <input type="checkbox" checked={setting.neiIsKritisk}
                  onChange={(e) => update({ neiIsKritisk: e.target.checked })} style={S.check} />
                Kritisk
              </label>
            </div>
          </div>
        )}
      </div>

      <p style={{ fontSize: "0.65rem", color: "#94a3b8", marginTop: "0.625rem" }}>
        Dybde {depth} · {depth === 0 ? "Rotnoden" : `Etter ${depth} barrierer`}
      </p>
    </div>
  );
}

// ── Hoveddkomponent ───────────────────────────────────────────────────────────
export default function HendelsesTreKalkulator() {
  let _id = 0;
  const uid = () => `b${++_id}${Math.random().toString(36).slice(2, 5)}`;

  const [hendelse, setHendelse]         = useState("Initierende hendelse");
  const [barrierer, setBarrierer]       = useState<Barriere[]>([
    { id: "b1i", navn: "Barriere 1" },
    { id: "b2i", navn: "Barriere 2" },
    { id: "b3i", navn: "Barriere 3" },
  ]);
  const [treeSettings, setTreeSettings] = useState<TreeSettings>({});
  const [selectedPath, setSelectedPath] = useState<string | null>(null);
  const [reorderWarn, setReorderWarn]   = useState(false);
  const [showCalc, setShowCalc]         = useState(false);
  const [hydrated, setHydrated]         = useState(false);
  const [pdfLaster, setPdfLaster]       = useState(false);
  const [user, setUser] = useState<User | null>(null);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, setUser);
    return () => unsub();
  }, []);

  const draftData = useMemo(() => ({ hendelse, barrierer, treeSettings }), [hendelse, barrierer, treeSettings]);

  const handleDraftLoad = useCallback((draft: Partial<typeof draftData>) => {
    if (draft.hendelse !== undefined) setHendelse(draft.hendelse);
    if (Array.isArray(draft.barrierer)) setBarrierer(draft.barrierer);
    if (draft.treeSettings !== undefined) setTreeSettings(draft.treeSettings);
  }, []);

  const draftStatus: DraftStatus = useFirestoreDraft("eta", user?.uid ?? null, draftData, handleDraftLoad);

  const printAreaRef = useRef<HTMLDivElement>(null);

  // ── sessionStorage ─────────────────────────────────────────────────────────────
  useEffect(() => {
    try {
      const raw = sessionStorage.getItem("eta-tree-data");
      if (raw) {
        const d = JSON.parse(raw);
        if (d.hendelse)    setHendelse(d.hendelse);
        if (d.barrierer)   setBarrierer(d.barrierer);
        if (d.treeSettings) setTreeSettings(d.treeSettings);
      }
    } catch { /* ignore */ }
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try {
      sessionStorage.setItem("eta-tree-data", JSON.stringify({ hendelse, barrierer, treeSettings }));
    } catch { /* ignore */ }
  }, [hendelse, barrierer, treeSettings, hydrated]);

  // ── dnd-kit ──────────────────────────────────────────────────────────────────
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 6 } }));

  function handleDragEnd(event: DragEndEvent) {
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    const oldIdx = barrierer.findIndex((b) => b.id === active.id);
    const newIdx = barrierer.findIndex((b) => b.id === over.id);
    setBarrierer(arrayMove(barrierer, oldIdx, newIdx));
    setTreeSettings({});   // probabilities re-set after reorder
    setSelectedPath(null);
    setReorderWarn(true);
  }

  // ── Beregninger ──────────────────────────────────────────────────────────────
  const N = barrierer.length;
  const totalSlots  = useMemo(() => slotsFor("", 0, N, treeSettings), [N, treeSettings]);
  const activeNodes = useMemo(() => getActiveNodes(N, treeSettings), [N, treeSettings]);
  const outcomes    = useMemo(() => getOutcomes(N, treeSettings), [N, treeSettings]);

  const probSum   = useMemo(() => outcomes.reduce((a, o) => a + (isNaN(o.prob) ? 0 : o.prob), 0), [outcomes]);
  const sumOk     = Math.abs(probSum - 1) < 0.0005;
  const kritiskAntall = outcomes.filter((o) => o.isKritisk).length;

  // ── Hjelpefunksjoner ─────────────────────────────────────────────────────────
  const getOrDefault = useCallback((path: string): NodeSetting =>
    treeSettings[path] ?? defaultNode(), [treeSettings]);

  const updateSetting = useCallback((path: string, s: NodeSetting) => {
    setTreeSettings((prev) => ({ ...prev, [path]: s }));
  }, []);

  // ── SVG dimensjoner ──────────────────────────────────────────────────────────
  const svgH = Math.max(160, totalSlots * SLOT_H + 20);
  const svgW = START_COL + N * COL_W + OUT_W;

  // Bygg SVG-elementer
  const startX = START_COL / 2;
  const startY = svgH / 2;

  // SVG-linjer og noder
  const svgLines: React.ReactElement[] = [];
  const svgNodes: React.ReactElement[] = [];
  const svgOutcomes: React.ReactElement[] = [];

  // Linjer fra start til rot-node
  if (N > 0) {
    const rootX = nodeXCenter(0);
    const rootY = nodeYCenter("", 0, N, treeSettings);
    svgLines.push(
      <path key="start-line"
        d={`M${startX + 30},${startY} C${(startX + 30 + rootX - NODE_W / 2) / 2},${startY} ${(startX + 30 + rootX - NODE_W / 2) / 2},${rootY} ${rootX - NODE_W / 2},${rootY}`}
        fill="none" stroke="#94a3b8" strokeWidth={1.5} />
    );
  }

  // Noder og linjer i treet
  for (const { path, depth } of activeNodes) {
    const x  = nodeXCenter(depth);
    const y  = nodeYCenter(path, depth, N, treeSettings);
    const s  = getOrDefault(path);
    const pJa  = s.pJa;
    const pNei = 1 - pJa;
    const isSelected = selectedPath === path;

    // Node-boks
    svgNodes.push(
      <g key={`n-${path}`} onClick={() => setSelectedPath(isSelected ? null : path)} style={{ cursor: "pointer" }}>
        <rect
          x={x - NODE_W / 2} y={y - NODE_H / 2}
          width={NODE_W} height={NODE_H} rx={8}
          fill={isSelected ? TEAL : "#f0faf8"}
          stroke={TEAL} strokeWidth={isSelected ? 2 : 1}
        />
        <text x={x} y={y - 8} textAnchor="middle"
          style={{ fontSize: "8.5px", fontWeight: 700, fill: isSelected ? "#fff" : TEAL, fontFamily: "Manrope, sans-serif", pointerEvents: "none" }}>
          {(barrierer[depth]?.navn ?? `B${depth + 1}`).slice(0, 16)}
        </text>
        <text x={x - 28} y={y + 8} textAnchor="middle"
          style={{ fontSize: "7px", fill: isSelected ? "#c2ebe3" : TEAL, fontFamily: "Manrope, sans-serif", pointerEvents: "none" }}>
          Ja: {pJa.toFixed(2)}
        </text>
        <text x={x + 28} y={y + 8} textAnchor="middle"
          style={{ fontSize: "7px", fill: isSelected ? "#f8c4a9" : SIENNA, fontFamily: "Manrope, sans-serif", pointerEvents: "none" }}>
          Nei: {pNei.toFixed(2)}
        </text>
        {isSelected && (
          <rect x={x - NODE_W / 2} y={y - NODE_H / 2} width={NODE_W} height={NODE_H} rx={8}
            fill="none" stroke="white" strokeWidth={1} strokeDasharray="3 2" />
        )}
      </g>
    );

    // Linjer fra denne noden
    const nodeRightX = x + NODE_W / 2;

    // Ja-gren
    const jaPath = path + "J";
    if (s.jaTerminates) {
      // Finn outcome-slot for jaPath
      const jaOutcome = outcomes.find((o) => o.path === jaPath);
      if (jaOutcome) {
        const destX = START_COL + N * COL_W;
        const destY = outcomeYCenter(jaOutcome.slot);
        const cx = (nodeRightX + destX) / 2;
        svgLines.push(
          <path key={`ja-term-${path}`}
            d={`M${nodeRightX},${y - 8} C${cx},${y - 8} ${cx},${destY} ${destX},${destY}`}
            fill="none" stroke={TEAL} strokeWidth={1.5} strokeDasharray="5 3" />
        );
        // Pil-tip
        svgLines.push(<polygon key={`ja-term-arr-${path}`} points={`${destX},${destY} ${destX - 7},${destY - 3} ${destX - 7},${destY + 3}`} fill={TEAL} />);
        // Gren-etikett
        svgLines.push(
          <text key={`ja-lbl-${path}`} x={(nodeRightX + cx) / 2} y={y - 15}
            textAnchor="middle" style={{ fontSize: "7.5px", fill: TEAL, fontFamily: "Manrope, sans-serif", fontWeight: 700 }}>
            Ja {pJa.toFixed(2)}
          </text>
        );
      }
    } else if (depth + 1 <= N) {
      const destX = nodeXCenter(depth + 1) - NODE_W / 2;
      const destY = nodeYCenter(jaPath, depth + 1, N, treeSettings);
      const cx = (nodeRightX + destX) / 2;
      svgLines.push(
        <path key={`ja-line-${path}`}
          d={`M${nodeRightX},${y - 8} C${cx},${y - 8} ${cx},${destY} ${destX},${destY}`}
          fill="none" stroke={TEAL} strokeWidth={1.5} />
      );
      svgLines.push(
        <text key={`ja-lbl-${path}`} x={cx} y={Math.min(y - 8, destY) - 5}
          textAnchor="middle" style={{ fontSize: "7px", fill: TEAL, fontFamily: "Manrope, sans-serif", fontWeight: 600 }}>
          Ja {pJa.toFixed(2)}
        </text>
      );
    }

    // Nei-gren
    const neiPath = path + "N";
    if (s.neiTerminates) {
      const neiOutcome = outcomes.find((o) => o.path === neiPath);
      if (neiOutcome) {
        const destX = START_COL + N * COL_W;
        const destY = outcomeYCenter(neiOutcome.slot);
        const cx = (nodeRightX + destX) / 2;
        svgLines.push(
          <path key={`nei-term-${path}`}
            d={`M${nodeRightX},${y + 8} C${cx},${y + 8} ${cx},${destY} ${destX},${destY}`}
            fill="none" stroke={SIENNA} strokeWidth={1.5} strokeDasharray="5 3" />
        );
        svgLines.push(<polygon key={`nei-term-arr-${path}`} points={`${destX},${destY} ${destX - 7},${destY - 3} ${destX - 7},${destY + 3}`} fill={SIENNA} />);
        svgLines.push(
          <text key={`nei-lbl-${path}`} x={(nodeRightX + cx) / 2} y={y + 20}
            textAnchor="middle" style={{ fontSize: "7.5px", fill: SIENNA, fontFamily: "Manrope, sans-serif", fontWeight: 700 }}>
            Nei {pNei.toFixed(2)}
          </text>
        );
      }
    } else if (depth + 1 <= N) {
      const destX = nodeXCenter(depth + 1) - NODE_W / 2;
      const destY = nodeYCenter(neiPath, depth + 1, N, treeSettings);
      const cx = (nodeRightX + destX) / 2;
      svgLines.push(
        <path key={`nei-line-${path}`}
          d={`M${nodeRightX},${y + 8} C${cx},${y + 8} ${cx},${destY} ${destX},${destY}`}
          fill="none" stroke={SIENNA} strokeWidth={1.5} />
      );
      svgLines.push(
        <text key={`nei-lbl-${path}`} x={cx} y={Math.max(y + 8, destY) + 10}
          textAnchor="middle" style={{ fontSize: "7px", fill: SIENNA, fontFamily: "Manrope, sans-serif", fontWeight: 600 }}>
          Nei {pNei.toFixed(2)}
        </text>
      );
    }
  }

  // Linjer fra siste nivå → utfall (for noder som ikke terminerer)
  for (const { path, depth } of activeNodes) {
    if (depth !== N - 1) continue;
    const s = getOrDefault(path);
    const x = nodeXCenter(depth);
    const y = nodeYCenter(path, depth, N, treeSettings);
    const destX = START_COL + N * COL_W;

    if (!s.jaTerminates) {
      const jaOut = outcomes.find((o) => o.path === path + "J");
      if (jaOut) {
        const destY = outcomeYCenter(jaOut.slot);
        svgLines.push(
          <path key={`last-ja-${path}`}
            d={`M${x + NODE_W / 2},${y - 8} L${destX},${destY}`}
            fill="none" stroke={TEAL} strokeWidth={1.5} />
        );
      }
    }
    if (!s.neiTerminates) {
      const neiOut = outcomes.find((o) => o.path === path + "N");
      if (neiOut) {
        const destY = outcomeYCenter(neiOut.slot);
        svgLines.push(
          <path key={`last-nei-${path}`}
            d={`M${x + NODE_W / 2},${y + 8} L${destX},${destY}`}
            fill="none" stroke={SIENNA} strokeWidth={1.5} />
        );
      }
    }
  }

  // Utfallsbokser
  for (const outcome of outcomes) {
    const ox = START_COL + N * COL_W + 6;
    const oy = outcomeYCenter(outcome.slot);
    const bh = Math.min(SLOT_H - 8, 44);
    const bw = OUT_W - 16;
    const bg = outcome.isKritisk ? "#fddede" : "#e8f5e9";
    const bc = outcome.isKritisk ? RED : "#1b5e20";
    svgOutcomes.push(
      <g key={`out-${outcome.path}`}>
        <rect x={ox} y={oy - bh / 2} width={bw} height={bh} rx={7}
          fill={bg} stroke={bc} strokeWidth={outcome.isKritisk ? 1.5 : 0.8} />
        {outcome.isKritisk && (
          <text x={ox + 5} y={oy - 8}
            style={{ fontSize: "6.5px", fontWeight: 800, fill: RED, fontFamily: "Manrope, sans-serif" }}>
            ⚠ KRITISK
          </text>
        )}
        <text x={ox + 5} y={oy + (outcome.isKritisk ? 3 : -2)}
          style={{ fontSize: "7.5px", fontWeight: 700, fill: bc, fontFamily: "Manrope, sans-serif" }}>
          {outcome.label.length > 20 ? outcome.label.slice(0, 19) + "…" : outcome.label}
        </text>
        <text x={ox + 5} y={oy + 12}
          style={{ fontSize: "7px", fill: "#64748b", fontFamily: "Manrope, sans-serif" }}>
          P = {isNaN(outcome.prob) ? "—" : fmt4(outcome.prob)} ({isNaN(outcome.prob) ? "—" : fmtPct(outcome.prob)})
        </text>
      </g>
    );
  }

  // Start-ellipse
  const startEl = (
    <g key="start">
      <ellipse cx={startX} cy={startY} rx={50} ry={22} fill={TEAL} />
      <text x={startX} y={startY - 5} textAnchor="middle"
        style={{ fontSize: "7.5px", fontWeight: 700, fill: "#fff", fontFamily: "Manrope, sans-serif" }}>
        {hendelse.length > 14 ? hendelse.slice(0, 13) + "…" : hendelse}
      </text>
      <text x={startX} y={startY + 8} textAnchor="middle"
        style={{ fontSize: "7px", fill: "rgba(255,255,255,0.8)", fontFamily: "Manrope, sans-serif" }}>
        P = 1.0
      </text>
    </g>
  );

  // ── PDF-eksport ───────────────────────────────────────────────────────────────
  async function eksporterPDF() {
    if (!printAreaRef.current) return;
    setPdfLaster(true);
    try {
      const html2canvas = (await import("html2canvas")).default;

      // Prosjektinfo fra sessionStorage
      const prosjekt = sessionStorage.getItem("bn-prosjektnavn") || "Ikke angitt";
      const dato = sessionStorage.getItem("bn-prosjektdato") || new Date().toISOString().split("T")[0];
      const safe = (s: string) => s.replace(/[^a-zA-Z0-9æøåÆØÅ]/g, "_").slice(0, 30);
      const datoVis = dato.split("-").reverse().join(".");

      // Capture div-wrapper (hvit bakgrunn garantert via style på elementet)
      let canvas: HTMLCanvasElement;
      try {
        canvas = await html2canvas(printAreaRef.current, {
          scale: 2,
          backgroundColor: "#ffffff",
          useCORS: true,
          logging: true,
        });
      } catch (err) {
        console.error("[ETA PDF] html2canvas feilet:", err);
        return;
      }

      const TEAL_PDF: [number, number, number] = [0, 81, 71];
      const HEADER_H = 18;
      const MARGIN = 14;

      // ── Side 1: Landscape – SVG-diagram ──────────────────────────────────────
      const doc = new jsPDF({ orientation: "landscape", unit: "mm", format: "a4" });
      let W = doc.internal.pageSize.getWidth();
      let H = doc.internal.pageSize.getHeight();

      // Teal-header
      drawPDFHeader(doc, "ETA – Hendelsestre", datoVis, W);

      // SVG-bilde
      const imgData = canvas.toDataURL("image/png");
      const ratio = canvas.width / canvas.height;
      const availW = W - 2 * MARGIN;
      const availH = H - HEADER_H - 14;
      let imgW = availW;
      let imgH = imgW / ratio;
      if (imgH > availH) { imgH = availH; imgW = imgH * ratio; }
      const imgX = MARGIN + (availW - imgW) / 2;
      doc.addImage(imgData, "PNG", imgX, HEADER_H + 4, imgW, imgH);

      // Footer side 1
      doc.setFontSize(7);
      doc.setTextColor(160, 160, 160);
      doc.text("Side 1  |  NS 5814:2021  |  ByggNexus", W / 2, H - 5, { align: "center" });

      // ── Side 2: Portrait – Utfallstabell ─────────────────────────────────────
      doc.addPage("a4", "p");
      W = doc.internal.pageSize.getWidth();
      H = doc.internal.pageSize.getHeight();

      // Teal-header på ny side
      drawPDFHeader(doc, "ETA – Utfallsoversikt", datoVis, W);

      // Nøkkeltall-bokser
      const kvRes = [
        { label: "Barrierer", value: String(N) },
        { label: "Utfall totalt", value: String(outcomes.length) },
        { label: "Kritiske utfall", value: String(kritiskAntall) },
        { label: "Sum P(utfall)", value: fmt4(probSum) + (sumOk ? " ✓" : " ⚠") },
      ];
      const boxH = 14;
      const boxW = (W - 2 * MARGIN - 6) / 4;
      kvRes.forEach((kr, i) => {
        const bx = MARGIN + i * (boxW + 2);
        const by = HEADER_H + 4;
        doc.setFillColor(240, 253, 250);
        doc.roundedRect(bx, by, boxW, boxH, 2, 2, "F");
        doc.setTextColor(...TEAL_PDF);
        doc.setFont("helvetica", "bold");
        doc.setFontSize(11);
        doc.text(kr.value, bx + 3, by + 9);
        doc.setTextColor(100, 100, 100);
        doc.setFont("helvetica", "normal");
        doc.setFontSize(6.5);
        doc.text(kr.label, bx + 3, by + 13);
      });

      const tableStartY = HEADER_H + boxH + 10;

      autoTable(doc, {
        startY: tableStartY,
        margin: { left: MARGIN, right: MARGIN },
        head: [["Utfall", "Sti", "P(utfall)", "P%", "Kritisk"]],
        body: outcomes.map((o) => [
          o.label,
          o.path,
          isNaN(o.prob) ? "—" : fmt4(o.prob),
          isNaN(o.prob) ? "—" : fmtPct(o.prob),
          o.isKritisk ? "JA ⚠" : "Nei",
        ]),
        headStyles: {
          fillColor: TEAL_PDF,
          textColor: [255, 255, 255],
          fontSize: 7.5,
          fontStyle: "bold",
        },
        bodyStyles: { fontSize: 7.5, textColor: [50, 50, 50] },
        alternateRowStyles: { fillColor: [248, 252, 251] },
        columnStyles: {
          1: { cellWidth: 28, fontStyle: "italic", textColor: [100, 100, 100] },
          2: { halign: "center", cellWidth: 22 },
          3: { halign: "center", cellWidth: 18 },
          4: { halign: "center", cellWidth: 22 },
        },
        // Fargekoding: kritiske rader lyserød bakgrunn
        didParseCell: (data) => {
          if (data.section !== "body") return;
          const kritiskCell = data.row.cells[4];
          const erKritisk = String(kritiskCell?.raw ?? "").includes("JA");
          if (erKritisk) {
            data.cell.styles.fillColor = [254, 226, 226];
            data.cell.styles.textColor = [185, 28, 28];
          }
        },
        didDrawPage: (data) => {
          // Redraw header on every overflow page
          drawPDFHeader(doc, "ETA – Utfallsoversikt", datoVis, W);
          // Footer
          doc.setFontSize(7);
          doc.setTextColor(160, 160, 160);
          const pg = data.pageNumber + 1;
          doc.text(
            `Side ${pg}  |  NS 5814:2021  |  ByggNexus`,
            W / 2, H - 5, { align: "center" }
          );
        },
      });

      doc.save(`ByggNexus_ETA_${safe(prosjekt)}_${dato}.pdf`);
    } finally {
      setPdfLaster(false);
    }
  }

  const selectedNode = selectedPath !== null
    ? activeNodes.find((n) => n.path === selectedPath) ?? null
    : null;

  const S_card: React.CSSProperties = {
    backgroundColor: "#fff",
    borderRadius: "0.875rem",
    boxShadow: "0 1px 6px rgba(0,81,71,0.07)",
    padding: "1rem 1.25rem",
    marginBottom: "1rem",
  };

  return (
    <div>
      {/* ── Reorder-advarsel ── */}
      {reorderWarn && (
        <div style={{
          backgroundColor: "#fff7ed", border: "1.5px solid #fb923c",
          borderRadius: "0.625rem", padding: "0.625rem 1rem",
          marginBottom: "0.75rem", display: "flex", alignItems: "center",
          justifyContent: "space-between", gap: "0.5rem",
        }}>
          <span style={{ fontSize: "0.8125rem", color: "#7c2d12" }}>
            ⚠️ Barrierene er omorganisert og sannsynlighetene er nullstilt. Sjekk alle verdier på nytt.
          </span>
          <button onClick={() => setReorderWarn(false)} style={{ background: "none", border: "none", cursor: "pointer", color: "#7c2d12", fontWeight: 700 }}>×</button>
        </div>
      )}

      {/* ── Kontrollpanel ── */}
      <div style={{ ...S_card, display: "flex", flexWrap: "wrap", gap: "0.75rem", alignItems: "flex-end" }}>
        <div style={{ flex: 1, minWidth: "160px" }}>
          <label style={{ fontSize: "0.625rem", fontWeight: 700, letterSpacing: "0.07em", textTransform: "uppercase", color: "#64748b", display: "block", marginBottom: "3px" }}>
            Initierende hendelse
          </label>
          <input
            type="text" value={hendelse}
            onChange={(e) => setHendelse(e.target.value)}
            style={{ padding: "0.375rem 0.625rem", border: "1.5px solid #e2e8f0", borderRadius: "0.5rem", fontSize: "0.8125rem", fontFamily: "Manrope, sans-serif", width: "100%", boxSizing: "border-box" }}
          />
        </div>
        <button
          onClick={() => setBarrierer((p) => [...p, { id: uid(), navn: `Barriere ${p.length + 1}` }])}
          style={{ padding: "0.4375rem 0.875rem", backgroundColor: TEAL, color: "#fff", border: "none", borderRadius: "0.5rem", fontSize: "0.8125rem", fontWeight: 700, fontFamily: "Manrope, sans-serif", cursor: "pointer" }}
        >
          + Legg til barriere
        </button>
        <button
          onClick={() => { setTreeSettings({}); setSelectedPath(null); }}
          style={{ padding: "0.4375rem 0.875rem", backgroundColor: "#f1f5f9", color: "#334155", border: "none", borderRadius: "0.5rem", fontSize: "0.8125rem", fontFamily: "Manrope, sans-serif", cursor: "pointer" }}
        >
          Nullstill sannsynligheter
        </button>
        {user && draftStatus !== "idle" && (
          <span style={{ fontSize: "0.65rem", color: draftStatus === "saved" ? "#16a34a" : "#94a3b8", display: "flex", alignItems: "center", gap: "0.25rem" }}>
            <span className="material-symbols-outlined" style={{ fontSize: "13px" }}>
              {draftStatus === "saved" ? "cloud_done" : "cloud_sync"}
            </span>
            {draftStatus === "saving" ? "Lagrer kladd…" : "Kladd lagret"}
          </span>
        )}
        <button
          onClick={eksporterPDF}
          disabled={pdfLaster}
          style={{ padding: "0.4375rem 0.875rem", backgroundColor: SIENNA, color: "#fff", border: "none", borderRadius: "0.5rem", fontSize: "0.8125rem", fontWeight: 700, fontFamily: "Manrope, sans-serif", cursor: pdfLaster ? "wait" : "pointer", display: "flex", alignItems: "center", gap: "0.375rem", opacity: pdfLaster ? 0.7 : 1 }}
        >
          <span className="material-symbols-outlined" style={{ fontSize: "15px" }}>
            {pdfLaster ? "hourglass_empty" : "picture_as_pdf"}
          </span>
          {pdfLaster ? "Genererer PDF…" : "PDF"}
        </button>
      </div>

      {/* ── Scrollbart tre-område ── */}
      <div style={{ ...S_card, padding: "0.875rem", overflowX: "auto" }}>
        <div style={{ minWidth: svgW, position: "relative" }}>

          {/* Barriere-overskrifter med dnd-kit */}
          <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
            <SortableContext items={barrierer.map((b) => b.id)} strategy={horizontalListSortingStrategy}>
              <div style={{ display: "flex", alignItems: "center", marginBottom: "6px", paddingBottom: "6px", borderBottom: "1px solid #f1f5f9" }}>
                {/* Start-label */}
                <div style={{ width: START_COL, flexShrink: 0, textAlign: "center" }}>
                  <span style={{ fontSize: "0.625rem", fontWeight: 700, letterSpacing: "0.07em", textTransform: "uppercase", color: "#64748b" }}>Start</span>
                </div>
                {/* Sortable barrier headers */}
                {barrierer.map((b) => (
                  <SortableBarriere
                    key={b.id}
                    barriere={b}
                    width={COL_W}
                    onRename={(id, name) =>
                      setBarrierer((prev) => prev.map((x) => x.id === id ? { ...x, navn: name } : x))
                    }
                    onDelete={(id) => {
                      setBarrierer((prev) => prev.filter((x) => x.id !== id));
                      setTreeSettings({});
                      setSelectedPath(null);
                    }}
                  />
                ))}
                {/* Utfall-label */}
                <div style={{ width: OUT_W, flexShrink: 0, textAlign: "center" }}>
                  <span style={{ fontSize: "0.625rem", fontWeight: 700, letterSpacing: "0.07em", textTransform: "uppercase", color: "#64748b" }}>Utfall</span>
                </div>
              </div>
            </SortableContext>
          </DndContext>

          {/* SVG-tre — pakket i print-area for html2canvas */}
          <div
            id="eta-print-area"
            ref={printAreaRef}
            style={{ backgroundColor: "#ffffff", display: "inline-block" }}
          >
          <svg
            width={svgW}
            height={svgH}
            style={{ display: "block" }}
            aria-label={`Hendelsestre med ${N} barrierer`}
          >
            {/* Vertikale skillelinjer */}
            {Array.from({ length: N + 1 }, (_, i) => {
              const lx = START_COL + i * COL_W;
              return <line key={`vline-${i}`} x1={lx} y1={0} x2={lx} y2={svgH} stroke="#f1f5f9" strokeWidth={1} />;
            })}
            <line x1={START_COL + N * COL_W} y1={0} x2={START_COL + N * COL_W} y2={svgH} stroke="#f1f5f9" strokeWidth={1} />

            {svgLines}
            {startEl}
            {svgNodes}
            {svgOutcomes}
          </svg>
          </div>

          {/* Hint */}
          <p style={{ fontSize: "0.65rem", color: "#94a3b8", marginTop: "0.375rem" }}>
            Klikk på en barriere-node for å redigere sannsynligheter og ruting · Dra barriere-overskriftene for å endre rekkefølgen
          </p>
        </div>
      </div>

      {/* ── Node-redigering ── */}
      {selectedNode && selectedPath !== null && (
        <NodeEditPanel
          path={selectedPath}
          depth={selectedNode.depth}
          barriereNavn={barrierer[selectedNode.depth]?.navn ?? `B${selectedNode.depth + 1}`}
          setting={getOrDefault(selectedPath)}
          onChange={(s) => updateSetting(selectedPath, s)}
          onClose={() => setSelectedPath(null)}
        />
      )}

      {/* ── Validering ── */}
      <div style={{ ...S_card, borderLeft: `4px solid ${sumOk ? "#16a34a" : "#dc2626"}` }}>
        <div style={{ display: "flex", gap: "1.5rem", flexWrap: "wrap", alignItems: "center" }}>
          <div>
            <p style={{ fontSize: "0.625rem", fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.07em", color: "#64748b", marginBottom: "2px" }}>
              Sum P(alle utfall)
            </p>
            <p style={{ fontSize: "1.5rem", fontWeight: 800, color: sumOk ? "#16a34a" : "#dc2626", margin: 0 }}>
              {fmt4(probSum)}
            </p>
            {!sumOk && (
              <p style={{ fontSize: "0.75rem", color: "#dc2626", marginTop: "2px" }}>
                ⚠ Skal være 1.0000. Sjekk sannsynlighetene.
              </p>
            )}
            {sumOk && <p style={{ fontSize: "0.75rem", color: "#16a34a", marginTop: "2px" }}>✓ Korrekt</p>}
          </div>
          <div>
            <p style={{ fontSize: "0.625rem", fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.07em", color: "#64748b", marginBottom: "2px" }}>Utfall</p>
            <p style={{ fontSize: "1.25rem", fontWeight: 800, color: "#334155", margin: 0 }}>{outcomes.length}</p>
          </div>
          <div>
            <p style={{ fontSize: "0.625rem", fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.07em", color: "#64748b", marginBottom: "2px" }}>Kritiske</p>
            <p style={{ fontSize: "1.25rem", fontWeight: 800, color: kritiskAntall > 0 ? RED : "#16a34a", margin: 0 }}>{kritiskAntall}</p>
          </div>
          <div style={{ flex: 1, minWidth: "200px" }}>
            <p style={{ fontSize: "0.625rem", fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.07em", color: "#64748b", marginBottom: "4px" }}>Utfallsfordeling</p>
            <div style={{ display: "flex", gap: "4px", flexWrap: "wrap" }}>
              {outcomes.map((o) => (
                <div key={o.path} title={`${o.label}: P=${fmt4(o.prob)}`} style={{
                  height: "20px",
                  width: `${Math.max(4, (isNaN(o.prob) ? 0 : o.prob) * 120)}px`,
                  backgroundColor: o.isKritisk ? RED : TEAL,
                  borderRadius: "3px",
                  opacity: isNaN(o.prob) ? 0.3 : 1,
                  cursor: "default",
                }} />
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* ── Vis beregning ── */}
      <div style={S_card}>
        <button
          onClick={() => setShowCalc((v) => !v)}
          style={{ width: "100%", background: "none", border: "none", cursor: "pointer", display: "flex", justifyContent: "space-between", alignItems: "center", padding: 0, fontFamily: "Manrope, sans-serif" }}
        >
          <span style={{ fontSize: "0.875rem", fontWeight: 700, color: TEAL }}>Vis beregning</span>
          <span className="material-symbols-outlined" style={{ fontSize: "18px", color: TEAL }}>
            {showCalc ? "expand_less" : "expand_more"}
          </span>
        </button>
        {showCalc && (
          <div style={{ marginTop: "1rem" }}>
            <p style={{ fontSize: "0.625rem", fontWeight: 700, letterSpacing: "0.07em", textTransform: "uppercase", color: "#64748b", marginBottom: "0.5rem" }}>
              Multiplikasjon langs grenene
            </p>
            <BlockMath math={`P(\\text{utfall}) = \\prod_{k=1}^{N} p_k^{(\\text{gren}_k)}`} />
            <BlockMath math={`\\sum_{i=1}^{n} P(\\text{utfall}_i) = ${fmt4(probSum)}`} />
            <div style={{ marginTop: "1rem" }}>
              <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "0.8rem" }}>
                <thead>
                  <tr style={{ borderBottom: "2px solid #e2e8f0" }}>
                    {["Utfall", "Sannsynlighet", "Prosent", "Kritisk"].map((h) => (
                      <th key={h} style={{ padding: "0.375rem 0.5rem", textAlign: "left", fontSize: "0.625rem", fontWeight: 700, letterSpacing: "0.06em", textTransform: "uppercase", color: "#64748b" }}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {outcomes.map((o) => (
                    <tr key={o.path} style={{ borderBottom: "1px solid #f1f5f9", backgroundColor: o.isKritisk ? "#fff0f0" : "transparent" }}>
                      <td style={{ padding: "0.3rem 0.5rem", fontSize: "0.8rem" }}>{o.label}</td>
                      <td style={{ padding: "0.3rem 0.5rem", fontFamily: "monospace", fontSize: "0.8rem" }}>{isNaN(o.prob) ? "—" : fmt4(o.prob)}</td>
                      <td style={{ padding: "0.3rem 0.5rem", fontSize: "0.8rem" }}>{isNaN(o.prob) ? "—" : fmtPct(o.prob)}</td>
                      <td style={{ padding: "0.3rem 0.5rem", fontSize: "0.8rem", color: o.isKritisk ? RED : "#16a34a", fontWeight: 700 }}>
                        {o.isKritisk ? "⚠ Ja" : "Nei"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
