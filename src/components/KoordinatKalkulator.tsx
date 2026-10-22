"use client";

import { brukInter } from "@/lib/pdfRapport";
import { useState, useEffect, useRef, useCallback, useMemo } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { onAuthStateChanged, type User } from "firebase/auth";
import { auth } from "@/lib/firebase";
import { useFirestoreDraft, type DraftStatus } from "@/hooks/useFirestoreDraft";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import { drawPDFHeader, PDF_FARGER } from "@/lib/pdfUtils";
import { svgTilPng } from "@/lib/pdfRapport";
import {
  CalculatorLayout, Panel, Field, Input, FieldGrid, TABLE_CONTROL, Button, Badge, Alert,
  Segmented, Icon, StatGrid, Stat,
} from "@/components/ui";
import {
  pN, f3, ul, applyDerive, sourceForField, gaussRowsFor, isArealValid, computeArealResult,
  gaussCells, fDekar, mkRow, mkArealPunkt,
  type Unit, type Source, type Station, type Row, type ArealPunkt, type GaussRow,
} from "@/lib/beregninger/koordinat";
import Koordinatplott, { type PlottPunkt } from "@/components/koordinat/Koordinatplott";

// ─── Types ────────────────────────────────────────────────────────────────────
type Tab = "polar" | "areal";

interface Meta { prosjekt: string; dato: string; ansvarlig: string; }

// Kort inn/ut-animasjon for tabellrader
const ROW_MOTION = {
  initial: { opacity: 0, y: -4 },
  animate: { opacity: 1, y: 0 },
  exit: { opacity: 0 },
  transition: { duration: 0.15 },
} as const;

