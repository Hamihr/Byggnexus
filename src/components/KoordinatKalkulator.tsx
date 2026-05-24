"use client";

import { useState, useEffect, useRef, useCallback, useMemo } from "react";
import { onAuthStateChanged, type User } from "firebase/auth";
import { auth } from "@/lib/firebase";
import { useFirestoreDraft, type DraftStatus } from "@/hooks/useFirestoreDraft";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import { drawPDFHeader } from "@/lib/pdfUtils";

// ─── Types ────────────────────────────────────────────────────────────────────
type Tab = "polar" | "areal";
type Unit = "gon" | "deg" | "rad";
type Source = "rv_lh" | "xb_yb" | "dx_dy" | null;

interface Station { id: string; x: string; y: string; }

interface Row {
  uid: number; name: string; stnId: string;
  rv: string; lh: string; xb: string; yb: string; dx: string; dy: string;
  lastSource: Source;
}

interface ArealPunkt { uid: number; name: string; x: string; y: string; }

interface Meta { prosjekt: string; dato: string; ansvarlig: string; }

// ─── Polar Math ───────────────────────────────────────────────────────────────
const TWOPI = 2 * Math.PI;
const toRad = (v: number, u: Unit) =>
  u === "gon" ? v * Math.PI / 200 : u === "deg" ? v * Math.PI / 180 : v;
const fromRad = (r: number, u: Unit) =>
  u === "gon" ? r * 200 / Math.PI : u === "deg" ? r * 180 / Math.PI : r;
const normRad = (r: number) => ((r % TWOPI) + TWOPI) % TWOPI;
const normU = (v: number, u: Unit) => {
  const f = u === "gon" ? 400 : u === "deg" ? 360 : TWOPI;
  return ((v % f) + f) % f;
};
const pN = (s: string): number | null => {
  const n = parseFloat(s);
  return isNaN(n) || !isFinite(n) ? null : n;
};
const f4 = (v: number) => v.toFixed(4);
const f3 = (v: number) => v.toFixed(3);
const ul = (u: Unit) => u === "gon" ? "gon" : u === "deg" ? "°" : "rad";

interface Derived { rv: string; lh: string; xb: string; yb: string; dx: string; dy: string; }

function deriveRow(row: Row, XA: number, YA: number, u: Unit): Partial<Derived> {
  if (row.lastSource === "rv_lh") {
    const rv = pN(row.rv), lh = pN(row.lh);
    if (rv === null || lh === null) return {};
    const phi = normRad(toRad(rv, u));
    const dx = lh * Math.cos(phi);
    const dy = lh * Math.sin(phi);
    return { dx: f3(dx), dy: f3(dy), xb: f3(XA + dx), yb: f3(YA + dy) };
  }
  if (row.lastSource === "xb_yb") {
    const xb = pN(row.xb), yb = pN(row.yb);
    if (xb === null || yb === null) return {};
    const dx = xb - XA, dy = yb - YA;
    const lh = Math.sqrt(dx * dx + dy * dy);
    const rv = normU(fromRad(normRad(Math.atan2(dy, dx)), u), u);
    return { dx: f3(dx), dy: f3(dy), lh: f3(lh), rv: f4(rv) };
  }
  if (row.lastSource === "dx_dy") {
    const dx = pN(row.dx), dy = pN(row.dy);
    if (dx === null || dy === null) return {};
    const lh = Math.sqrt(dx * dx + dy * dy);
    const rv = normU(fromRad(normRad(Math.atan2(dy, dx)), u), u);
    return { lh: f3(lh), rv: f4(rv), xb: f3(XA + dx), yb: f3(YA + dy) };
  }
  return {};
}

function applyDerive(row: Row, stn: Station | undefined, u: Unit): Row {
  const XA = pN(stn?.x ?? "") ?? 0;
  const YA = pN(stn?.y ?? "") ?? 0;
  const d = deriveRow(row, XA, YA, u);
  return { ...row, ...d };
}

// ─── Gauss Arealformel ────────────────────────────────────────────────────────
interface GaussRow {
  n: number;
  name: string;
  xn: number | null;
  diff: number | null;  // Y(n+1) - Y(n-1)
  product: number | null; // Xn * diff
}

function computeGauss(punkter: ArealPunkt[]): GaussRow[] {
  const N = punkter.length;
  return punkter.map((pt, i) => {
    const xn = pN(pt.x);
    const yn1 = pN(punkter[(i + 1) % N].y);
    const yn_1 = pN(punkter[(i - 1 + N) % N].y);
    const diff = yn1 !== null && yn_1 !== null ? yn1 - yn_1 : null;
    const product = xn !== null && diff !== null ? xn * diff : null;
    return { n: i + 1, name: pt.name || `P${i + 1}`, xn, diff, product };
  });
}

// ─── Mobile Keypad ────────────────────────────────────────────────────────────
function MobileKeypad({ value, onChange, onOk, isLast }: {
  value: string; onChange: (v: string) => void; onOk: () => void; isLast: boolean;
}) {
  const press = useCallback((k: string) => {
    if (k === "⌫") { onChange(value.slice(0, -1)); return; }
    if (k === "±") { onChange(value.startsWith("-") ? value.slice(1) : "-" + value); return; }
    if (k === "." && value.includes(".")) return;
    if (k === "." && value === "") { onChange("0."); return; }
    onChange(value + k);
  }, [value, onChange]);

  const keys = ["7", "8", "9", "4", "5", "6", "1", "2", "3", "±", "0", ".", "⌫"];
  return (
    <div style={{
      position: "fixed", bottom: 0, left: 0, right: 0, zIndex: 999,
      background: "#1a1a1a", borderTop: "3px solid #005147",
      padding: "0.75rem", display: "grid", gap: "0.5rem",
      gridTemplateColumns: "repeat(3, 1fr)",
      boxShadow: "0 -8px 32px rgba(0,0,0,0.5)",
    }}>
      {keys.map(k => (
        <button key={k} onPointerDown={e => { e.preventDefault(); press(k); }}
          style={{
            padding: "0.9rem", background: k === "⌫" ? "#333" : "#2a2a2a",
            color: "#fff", border: "1px solid #444", borderRadius: "0.5rem",
            fontSize: "1.1rem", fontWeight: 600, fontFamily: "monospace",
            cursor: "pointer", touchAction: "manipulation",
          }}>{k}</button>
      ))}
      <button onPointerDown={e => { e.preventDefault(); onOk(); }}
        style={{
          padding: "0.9rem", background: "#005147", color: "#fff",
          border: "none", borderRadius: "0.5rem", fontSize: "0.9rem",
          fontWeight: 700, gridColumn: "1 / -1", cursor: "pointer", touchAction: "manipulation",
        }}>
        {isLast ? "OK — Neste rad ↵" : "OK ✓"}
      </button>
    </div>
  );
}

// ─── Polar PDF Export ─────────────────────────────────────────────────────────
async function exportPolarPDF(
  stations: Station[], rows: Row[], unit: Unit, meta: Meta
) {
  const doc = new jsPDF({ orientation: "landscape", format: "a4" });
  const margin = 14;
  const W = doc.internal.pageSize.getWidth();
  const H = doc.internal.pageSize.getHeight();

  drawPDFHeader(doc, "Koordinatberegning — Polarmåling", meta.dato, W);

  doc.setTextColor(30, 30, 30); doc.setFontSize(8); doc.setFont("helvetica", "normal");
  let y = 24;
  [
    ["Prosjekt:", meta.prosjekt || "—"],
    ["Ansvarlig:", meta.ansvarlig || "—"],
    ["Enhet:", unit === "gon" ? "Gon (400)" : unit === "deg" ? "Grad (360°)" : "Rad (2π)"],
  ].forEach(([k, v]) => {
    doc.setFont("helvetica", "bold"); doc.text(k, margin, y);
    doc.setFont("helvetica", "normal"); doc.text(v, 45, y);
    y += 5;
  });

  doc.setFont("helvetica", "bold"); doc.setFontSize(8);
  doc.text("Stasjoner (oppstillingspunkt):", margin, y + 3);
  autoTable(doc, {
    startY: y + 6,
    head: [["Stasjons-ID", "XA (Nord) [m]", "YA (Øst) [m]"]],
    body: stations.filter(s => s.id).map(s => [s.id, s.x || "—", s.y || "—"]),
    styles: { fontSize: 8, cellPadding: 2 },
    headStyles: { fillColor: [0, 61, 53], textColor: [255, 255, 255] },
    margin: { left: margin, right: margin },
    tableWidth: 120,
  });

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const afterStn = (doc as any).lastAutoTable?.finalY ?? y + 20;

  doc.setFont("helvetica", "bold"); doc.setFontSize(8);
  doc.text("Målepunkter:", margin, afterStn + 6);
  const exportStationIds = new Set(stations.map(s => s.id));
  const tableBody = rows
    .filter(r => r.name || r.rv || r.xb || r.lh)
    .map(r => {
      const stnOk = !r.stnId || exportStationIds.has(r.stnId);
      return [
        r.name || "—",
        stnOk ? (r.stnId || "—") : `⚠ ${r.stnId}`,
        stnOk ? (r.xb || "—") : "—",
        stnOk ? (r.yb || "—") : "—",
        r.rv || "—",
        r.lh || "—",
        stnOk ? (r.dx || "—") : "—",
        stnOk ? (r.dy || "—") : "—",
      ];
    });

  autoTable(doc, {
    startY: afterStn + 9,
    head: [["Pkt", "Stn", "XB (Nord)", "YB (Øst)", `rv [${ul(unit)}]`, "Lh [m]", "ΔX", "ΔY"]],
    body: tableBody.length > 0 ? tableBody : [["—", "—", "—", "—", "—", "—", "—", "—"]],
    styles: { fontSize: 8, cellPadding: 2.5 },
    headStyles: { fillColor: [0, 81, 71], textColor: [255, 255, 255], fontStyle: "bold", halign: "center" },
    alternateRowStyles: { fillColor: [248, 252, 251] },
    columnStyles: {
      0: { fontStyle: "bold" },
      2: { halign: "right" }, 3: { halign: "right" },
      4: { halign: "right" }, 5: { halign: "right" },
      6: { halign: "right" }, 7: { halign: "right" },
    },
    margin: { left: margin, right: margin },
  });

  doc.setFontSize(7); doc.setFont("helvetica", "normal"); doc.setTextColor(100);
  doc.text("Kontrollert av:", margin, H - 14);
  doc.line(42, H - 14, 110, H - 14);
  doc.text("Dato:", 118, H - 14);
  doc.line(130, H - 14, 175, H - 14);
  doc.text("X=Nord · Y=Øst · ΔX=Lh·cos(rv) · ΔY=Lh·sin(rv) | ByggNexus", W / 2, H - 7, { align: "center" });

  doc.save(`polarmaling_${meta.prosjekt || "skjema"}.pdf`);
}

