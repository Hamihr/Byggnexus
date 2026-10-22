"use client";
import { useState, useEffect, useMemo, useCallback, useRef } from "react";
import { BlockMath } from "react-katex";
import { AnimatePresence, motion } from "framer-motion";
import EngineeringLayout, {
  GuideSection,
  GuideFormula,
  GuideExampleButton,
} from "@/components/layout/EngineeringLayout";
import {
  Panel, Field, Input, Select, FieldGrid, TABLE_CONTROL, Button, Badge, Alert, Icon,
  ResultPanel, ResultValue, ResultList, ResultRow,
} from "@/components/ui";
import { drawPDFHeader, PDF_FARGER } from "@/lib/pdfUtils";
import { onAuthStateChanged, signInWithPopup, type User } from "firebase/auth";
import { collection, addDoc, serverTimestamp } from "firebase/firestore";
import { auth, googleProvider, db } from "@/lib/firebase";
import { useFirestoreDraft, type DraftStatus } from "@/hooks/useFirestoreDraft";
import {
  DndContext,
  closestCenter,
  PointerSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import {
  SortableContext,
  verticalListSortingStrategy,
  useSortable,
  arrayMove,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import toast from "react-hot-toast";
import {
  type AirDirection, type Tek17Type, type Layer,
  MATERIALS, AIR_DIR_LABELS, DELTA_PRESETS, DELTA_PRESET_VALUES, TEK17_GRENSER, RSI_RSE_DEFAULTS,
  TEK17_WALL, TEK17_TAK, TEK17_GULV, PASSIVHUS_WALL, SVG_W,
  beregnLagR, beregnRTot, beregnU, beregnUKorr, finnUgyldigeLag, tek17Kontroll, isolasjonsTips,
  oppdaterLag, beregnTverrsnitt,
} from "@/lib/beregninger/uverdi";

let idCounter = 100;
function makeLayer(base: Omit<Layer, "id">): Layer {
  return { ...base, id: ++idCounter };
}

const NUM_CELL = `${TABLE_CONTROL} num text-right aria-[invalid=true]:border-danger`;
const ICON_BTN = "grid place-items-center w-10 h-10 rounded-md text-steel hover:bg-navy-100 hover:text-navy transition-colors";
const STEG_LABEL = "text-[0.6875rem] font-semibold uppercase tracking-[0.08em] text-steel mt-4 mb-2";

/* ── Sortable rad-komponent ── */
interface SortableLayerRowProps {
  layer: Layer;
  index: number;
  r: number;
  rTot: number;
  updateLayer: (id: number, field: keyof Layer, value: string | number | boolean) => void;
  removeLayer: (id: number) => void;
}

function SortableLayerRow({ layer, index, r, rTot, updateLayer, removeLayer }: SortableLayerRowProps) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: layer.id });
  const rPct = rTot > 0 ? (r / rTot) * 100 : 0;
  const nr = index + 1;

  return (
    <motion.tr
      ref={setNodeRef}
      initial={{ opacity: 0 }}
      animate={{ opacity: isDragging ? 0.85 : 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.15 }}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className={isDragging ? "bg-blue-50 relative z-10" : ""}
    >
      {/* Drag-håndtak + nummer */}
      <td className="!px-1">
        <div className="flex items-center gap-0.5">
          <button
            type="button"
            {...attributes}
            {...listeners}
            className={`${ICON_BTN} cursor-grab touch-none`}
            aria-label={`Dra lag ${nr} for å endre rekkefølge`}
            title="Dra for å endre rekkefølge"
          >
            <Icon name="drag_indicator" size={18} />
          </button>
          <span className="num text-[0.75rem] font-semibold text-steel w-4">{nr}</span>
        </div>
      </td>

      {/* Materiale */}
      <td>
        <select
          value={layer.material}
          onChange={(e) => updateLayer(layer.id, "material", e.target.value)}
          className={TABLE_CONTROL}
          aria-label={`Materiale, lag ${nr}`}
        >
          {["Isolasjon", "Betong/Murverk", "Tre/Plater"].map((g) => (
            <optgroup key={g} label={g}>
              {MATERIALS.filter((m) => m.gruppe === g).map((m) => (
                <option key={m.label} value={m.label}>{m.label} (λ={m.lambda})</option>
              ))}
            </optgroup>
          ))}
          <option value="Luft">Luft (fast R per ISO 6946)</option>
          <option value="Annet">Annet (angi λ manuelt)</option>
        </select>
      </td>

      {/* Tykkelse */}
      <td className="text-right">
        {layer.material === "Luft" ? (
          <span className="text-[0.75rem] text-steel italic">≥5mm (fast)</span>
        ) : (
          <input
            type="number" min={0} step={1} value={layer.thickness}
            onChange={(e) => updateLayer(layer.id, "thickness", parseFloat(e.target.value) || 0)}
            className={NUM_CELL}
            aria-label={`Tykkelse i mm, lag ${nr}`}
            aria-invalid={layer.thickness <= 0}
          />
        )}
      </td>

      {/* Lambda */}
      <td className="text-right">
        {layer.material === "Luft" ? (
          <select
            value={layer.airDirection ?? "horisontal"}
            onChange={(e) => updateLayer(layer.id, "airDirection", e.target.value as AirDirection)}
            className={TABLE_CONTROL}
            aria-label={`Varmestrømretning for luftlag, lag ${nr}`}
          >
            <option value="horisontal">Vegg — 0,18</option>
            <option value="opp">Tak — 0,13</option>
            <option value="ned">Gulv — 0,22</option>
          </select>
        ) : (
          <input
            type="number" step="0.001" min={0} value={layer.lambda}
            onChange={(e) => {
              updateLayer(layer.id, "lambda", parseFloat(e.target.value) || 0);
              updateLayer(layer.id, "lambdaOverride", true);
            }}
            className={NUM_CELL}
            aria-label={`Varmekonduktivitet λ i W/mK, lag ${nr}`}
            aria-invalid={layer.lambda <= 0 && layer.material !== "Annet"}
          />
        )}
      </td>

      {/* R-verdi */}
      <td className="text-right num font-semibold text-orange-ink">{r.toFixed(4)}</td>

      {/* R-bidrag % */}
      <td className="text-right num text-[0.75rem] text-steel">{rTot > 0 ? rPct.toFixed(1) + "%" : "—"}</td>

      {/* Slett */}
      <td className="!px-1">
        <button
          type="button"
          onClick={() => removeLayer(layer.id)}
          className={`${ICON_BTN} hover:!bg-danger-50 hover:!text-danger`}
          aria-label={`Fjern lag ${nr}`}
          title="Fjern lag"
        >
          <Icon name="delete" size={18} />
        </button>
      </td>
    </motion.tr>
  );
}