// Diskret stripe i PDF-tabeller
const PDF_STRIPE: [number, number, number] = [248, 250, 252];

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
  const keyLabel: Record<string, string> = { "⌫": "Slett siste tegn", "±": "Bytt fortegn", ".": "Desimaltegn" };
  return (
    <motion.div
      role="group"
      aria-label="Talltastatur"
      initial={{ y: 24, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      transition={{ duration: 0.18 }}
      className="fixed inset-x-0 bottom-0 z-[999] grid grid-cols-3 gap-2 p-3 bg-navy border-t-[3px] border-orange shadow-pop"
    >
      {keys.map(k => (
        <button key={k} type="button" aria-label={keyLabel[k]}
          onPointerDown={e => { e.preventDefault(); press(k); }}
          className={`h-12 rounded-md border border-navy-700 text-white text-[1.1rem] font-semibold num touch-manipulation ${k === "⌫" ? "bg-navy-700" : "bg-navy-800"}`}>
          {k}
        </button>
      ))}
      <button type="button" onPointerDown={e => { e.preventDefault(); onOk(); }}
        className="col-span-3 h-12 rounded-md bg-orange text-navy text-[0.9rem] font-bold touch-manipulation">
        {isLast ? "OK — Neste rad ↵" : "OK ✓"}
      </button>
    </motion.div>
  );
}

// ─── Plott som egen side i PDF ───────────────────────────────────────────────
async function leggTilPlottside(doc: jsPDF, tittel: string, dato: string, punkter: PlottPunkt[], polygon: boolean, areal?: string) {
  if (punkter.length === 0) return;
  try {
    const { renderToStaticMarkup } = await import("react-dom/server");
    const bilde = await svgTilPng(renderToStaticMarkup(<Koordinatplott punkter={punkter} polygon={polygon} areal={areal} />));
    doc.addPage();
    const W = doc.internal.pageSize.getWidth(), H = doc.internal.pageSize.getHeight();
    drawPDFHeader(doc, tittel, dato, W);
    doc.setFont("helvetica", "bold"); doc.setFontSize(10); doc.setTextColor(...PDF_FARGER.navy);
    doc.text("Plott (X = nord, Y = øst)", 14, 26);
    let iw = W - 28, ih = iw / bilde.forhold;
    if (ih > H - 45) { ih = H - 45; iw = ih * bilde.forhold; }
    doc.addImage(bilde.dataUrl, "JPEG", 14, 31, iw, ih, undefined, "FAST");
  } catch { /* plottet er valgfritt */ }
}

// ─── Polar PDF Export ─────────────────────────────────────────────────────────
async function exportPolarPDF(
  stations: Station[], rows: Row[], unit: Unit, meta: Meta
) {
  const doc = new jsPDF({ orientation: "landscape", format: "a4" });
  await brukInter(doc);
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
    headStyles: { fillColor: PDF_FARGER.navy, textColor: [255, 255, 255] },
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
    headStyles: { fillColor: PDF_FARGER.navy, textColor: [255, 255, 255], fontStyle: "bold", halign: "center" },
    alternateRowStyles: { fillColor: PDF_STRIPE },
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

  const plott: PlottPunkt[] = [
    ...stations.flatMap((st) => { const n = pN(st.x), o = pN(st.y); return st.id && n !== null && o !== null ? [{ navn: st.id, nord: n, ost: o, type: "stasjon" as const }] : []; }),
    ...rows.flatMap((rw, i) => { const n = pN(rw.xb), o = pN(rw.yb); return n !== null && o !== null ? [{ navn: rw.name || `P${i + 1}`, nord: n, ost: o, type: "punkt" as const, fra: rw.stnId || undefined }] : []; }),
  ];
  await leggTilPlottside(doc, "Koordinatberegning — Polarmåling", meta.dato, plott, false);
  doc.save(`polarmaling_${meta.prosjekt || "skjema"}.pdf`);
}

// ─── Areal PDF Export ─────────────────────────────────────────────────────────
async function exportArealPDF(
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
  await brukInter(doc);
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
  doc.setTextColor(...PDF_FARGER.navy);
  doc.text("Grensepunkter — Koordinater", margin, y);
  y += 4;

  autoTable(doc, {
    startY: y,
    head: [["Pkt", "X — Nord [m]", "Y — Øst [m]"]],
    body: punkter.map((p, i) => [p.name || `P${i + 1}`, p.x || "—", p.y || "—"]),
    styles: { fontSize: 8, cellPadding: 2.5 },
    headStyles: { fillColor: PDF_FARGER.navy, textColor: [255, 255, 255], fontStyle: "bold" },
    alternateRowStyles: { fillColor: PDF_STRIPE },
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
  doc.setTextColor(...PDF_FARGER.navy);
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
        const { dPos, dNeg, pVal, qVal } = gaussCells(row);
        return [row.name, xn, dPos ?? "—", dNeg ?? "—", pVal ?? "—", qVal ?? "—"];
      }),
      [
        { content: "Σ", styles: { fontStyle: "bold", halign: "center", fillColor: PDF_FARGER.mist } },
        { content: "—", styles: { halign: "right", fillColor: PDF_FARGER.mist } },
        { content: f3(sumDiffPos), styles: { fontStyle: "bold", halign: "right", fillColor: PDF_FARGER.mist } },
        { content: f3(sumDiffNeg), styles: { fontStyle: "bold", halign: "right", fillColor: PDF_FARGER.mist } },
        { content: f3(sumP), styles: { fontStyle: "bold", halign: "right", fillColor: PDF_FARGER.mist } },
        { content: f3(sumQ), styles: { fontStyle: "bold", halign: "right", fillColor: PDF_FARGER.mist } },
      ],
    ],
    styles: { fontSize: 7.5, cellPadding: 2 },
    headStyles: { fillColor: PDF_FARGER.navy, textColor: [255, 255, 255], fontStyle: "bold" },
    alternateRowStyles: { fillColor: PDF_STRIPE },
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
  doc.setFillColor(...PDF_FARGER.mist);
  doc.roundedRect(margin, y, W - 2 * margin, boxH, 3, 3, "F");
  doc.setDrawColor(...PDF_FARGER.orange);
  doc.setLineWidth(0.5);
  doc.roundedRect(margin, y, W - 2 * margin, boxH, 3, 3, "S");

  doc.setTextColor(...PDF_FARGER.orangeInk);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(15);
  doc.text(`A = ${f3(areal)} m²`, W / 2, y + 11, { align: "center" });

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.setTextColor(80, 80, 80);
  doc.text(`= ${fDekar(areal)} dekar`, W / 2, y + 19, { align: "center" });

  // Formula derivation
  y += boxH + 8;
  doc.setFontSize(7); doc.setFont("helvetica", "normal"); doc.setTextColor(130, 130, 130);
  doc.text(
    `A = 0,5 · |${f3(sumP)} − ${f3(sumQ)}| = 0,5 · ${f3(Math.abs(sumP - sumQ))} = ${f3(areal)} m²`,
    margin, y
  );

  // Signature line
  doc.setFontSize(7); doc.setTextColor(100, 100, 100);
  doc.setDrawColor(...PDF_FARGER.navy);
  doc.text("Kontrollert av:", margin, H - 14);
  doc.line(42, H - 14, 110, H - 14);
  doc.text("Dato:", 118, H - 14);
  doc.line(130, H - 14, 165, H - 14);
  doc.text(
    "Gauss arealformel: A = ½·|Σ Xn·(Y(n+1)−Y(n-1))| | ByggNexus",
    W / 2, H - 7, { align: "center" }
  );

  const plott: PlottPunkt[] = punkter.flatMap((pt, i) => {
    const n = pN(pt.x), o = pN(pt.y);
    return n !== null && o !== null ? [{ navn: pt.name || `P${i + 1}`, nord: n, ost: o, type: "grense" as const }] : [];
  });
  await leggTilPlottside(doc, "Koordinatberegning — Arealberegning", meta.dato, plott, true, `${f3(areal)} m²`);
  doc.save(`arealberegning_${meta.prosjekt || "skjema"}.pdf`);
}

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
    prosjekt: "", dato: new Date().toLocaleDateString("sv-SE") /* lokal dato ÅÅÅÅ-MM-DD (toISOString gir UTC) */, ansvarlig: "",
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
  const gaussRows = useMemo(() => gaussRowsFor(arealPunkter), [arealPunkter]);

  const allArealValid = useMemo(() => isArealValid(arealPunkter), [arealPunkter]);

  const arealResult = useMemo(
    () => computeArealResult(gaussRows, allArealValid),
    [gaussRows, allArealValid]
  );

  // ── Plott-data (kun gyldige koordinater) ──
  const polarPlott = useMemo<PlottPunkt[]>(() => {
    const ut: PlottPunkt[] = [];
    stations.forEach((st) => {
      const n = pN(st.x), o = pN(st.y);
      if (st.id && n !== null && o !== null) ut.push({ navn: st.id, nord: n, ost: o, type: "stasjon" });
    });
    rows.forEach((rw, i) => {
      const n = pN(rw.xb), o = pN(rw.yb);
      if (n !== null && o !== null) ut.push({ navn: rw.name || `P${i + 1}`, nord: n, ost: o, type: "punkt", fra: rw.stnId || undefined });
    });
    return ut;
  }, [stations, rows]);
  const arealPlott = useMemo<PlottPunkt[]>(() => arealPunkter.flatMap((pt, i) => {
    const n = pN(pt.x), o = pN(pt.y);
    return n !== null && o !== null ? [{ navn: pt.name || `P${i + 1}`, nord: n, ost: o, type: "grense" as const }] : [];
  }), [arealPunkter]);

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
      const source: Source = sourceForField(field, r.lastSource);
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

  // ── Feltmodus: høy kontrast for utendørs bruk (mørke rammer, svart tekst, større tall) ──
  const fm = fieldMode;
  const bord = fm ? "border-navy" : "border-line";
  const panelFm = fm ? "!border-navy border-2" : "";
  const cellInput =
    `${TABLE_CONTROL} max-sm:h-10 num text-right ${fm ? "!border-navy !text-black text-[0.9375rem] font-semibold" : ""}`;
  const thCls = "px-2 py-2 text-center font-semibold text-white bg-navy border-r border-white/15 num text-[0.8125rem]";
  const th2Cls = "px-2 pb-2 text-center font-normal text-white/75 bg-navy-700 border-r border-white/10 num text-[0.6875rem]";
  const delBtnCls =
    "inline-grid place-items-center w-10 h-10 rounded-md text-danger hover:bg-danger-50 disabled:text-line-strong disabled:hover:bg-transparent disabled:cursor-not-allowed";

  // ── numInput helper (polar) ──
  const numInput = (
    row: Row,
    field: "rv" | "lh" | "xb" | "yb" | "dx" | "dy",
    placeholder: string,
    rowIdx: number,
    label: string,
    isLastField = false
  ) => {
    const sourceGroup: Source =
      field === "rv" || field === "lh" ? "rv_lh" :
      field === "xb" || field === "yb" ? "xb_yb" : "dx_dy";
    const isSource = row.lastSource === sourceGroup;
    const val = (row as unknown as Record<string, string>)[field];
    return (
      <td className={`p-1 border-b border-r ${bord} ${isSource ? "bg-orange-50" : "bg-mist"}`}>
        <input
          type={isMobile ? "text" : "number"}
          readOnly={isMobile}
          aria-label={`${label}, ${row.name || `P${rowIdx + 1}`}`}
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
          className={`${cellInput} ${isSource ? "!text-orange-ink font-semibold" : ""}`}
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
    <td className={`p-1 border-b border-r ${bord}`}>
      <input
        type={isMobile ? "text" : "number"}
        readOnly={isMobile}
        aria-label={`${field === "x" ? "X — Nord" : "Y — Øst"}, ${punkt.name || `P${idx + 1}`}`}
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
        className={cellInput}
      />
    </td>
  );

  // ── Draft indicator ──
  const draftBadge = (
    user && draftStatus !== "idle" ? (
      <Badge tone={draftStatus === "saved" ? "ok" : "neutral"} icon={draftStatus === "saved" ? "cloud_done" : "cloud_sync"}>
        {draftStatus === "saving" ? "Lagrer kladd…" : "Kladd lagret"}
      </Badge>
    ) : null
  );

  // ── Sidetopp-handlinger ──
  const actions = (
    <>
      {draftBadge}
      <Button
        variant={fm ? "navy" : "secondary"}
        icon="wb_sunny"
        aria-pressed={fm}
        onClick={() => setFieldMode(f => !f)}
        title="Høy kontrast for utendørs bruk"
      >
        Feltmodus
      </Button>
      {activeTab === "polar" ? (
        <>
          <Button variant="ghost" icon="restart_alt" onClick={resetPolar}>Nytt skjema</Button>
          <Button
            variant="primary"
            icon="picture_as_pdf"
            onClick={() => !hasMissingStations && exportPolarPDF(stations, rows, unit, meta)}
            disabled={hasMissingStations}
            title={hasMissingStations ? "Løs alle stasjonsadvarsler (⚠) før eksport" : "Eksporter som PDF"}
          >
            Eksporter PDF
          </Button>
        </>
      ) : (
        <>
          <Button variant="ghost" icon="restart_alt" onClick={resetAreal}>Nytt skjema</Button>
          <Button
            variant="primary"
            icon="picture_as_pdf"
            disabled={!arealResult}
            title={arealResult ? "Eksporter som PDF" : "Fyll inn X og Y for alle punkter for å eksportere"}
            onClick={() => arealResult && exportArealPDF(
              arealPunkter, gaussRows,
              arealResult.sumP, arealResult.sumQ, arealResult.areal, meta,
              arealResult.sumDiffPos, arealResult.sumDiffNeg
            )}
          >
            Eksporter PDF
          </Button>
        </>
      )}
    </>
  );

  // ── Nøkkeltall (areal) ──
  const result = activeTab === "areal" ? (
    <StatGrid>
      <Stat label="Areal" icon="square_foot" tone="primary" value={arealResult ? f3(arealResult.areal) : "—"} unit="m²" />
      <Stat label="Areal i dekar" value={arealResult ? fDekar(arealResult.areal) : "—"} unit="daa" />
      <Stat label="Σ p (+)" value={arealResult ? f3(arealResult.sumP) : "—"} />
      <Stat label="Σ q (−)" value={arealResult ? f3(arealResult.sumQ) : "—"} />
    </StatGrid>
  ) : undefined;

  // ── Veiledning ──
  const guide = activeTab === "polar" ? (
    <div className={`grid gap-4 sm:grid-cols-3 ${fm ? "text-black" : ""}`}>
      <div>
        <h3 className="text-[0.8125rem] font-bold mb-1">Modus 1 — Polar → Rektangulær</h3>
        Tast inn <strong>rv</strong> og <strong>Lh</strong>. Systemet beregner automatisk <strong>ΔX, ΔY, XB og YB</strong>.
        <code className="num block mt-1 text-[0.75rem] text-steel">ΔX = Lh·cos(rv) · ΔY = Lh·sin(rv)</code>
      </div>
      <div>
        <h3 className="text-[0.8125rem] font-bold mb-1">Modus 2 — Rektangulær → Polar</h3>
        Tast inn <strong>XB og YB</strong>. Systemet beregner <strong>rv og Lh</strong> via atan2 og Pytagoras.
        <code className="num block mt-1 text-[0.75rem] text-steel">Lh = √(ΔX²+ΔY²) · rv = atan2(ΔY,ΔX)</code>
      </div>
      <div>
        <h3 className="text-[0.8125rem] font-bold mb-1">Sist tastede felt vinner</h3>
        Oransje bakgrunn = kilde-felt du tastet inn. Endre rv/Lh → koordinater oppdateres. Endre XB/YB → rv og Lh oppdateres.
      </div>
      <p className="sm:col-span-3 text-[0.75rem] text-steel num">
        Kontrolltest: rv = 100 gon, Lh = 100 m → ΔX = 0.000, ΔY = 100.000 ✓
      </p>
    </div>
  ) : (
    <div className={`grid gap-4 sm:grid-cols-3 ${fm ? "text-black" : ""}`}>
      <div>
        <h3 className="text-[0.8125rem] font-bold mb-1">Prinsipp</h3>
        Hvert grensepunkt n bidrar med <strong>Xn · (Y(n+1) − Y(n-1))</strong>. Positive bidrag summeres til p, negative (absoluttverdi) til q.
      </div>
      <div>
        <h3 className="text-[0.8125rem] font-bold mb-1">Sirkulær indeksering</h3>
        For <strong>n = 1</strong>: Y(n-1) = siste punkt. For <strong>siste n</strong>: Y(n+1) = første punkt. Polygonen lukkes automatisk.
      </div>
      <div>
        <h3 className="text-[0.8125rem] font-bold mb-1">Resultat</h3>
        <code className="num text-[0.75rem]">A = ½ · |Σp − Σq| m²</code><br />
        Gir korrekt areal uavhengig av om punktene er oppgitt med eller mot klokken.
      </div>
    </div>
  );

  return (
    <div className={`${fm ? "bg-paper text-black" : ""} ${kp ? "pb-[280px]" : ""}`}>
      <CalculatorLayout
        wide
        title={`Koordinatberegning — ${activeTab === "polar" ? "Polarmåling" : "Arealberegning"}`}
        description={activeTab === "polar"
          ? "X = Nord · Y = Øst · ΔX = Lh·cos(rv) · ΔY = Lh·sin(rv)"
          : "Gauss arealformel · A = ½·|Σ Xn·(Y(n+1)−Y(n-1))|"}
        actions={actions}
        result={result}
        guide={guide}
        guideTitle={activeTab === "polar"
          ? "Toveis beregningslogikk — Landmålingsstandard"
          : "Gauss Arealformel — Landmålingsstandard"}
      >
        <div className="flex flex-col gap-6">
          <Segmented<Tab>
            label="Beregningstype"
            value={activeTab}
            onChange={setActiveTab}
            options={[
              { value: "polar", label: "Polarmåling", icon: "my_location" },
              { value: "areal", label: "Arealberegning", icon: "straighten" },
            ]}
            className="self-start"
          />

          {/* ── Prosjektinfo (shared) ── */}
          <Panel title="Prosjektinformasjon" icon="folder" className={panelFm}>
            <FieldGrid cols={3}>
              {[
                { label: "Prosjektnavn", key: "prosjekt" as const, type: "text" },
                { label: "Dato", key: "dato" as const, type: "date" },
                { label: "Ansvarlig", key: "ansvarlig" as const, type: "text" },
              ].map(({ label, key, type }) => (
                <Field key={key} label={label}>
                  <Input
                    type={type}
                    value={meta[key]}
                    onChange={e => setMeta(m => ({ ...m, [key]: e.target.value }))}
                    className={fm ? "!border-navy !text-black" : ""}
                  />
                </Field>
              ))}
            </FieldGrid>
          </Panel>

          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={activeTab}
              initial={{ opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.15 }}
              className="flex flex-col gap-6 min-w-0"
            >
              {/* ═══════════════ POLAR TAB ═══════════════ */}
              {activeTab === "polar" && (
                <>
                  {/* Stasjonstabell */}
                  <Panel
                    title="Stasjonstabell — Oppstillingspunkt"
                    icon="location_on"
                    className={panelFm}
                    bodyClassName=""
                  >
                    <div className="overflow-x-auto">
                      <table className="w-full min-w-[360px] border-collapse text-[0.8125rem]">
                        <thead>
                          <tr>
                            <th className={`${thCls} !text-left`}>Stasjons-ID</th>
                            <th className={thCls}>XA (Nord) [m]</th>
                            <th className={thCls}>YA (Øst) [m]</th>
                            <th className={`${thCls} w-12`}><span className="sr-only">Handlinger</span></th>
                          </tr>
                        </thead>
                        <tbody>
                          <AnimatePresence initial={false}>
                            {stations.map((stn, idx) => (
                              <motion.tr key={idx} {...ROW_MOTION} className={idx % 2 === 0 ? "bg-paper" : "bg-[#F9FBFD]"}>
                                <td className={`p-1 border-b border-r ${bord}`}>
                                  <input type="text" value={stn.id}
                                    aria-label={`Stasjons-ID ${idx + 1}`}
                                    onChange={e => updateStation(idx, "id", e.target.value)}
                                    className={`${cellInput} !text-left font-bold`}
                                    placeholder="A" />
                                </td>
                                {(["x", "y"] as (keyof Station)[]).map(f => (
                                  <td key={f} className={`p-1 border-b border-r ${bord}`}>
                                    <input
                                      type={isMobile ? "text" : "number"}
                                      readOnly={isMobile}
                                      aria-label={`${f === "x" ? "XA (Nord)" : "YA (Øst)"}, stasjon ${stn.id || idx + 1}`}
                                      value={stn[f]}
                                      onChange={e => !isMobile && updateStation(idx, f, e.target.value)}
                                      onFocus={() => openKp(
                                        () => stations[idx][f],
                                        v => updateStation(idx, f, v),
                                        () => setKp(null),
                                        false
                                      )}
                                      placeholder="0.000"
                                      className={cellInput}
                                    />
                                  </td>
                                ))}
                                <td className={`p-0.5 text-center border-b ${bord}`}>
                                  <button type="button" onClick={() => delStation(idx)} disabled={stations.length <= 1}
                                    aria-label={`Slett stasjon ${stn.id || idx + 1}`}
                                    className={delBtnCls}>
                                    <Icon name="delete" size={18} />
                                  </button>
                                </td>
                              </motion.tr>
                            ))}
                          </AnimatePresence>
                        </tbody>
                      </table>
                    </div>
                    <div className={`px-4 sm:px-5 py-3 border-t ${bord}`}>
                      <Button variant="secondary" icon="add" onClick={addStation}>Legg til stasjon</Button>
                    </div>
                  </Panel>

                  {/* Målepunkter */}
                  <Panel
                    title="Målepunkter"
                    icon="my_location"
                    description="Tast inn rv + Lh, XB + YB eller ΔX + ΔY — de andre feltene beregnes."
                    className={panelFm}
                    bodyClassName=""
                    actions={
                      <Segmented<Unit>
                        label="Vinkelenhet"
                        size="sm"
                        value={unit}
                        onChange={setUnit}
                        options={[
                          { value: "gon", label: "Gon" },
                          { value: "deg", label: "Grad" },
                          { value: "rad", label: "Rad" },
                        ]}
                      />
                    }
                  >
                    {/* Legende */}
                    <div className="flex flex-wrap gap-x-5 gap-y-2 px-4 sm:px-5 py-3 text-[0.75rem] text-steel">
                      <span className="flex items-center gap-2">
                        <span className="w-3.5 h-3.5 rounded-sm bg-orange-50 border-[1.5px] border-orange-ink" aria-hidden />
                        Felt brukeren har tastet inn (kilde)
                      </span>
                      <span className="flex items-center gap-2">
                        <span className="w-3.5 h-3.5 rounded-sm bg-mist border-[1.5px] border-line-strong" aria-hidden />
                        Automatisk beregnet
                      </span>
                    </div>

                    {hasMissingStations && (
                      <div className="px-4 sm:px-5 pb-3">
                        <Alert tone="danger" title="Stasjon finnes ikke">
                          Én eller flere rader viser til en stasjon som ikke finnes (⚠). Løs alle stasjonsadvarsler (⚠) før eksport.
                        </Alert>
                      </div>
                    )}

                    <div className="overflow-x-auto [-webkit-overflow-scrolling:touch] border-t border-line">
                      <table className="w-full min-w-[760px] table-fixed border-collapse text-[0.8125rem]">
                        <colgroup>
                          <col className="w-[104px]" />
                          <col className="w-[78px]" />
                          <col className="w-[96px]" /><col className="w-[96px]" />
                          <col className="w-[92px]" /><col className="w-[86px]" />
                          <col className="w-[86px]" /><col className="w-[86px]" />
                          <col className="w-[48px]" />
                        </colgroup>
                        <thead>
                          <tr>
                            {["Pkt", "Stn", "XB", "YB", "rv", "Lh", "ΔX", "ΔY"].map((h, i) => (
                              <th key={i} className={`${thCls} ${i === 0 ? "sticky left-0 z-10" : ""}`}>{h}</th>
                            ))}
                            <th className="bg-navy"><span className="sr-only">Handlinger</span></th>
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
                              <th key={i} className={`${th2Cls} ${sticky ? "sticky left-0 z-10" : ""}`}>{sub}</th>
                            ))}
                            <th className="bg-navy-700" />
                          </tr>
                        </thead>
                        <tbody>
                          <AnimatePresence initial={false}>
                            {rows.map((row, rowIdx) => {
                              const stnMissing = row.stnId !== "" && !stationIdSet.has(row.stnId);
                              const rowBg = stnMissing ? "bg-danger-50" : rowIdx % 2 === 0 ? "bg-paper" : "bg-[#F9FBFD]";
                              return (
                                <motion.tr key={row.uid} {...ROW_MOTION} className={rowBg}>
                                  <td className={`p-1 border-b border-r ${bord} sticky left-0 z-[5] ${rowBg} border-l-[3px] ${stnMissing ? "!border-l-danger" : "!border-l-navy"}`}>
                                    <input
                                      ref={el => { rowRefs.current[`name_${row.uid}`] = el; }}
                                      type="text" value={row.name}
                                      aria-label={`Punktnavn, rad ${rowIdx + 1}`}
                                      onChange={e => setRows(rs => rs.map(r => r.uid === row.uid ? { ...r, name: e.target.value } : r))}
                                      placeholder={`P${rowIdx + 1}`}
                                      className={`${cellInput} !text-left font-semibold`}
                                    />
                                  </td>
                                  <td className={`p-1 border-b border-r ${bord}`}>
                                    <div className="flex items-center gap-1">
                                      {stnMissing && (
                                        <span title={`Stasjon «${row.stnId}» finnes ikke`} className="text-danger">
                                          <Icon name="warning" size={16} label={`Stasjon «${row.stnId}» finnes ikke`} />
                                        </span>
                                      )}
                                      <select value={row.stnId} onChange={e => changeStn(row.uid, e.target.value)}
                                        aria-label={`Stasjon, ${row.name || `P${rowIdx + 1}`}`}
                                        className={`${TABLE_CONTROL} max-sm:h-10 num font-bold cursor-pointer px-1 ${stnMissing ? "!text-danger !border-danger" : ""} ${fm ? "!border-navy !text-black" : ""}`}>
                                        {stations.map(s => <option key={s.id} value={s.id}>{s.id}</option>)}
                                        <option value="">—</option>
                                      </select>
                                    </div>
                                  </td>
                                  {numInput(row, "xb", "0.000", rowIdx, "XB (Nord)")}
                                  {numInput(row, "yb", "0.000", rowIdx, "YB (Øst)")}
                                  {numInput(row, "rv", "0.0000", rowIdx, `rv [${ul(unit)}]`)}
                                  {numInput(row, "lh", "0.000", rowIdx, "Lh [m]")}
                                  {numInput(row, "dx", "0.000", rowIdx, "ΔX")}
                                  {numInput(row, "dy", "0.000", rowIdx, "ΔY", true)}
                                  <td className={`p-0.5 text-center border-b ${bord}`}>
                                    <button type="button" onClick={() => delRow(row.uid)} disabled={rows.length <= 1}
                                      aria-label={`Slett punkt ${row.name || `P${rowIdx + 1}`}`}
                                      className={delBtnCls}>
                                      <Icon name="delete" size={18} />
                                    </button>
                                  </td>
                                </motion.tr>
                              );
                            })}
                          </AnimatePresence>
                        </tbody>
                      </table>
                    </div>
                    <div className={`flex flex-wrap items-center gap-2 px-4 sm:px-5 py-3 border-t ${bord}`}>
                      <Button variant="secondary" icon="add" onClick={addRow}>Legg til punkt</Button>
                    </div>
                  </Panel>

                  {polarPlott.some((p) => p.type === "punkt") && (
                    <Panel title="Plott" icon="my_location" description="X = nord opp, Y = øst mot høyre. Stiplet linje = sikt fra stasjon." className={panelFm}>
                      <div className="max-w-[48rem]"><Koordinatplott punkter={polarPlott} /></div>
                    </Panel>
                  )}
                </>
              )}

              {/* ═══════════════ AREAL TAB ═══════════════ */}
              {activeTab === "areal" && (
                <>
                  {/* Koordinattabell */}
                  <Panel
                    title="Grensepunkter — Koordinater"
                    description="Klokkesinn eller mot-klokkesinn rekkefølge"
                    icon="pentagon"
                    className={panelFm}
                    bodyClassName=""
                  >
                    {/* Min 3 punkter advarsel */}
                    {arealPunkter.length < 3 && (
                      <div className="px-4 sm:px-5 pt-3">
                        <Alert tone="warn">Må ha minst 3 grensepunkter for å beregne areal.</Alert>
                      </div>
                    )}

                    <div className="overflow-x-auto mt-3">
                      <table className="w-full min-w-[360px] border-collapse text-[0.8125rem]">
                        <thead>
                          <tr>
                            <th className={`${thCls} !text-left`}>Punktnavn</th>
                            <th className={thCls}>X — Nord [m]</th>
                            <th className={thCls}>Y — Øst [m]</th>
                            <th className={`${thCls} w-12`}><span className="sr-only">Handlinger</span></th>
                          </tr>
                        </thead>
                        <tbody>
                          <AnimatePresence initial={false}>
                            {arealPunkter.map((pt, idx) => {
                              const hasX = pN(pt.x) !== null;
                              const hasY = pN(pt.y) !== null;
                              const incomplete = (pt.x !== "" || pt.y !== "") && (!hasX || !hasY);
                              const rowBg = incomplete ? "bg-danger-50" : idx % 2 === 0 ? "bg-paper" : "bg-[#F9FBFD]";
                              return (
                                <motion.tr key={pt.uid} {...ROW_MOTION} className={rowBg}>
                                  {/* Punktnavn */}
                                  <td className={`p-1 border-b border-r ${bord} border-l-[3px] ${incomplete ? "!border-l-danger" : "!border-l-navy"}`}>
                                    <input
                                      ref={el => { arealRefs.current[`name_${pt.uid}`] = el; }}
                                      type="text"
                                      aria-label={`Punktnavn, rad ${idx + 1}`}
                                      value={pt.name}
                                      onChange={e => updateArealPunkt(pt.uid, "name", e.target.value)}
                                      placeholder={`P${idx + 1}`}
                                      className={`${cellInput} !text-left font-semibold`}
                                    />
                                  </td>
                                  {arealNumInput(pt, "x", idx)}
                                  {arealNumInput(pt, "y", idx, true)}
                                  <td className={`p-0.5 text-center border-b ${bord}`}>
                                    <button type="button" onClick={() => delArealPunkt(pt.uid)} disabled={arealPunkter.length <= 1}
                                      aria-label={`Slett punkt ${pt.name || `P${idx + 1}`}`}
                                      className={delBtnCls}>
                                      <Icon name="delete" size={18} />
                                    </button>
                                  </td>
                                </motion.tr>
                              );
                            })}
                          </AnimatePresence>
                        </tbody>
                      </table>
                    </div>

                    <div className={`flex flex-wrap items-center gap-2 px-4 sm:px-5 py-3 border-t ${bord}`}>
                      <Button variant="secondary" icon="add" onClick={addArealPunkt}>Legg til punkt</Button>
                    </div>
                  </Panel>

                  {/* Gauss mellomregningstabell — pensumbok-format */}
                  {arealPunkter.length >= 3 && (
                    <Panel
                      title="Gauss Arealformel — Mellomregning"
                      icon="functions"
                      className={panelFm}
                      bodyClassName=""
                      actions={<span className="num text-[0.75rem] text-steel">A = 0,5 (p − q) m²</span>}
                    >
                      {!allArealValid && (
                        <div className="px-4 sm:px-5 pt-3">
                          <Alert tone="info">Fyll inn X og Y for alle punkter for å se full mellomregning og areal.</Alert>
                        </div>
                      )}

                      <div className="overflow-x-auto mt-3">
                        <table className="w-full min-w-[560px] table-fixed border-collapse num text-[0.8125rem]">
                          <colgroup>
                            <col className="w-[12%]" />
                            <col className="w-[16%]" />
                            <col className="w-[16%]" />
                            <col className="w-[16%]" />
                            <col className="w-[20%]" />
                            <col className="w-[20%]" />
                          </colgroup>
                          <thead>
                            {/* Header rad 1 */}
                            <tr>
                              <th rowSpan={2} className={`${thCls} align-middle`}>
                                Nr.<br />
                                <span className="font-normal text-[0.6875rem] text-white/80">n</span>
                              </th>
                              <th rowSpan={2} className={`${thCls} align-middle !text-[0.75rem] leading-snug`}>
                                X&#x2099;·(Y&#x2099;&#x208A;&#x2081;−Y&#x2099;&#x208B;&#x2081;)<br />
                                <span className="italic font-normal text-[0.6875rem] text-white/85">Gå med sola</span>
                              </th>
                              <th colSpan={2} className={`${thCls} !text-[0.75rem] border-b border-white/25`}>
                                (Y&#x2099;&#x208A;&#x2081; − Y&#x2099;&#x208B;&#x2081;)
                              </th>
                              <th colSpan={2} className={`${thCls} !text-[0.75rem] border-b border-white/25`}>
                                X&#x2099; · (Y&#x2099;&#x208A;&#x2081; − Y&#x2099;&#x208B;&#x2081;)
                              </th>
                            </tr>
                            {/* Header rad 2 */}
                            <tr>
                              <th className={`${th2Cls} !text-right !text-[#9FE3C2] pt-1`}>+</th>
                              <th className={`${th2Cls} !text-right !text-[#FDB4BD] pt-1`}>−</th>
                              <th className={`${th2Cls} !text-right !text-[#9FE3C2] !font-bold pt-1`}>p (+)</th>
                              <th className={`${th2Cls} !text-right !text-[#FDB4BD] !font-bold pt-1`}>q (−)</th>
                            </tr>
                          </thead>
                          <tbody>
                            {gaussRows.map((row, i) => {
                              const { dPos, dNeg, pVal, qVal } = gaussCells(row);
                              const rowBg = i % 2 === 0 ? "bg-paper" : "bg-[#F9FBFD]";
                              const td = `px-2.5 py-1.5 text-right border ${bord}`;
                              const muted = fm ? "text-steel-700" : "text-line-strong";
                              return (
                                <tr key={row.n} className={rowBg}>
                                  {/* Nr / punktnavn */}
                                  <td className={`${td} !text-center font-bold border-l-[3px] !border-l-navy ${fm ? "text-black" : "text-navy"}`}>
                                    {row.name}
                                  </td>
                                  {/* Gå med sola — viser Xn-koordinaten */}
                                  <td className={`${td} bg-mist font-semibold ${fm ? "text-black" : "text-navy"}`}>
                                    {row.xn !== null ? f3(row.xn) : "—"}
                                  </td>
                                  <td className={`${td} ${dPos ? "text-navy" : muted}`}>{dPos ?? "—"}</td>
                                  <td className={`${td} ${dNeg ? "text-blue" : muted}`}>{dNeg ?? "—"}</td>
                                  <td className={`${td} ${pVal ? "text-navy font-bold bg-mist" : muted}`}>{pVal ?? "—"}</td>
                                  <td className={`${td} ${qVal ? "text-blue font-bold bg-blue-50" : muted}`}>{qVal ?? "—"}</td>
                                </tr>
                              );
                            })}

                            {/* Summer-rad */}
                            <tr className="bg-navy-100 border-t-2 border-navy">
                              <td className={`px-2.5 py-2 border ${bord} border-l-[3px] !border-l-navy font-bold text-left`}>
                                Summer:
                              </td>
                              <td className={`border ${bord}`} />
                              <td className={`px-2.5 py-2 border ${bord} text-right font-semibold text-navy`}>
                                {arealResult ? f3(arealResult.sumDiffPos) : "—"}
                              </td>
                              <td className={`px-2.5 py-2 border ${bord} text-right font-semibold text-blue`}>
                                {arealResult ? f3(arealResult.sumDiffNeg) : "—"}
                              </td>
                              {/* p sum */}
                              <td className={`px-2.5 py-2 border ${bord} text-right font-bold text-navy bg-mist`}>
                                {arealResult ? f3(arealResult.sumP) : "—"}
                              </td>
                              {/* q sum */}
                              <td className={`px-2.5 py-2 border ${bord} text-right font-bold text-blue bg-blue-50`}>
                                {arealResult ? f3(arealResult.sumQ) : "—"}
                              </td>
                            </tr>

                            {/* A = 0,5 (p − q) m² = ___  rad */}
                            <tr className="bg-orange-50">
                              <td colSpan={6} className={`px-3 py-2.5 border ${bord} border-l-[3px] !border-l-orange font-bold text-[0.9375rem] ${fm ? "text-black" : "text-navy"}`}>
                                A = 0,5 (p − q) m² =&nbsp;
                                {arealResult ? (
                                  <>
                                    <span className="text-[1.0625rem] text-orange-ink">{f3(arealResult.areal)}</span>
                                    <span className="font-normal ml-1">m²</span>
                                    <span className="font-normal text-steel text-[0.8125rem] ml-3">
                                      = {fDekar(arealResult.areal)} dekar
                                    </span>
                                  </>
                                ) : (
                                  <span className="font-normal text-steel">___</span>
                                )}
                                <span className="float-right font-normal text-steel">m²</span>
                              </td>
                            </tr>
                          </tbody>
                        </table>
                      </div>
                    </Panel>
                  )}

                  {arealPlott.length >= 3 && (
                    <Panel title="Plott av grensepunktene" icon="straighten" description="X = nord opp, Y = øst mot høyre. Polygonet lukkes fra siste til første punkt." className={panelFm}>
                      <div className="max-w-[48rem]"><Koordinatplott punkter={arealPlott} polygon areal={arealResult ? `${f3(arealResult.areal)} m²` : undefined} /></div>
                    </Panel>
                  )}
                </>
              )}
            </motion.div>
          </AnimatePresence>
        </div>
      </CalculatorLayout>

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