// ─── Areal PDF Export ─────────────────────────────────────────────────────────
function exportArealPDF(
  punkter: ArealPunkt[],
  gaussRows: GaussRow[],
  sumP: number,
  sumQ: number,
  areal: number,
  meta: Meta,
  sumDiffPos = 0,
  sumDiffNeg = 0
) {
  const doc = new jsPDF({ orientation: "portrait", format: "a4" });
  const margin = 14;
  const W = doc.internal.pageSize.getWidth();
  const H = doc.internal.pageSize.getHeight();

  drawPDFHeader(doc, "Koordinatberegning — Arealberegning", meta.dato, W);

  doc.setTextColor(30, 30, 30); doc.setFontSize(8);
  let y = 24;
  [
    ["Prosjekt:", meta.prosjekt || "—"],
    ["Ansvarlig:", meta.ansvarlig || "—"],
  ].forEach(([k, v]) => {
    doc.setFont("helvetica", "bold"); doc.text(k, margin, y);
    doc.setFont("helvetica", "normal"); doc.text(v, 40, y);
    y += 5;
  });

  y += 3;
  doc.setFont("helvetica", "bold"); doc.setFontSize(8.5);
  doc.setTextColor(0, 81, 71);
  doc.text("Grensepunkter — Koordinater", margin, y);
  y += 4;

  autoTable(doc, {
    startY: y,
    head: [["Pkt", "X — Nord [m]", "Y — Øst [m]"]],
    body: punkter.map((p, i) => [p.name || `P${i + 1}`, p.x || "—", p.y || "—"]),
    styles: { fontSize: 8, cellPadding: 2.5 },
    headStyles: { fillColor: [0, 81, 71], textColor: [255, 255, 255], fontStyle: "bold" },
    alternateRowStyles: { fillColor: [248, 252, 251] },
    columnStyles: {
      0: { fontStyle: "bold", halign: "center", cellWidth: 30 },
      1: { halign: "right" },
      2: { halign: "right" },
    },
    margin: { left: margin, right: margin },
  });

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  y = (doc as any).lastAutoTable.finalY + 10;
  doc.setFont("helvetica", "bold"); doc.setFontSize(8.5);
  doc.setTextColor(0, 81, 71);
  doc.text("Gauss Arealformel — Mellomregning", margin, y);
  y += 4;
  doc.setFont("helvetica", "normal"); doc.setFontSize(6.5); doc.setTextColor(110, 110, 110);
  doc.text(
    "Formel: A = 0,5 · |Σp − Σq|    der    diff = Y(n+1) − Y(n-1)    og    produkt = Xn · diff",
    margin, y
  );
  y += 6;

  autoTable(doc, {
    startY: y,
    head: [
      [
        { content: "Nr (n)", rowSpan: 2, styles: { valign: "middle", halign: "center" } },
        { content: "Xn", rowSpan: 2, styles: { valign: "middle", halign: "right" } },
        { content: "Y(n+1) − Y(n-1)", colSpan: 2, styles: { halign: "center" } },
        { content: "Xn · (Y(n+1) − Y(n-1))", colSpan: 2, styles: { halign: "center" } },
      ],
      [
        { content: "+ (positiv)", styles: { halign: "right" } },
        { content: "− (negativ)", styles: { halign: "right" } },
        { content: "p (+)", styles: { halign: "right" } },
        { content: "q (−)", styles: { halign: "right" } },
      ],
    ],
    body: [
      ...gaussRows.map(row => {
        const xn = row.xn !== null ? f3(row.xn) : "—";
        const dPos = row.diff !== null && row.diff >= 0 ? f3(row.diff) : "—";
        const dNeg = row.diff !== null && row.diff < 0 ? f3(Math.abs(row.diff)) : "—";
        const pPos = row.product !== null && row.product >= 0 ? f3(row.product) : "—";
        const pNeg = row.product !== null && row.product < 0 ? f3(Math.abs(row.product)) : "—";
        return [row.name, xn, dPos, dNeg, pPos, pNeg];
      }),
      [
        { content: "Σ", styles: { fontStyle: "bold", halign: "center", fillColor: [240, 248, 246] } },
        { content: "—", styles: { halign: "right", fillColor: [240, 248, 246] } },
        { content: f3(sumDiffPos), styles: { fontStyle: "bold", halign: "right", fillColor: [240, 248, 246] } },
        { content: f3(sumDiffNeg), styles: { fontStyle: "bold", halign: "right", fillColor: [240, 248, 246] } },
        { content: f3(sumP), styles: { fontStyle: "bold", halign: "right", fillColor: [240, 248, 246] } },
        { content: f3(sumQ), styles: { fontStyle: "bold", halign: "right", fillColor: [240, 248, 246] } },
      ],
    ],
    styles: { fontSize: 7.5, cellPadding: 2 },
    headStyles: { fillColor: [0, 81, 71], textColor: [255, 255, 255], fontStyle: "bold" },
    alternateRowStyles: { fillColor: [248, 252, 251] },
    columnStyles: {
      0: { fontStyle: "bold", halign: "center", cellWidth: 24 },
      1: { halign: "right", cellWidth: 28 },
      2: { halign: "right" },
      3: { halign: "right" },
      4: { halign: "right" },
      5: { halign: "right" },
    },
    margin: { left: margin, right: margin },
  });

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  y = (doc as any).lastAutoTable.finalY + 10;

  // Result box
  const boxH = 26;
  doc.setFillColor(240, 248, 246);
  doc.roundedRect(margin, y, W - 2 * margin, boxH, 3, 3, "F");
  doc.setDrawColor(0, 81, 71);
  doc.setLineWidth(0.5);
  doc.roundedRect(margin, y, W - 2 * margin, boxH, 3, 3, "S");

  doc.setTextColor(0, 81, 71);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(15);
  doc.text(`A = ${f3(areal)} m²`, W / 2, y + 11, { align: "center" });

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.setTextColor(80, 80, 80);
  doc.text(`= ${(areal / 1000).toFixed(3)} dekar`, W / 2, y + 19, { align: "center" });

  // Formula derivation
  y += boxH + 8;
  doc.setFontSize(7); doc.setFont("helvetica", "normal"); doc.setTextColor(130, 130, 130);
  doc.text(
    `A = 0,5 · |${f3(sumP)} − ${f3(sumQ)}| = 0,5 · ${f3(Math.abs(sumP - sumQ))} = ${f3(areal)} m²`,
    margin, y
  );

  // Signature line
  doc.setFontSize(7); doc.setTextColor(100, 100, 100);
  doc.text("Kontrollert av:", margin, H - 14);
  doc.line(42, H - 14, 110, H - 14);
  doc.text("Dato:", 118, H - 14);
  doc.line(130, H - 14, 165, H - 14);
  doc.text(
    "Gauss arealformel: A = ½·|Σ Xn·(Y(n+1)−Y(n-1))| | ByggNexus",
    W / 2, H - 7, { align: "center" }
  );

  doc.save(`arealberegning_${meta.prosjekt || "skjema"}.pdf`);
}