/* ── Hovedkomponent ── */
export default function UVerdiKalkulator() {
  /* Metadata */
  const [prosjektnavn, setProsjektnavn] = useState("");
  const [ansvarlig, setAnsvarlig] = useState("");
  /* Konstruksjon */
  const [rsi, setRsi] = useState(0.13);
  const [rse, setRse] = useState(0.04);
  const [rsiManuallySet, setRsiManuallySet] = useState(false);
  const [layers, setLayers] = useState<Layer[]>(() => TEK17_WALL.map(makeLayer));
  const [tek17Type, setTek17Type] = useState<Tek17Type>("yttervegg");
  const [deltaUTb, setDeltaUTb] = useState(0.05);
  const [showCalc, setShowCalc] = useState(false);
  const [hydrated, setHydrated] = useState(false);
  /* Auth */
  const [user, setUser] = useState<User | null>(null);
  const [saving, setSaving] = useState(false);
  const [savedOk, setSavedOk] = useState(false);
  /* SVG-ref for PDF-eksport */
  const svgContainerRef = useRef<HTMLDivElement>(null);

  /* dnd-kit sensors */
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 5 } }));

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, setUser);
    return () => unsub();
  }, []);

  /* sessionStorage hydration */
  useEffect(() => {
    try {
      const raw = sessionStorage.getItem("u-verdi-data");
      if (raw) {
        const d = JSON.parse(raw);
        if (d.rsi !== undefined)       { setRsi(d.rsi); setRsiManuallySet(true); }
        if (d.rse !== undefined)         setRse(d.rse);
        if (Array.isArray(d.layers))     setLayers(d.layers);
        if (d.tek17Type)                 setTek17Type(d.tek17Type);
        if (d.deltaUTb !== undefined)    setDeltaUTb(d.deltaUTb);
        if (d.prosjektnavn)              setProsjektnavn(d.prosjektnavn);
        if (d.ansvarlig)                 setAnsvarlig(d.ansvarlig);
      }
    } catch { /* ignore */ }
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try {
      sessionStorage.setItem("u-verdi-data", JSON.stringify({
        rsi, rse, layers, tek17Type, deltaUTb, prosjektnavn, ansvarlig,
      }));
    } catch { /* ignore */ }
  }, [rsi, rse, layers, tek17Type, deltaUTb, prosjektnavn, ansvarlig, hydrated]);

  /* Firestore auto-save */
  const draftData = useMemo(
    () => ({ rsi, rse, layers, tek17Type, deltaUTb, prosjektnavn, ansvarlig }),
    [rsi, rse, layers, tek17Type, deltaUTb, prosjektnavn, ansvarlig]
  );
  const handleDraftLoad = useCallback((draft: Partial<typeof draftData>) => {
    if (draft.rsi !== undefined)         { setRsi(draft.rsi); setRsiManuallySet(true); }
    if (draft.rse !== undefined)           setRse(draft.rse);
    if (Array.isArray(draft.layers))       setLayers(draft.layers);
    if (draft.tek17Type !== undefined)     setTek17Type(draft.tek17Type as Tek17Type);
    if (draft.deltaUTb !== undefined)      setDeltaUTb(draft.deltaUTb);
    if (typeof draft.prosjektnavn === "string") setProsjektnavn(draft.prosjektnavn);
    if (typeof draft.ansvarlig === "string")    setAnsvarlig(draft.ansvarlig);
  }, []);
  const draftStatus: DraftStatus = useFirestoreDraft("u-verdi", user?.uid ?? null, draftData, handleDraftLoad);

  /* Auto-foreslå Rsi/Rse ved bytte av konstruksjonstype */
  useEffect(() => {
    if (rsiManuallySet) return;
    const d = RSI_RSE_DEFAULTS[tek17Type];
    setRsi(d.rsi);
    setRse(d.rse);
  }, [tek17Type, rsiManuallySet]);

  /* Beregninger */
  const layerR = useMemo(() => beregnLagR(layers), [layers]);
  const rTot   = useMemo(() => beregnRTot(rsi, rse, layerR), [rsi, rse, layerR]);
  const uValue = useMemo(() => beregnU(rTot), [rTot]);
  const uKorr  = beregnUKorr(uValue, deltaUTb);

  const ugyldigeLag = useMemo(() => finnUgyldigeLag(layers), [layers]);

  /* TEK17 tre-nivå sjekk */
  const { grense, passesTiltaksmodell, passesMinstekrav, tek17Status } = tek17Kontroll(uKorr, tek17Type);
  const statusTone = tek17Status === "tiltaks" ? "ok" : tek17Status === "minstekrav" ? "warn" : "danger";

  /* Isolasjonstips — mangler X mm for tiltaksmodellen */
  const isolationHint = useMemo(
    () => isolasjonsTips(tek17Status, layers, grense, deltaUTb, rTot),
    [tek17Status, layers, grense, deltaUTb, rTot]
  );

  /* Lag-mutasjoner */
  const updateLayer = useCallback((id: number, field: keyof Layer, value: string | number | boolean) => {
    setLayers((prev) => prev.map((l) => (l.id !== id ? l : oppdaterLag(l, field, value))));
  }, []);

  const addLayer = useCallback(() =>
    setLayers((prev) => [...prev, makeLayer({ material: "Mineralull (standard)", lambda: 0.036, lambdaOverride: false, thickness: 100 })]),
  []);

  const removeLayer = useCallback((id: number) =>
    setLayers((prev) => prev.filter((l) => l.id !== id)),
  []);

  /* dnd-kit drag-and-drop */
  const handleDragEnd = useCallback((event: DragEndEvent) => {
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    setLayers((prev) => {
      const oldIdx = prev.findIndex((l) => l.id === active.id);
      const newIdx = prev.findIndex((l) => l.id === over.id);
      return arrayMove(prev, oldIdx, newIdx);
    });
  }, []);

  /* Eksempel-lastere */
  const loadExample = useCallback((exLayers: Omit<Layer, "id">[], type: Tek17Type, du: number) => {
    const d = RSI_RSE_DEFAULTS[type];
    setRsi(d.rsi); setRse(d.rse); setRsiManuallySet(false);
    setLayers(exLayers.map(makeLayer));
    setTek17Type(type);
    setDeltaUTb(du);
  }, []);

  /* Firestore lagring */
  async function lagreProsjekt() {
    if (!navigator.onLine) {
      toast.error("Du er offline — lagring er ikke mulig.");
      return;
    }
    if (!user) {
      try { await signInWithPopup(auth, googleProvider); }
      catch (err: unknown) {
        const code = (err as { code?: string })?.code;
        if (code === "auth/popup-closed-by-user" || code === "auth/cancelled-popup-request") return;
        toast.error("Innlogging feilet. Prøv igjen.");
        console.error("[ByggNexus] Innloggingsfeil:", err);
      }
      return;
    }
    setSaving(true);
    try {
      await addDoc(collection(db, "users", user.uid, "calculations"), {
        type: "u-verdi", prosjektnavn, ansvarlig,
        konstruksjonstype: tek17Type,
        lag: layers.map((l) => ({ material: l.material, tykkelse: l.thickness, lambda: l.lambda, airDirection: l.airDirection ?? null })),
        rsi, rse, deltaUTb,
        uVerdi: parseFloat(uValue.toFixed(4)),
        uKorrigert: parseFloat(uKorr.toFixed(4)),
        tek17Status,
        timestamp: serverTimestamp(),
      });
      setSavedOk(true);
      setTimeout(() => setSavedOk(false), 2500);
    } catch (err) {
      toast.error("Kunne ikke lagre til Firestore. Prøv igjen.");
      console.error("[ByggNexus] Firestore lagringsfel:", err);
    }
    finally { setSaving(false); }
  }

  /* PDF-eksport med SVG */
  async function eksporterPDF() {
    try {
      const { default: jsPDF }     = await import("jspdf");
      const { default: autoTable } = await import("jspdf-autotable");

      const doc     = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
      const pageW   = doc.internal.pageSize.getWidth();
      const pageH   = doc.internal.pageSize.getHeight();
      const margin  = 14;
      const HDR_H   = 18;
      const NAVY: [number, number, number] = [...PDF_FARGER.navy];
      const dato    = new Date().toLocaleDateString("nb-NO");

      const redraw = () => drawPDFHeader(doc, "U-verdi Kalkulator", dato, pageW);
      const footer = (pageNum: number) => {
        doc.setFontSize(7); doc.setTextColor(160, 160, 160);
        doc.text(`Side ${pageNum}  |  NS-EN ISO 6946 · TEK17`, margin, pageH - 5);
        doc.text("ByggNexus", pageW - margin, pageH - 5, { align: "right" });
      };

      redraw();
      let y = HDR_H + 7;

      // Metadata-rad
      const parts: string[] = [];
      if (prosjektnavn) parts.push(`Prosjekt: ${prosjektnavn}`);
      if (ansvarlig)    parts.push(`Ansvarlig: ${ansvarlig}`);
      parts.push(`Konstruksjon: ${grense.label}`);
      parts.push("NS-EN ISO 6946 / TEK17");
      doc.setTextColor(50, 50, 50); doc.setFont("helvetica", "normal"); doc.setFontSize(8);
      doc.text(parts.join("  |  "), margin, y);
      y += 8;

      // Nøkkelresultat-bokser
      type RGBTuple = [number, number, number];
      const kvRes = [
        { label: "R_tot (m²K/W)",       value: rTot.toFixed(3) },
        { label: "U-verdi (W/m²K)",      value: uValue.toFixed(3) },
        { label: "ΔU_tb (W/m²K)",        value: deltaUTb.toFixed(3) },
        { label: "U_korrigert (W/m²K)",  value: uKorr.toFixed(3) },
        {
          label: `TEK17 ${grense.label}`,
          value: tek17Status === "tiltaks"    ? `✓ Tiltaksmodellen ≤${grense.tiltaksmodell}`
               : tek17Status === "minstekrav" ? `△ Minstekrav ≤${grense.minstekrav}`
               :                               `✗ Ikke godkjent >${grense.minstekrav}`,
        },
      ];
      const boxH = 14;
      const boxW = Math.min(35, (pageW - 2 * margin) / kvRes.length);
      kvRes.forEach((kr, i) => {
        const bx = margin + i * (boxW + 2);
        const bg: RGBTuple = i === 4
          ? tek17Status === "tiltaks"    ? [220, 252, 231]
          : tek17Status === "minstekrav" ? [254, 249, 195]
          :                               [254, 226, 226]
          : [...PDF_FARGER.mist];
        const fg: RGBTuple = i === 4 ? NAVY : [...PDF_FARGER.orangeInk];
        doc.setFillColor(...bg);
        doc.roundedRect(bx, y, boxW, boxH, 2, 2, "F");
        doc.setTextColor(...fg); doc.setFont("helvetica", "bold"); doc.setFontSize(i === 4 ? 6.5 : 10);
        doc.text(kr.value, bx + 2, y + 8);
        doc.setTextColor(100, 100, 100); doc.setFont("helvetica", "normal"); doc.setFontSize(6);
        doc.text(kr.label, bx + 2, y + 13);
      });
      y += boxH + 6;

      // Konstruksjonslag-tabell
      const tableRows: string[][] = [
        ["Rsi", "Innvendig overgangsmotstand", "—", "—", rsi.toFixed(4), "—"],
        ...layers.map((l, i) => [
          `Lag ${i + 1}`,
          l.material === "Luft"
            ? `Luft (${AIR_DIR_LABELS[l.airDirection ?? "horisontal"].split("—")[0].trim()})`
            : l.material,
          l.material === "Luft" ? "≥5mm (fast)" : String(l.thickness),
          l.material === "Luft" ? "— (ISO 6946)" : String(l.lambda),
          layerR[i].toFixed(4),
          rTot > 0 ? (layerR[i] / rTot * 100).toFixed(1) + "%" : "—",
        ]),
        ["Rse",        "Utvendig overgangsmotstand",     "—", "—", rse.toFixed(4),               "—"],
        ["R_tot",      "Total termisk motstand",         "",  "",  `${rTot.toFixed(4)} m²K/W`,   "100%"],
        ["U-verdi",    "1 / R_tot",                     "",  "",  `${uValue.toFixed(3)} W/m²K`,  ""],
        ["ΔU_tb",      "Kuldebrokorreksjon (ISO 14683)", "",  "",  `${deltaUTb.toFixed(3)} W/m²K`,""],
        ["U_korrigert","U + ΔU_tb",                     "",  "",  `${uKorr.toFixed(3)} W/m²K`,   ""],
      ];

      autoTable(doc, {
        startY: y,
        head: [["Parameter", "Beskrivelse", "Tykkelse (mm)", "λ (W/mK)", "R (m²K/W)", "R-bidrag"]],
        body: tableRows,
        margin: { left: margin, right: margin },
        headStyles:          { fillColor: NAVY, textColor: [255, 255, 255], fontSize: 7, fontStyle: "bold" },
        bodyStyles:          { fontSize: 7.5, textColor: [50, 50, 50] },
        alternateRowStyles:  { fillColor: [248, 250, 252] },
        columnStyles: {
          0: { halign: "left", fontStyle: "bold", cellWidth: 22 },
          1: { halign: "left" },
          2: { halign: "right", cellWidth: 22 },
          3: { halign: "right", cellWidth: 20 },
          4: { halign: "right", cellWidth: 24, fontStyle: "bold" },
          5: { halign: "right", cellWidth: 16 },
        },
        didDrawPage: (data) => { redraw(); footer(data.pageNumber); },
      });
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      y = (doc as any).lastAutoTable.finalY + 8;

      // SVG-tverrsnitt via html2canvas
      if (svgContainerRef.current) {
        try {
          const { default: html2canvas } = await import("html2canvas");
          const canvas  = await html2canvas(svgContainerRef.current, { scale: 2, backgroundColor: "#ffffff", useCORS: true });
          const imgData = canvas.toDataURL("image/png");
          const availW  = pageW - 2 * margin;
          const ratio   = canvas.width / canvas.height;
          let imgW = availW, imgH = imgW / ratio;
          if (imgH > 55) { imgH = 55; imgW = imgH * ratio; }
          if (y + imgH + 10 > pageH - 15) {
            doc.addPage(); redraw(); y = HDR_H + 8;
          }
          doc.setTextColor(...NAVY); doc.setFont("helvetica", "bold"); doc.setFontSize(8);
          doc.text("Tverrsnitt (proporsjonal skala)", margin, y);
          y += 4;
          doc.addImage(imgData, "PNG", margin, y, imgW, imgH);
          y += imgH + 8;
        } catch { /* SVG-rendering er valgfri */ }
      }

      // Kildereferanser
      if (y + 35 > pageH - 15) { doc.addPage(); redraw(); y = HDR_H + 8; }
      autoTable(doc, {
        startY: y,
        head: [["Kildereferanser"]],
        body: [
          ["NS-EN ISO 6946:2017 — Bygningskomponenter og bygningselementer. Termisk motstand og varmegjennomgangskoeffisient. Beregningsmetode."],
          ["TEK17 §14-2 og §14-3 — Teknisk forskrift til plan- og bygningsloven, energikrav til nye bygninger."],
          ["NS-EN ISO 14683:2017 — Kuldebroer i bygningskonstruksjoner. Lineær varmetransmisjon. Forenklet metoder og standardverdier."],
          ["Byggforsk / SINTEF Byggforskserien 451 — Konstruksjonsdetaljer og materialdata for norske byggedetaljer (Glava, Rockwool)."],
        ],
        margin: { left: margin, right: margin },
        headStyles:  { fillColor: NAVY, textColor: [255, 255, 255], fontSize: 7, fontStyle: "bold" },
        bodyStyles:  { fontSize: 6.5, textColor: [100, 100, 100] },
        didDrawPage: (data) => { redraw(); footer(data.pageNumber); },
      });

      const safeName = (prosjektnavn || "U-verdi").replace(/[^a-zA-Z0-9æøåÆØÅ_-]/g, "_");
      doc.save(`${safeName}_U-verdi_${dato.replace(/\./g, "-")}.pdf`);
    } catch (err) {
      toast.error("PDF-eksport feilet. Prøv igjen.");
      console.error("[ByggNexus] PDF eksport feil:", err);
    }
  }

  /* SVG tverrsnitt */
  const SVG_BAR_H = 80, SVG_BAR_Y = 30, SVG_H = 150;
  const { airCount, solidThickness, svgLayers } = useMemo(() => beregnTverrsnitt(layers), [layers]);

  /* Guide-panel */
  const guide = (
    <>
      <GuideSection title="Varmegjennomgang">
        <p className="mb-2">
          U-verdien angir varmestrøm gjennom 1 m² per grad temperaturforskjell.
          Lavere U-verdi = bedre isolasjon.
        </p>
        <p>Standard: <strong>NS-EN ISO 6946:2017</strong></p>
      </GuideSection>

      <GuideSection title="Formel">
        <GuideFormula>
          <div className="num text-[0.8125rem] text-navy">U = 1 / (Rsi + ΣRn + Rse)</div>
          <div className="num text-[0.75rem] text-steel mt-1">Rn = dn / λn &nbsp;|&nbsp; U_korr = U + ΔU_tb</div>
        </GuideFormula>
      </GuideSection>

      <GuideSection title="TEK17-krav (boliger)">
        <table className="w-full text-[0.75rem] border-collapse">
          <thead>
            <tr className="text-[0.625rem] font-semibold text-steel">
              <th className="text-left py-1">Bygningsdel</th>
              <th className="text-right py-1">§14-3 min.</th>
              <th className="text-right py-1">§14-2 tiltaks.</th>
            </tr>
          </thead>
          <tbody>
            {(Object.values(TEK17_GRENSER)).map((g) => (
              <tr key={g.label} className="border-t border-line">
                <td className="py-1 text-steel-700">{g.label}</td>
                <td className="py-1 text-right num font-semibold text-warn">≤{g.minstekrav.toFixed(2)}</td>
                <td className="py-1 text-right num font-semibold text-ok">≤{g.tiltaksmodell.toFixed(2)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="text-[0.6875rem] text-steel mt-1.5">
          Alle verdier W/m²K. §14-3 = absolutt minimum. §14-2 = preakseptert ytelse.
        </p>
      </GuideSection>

      <GuideExampleButton onClick={() => loadExample(TEK17_WALL,     "yttervegg",  0.05)} label="Eksempel: yttervegg — oppfyller minstekrav (≤ 0,22)" />
      <GuideExampleButton onClick={() => loadExample(TEK17_TAK,      "tak",        0.05)} label="Eksempel: tak — oppfyller minstekrav (≤ 0,18)" />
      <GuideExampleButton onClick={() => loadExample(TEK17_GULV,     "gulv-grunn", 0.03)} label="Eksempel: gulv mot grunn — oppfyller minstekrav (≤ 0,18)" />
      <GuideExampleButton onClick={() => loadExample(PASSIVHUS_WALL, "yttervegg",  0.02)} label="Eksempel: passivhusvegg — oppfyller tiltaksmodellen (≤ 0,18)" />
    </>
  );

  /* Resultat (høyre kolonne) */
  const statusTekst =
    tek17Status === "tiltaks"
      ? `Tilfredsstiller tiltaksmodellen §14-2 — U_korr ${uKorr.toFixed(3)} ≤ ${grense.tiltaksmodell} W/m²K`
      : tek17Status === "minstekrav"
      ? `Oppfyller kun minstekrav §14-3 — U_korr ${uKorr.toFixed(3)} ≤ ${grense.minstekrav}, men > ${grense.tiltaksmodell} W/m²K`
      : `Tilfredsstiller ikke minstekrav §14-3 — U_korr ${uKorr.toFixed(3)} > ${grense.minstekrav} W/m²K`;

  const result = (
    <ResultPanel title="Resultat">
      <ResultValue label="U_korrigert (U + ΔU_tb)" value={uKorr.toFixed(3)} unit="W/m²K" tone={statusTone} />
      <ResultList className="mt-3">
        <ResultRow label="R_tot" value={rTot.toFixed(3)} unit="m²K/W" />
        <ResultRow label="U-verdi (uten ΔU_tb)" value={uValue.toFixed(3)} unit="W/m²K" />
        <ResultRow label="ΔU_tb kuldebroer" value={deltaUTb.toFixed(3)} unit="W/m²K" />
      </ResultList>

      {/* TEK17 tre-nivå indikator */}
      <div className="mt-4">
        <Alert
          tone={statusTone}
          icon={tek17Status === "tiltaks" ? "check_circle" : tek17Status === "minstekrav" ? "warning" : "cancel"}
          title={statusTekst}
        >
          {tek17Status === "minstekrav" && (
            <p className="text-[0.75rem]">
              Absolutt minstekrav er oppfylt. For godkjenning via tiltaksmodellen kreves ytterligere isolasjon,
              eller bruk av omfordelingsmodellen (§14-2(2)) der kompensasjon mellom bygningsdeler er tillatt.
            </p>
          )}
        </Alert>
      </div>
      <ul className="mt-3 flex flex-col gap-1.5 text-[0.75rem]">
        <li className="flex items-center gap-2">
          <span className={`w-2.5 h-2.5 rounded-full shrink-0 ${passesMinstekrav ? "bg-[#E59400]" : "bg-danger"}`} aria-hidden />
          <span className="text-steel-700">§14-3 Minstekrav: ≤{grense.minstekrav} W/m²K</span>
          <span className={`ml-auto font-bold ${passesMinstekrav ? "text-warn" : "text-danger"}`}>
            {passesMinstekrav ? "✓" : "✗"}<span className="sr-only">{passesMinstekrav ? " oppfylt" : " ikke oppfylt"}</span>
          </span>
        </li>
        <li className="flex items-center gap-2">
          <span className={`w-2.5 h-2.5 rounded-full shrink-0 ${passesTiltaksmodell ? "bg-ok" : "bg-danger"}`} aria-hidden />
          <span className="text-steel-700">§14-2 Tiltaksmodellen: ≤{grense.tiltaksmodell} W/m²K</span>
          <span className={`ml-auto font-bold ${passesTiltaksmodell ? "text-ok" : "text-danger"}`}>
            {passesTiltaksmodell ? "✓" : "✗"}<span className="sr-only">{passesTiltaksmodell ? " oppfylt" : " ikke oppfylt"}</span>
          </span>
        </li>
      </ul>
    </ResultPanel>
  );

  const actions = (
    <>
      <Button
        variant="secondary"
        onClick={lagreProsjekt}
        disabled={saving}
        icon={savedOk ? "check_circle" : user ? "save" : "login"}
        className={savedOk ? "!border-ok !text-ok" : ""}
      >
        {savedOk ? "Lagret!" : saving ? "Lagrer…" : user ? "Lagre" : "Logg inn"}
      </Button>
      <Button variant="primary" onClick={eksporterPDF} icon="picture_as_pdf">Eksporter PDF</Button>
    </>
  );

  return (
    <EngineeringLayout
      title="U-verdi Kalkulator"
      standard="NS-EN ISO 6946"
      category="Tekniske Beregninger"
      categoryHref="/kalkulatorer"
      guide={guide}
      result={result}
      actions={actions}
    >
      {/* ── Prosjektinfo ── */}
      <Panel
        title="Prosjekt"
        icon="folder"
        actions={user && draftStatus !== "idle" ? (
          <Badge tone={draftStatus === "saved" ? "ok" : "neutral"} icon={draftStatus === "saved" ? "cloud_done" : "cloud_sync"}>
            {draftStatus === "saving" ? "Lagrer kladd…" : "Kladd lagret"}
          </Badge>
        ) : undefined}
      >
        <FieldGrid>
          <Field label="Prosjektnavn" optional>
            <Input type="text" value={prosjektnavn} onChange={(e) => setProsjektnavn(e.target.value)} placeholder="Navn på prosjekt…" />
          </Field>
          <Field label="Ansvarlig" optional>
            <Input type="text" value={ansvarlig} onChange={(e) => setAnsvarlig(e.target.value)} placeholder="Navn på ansvarlig…" />
          </Field>
        </FieldGrid>
      </Panel>

      {/* ── Konstruksjonstype, Rsi/Rse og kuldebroer ── */}
      <Panel title="Konstruksjon" icon="home_work">
        <div className="flex flex-col gap-4">
          <Field label="Konstruksjonstype">
            <Select
              value={tek17Type}
              onChange={(e) => { setTek17Type(e.target.value as Tek17Type); setRsiManuallySet(false); }}
            >
              <option value="yttervegg">Yttervegg</option>
              <option value="tak">Tak/loft</option>
              <option value="gulv-fri">Gulv mot det fri</option>
              <option value="gulv-grunn">Gulv mot grunn/kjeller</option>
              <option value="vindu">Vindu/glassdør</option>
            </Select>
          </Field>
          <div>
            <FieldGrid>
              <Field label="Rsi — innvendig overgangsmotstand">
                <Input type="number" step="0.01" unit="m²K/W" value={rsi}
                  onChange={(e) => { setRsi(parseFloat(e.target.value) || 0); setRsiManuallySet(true); }} />
              </Field>
              <Field label="Rse — utvendig overgangsmotstand">
                <Input type="number" step="0.01" unit="m²K/W" value={rse}
                  onChange={(e) => { setRse(parseFloat(e.target.value) || 0); setRsiManuallySet(true); }} />
              </Field>
            </FieldGrid>
            <p className="mt-1.5 text-[0.75rem] text-steel">
              Standardverdier per NS-EN ISO 6946 Tabell 1. Oppdateres automatisk ved bytte av konstruksjonstype.
            </p>
          </div>
          <FieldGrid>
            <Field label="ΔU_tb kuldebroer (NS-EN ISO 14683)">
              <Select
                value={DELTA_PRESET_VALUES.includes(deltaUTb) ? deltaUTb.toString() : "custom"}
                onChange={(e) => { if (e.target.value !== "custom") setDeltaUTb(parseFloat(e.target.value)); else setDeltaUTb(0); }}
              >
                {DELTA_PRESETS.map((p) => (
                  <option key={p.value} value={p.value.toString()}>{p.label}</option>
                ))}
                <option value="custom">Egendefinert…</option>
              </Select>
            </Field>
            {!DELTA_PRESET_VALUES.includes(deltaUTb) && (
              <Field label="Egendefinert ΔU_tb">
                <Input type="number" step="0.01" min={0} max={0.5} unit="W/m²K" value={deltaUTb}
                  onChange={(e) => setDeltaUTb(Math.max(0, parseFloat(e.target.value) || 0))}
                  placeholder="F.eks. 0.08" />
              </Field>
            )}
          </FieldGrid>
        </div>
      </Panel>

      {/* ── Konstruksjonslag ── */}
      <Panel
        title="Konstruksjonslag"
        icon="layers"
        description="Fra innside til utside. Dra i håndtaket for å endre rekkefølge."
        bodyClassName="p-0"
        actions={<Button variant="navy" size="sm" icon="add" onClick={addLayer} className="!h-10">Legg til lag</Button>}
      >
        <div className="overflow-x-auto">
          <DndContext id="uverdi-lag" sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
            <SortableContext items={layers.map((l) => l.id)} strategy={verticalListSortingStrategy}>
              <table className="bn-table min-w-[640px]">
                <thead>
                  <tr>
                    <th className="w-[9%]">#</th>
                    <th className="w-[31%]">Materiale</th>
                    <th className="w-[14%] !text-right">Tykkelse (mm)</th>
                    <th className="w-[16%] !text-right">λ (W/mK)</th>
                    <th className="w-[13%] !text-right">R (m²K/W)</th>
                    <th className="w-[9%] !text-right">R%</th>
                    <th className="w-[8%]"><span className="sr-only">Handlinger</span></th>
                  </tr>
                </thead>
                <tbody>
                  <AnimatePresence initial={false}>
                    {layers.map((layer, i) => (
                      <SortableLayerRow
                        key={layer.id}
                        layer={layer}
                        index={i}
                        r={layerR[i]}
                        rTot={rTot}
                        updateLayer={updateLayer}
                        removeLayer={removeLayer}
                      />
                    ))}
                  </AnimatePresence>
                </tbody>
              </table>
            </SortableContext>
          </DndContext>
        </div>
        {layers.length === 0 && (
          <p className="px-5 py-4 text-[0.8125rem] text-steel">Ingen lag. Trykk «Legg til lag» for å starte.</p>
        )}
      </Panel>

      {/* ── Valideringsvarsling ── */}
      {ugyldigeLag.length > 0 && (
        <Alert tone="danger" title="Ugyldig input">
          {ugyldigeLag.map((l) => l.material).join(", ")} har tykkelse eller λ ≤ 0. Disse lagene bidrar ikke til R_tot.
        </Alert>
      )}

      {/* ── Isolasjonstips ── */}
      {isolationHint && (
        <Alert tone="info">
          Legg til ca. <strong>{isolationHint.mm} mm</strong> ekstra {isolationHint.material.toLowerCase()} for å nå
          tiltaksmodellen (§14-2, ≤{grense.tiltaksmodell} W/m²K).
        </Alert>
      )}

      {/* ── SVG tverrsnitt ── */}
      <Panel title="Tverrsnitt" icon="view_week" description="Innside → utside, proporsjonal skala.">
        {layers.length === 0 || (solidThickness === 0 && airCount === 0) ? (
          <p className="text-[0.8125rem] text-steel">Legg til lag for å se tverrsnitt.</p>
        ) : (
          <div ref={svgContainerRef} className="overflow-x-auto bg-paper">
            <svg width="100%" viewBox={`0 0 ${SVG_W} ${SVG_H}`} role="img"
              aria-label="Tverrsnitt av konstruksjonen fra innside til utside"
              style={{ display: "block", minWidth: "320px", maxWidth: "560px" }}>
              <defs>
                <pattern id="airHatch" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
                  <line x1="0" y1="0" x2="0" y2="8" stroke="#3563F6" strokeWidth="2" opacity="0.45" />
                </pattern>
              </defs>
              <text x={4} y={SVG_BAR_Y - 6} fontSize="8" fill="#64748B" fontWeight="700">INNSIDE</text>
              <text x={SVG_W - 4} y={SVG_BAR_Y - 6} fontSize="8" fill="#64748B" fontWeight="700" textAnchor="end">UTSIDE</text>
              {svgLayers.map((l, i) => (
                <g key={l.id}>
                  <rect x={l.x} y={SVG_BAR_Y} width={Math.max(l.w, 1)} height={SVG_BAR_H}
                    fill={l.color} stroke="#DFE6F0" strokeWidth={0.75} />
                  {l.w > 28 && (
                    <text x={l.x + l.w / 2} y={SVG_BAR_Y + SVG_BAR_H / 2 - 5}
                      textAnchor="middle" dominantBaseline="middle" fontSize="7.5"
                      fill="#071B33" fontWeight="700">
                      {l.isAir ? "Luft" : (l.material.length > 12 ? l.material.slice(0, 11) + "…" : l.material)}
                    </text>
                  )}
                  {l.w > 22 && (
                    <text x={l.x + l.w / 2} y={SVG_BAR_Y + SVG_BAR_H / 2 + 9}
                      textAnchor="middle" fontSize="7"
                      fill={l.isAir ? "#071B33" : "#475569"} fontWeight={l.isAir ? "700" : "400"}>
                      {l.isAir ? `R=${layerR[i].toFixed(2)}` : `${l.thickness}mm`}
                    </text>
                  )}
                  <text x={l.x + l.w / 2} y={SVG_BAR_Y + SVG_BAR_H + 14}
                    textAnchor="middle" fontSize="7" fill="#64748B">{i + 1}</text>
                  {i > 0 && (
                    <line x1={l.x} y1={SVG_BAR_Y - 4} x2={l.x} y2={SVG_BAR_Y + SVG_BAR_H + 4}
                      stroke="#C9D3E1" strokeWidth={0.75} />
                  )}
                </g>
              ))}
              <rect x={0} y={SVG_BAR_Y} width={SVG_W} height={SVG_BAR_H}
                fill="none" stroke="#071B33" strokeWidth={1.5} />
            </svg>
            <p className="text-[0.75rem] text-steel mt-1.5">
              Tallene under svarer til lagnummer i tabellen over.
            </p>
          </div>
        )}
      </Panel>

      {/* ── Vis beregning ── */}
      <Panel bodyClassName="p-0">
        <button
          type="button"
          onClick={() => setShowCalc((v) => !v)}
          aria-expanded={showCalc}
          aria-controls="u-verdi-beregning"
          className="w-full flex items-center justify-between gap-2 px-4 sm:px-5 min-h-12 text-left font-semibold text-navy hover:bg-mist rounded-xl"
        >
          <span className="flex items-center gap-2"><Icon name="functions" size={18} className="text-steel" />Vis beregning</span>
          <Icon name={showCalc ? "expand_less" : "expand_more"} size={20} className="text-steel" />
        </button>
        <AnimatePresence initial={false}>
          {showCalc && (
            <motion.div
              id="u-verdi-beregning"
              initial={{ opacity: 0, y: -4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.15 }}
              className="px-4 sm:px-5 pb-5 border-t border-line overflow-x-auto text-navy"
            >
              <p className={STEG_LABEL}>Steg 1 — R for hvert lag</p>
              {layers.map((l, i) => (
                <div key={l.id} className="mb-2">
                  {l.material === "Luft" ? (
                    <BlockMath math={`R_{${i + 1}} = ${layerR[i].toFixed(2)}\\,\\text{m}^2\\text{K/W}\\;\\text{(fast, ISO 6946 Tabell 2)}`} />
                  ) : (
                    <BlockMath math={`R_{${i + 1}} = \\frac{${(l.thickness / 1000).toFixed(3)}\\,\\text{m}}{${l.lambda}\\,\\text{W/mK}} = ${layerR[i].toFixed(4)}\\,\\text{m}^2\\text{K/W}`} />
                  )}
                </div>
              ))}
              <p className={STEG_LABEL}>Steg 2 — R_tot</p>
              <BlockMath math={`R_{tot} = ${rsi} + ${layers.map((_, i) => layerR[i].toFixed(4)).join(" + ")} + ${rse} = ${rTot.toFixed(4)}\\,\\text{m}^2\\text{K/W}`} />
              <p className={STEG_LABEL}>Steg 3 — U-verdi</p>
              <BlockMath math={`U = \\frac{1}{${rTot.toFixed(4)}} = ${uValue.toFixed(3)}\\,\\text{W/m}^2\\text{K}`} />
              <p className={STEG_LABEL}>Steg 4 — Kuldebrokorreksjon (NS-EN ISO 14683)</p>
              <BlockMath math={`U_{korr} = ${uValue.toFixed(3)} + ${deltaUTb.toFixed(3)} = ${uKorr.toFixed(3)}\\,\\text{W/m}^2\\text{K}`} />
              <p className="text-[0.8125rem] text-steel mt-1.5">
                §14-3 minstekrav ≤{grense.minstekrav} | §14-2 tiltaksmodell ≤{grense.tiltaksmodell} W/m²K
                → {tek17Status === "tiltaks" ? "✓ Tiltaksmodellen oppfylt" : tek17Status === "minstekrav" ? "△ Kun minstekrav oppfylt" : "✗ Ikke godkjent"}
              </p>
            </motion.div>
          )}
        </AnimatePresence>
      </Panel>
    </EngineeringLayout>
  );
}