// ─── Helpers ──────────────────────────────────────────────────────────────────
const mkRow = (uid: number, stnId = ""): Row => ({
  uid, name: "", stnId,
  rv: "", lh: "", xb: "", yb: "", dx: "", dy: "",
  lastSource: null,
});
const mkArealPunkt = (uid: number): ArealPunkt => ({ uid, name: "", x: "", y: "" });

const TEAL = "#005147";
const TEAL_D = "#003d35";
const TEAL_L = "#f0f7f6";
const BORDER = "rgba(0,81,71,0.13)";
const CARD: React.CSSProperties = {
  background: "#fff", borderRadius: "1rem",
  boxShadow: "0 2px 12px rgba(0,81,71,0.08), 0 1px 4px rgba(0,81,71,0.04)",
  overflow: "hidden", marginBottom: "1rem",
};

// ─── Main Component ───────────────────────────────────────────────────────────
export default function KoordinatKalkulator() {
  const [activeTab, setActiveTab] = useState<Tab>("polar");
  const [unit, setUnit] = useState<Unit>("gon");
  const [fieldMode, setFieldMode] = useState(false);
  const [isMobile, setIsMobile] = useState(false);

  // ── Polar state ──
  const [stations, setStations] = useState<Station[]>([
    { id: "A", x: "", y: "" },
    { id: "B", x: "", y: "" },
  ]);
  const [rows, setRows] = useState<Row[]>([
    mkRow(1, "A"), mkRow(2, "A"), mkRow(3, "A"),
  ]);
  const [nextUid, setNextUid] = useState(4);

  // ── Areal state ──
  const [arealPunkter, setArealPunkter] = useState<ArealPunkt[]>([
    mkArealPunkt(1), mkArealPunkt(2), mkArealPunkt(3),
  ]);
  const [arealNextUid, setArealNextUid] = useState(4);

  // ── Shared meta ──
  const [meta, setMeta] = useState<Meta>({
    prosjekt: "", dato: new Date().toISOString().slice(0, 10), ansvarlig: "",
  });

  // ── Keypad state ──
  const [kp, setKp] = useState<{
    getter: () => string;
    setter: (v: string) => void;
    onOk: () => void;
    isLast: boolean;
  } | null>(null);

  const rowRefs = useRef<Record<string, HTMLInputElement | null>>({});
  const arealRefs = useRef<Record<string, HTMLInputElement | null>>({});

  // ── Mobile detect ──
  useEffect(() => {
    const check = () => setIsMobile(window.innerWidth < 768);
    check();
    window.addEventListener("resize", check);
    return () => window.removeEventListener("resize", check);
  }, []);

  const [user, setUser] = useState<User | null>(null);
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, setUser);
    return () => unsub();
  }, []);

  const draftData = useMemo(() => ({
    activeTab, stations, rows, nextUid, meta, unit, arealPunkter, arealNextUid,
  }), [activeTab, stations, rows, nextUid, meta, unit, arealPunkter, arealNextUid]);

  const handleDraftLoad = useCallback((draft: Partial<typeof draftData>) => {
    if (draft.activeTab) setActiveTab(draft.activeTab);
    if (Array.isArray(draft.stations)) setStations(draft.stations);
    if (Array.isArray(draft.rows)) setRows(draft.rows);
    if (draft.nextUid !== undefined) setNextUid(draft.nextUid);
    if (draft.meta) setMeta(draft.meta);
    if (draft.unit) setUnit(draft.unit);
    if (Array.isArray(draft.arealPunkter)) setArealPunkter(draft.arealPunkter);
    if (draft.arealNextUid !== undefined) setArealNextUid(draft.arealNextUid);
  }, []);

  const draftStatus: DraftStatus = useFirestoreDraft(
    "koordinat", user?.uid ?? null, draftData, handleDraftLoad
  );

  // ── sessionStorage (bump version to v4 due to meta rename) ──
  useEffect(() => {
    try {
      const s = sessionStorage.getItem("koordinat-v4");
      if (s) {
        const d = JSON.parse(s);
        if (d.activeTab) setActiveTab(d.activeTab);
        if (d.stations) setStations(d.stations);
        if (d.rows) setRows(d.rows);
        if (d.nextUid) setNextUid(d.nextUid);
        if (d.meta) setMeta(d.meta);
        if (d.unit) setUnit(d.unit);
        if (d.arealPunkter) setArealPunkter(d.arealPunkter);
        if (d.arealNextUid) setArealNextUid(d.arealNextUid);
      }
    } catch { /* ignore */ }
  }, []);

  useEffect(() => {
    try { sessionStorage.setItem("koordinat-v4", JSON.stringify(draftData)); }
    catch { /* ignore */ }
  }, [draftData]);

  // ── Recompute polar rows when unit changes ──
  useEffect(() => {
    setRows(rs => rs.map(r => {
      const stn = stations.find(s => s.id === r.stnId);
      return applyDerive(r, stn, unit);
    }));
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [unit]);

  // ── Gauss computation (live) ──
  const gaussRows = useMemo(() => {
    if (arealPunkter.length < 3) return [];
    return computeGauss(arealPunkter);
  }, [arealPunkter]);

  const allArealValid = useMemo(
    () => arealPunkter.length >= 3 && arealPunkter.every(p => pN(p.x) !== null && pN(p.y) !== null),
    [arealPunkter]
  );

  const arealResult = useMemo(() => {
    if (!allArealValid) return null;
    let sumP = 0, sumQ = 0, sumDiffPos = 0, sumDiffNeg = 0;
    gaussRows.forEach(r => {
      if (r.product !== null) {
        if (r.product >= 0) sumP += r.product;
        else sumQ += Math.abs(r.product);
      }
      if (r.diff !== null) {
        if (r.diff >= 0) sumDiffPos += r.diff;
        else sumDiffNeg += Math.abs(r.diff);
      }
    });
    return { sumP, sumQ, sumDiffPos, sumDiffNeg, areal: 0.5 * Math.abs(sumP - sumQ) };
  }, [gaussRows, allArealValid]);

  // ── Station helpers ──
  const updateStation = (idx: number, field: keyof Station, val: string) => {
    setStations(ss => {
      const next = ss.map((s, i) => i === idx ? { ...s, [field]: val } : s);
      const stnId = next[idx].id;
      setRows(rs => rs.map(r => {
        if (r.stnId !== stnId) return r;
        return applyDerive(r, next[idx], unit);
      }));
      return next;
    });
  };
  const addStation = () => {
    const id = String.fromCharCode(65 + stations.length) || `S${stations.length + 1}`;
    setStations(ss => [...ss, { id, x: "", y: "" }]);
  };
  const delStation = (idx: number) => setStations(ss => ss.filter((_, i) => i !== idx));

  // ── Row helpers ──
  const changeField = useCallback((uid: number, field: keyof Row, val: string) => {
    setRows(rs => rs.map(r => {
      if (r.uid !== uid) return r;
      const source: Source =
        field === "rv" || field === "lh" ? "rv_lh" :
        field === "xb" || field === "yb" ? "xb_yb" :
        field === "dx" || field === "dy" ? "dx_dy" :
        r.lastSource;
      const updated = { ...r, [field]: val, lastSource: source };
      const stn = stations.find(s => s.id === updated.stnId);
      return applyDerive(updated, stn, unit);
    }));
  }, [stations, unit]);

  const changeStn = (uid: number, stnId: string) => {
    setRows(rs => rs.map(r => {
      if (r.uid !== uid) return r;
      const stn = stations.find(s => s.id === stnId);
      return applyDerive({ ...r, stnId }, stn, unit);
    }));
  };

  const addRow = useCallback(() => {
    const defaultStn = stations[0]?.id ?? "";
    setRows(rs => [...rs, mkRow(nextUid, defaultStn)]);
    setNextUid(n => n + 1);
  }, [nextUid, stations]);

  const delRow = (uid: number) => setRows(rs => rs.filter(r => r.uid !== uid));

  const handleLastField = useCallback((rowIdx: number) => {
    if (rowIdx === rows.length - 1) {
      const newUid = nextUid;
      const defaultStn = stations[0]?.id ?? "";
      setRows(rs => [...rs, mkRow(newUid, defaultStn)]);
      setNextUid(n => n + 1);
      setTimeout(() => rowRefs.current[`name_${newUid}`]?.focus(), 60);
    } else {
      rowRefs.current[`name_${rows[rowIdx + 1].uid}`]?.focus();
    }
    setKp(null);
  }, [rows, nextUid, stations]);

  // ── ArealPunkt helpers ──
  const updateArealPunkt = useCallback((uid: number, field: keyof ArealPunkt, val: string) => {
    setArealPunkter(ps => ps.map(p => p.uid === uid ? { ...p, [field]: val } : p));
  }, []);

  const addArealPunkt = useCallback(() => {
    setArealPunkter(ps => [...ps, mkArealPunkt(arealNextUid)]);
    setArealNextUid(n => n + 1);
  }, [arealNextUid]);

  const delArealPunkt = (uid: number) =>
    setArealPunkter(ps => ps.filter(p => p.uid !== uid));

  const handleArealLastField = useCallback((idx: number) => {
    if (idx === arealPunkter.length - 1) {
      const newUid = arealNextUid;
      setArealPunkter(ps => [...ps, mkArealPunkt(newUid)]);
      setArealNextUid(n => n + 1);
      setTimeout(() => arealRefs.current[`name_${newUid}`]?.focus(), 60);
    } else {
      arealRefs.current[`name_${arealPunkter[idx + 1].uid}`]?.focus();
    }
    setKp(null);
  }, [arealPunkter, arealNextUid]);

  // ── Keypad helper ──
  const openKp = useCallback((
    getter: () => string, setter: (v: string) => void,
    onOk: () => void, isLast: boolean
  ) => {
    if (isMobile) setKp({ getter, setter, onOk, isLast });
  }, [isMobile]);

  // ── Station ID set ──
  const stationIdSet = new Set(stations.map(s => s.id));
  const hasMissingStations = rows.some(r => r.stnId !== "" && !stationIdSet.has(r.stnId));

  // ── Reset ──
  const resetPolar = () => {
    if (!confirm("Tøm Polarmåling og start på nytt?")) return;
    setStations([{ id: "A", x: "", y: "" }, { id: "B", x: "", y: "" }]);
    setRows([mkRow(1, "A"), mkRow(2, "A"), mkRow(3, "A")]);
    setNextUid(4);
  };
  const resetAreal = () => {
    if (!confirm("Tøm Arealberegning og start på nytt?")) return;
    setArealPunkter([mkArealPunkt(1), mkArealPunkt(2), mkArealPunkt(3)]);
    setArealNextUid(4);
  };

  // ── Styles ──
  const bg = fieldMode ? "#fff" : "#fdfcfb";
  const txt = fieldMode ? "#000" : "#1a1a1a";
  const bord = fieldMode ? "#000" : BORDER;

  const inputSt: React.CSSProperties = {
    width: "100%", border: "none", background: "transparent",
    fontFamily: "'Courier New', monospace", fontSize: "0.78rem",
    color: txt, outline: "none", padding: "0.25rem 0.35rem", textAlign: "right",
  };

  const ulInputSt: React.CSSProperties = {
    width: "100%", border: "none",
    borderBottom: `1.5px solid ${fieldMode ? "rgba(0,0,0,0.4)" : "rgba(0,81,71,0.28)"}`,
    background: "transparent",
    fontFamily: "'Courier New', monospace", fontSize: "0.82rem",
    color: txt, outline: "none", padding: "0.22rem 0.3rem", textAlign: "right",
  };

  const cellSt = (isSource: boolean): React.CSSProperties => ({
    borderRight: `1px solid ${bord}`, borderBottom: `1px solid ${bord}`,
    padding: 0, minWidth: "78px",
    background: isSource
      ? (fieldMode ? "#fffff0" : "#fffbeb")
      : (fieldMode ? "#f8f8f8" : "#f8fcfb"),
  });

  const thSt: React.CSSProperties = {
    background: TEAL, color: "#fff", fontWeight: 700,
    padding: "0.4rem 0.4rem 0.1rem", textAlign: "center",
    borderRight: "1px solid rgba(255,255,255,0.18)",
    fontFamily: "'Courier New', monospace", fontSize: "0.82rem",
  };
  const th2St: React.CSSProperties = {
    background: TEAL_D, color: "rgba(255,255,255,0.7)",
    padding: "0.1rem 0.4rem 0.4rem", textAlign: "center",
    borderRight: "1px solid rgba(255,255,255,0.12)",
    fontSize: "0.58rem", fontWeight: 400, fontFamily: "'Courier New', monospace",
  };
  const gaussThSt: React.CSSProperties = {
    background: TEAL, color: "#fff", fontWeight: 700,
    padding: "0.45rem 0.6rem", textAlign: "center",
    borderRight: "1px solid rgba(255,255,255,0.18)",
    fontFamily: "'Courier New', monospace", fontSize: "0.75rem",
    verticalAlign: "middle",
  };
  const gaussTh2St: React.CSSProperties = {
    background: TEAL_D, color: "rgba(255,255,255,0.9)",
    padding: "0.3rem 0.6rem", textAlign: "right",
    borderRight: "1px solid rgba(255,255,255,0.12)",
    fontSize: "0.7rem", fontWeight: 600, fontFamily: "'Courier New', monospace",
  };

  // ── numInput helper (polar) ──
  const numInput = (
    row: Row,
    field: "rv" | "lh" | "xb" | "yb" | "dx" | "dy",
    placeholder: string,
    rowIdx: number,
    isLastField = false
  ) => {
    const sourceGroup: Source =
      field === "rv" || field === "lh" ? "rv_lh" :
      field === "xb" || field === "yb" ? "xb_yb" : "dx_dy";
    const isSource = row.lastSource === sourceGroup;
    const val = (row as unknown as Record<string, string>)[field];
    return (
      <td style={cellSt(isSource)}>
        <input
          type={isMobile ? "text" : "number"}
          readOnly={isMobile}
          value={val}
          onChange={e => !isMobile && changeField(row.uid, field, e.target.value)}
          onFocus={() => openKp(
            () => (rows.find(r => r.uid === row.uid) as unknown as Record<string, string>)[field] ?? "",
            v => changeField(row.uid, field, v),
            () => { if (isLastField) handleLastField(rowIdx); else setKp(null); },
            isLastField
          )}
          onKeyDown={isLastField ? e => {
            if ((e.key === "Enter" || e.key === "Tab") && !e.shiftKey) {
              e.preventDefault(); handleLastField(rowIdx);
            }
          } : undefined}
          placeholder={placeholder}
          style={{
            ...inputSt,
            color: isSource ? (fieldMode ? "#92400e" : "#b45309") : txt,
            fontWeight: isSource ? 600 : 400,
          }}
        />
      </td>
    );
  };

  // ── arealNumInput helper ──
  const arealNumInput = (
    punkt: ArealPunkt,
    field: "x" | "y",
    idx: number,
    isLastField = false
  ) => (
    <td style={{
      borderBottom: `1px solid ${bord}`,
      borderRight: `1px solid ${bord}`,
      padding: "0.05rem 0.5rem 0.05rem 0.3rem",
    }}>
      <input
        type={isMobile ? "text" : "number"}
        readOnly={isMobile}
        value={punkt[field]}
        onChange={e => !isMobile && updateArealPunkt(punkt.uid, field, e.target.value)}
        onFocus={() => openKp(
          () => arealPunkter.find(p => p.uid === punkt.uid)?.[field] ?? "",
          v => updateArealPunkt(punkt.uid, field, v),
          () => { if (isLastField) handleArealLastField(idx); else setKp(null); },
          isLastField
        )}
        onKeyDown={isLastField ? e => {
          if ((e.key === "Enter" || e.key === "Tab") && !e.shiftKey) {
            e.preventDefault(); handleArealLastField(idx);
          }
        } : undefined}
        placeholder="0.000"
        style={ulInputSt}
      />
    </td>
  );

  // ── Draft indicator ──
  const draftBadge = (
    user && draftStatus !== "idle" ? (
      <span style={{
        fontSize: "0.65rem", color: draftStatus === "saved" ? "#16a34a" : "#94a3b8",
        display: "flex", alignItems: "center", gap: "0.25rem",
      }}>
        <span className="material-symbols-outlined" style={{ fontSize: "13px" }}>
          {draftStatus === "saved" ? "cloud_done" : "cloud_sync"}
        </span>
        {draftStatus === "saving" ? "Lagrer kladd…" : "Kladd lagret"}
      </span>
    ) : null
  );

  return (
    <div style={{ minHeight: "100vh", background: bg, color: txt, paddingBottom: kp ? "280px" : "2rem" }}>

      {/* ── Top bar ── */}
      <div style={{
        background: TEAL, color: "#fff",
        padding: "0.7rem 1rem 0.6rem",
        display: "flex", alignItems: "center", justifyContent: "space-between",
        flexWrap: "wrap", gap: "0.5rem",
        borderBottom: "4px solid rgba(255,255,255,0.08)",
      }}>
        <div>
          <div style={{ fontSize: "0.58rem", letterSpacing: "0.12em", textTransform: "uppercase", opacity: 0.75 }}>
            ByggNexus
          </div>
          <div style={{ fontSize: "1rem", fontWeight: 700 }}>
            Koordinatberegning — {activeTab === "polar" ? "Polarmåling" : "Arealberegning"}
          </div>
          <div style={{ fontSize: "0.62rem", opacity: 0.8, marginTop: "0.1rem" }}>
            {activeTab === "polar"
              ? "X = Nord · Y = Øst · ΔX = Lh·cos(rv) · ΔY = Lh·sin(rv)"
              : "Gauss arealformel · A = ½·|Σ Xn·(Y(n+1)−Y(n-1))|"}
          </div>
        </div>
        <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap", alignItems: "center" }}>
          {/* Unit selector — polar only */}
          {activeTab === "polar" && (
            <div style={{ display: "flex", background: "rgba(255,255,255,0.14)", borderRadius: "0.5rem", padding: "2px" }}>
              {(["gon", "deg", "rad"] as Unit[]).map(u => (
                <button key={u} onClick={() => setUnit(u)}
                  style={{
                    padding: "0.22rem 0.55rem", borderRadius: "0.4rem", border: "none",
                    background: unit === u ? "#fff" : "transparent",
                    color: unit === u ? TEAL : "#fff",
                    fontWeight: unit === u ? 700 : 400, fontSize: "0.72rem", cursor: "pointer",
                  }}>
                  {u === "gon" ? "Gon" : u === "deg" ? "Grad" : "Rad"}
                </button>
              ))}
            </div>
          )}
          {/* Felt-modus */}
          <button onClick={() => setFieldMode(f => !f)}
            style={{
              background: fieldMode ? "#fff" : "rgba(255,255,255,0.14)",
              color: fieldMode ? TEAL : "#fff", border: "none",
              borderRadius: "0.5rem", padding: "0.28rem 0.6rem",
              fontWeight: 600, fontSize: "0.72rem", cursor: "pointer",
              display: "flex", alignItems: "center", gap: "0.3rem",
            }}>
            <span className="material-symbols-outlined" style={{ fontSize: "15px" }}>wb_sunny</span>
            Felt
          </button>
        </div>
      </div>

      {/* ── Tab switcher ── */}
      <div style={{
        background: TEAL_D,
        display: "flex", gap: 0,
        borderBottom: "2px solid rgba(0,0,0,0.18)",
        padding: "0 1rem",
      }}>
        {(["polar", "areal"] as Tab[]).map(tab => (
          <button key={tab} onClick={() => setActiveTab(tab)}
            style={{
              padding: "0.6rem 1.1rem",
              background: "transparent",
              color: activeTab === tab ? "#fff" : "rgba(255,255,255,0.5)",
              border: "none",
              borderBottom: activeTab === tab ? "2.5px solid #fff" : "2.5px solid transparent",
              fontWeight: activeTab === tab ? 700 : 400,
              fontSize: "0.82rem", cursor: "pointer",
              marginBottom: "-2px",
              letterSpacing: "0.02em",
              transition: "color 0.15s",
              display: "flex", alignItems: "center", gap: "0.4rem",
            }}>
            <span className="material-symbols-outlined" style={{ fontSize: "15px" }}>
              {tab === "polar" ? "my_location" : "straighten"}
            </span>
            {tab === "polar" ? "Polarmåling" : "Arealberegning"}
          </button>
        ))}
      </div>

      <div style={{ maxWidth: "1100px", margin: "0 auto", padding: "1rem" }}>

        {/* ── Prosjektinfo (shared) ── */}
        <div style={{ ...CARD, padding: "0.75rem 1rem" }}>
          <div style={{
            fontSize: "0.58rem", fontWeight: 700, color: TEAL,
            letterSpacing: ".12em", textTransform: "uppercase", marginBottom: "0.5rem",
          }}>
            Prosjektinformasjon
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(150px,1fr))", gap: "0.6rem" }}>
            {[
              { label: "Prosjektnavn", key: "prosjekt" as const, type: "text" },
              { label: "Dato", key: "dato" as const, type: "date" },
              { label: "Ansvarlig", key: "ansvarlig" as const, type: "text" },
            ].map(({ label, key, type }) => (
              <label key={key} style={{ display: "flex", flexDirection: "column", gap: "0.18rem" }}>
                <span style={{ fontSize: "0.6rem", color: "#64748b", fontWeight: 600, letterSpacing: "0.06em" }}>
                  {label}
                </span>
                <input
                  type={type}
                  value={meta[key]}
                  onChange={e => setMeta(m => ({ ...m, [key]: e.target.value }))}
                  style={{
                    border: `1px solid ${bord}`, borderRadius: "0.4rem",
                    padding: "0.3rem 0.45rem", fontSize: "0.8rem",
                    background: bg, color: txt, outline: "none",
                  }}
                />
              </label>
            ))}
          </div>
        </div>

        {/* ═══════════════ POLAR TAB ═══════════════ */}
        {activeTab === "polar" && (
          <>
            {/* Stasjonstabell */}
            <div style={{ ...CARD }}>
              <div style={{
                background: TEAL_L, padding: "0.55rem 1rem",
                display: "flex", alignItems: "center", justifyContent: "space-between",
              }}>
                <div style={{
                  fontSize: "0.58rem", fontWeight: 700, color: TEAL,
                  letterSpacing: ".12em", textTransform: "uppercase",
                }}>
                  Stasjonstabell — Oppstillingspunkt
                </div>
              </div>
              <div style={{ overflowX: "auto" }}>
                <table style={{ borderCollapse: "collapse", width: "100%", minWidth: "360px" }}>
                  <thead>
                    <tr>
                      {["Stasjons-ID", "XA (Nord) [m]", "YA (Øst) [m]", ""].map((h, i) => (
                        <th key={i} style={{
                          ...thSt, fontSize: "0.75rem", padding: "0.4rem 0.6rem",
                          width: i === 3 ? "36px" : "auto",
                        }}>{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {stations.map((stn, idx) => (
                      <tr key={idx} style={{ background: idx % 2 === 0 ? "#fff" : "#fafffe" }}>
                        <td style={{ border: `1px solid ${bord}`, padding: 0 }}>
                          <input type="text" value={stn.id}
                            onChange={e => updateStation(idx, "id", e.target.value)}
                            style={{ ...inputSt, textAlign: "left", fontWeight: 700, color: TEAL }}
                            placeholder="A" />
                        </td>
                        {(["x", "y"] as (keyof Station)[]).map(f => (
                          <td key={f} style={{ border: `1px solid ${bord}`, padding: 0 }}>
                            <input
                              type={isMobile ? "text" : "number"}
                              readOnly={isMobile}
                              value={stn[f]}
                              onChange={e => !isMobile && updateStation(idx, f, e.target.value)}
                              onFocus={() => openKp(
                                () => stations[idx][f],
                                v => updateStation(idx, f, v),
                                () => setKp(null),
                                false
                              )}
                              placeholder="0.000"
                              style={inputSt}
                            />
                          </td>
                        ))}
                        <td style={{ border: `1px solid ${bord}`, textAlign: "center", padding: "0.15rem" }}>
                          <button onClick={() => delStation(idx)} disabled={stations.length <= 1}
                            style={{
                              background: "none", border: "none", cursor: "pointer",
                              color: stations.length <= 1 ? "#cbd5e1" : "#ef4444", padding: "0.15rem",
                            }}>
                            <span className="material-symbols-outlined" style={{ fontSize: "15px" }}>delete</span>
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div style={{ padding: "0.6rem 1rem" }}>
                <button onClick={addStation} style={{
                  background: TEAL_L, color: TEAL,
                  border: `1px solid rgba(0,81,71,0.2)`, borderRadius: "0.45rem",
                  padding: "0.35rem 0.75rem", fontWeight: 600, fontSize: "0.75rem",
                  cursor: "pointer", display: "flex", alignItems: "center", gap: "0.3rem",
                }}>
                  <span className="material-symbols-outlined" style={{ fontSize: "14px" }}>add</span>
                  Legg til stasjon
                </button>
              </div>
            </div>

            {/* Legende */}
            <div style={{ display: "flex", gap: "1.25rem", marginBottom: "0.6rem", flexWrap: "wrap" }}>
              {[
                { col: "#fffbeb", border: "#b45309", label: "Felt brukeren har tastet inn (kilde)" },
                { col: "#f8fcfb", border: BORDER, label: "Automatisk beregnet" },
              ].map(({ col, border, label }) => (
                <div key={label} style={{ display: "flex", alignItems: "center", gap: "0.4rem", fontSize: "0.68rem", color: "#64748b" }}>
                  <div style={{ width: "14px", height: "14px", background: col, border: `1.5px solid ${border}`, borderRadius: "3px" }} />
                  {label}
                </div>
              ))}
            </div>

            {/* Hovedtabell */}
            <div style={{ ...CARD }}>
              <div style={{ overflowX: "auto", WebkitOverflowScrolling: "touch" }}>
                <table style={{ borderCollapse: "collapse", width: "100%", minWidth: "720px", tableLayout: "fixed" }}>
                  <colgroup>
                    <col style={{ width: "100px" }} />
                    <col style={{ width: "70px" }} />
                    <col style={{ width: "88px" }} /><col style={{ width: "88px" }} />
                    <col style={{ width: "82px" }} /><col style={{ width: "78px" }} />
                    <col style={{ width: "80px" }} /><col style={{ width: "80px" }} />
                    <col style={{ width: "34px" }} />
                  </colgroup>
                  <thead>
                    <tr>
                      {["Pkt", "Stn", "XB", "YB", "rv", "Lh", "ΔX", "ΔY"].map((h, i) => (
                        <th key={i} style={{
                          ...thSt,
                          position: i === 0 ? "sticky" : "relative",
                          left: i === 0 ? 0 : "auto",
                          zIndex: i === 0 ? 10 : "auto",
                        }}>{h}</th>
                      ))}
                      <th style={{ background: TEAL, color: "transparent", width: "34px" }}>×</th>
                    </tr>
                    <tr>
                      {[
                        { sub: "Navn", sticky: true },
                        { sub: "Stasjon" },
                        { sub: "Nord [m]" },
                        { sub: "Øst [m]" },
                        { sub: `θ₀+α [${ul(unit)}]` },
                        { sub: "Lengde [m]" },
                        { sub: "Lh·cos rv" },
                        { sub: "Lh·sin rv" },
                      ].map(({ sub, sticky }, i) => (
                        <th key={i} style={{
                          ...th2St,
                          position: sticky ? "sticky" : "relative",
                          left: sticky ? 0 : "auto",
                          zIndex: sticky ? 10 : "auto",
                        }}>{sub}</th>
                      ))}
                      <th style={{ background: TEAL_D }} />
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((row, rowIdx) => {
                      const stnMissing = row.stnId !== "" && !stationIdSet.has(row.stnId);
                      const rowBg = stnMissing ? "#fef2f2" : rowIdx % 2 === 0 ? "#fff" : "#fafffe";
                      return (
                        <tr key={row.uid} style={{ background: rowBg }}>
                          <td style={{
                            borderRight: `1px solid ${bord}`, borderBottom: `1px solid ${bord}`,
                            padding: 0, position: "sticky", left: 0, zIndex: 5,
                            background: rowBg, borderLeft: `3px solid ${stnMissing ? "#ef4444" : TEAL}`,
                          }}>
                            <input
                              ref={el => { rowRefs.current[`name_${row.uid}`] = el; }}
                              type="text" value={row.name}
                              onChange={e => setRows(rs => rs.map(r => r.uid === row.uid ? { ...r, name: e.target.value } : r))}
                              placeholder={`P${rowIdx + 1}`}
                              style={{ ...inputSt, textAlign: "left", fontWeight: 600 }}
                            />
                          </td>
                          <td style={{
                            borderRight: `1px solid ${bord}`, borderBottom: `1px solid ${bord}`,
                            padding: "0.1rem 0.2rem",
                            background: stnMissing ? "#fef2f2" : undefined,
                          }}>
                            <div style={{ display: "flex", alignItems: "center", gap: "0.2rem" }}>
                              {stnMissing && (
                                <span className="material-symbols-outlined"
                                  title={`Stasjon «${row.stnId}» finnes ikke`}
                                  style={{ fontSize: "13px", color: "#ef4444", flexShrink: 0 }}>
                                  warning
                                </span>
                              )}
                              <select value={row.stnId} onChange={e => changeStn(row.uid, e.target.value)}
                                style={{
                                  width: "100%", border: "none", background: "transparent",
                                  fontSize: "0.78rem", color: stnMissing ? "#ef4444" : TEAL,
                                  fontWeight: 700, fontFamily: "'Courier New', monospace",
                                  outline: "none", cursor: "pointer",
                                }}>
                                {stations.map(s => <option key={s.id} value={s.id}>{s.id}</option>)}
                                <option value="">—</option>
                              </select>
                            </div>
                          </td>
                          {numInput(row, "xb", "0.000", rowIdx)}
                          {numInput(row, "yb", "0.000", rowIdx)}
                          {numInput(row, "rv", "0.0000", rowIdx)}
                          {numInput(row, "lh", "0.000", rowIdx)}
                          {numInput(row, "dx", "0.000", rowIdx)}
                          {numInput(row, "dy", "0.000", rowIdx, true)}
                          <td style={{ borderBottom: `1px solid ${bord}`, textAlign: "center", padding: "0.15rem" }}>
                            <button onClick={() => delRow(row.uid)} disabled={rows.length <= 1}
                              style={{
                                background: "none", border: "none", cursor: "pointer",
                                color: rows.length <= 1 ? "#cbd5e1" : "#ef4444",
                                display: "flex", alignItems: "center",
                              }}>
                              <span className="material-symbols-outlined" style={{ fontSize: "15px" }}>delete</span>
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              <div style={{
                padding: "0.7rem 1rem", display: "flex", gap: "0.6rem",
                flexWrap: "wrap", alignItems: "center", borderTop: `1px solid ${bord}`,
              }}>
                <button onClick={addRow} style={{
                  background: TEAL_L, color: TEAL,
                  border: `1px solid rgba(0,81,71,0.2)`, borderRadius: "0.45rem",
                  padding: "0.35rem 0.75rem", fontWeight: 600, fontSize: "0.75rem",
                  cursor: "pointer", display: "flex", alignItems: "center", gap: "0.25rem",
                }}>
                  <span className="material-symbols-outlined" style={{ fontSize: "14px" }}>add</span>
                  Legg til punkt
                </button>
                <button onClick={resetPolar} style={{
                  background: "none", color: "#94a3b8",
                  border: "1px solid #e2e8f0", borderRadius: "0.45rem",
                  padding: "0.35rem 0.75rem", fontWeight: 600, fontSize: "0.75rem", cursor: "pointer",
                }}>
                  Nytt skjema
                </button>
                <div style={{ flex: 1 }} />
                {draftBadge}
                <button
                  onClick={() => !hasMissingStations && exportPolarPDF(stations, rows, unit, meta)}
                  disabled={hasMissingStations}
                  title={hasMissingStations ? "Løs alle stasjonsadvarsler (⚠) før eksport" : "Eksporter som PDF"}
                  style={{
                    background: hasMissingStations ? "#94a3b8" : TEAL,
                    color: "#fff", border: "none", borderRadius: "0.45rem",
                    padding: "0.35rem 0.9rem", fontWeight: 600, fontSize: "0.75rem",
                    cursor: hasMissingStations ? "not-allowed" : "pointer",
                    display: "flex", alignItems: "center", gap: "0.35rem",
                  }}>
                  <span className="material-symbols-outlined" style={{ fontSize: "15px" }}>picture_as_pdf</span>
                  Eksport PDF
                </button>
              </div>
            </div>

            {/* Info-boks */}
            <div style={{
              background: fieldMode ? "#fff" : TEAL_L,
              border: `1.5px solid ${fieldMode ? "#000" : "rgba(0,81,71,0.18)"}`,
              borderRadius: "0.875rem", padding: "1rem 1.125rem",
            }}>
              <div style={{
                fontSize: "0.6rem", fontWeight: 700, color: TEAL,
                letterSpacing: ".12em", textTransform: "uppercase", marginBottom: "0.6rem",
              }}>
                Toveis beregningslogikk — Landmålingsstandard
              </div>
              <div style={{
                display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(220px,1fr))",
                gap: "0.875rem", fontSize: "0.78rem",
                color: fieldMode ? "#000" : "#334155", lineHeight: 1.65,
              }}>
                <div>
                  <div style={{ fontWeight: 700, color: TEAL, marginBottom: "0.3rem" }}>Modus 1 — Polar → Rektangulær</div>
                  Tast inn <strong>rv</strong> og <strong>Lh</strong>. Systemet beregner automatisk <strong>ΔX, ΔY, XB og YB</strong>.
                  <code style={{ display: "block", marginTop: "0.3rem", fontSize: "0.7rem", color: "#64748b" }}>
                    ΔX = Lh·cos(rv) · ΔY = Lh·sin(rv)
                  </code>
                </div>
                <div>
                  <div style={{ fontWeight: 700, color: TEAL, marginBottom: "0.3rem" }}>Modus 2 — Rektangulær → Polar</div>
                  Tast inn <strong>XB og YB</strong>. Systemet beregner <strong>rv og Lh</strong> via atan2 og Pytagoras.
                  <code style={{ display: "block", marginTop: "0.3rem", fontSize: "0.7rem", color: "#64748b" }}>
                    Lh = √(ΔX²+ΔY²) · rv = atan2(ΔY,ΔX)
                  </code>
                </div>
                <div>
                  <div style={{ fontWeight: 700, color: TEAL, marginBottom: "0.3rem" }}>Sist tastede felt vinner</div>
                  Gul bakgrunn = kilde-felt du tastede inn. Endre rv/Lh → koordinater oppdateres. Endre XB/YB → rv og Lh oppdateres.
                </div>
              </div>
              <p style={{ margin: "0.75rem 0 0", fontSize: "0.68rem", color: "#64748b" }}>
                Kontrolltest: rv = 100 gon, Lh = 100 m → ΔX = 0.000, ΔY = 100.000 ✓
              </p>
            </div>
          </>
        )}

        {/* ═══════════════ AREAL TAB ═══════════════ */}
        {activeTab === "areal" && (
          <>
            {/* Koordinattabell */}
            <div style={{ ...CARD }}>
              <div style={{
                background: TEAL_L, padding: "0.55rem 1rem",
                display: "flex", alignItems: "center", justifyContent: "space-between",
              }}>
                <div style={{
                  fontSize: "0.58rem", fontWeight: 700, color: TEAL,
                  letterSpacing: ".12em", textTransform: "uppercase",
                }}>
                  Grensepunkter — Koordinater
                </div>
                <div style={{ fontSize: "0.65rem", color: TEAL, opacity: 0.8 }}>
                  Klokkesinn eller mot-klokkesinn rekkefølge
                </div>
              </div>

              {/* Min 3 punkter advarsel */}
              {arealPunkter.length < 3 && (
                <div style={{
                  margin: "0.75rem 1rem 0",
                  background: "#fef3c7", border: "1px solid #fbbf24",
                  borderRadius: "0.5rem", padding: "0.5rem 0.75rem",
                  fontSize: "0.75rem", color: "#92400e",
                  display: "flex", alignItems: "center", gap: "0.4rem",
                }}>
                  <span className="material-symbols-outlined" style={{ fontSize: "15px" }}>warning</span>
                  Må ha minst 3 grensepunkter for å beregne areal.
                </div>
              )}

              <div style={{ overflowX: "auto" }}>
                <table style={{ borderCollapse: "collapse", width: "100%", minWidth: "360px" }}>
                  <thead>
                    <tr>
                      {["Punktnavn", "X — Nord [m]", "Y — Øst [m]", ""].map((h, i) => (
                        <th key={i} style={{
                          ...thSt, fontSize: "0.75rem", padding: "0.45rem 0.7rem",
                          width: i === 3 ? "36px" : "auto",
                          textAlign: i === 0 ? "left" : "center",
                        }}>{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {arealPunkter.map((pt, idx) => {
                      const hasX = pN(pt.x) !== null;
                      const hasY = pN(pt.y) !== null;
                      const incomplete = (pt.x !== "" || pt.y !== "") && (!hasX || !hasY);
                      const rowBg = incomplete ? "#fef2f2" : idx % 2 === 0 ? "#fff" : "#fafffe";
                      return (
                        <tr key={pt.uid} style={{ background: rowBg }}>
                          {/* Punktnavn */}
                          <td style={{
                            borderBottom: `1px solid ${bord}`,
                            borderRight: `1px solid ${bord}`,
                            borderLeft: `3px solid ${incomplete ? "#ef4444" : TEAL}`,
                            padding: "0.05rem 0.5rem",
                          }}>
                            <input
                              ref={el => { arealRefs.current[`name_${pt.uid}`] = el; }}
                              type="text"
                              value={pt.name}
                              onChange={e => updateArealPunkt(pt.uid, "name", e.target.value)}
                              placeholder={`P${idx + 1}`}
                              style={{ ...ulInputSt, textAlign: "left", fontWeight: 600 }}
                            />
                          </td>
                          {arealNumInput(pt, "x", idx)}
                          {arealNumInput(pt, "y", idx, true)}
                          <td style={{ borderBottom: `1px solid ${bord}`, textAlign: "center", padding: "0.15rem", width: "36px" }}>
                            <button onClick={() => delArealPunkt(pt.uid)} disabled={arealPunkter.length <= 1}
                              style={{
                                background: "none", border: "none", cursor: "pointer",
                                color: arealPunkter.length <= 1 ? "#cbd5e1" : "#ef4444",
                                display: "flex", alignItems: "center",
                              }}>
                              <span className="material-symbols-outlined" style={{ fontSize: "15px" }}>delete</span>
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              <div style={{
                padding: "0.7rem 1rem", display: "flex", gap: "0.6rem",
                flexWrap: "wrap", alignItems: "center", borderTop: `1px solid ${bord}`,
              }}>
                <button onClick={addArealPunkt} style={{
                  background: TEAL_L, color: TEAL,
                  border: `1px solid rgba(0,81,71,0.2)`, borderRadius: "0.45rem",
                  padding: "0.35rem 0.75rem", fontWeight: 600, fontSize: "0.75rem",
                  cursor: "pointer", display: "flex", alignItems: "center", gap: "0.25rem",
                }}>
                  <span className="material-symbols-outlined" style={{ fontSize: "14px" }}>add</span>
                  Legg til punkt
                </button>
                <button onClick={resetAreal} style={{
                  background: "none", color: "#94a3b8",
                  border: "1px solid #e2e8f0", borderRadius: "0.45rem",
                  padding: "0.35rem 0.75rem", fontWeight: 600, fontSize: "0.75rem", cursor: "pointer",
                }}>
                  Nytt skjema
                </button>
              </div>
            </div>

            {/* Gauss mellomregningstabell — pensumbok-format */}
            {arealPunkter.length >= 3 && (
              <div style={{
                background: "#fff",
                border: `2px solid ${TEAL}`,
                borderRadius: "0.75rem",
                overflow: "hidden",
                marginBottom: "1rem",
              }}>
                {/* Korthodet */}
                <div style={{
                  background: TEAL_L, padding: "0.55rem 1rem",
                  display: "flex", alignItems: "center", justifyContent: "space-between",
                  flexWrap: "wrap", gap: "0.5rem",
                  borderBottom: `1px solid rgba(0,81,71,0.18)`,
                }}>
                  <div style={{
                    fontSize: "0.58rem", fontWeight: 700, color: TEAL,
                    letterSpacing: ".12em", textTransform: "uppercase",
                  }}>
                    Gauss Arealformel — Mellomregning
                  </div>
                  <div style={{ fontSize: "0.65rem", color: TEAL, fontFamily: "'Courier New', monospace", opacity: 0.85 }}>
                    A = 0,5 (p − q) m²
                  </div>
                </div>

                {!allArealValid && (
                  <div style={{
                    margin: "0.75rem 1rem 0",
                    background: "#f0f9ff", border: "1px solid #bae6fd",
                    borderRadius: "0.5rem", padding: "0.5rem 0.75rem",
                    fontSize: "0.75rem", color: "#0369a1",
                    display: "flex", alignItems: "center", gap: "0.4rem",
                  }}>
                    <span className="material-symbols-outlined" style={{ fontSize: "15px" }}>info</span>
                    Fyll inn X og Y for alle punkter for å se full mellomregning og areal.
                  </div>
                )}

                <div style={{ overflowX: "auto" }}>
                  <table style={{
                    borderCollapse: "collapse", width: "100%", minWidth: "560px",
                    tableLayout: "fixed",
                  }}>
                    <colgroup>
                      <col style={{ width: "12%" }} />
                      <col style={{ width: "16%" }} />
                      <col style={{ width: "16%" }} />
                      <col style={{ width: "16%" }} />
                      <col style={{ width: "20%" }} />
                      <col style={{ width: "20%" }} />
                    </colgroup>
                    <thead>
                      {/* Header rad 1 */}
                      <tr>
                        <th rowSpan={2} style={{
                          ...gaussThSt,
                          verticalAlign: "middle",
                          borderBottom: "2px solid rgba(255,255,255,0.2)",
                          fontSize: "0.78rem",
                        }}>
                          Nr.<br />
                          <span style={{ fontWeight: 400, fontSize: "0.65rem", opacity: 0.8 }}>n</span>
                        </th>
                        <th rowSpan={2} style={{
                          ...gaussThSt,
                          verticalAlign: "middle",
                          borderBottom: "2px solid rgba(255,255,255,0.2)",
                          fontSize: "0.7rem",
                          lineHeight: 1.35,
                        }}>
                          X&#x2099;·(Y&#x2099;&#x208A;&#x2081;−Y&#x2099;&#x208B;&#x2081;)<br />
                          <span style={{ fontStyle: "italic", fontWeight: 400, fontSize: "0.62rem", opacity: 0.85 }}>
                            Gå med sola
                          </span>
                        </th>
                        <th colSpan={2} style={{
                          ...gaussThSt,
                          borderBottom: "1px solid rgba(255,255,255,0.25)",
                          fontSize: "0.7rem",
                        }}>
                          (Y&#x2099;&#x208A;&#x2081; − Y&#x2099;&#x208B;&#x2081;)
                        </th>
                        <th colSpan={2} style={{
                          ...gaussThSt,
                          borderBottom: "1px solid rgba(255,255,255,0.25)",
                          fontSize: "0.7rem",
                        }}>
                          X&#x2099; · (Y&#x2099;&#x208A;&#x2081; − Y&#x2099;&#x208B;&#x2081;)
                        </th>
                      </tr>
                      {/* Header rad 2 */}
                      <tr>
                        <th style={{ ...gaussTh2St, color: "#a7f3d0" }}>+</th>
                        <th style={{ ...gaussTh2St, color: "#fca5a5" }}>−</th>
                        <th style={{ ...gaussTh2St, color: "#a7f3d0", fontWeight: 700 }}>p (+)</th>
                        <th style={{ ...gaussTh2St, color: "#fca5a5", fontWeight: 700 }}>q (−)</th>
                      </tr>
                    </thead>
                    <tbody>
                      {gaussRows.map((row, i) => {
                        const dPos = row.diff !== null && row.diff >= 0 ? f3(row.diff) : null;
                        const dNeg = row.diff !== null && row.diff < 0 ? f3(Math.abs(row.diff)) : null;
                        const pVal = row.product !== null && row.product >= 0 ? f3(row.product) : null;
                        const qVal = row.product !== null && row.product < 0 ? f3(Math.abs(row.product)) : null;
                        const rowBg = i % 2 === 0 ? "#fff" : "#fafffe";
                        const tdBase: React.CSSProperties = {
                          border: `1px solid ${bord}`,
                          padding: "0.38rem 0.65rem",
                          fontFamily: "'Courier New', monospace",
                          fontSize: "0.8rem",
                          textAlign: "right",
                          background: rowBg,
                        };
                        return (
                          <tr key={row.n}>
                            {/* Nr / punktnavn */}
                            <td style={{
                              ...tdBase,
                              textAlign: "center", fontWeight: 700,
                              color: TEAL, borderLeft: `3px solid ${TEAL}`,
                            }}>
                              {row.name}
                            </td>
                            {/* Gå med sola — viser Xn-koordinaten */}
                            <td style={{ ...tdBase, background: fieldMode ? "#f9f9f9" : "#f5faf9", color: TEAL, fontWeight: 600 }}>
                              {row.xn !== null ? f3(row.xn) : "—"}
                            </td>
                            {/* diff + */}
                            <td style={{ ...tdBase, color: dPos ? "#15803d" : "#c0ccd8" }}>
                              {dPos ?? "—"}
                            </td>
                            {/* diff - */}
                            <td style={{ ...tdBase, color: dNeg ? "#b91c1c" : "#c0ccd8" }}>
                              {dNeg ?? "—"}
                            </td>
                            {/* p + */}
                            <td style={{
                              ...tdBase,
                              color: pVal ? "#15803d" : "#c0ccd8",
                              fontWeight: pVal ? 700 : 400,
                              background: pVal ? (i % 2 === 0 ? "#f0fdf4" : "#e8faf0") : rowBg,
                            }}>
                              {pVal ?? "—"}
                            </td>
                            {/* q - */}
                            <td style={{
                              ...tdBase,
                              color: qVal ? "#b91c1c" : "#c0ccd8",
                              fontWeight: qVal ? 700 : 400,
                              background: qVal ? (i % 2 === 0 ? "#fff5f5" : "#ffeded") : rowBg,
                            }}>
                              {qVal ?? "—"}
                            </td>
                          </tr>
                        );
                      })}

                      {/* Summer-rad */}
                      <tr style={{ background: TEAL_L, borderTop: `2px solid ${TEAL}` }}>
                        <td style={{
                          border: `1px solid ${bord}`, borderLeft: `3px solid ${TEAL}`,
                          padding: "0.4rem 0.65rem", fontWeight: 700, fontSize: "0.8rem",
                          color: TEAL, textAlign: "left",
                          fontFamily: "'Courier New', monospace",
                        }}>
                          Summer:
                        </td>
                        <td style={{ border: `1px solid ${bord}`, background: "#edf5f4" }} />
                        <td style={{ border: `1px solid ${bord}`, padding: "0.4rem 0.65rem", textAlign: "right", fontFamily: "'Courier New', monospace", fontSize: "0.8rem", fontWeight: 600, color: "#15803d" }}>
                          {arealResult ? f3(arealResult.sumDiffPos) : "—"}
                        </td>
                        <td style={{ border: `1px solid ${bord}`, padding: "0.4rem 0.65rem", textAlign: "right", fontFamily: "'Courier New', monospace", fontSize: "0.8rem", fontWeight: 600, color: "#b91c1c" }}>
                          {arealResult ? f3(arealResult.sumDiffNeg) : "—"}
                        </td>
                        {/* p sum */}
                        <td style={{
                          border: `1px solid ${bord}`,
                          padding: "0.4rem 0.65rem", textAlign: "right",
                          fontFamily: "'Courier New', monospace", fontSize: "0.85rem",
                          fontWeight: 700, color: "#15803d", background: "#dcfce7",
                        }}>
                          {arealResult ? f3(arealResult.sumP) : "—"}
                        </td>
                        {/* q sum */}
                        <td style={{
                          border: `1px solid ${bord}`,
                          padding: "0.4rem 0.65rem", textAlign: "right",
                          fontFamily: "'Courier New', monospace", fontSize: "0.85rem",
                          fontWeight: 700, color: "#b91c1c", background: "#fee2e2",
                        }}>
                          {arealResult ? f3(arealResult.sumQ) : "—"}
                        </td>
                      </tr>

                      {/* A = 0,5 (p − q) m² = ___  rad */}
                      <tr style={{ background: TEAL_L }}>
                        <td colSpan={6} style={{
                          border: `1px solid ${bord}`, borderLeft: `3px solid ${TEAL}`,
                          padding: "0.55rem 0.75rem",
                          fontFamily: "'Courier New', monospace",
                          fontSize: "0.88rem",
                          fontWeight: 700,
                          color: TEAL,
                        }}>
                          A = 0,5 (p − q) m² =&nbsp;
                          {arealResult ? (
                            <>
                              <span style={{ fontSize: "1rem" }}>{f3(arealResult.areal)}</span>
                              <span style={{ fontWeight: 400, marginLeft: "0.25rem" }}>m²</span>
                              <span style={{ fontWeight: 400, color: "#64748b", fontSize: "0.78rem", marginLeft: "0.75rem" }}>
                                = {(arealResult.areal / 1000).toFixed(3)} dekar
                              </span>
                            </>
                          ) : (
                            <span style={{ fontWeight: 400, color: "#94a3b8" }}>___</span>
                          )}
                          <span style={{ float: "right", fontWeight: 400, color: "#64748b" }}>m²</span>
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>

                {/* Knapper under tabellen */}
                <div style={{
                  padding: "0.65rem 1rem",
                  display: "flex", gap: "0.5rem", alignItems: "center",
                  borderTop: `1px solid rgba(0,81,71,0.15)`,
                  background: "#fafffe",
                }}>
                  <div style={{ flex: 1 }} />
                  {draftBadge}
                  {arealResult && (
                    <button
                      onClick={() => exportArealPDF(
                        arealPunkter, gaussRows,
                        arealResult.sumP, arealResult.sumQ, arealResult.areal, meta,
                        arealResult.sumDiffPos, arealResult.sumDiffNeg
                      )}
                      style={{
                        background: TEAL, color: "#fff", border: "none",
                        borderRadius: "0.45rem", padding: "0.4rem 0.9rem",
                        fontWeight: 600, fontSize: "0.75rem", cursor: "pointer",
                        display: "flex", alignItems: "center", gap: "0.35rem",
                      }}>
                      <span className="material-symbols-outlined" style={{ fontSize: "15px" }}>picture_as_pdf</span>
                      Eksport PDF
                    </button>
                  )}
                </div>
              </div>
            )}

            {/* Info-boks areal */}
            <div style={{
              background: fieldMode ? "#fff" : TEAL_L,
              border: `1.5px solid ${fieldMode ? "#000" : "rgba(0,81,71,0.18)"}`,
              borderRadius: "0.875rem", padding: "1rem 1.125rem",
            }}>
              <div style={{
                fontSize: "0.6rem", fontWeight: 700, color: TEAL,
                letterSpacing: ".12em", textTransform: "uppercase", marginBottom: "0.6rem",
              }}>
                Gauss Arealformel — Landmålingsstandard
              </div>
              <div style={{
                display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(200px,1fr))",
                gap: "0.875rem", fontSize: "0.78rem",
                color: fieldMode ? "#000" : "#334155", lineHeight: 1.65,
              }}>
                <div>
                  <div style={{ fontWeight: 700, color: TEAL, marginBottom: "0.3rem" }}>Prinsipp</div>
                  Hvert grensepunkt n bidrar med <strong>Xn · (Y(n+1) − Y(n-1))</strong>. Positive bidrag summeres til p, negative (absoluttverdi) til q.
                </div>
                <div>
                  <div style={{ fontWeight: 700, color: TEAL, marginBottom: "0.3rem" }}>Sirkulær indeksering</div>
                  For <strong>n = 1</strong>: Y(n-1) = siste punkt. For <strong>siste n</strong>: Y(n+1) = første punkt. Polygonen lukkes automatisk.
                </div>
                <div>
                  <div style={{ fontWeight: 700, color: TEAL, marginBottom: "0.3rem" }}>Resultat</div>
                  <code style={{ fontSize: "0.72rem", color: fieldMode ? "#000" : "#334155" }}>
                    A = ½ · |Σp − Σq| m²
                  </code><br />
                  Gir korrekt areal uavhengig av om punktene er oppgitt med eller mot klokken.
                </div>
              </div>
            </div>
          </>
        )}
      </div>

      {/* ── Mobile Keypad ── */}
      {isMobile && kp && (
        <MobileKeypad
          value={kp.getter()}
          onChange={kp.setter}
          onOk={kp.onOk}
          isLast={kp.isLast}
        />
      )}
    </div>
  );
}
