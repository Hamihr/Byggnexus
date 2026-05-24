"use client";
import { useState, useEffect, useMemo, useCallback, useRef } from "react";
import { BlockMath } from "react-katex";
import EngineeringLayout, {
  GuideSection,
  GuideFormula,
  GuideExampleButton,
} from "@/components/layout/EngineeringLayout";
import { drawPDFHeader } from "@/lib/pdfUtils";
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

/* ── Types ── */
type AirDirection = "horisontal" | "opp" | "ned";
type Tek17Type = "yttervegg" | "tak" | "gulv-fri" | "gulv-grunn" | "vindu";

interface Layer {
  id: number;
  material: string;
  lambda: number;
  lambdaOverride: boolean;
  thickness: number; // mm
  airDirection?: AirDirection;
}

/* ── Materialbibliotek (Glava/Rockwool + NS-EN ISO 10456) ── */
const MATERIALS: { label: string; lambda: number; gruppe: string }[] = [
  { label: "Mineralull (standard)",       lambda: 0.036, gruppe: "Isolasjon" },
  { label: "Mineralull (lav λ)",          lambda: 0.033, gruppe: "Isolasjon" },
  { label: "Steinull",                    lambda: 0.034, gruppe: "Isolasjon" },
  { label: "EPS",                         lambda: 0.038, gruppe: "Isolasjon" },
  { label: "XPS",                         lambda: 0.034, gruppe: "Isolasjon" },
  { label: "Polyuretan PUR/PIR",          lambda: 0.025, gruppe: "Isolasjon" },
  { label: "Trefiberisolasjon",           lambda: 0.040, gruppe: "Isolasjon" },
  { label: "Betong",                      lambda: 1.70,  gruppe: "Betong/Murverk" },
  { label: "Lettbetong",                  lambda: 0.30,  gruppe: "Betong/Murverk" },
  { label: "Murverk",                     lambda: 0.79,  gruppe: "Betong/Murverk" },
  { label: "Teglstein",                   lambda: 0.60,  gruppe: "Betong/Murverk" },
  { label: "Kalk/sementpuss",             lambda: 0.87,  gruppe: "Betong/Murverk" },
  { label: "Treverk/Konstruksjonsvirke",  lambda: 0.13,  gruppe: "Tre/Plater" },
  { label: "Gipsplate",                   lambda: 0.25,  gruppe: "Tre/Plater" },
  { label: "Trefiberpanel",               lambda: 0.13,  gruppe: "Tre/Plater" },
  { label: "Kryssfinér",                  lambda: 0.14,  gruppe: "Tre/Plater" },
  { label: "OSB-plate",                   lambda: 0.13,  gruppe: "Tre/Plater" },
  { label: "Luft",                        lambda: 0,     gruppe: "" },
  { label: "Annet",                       lambda: 0,     gruppe: "" },
];

function lambdaForMaterial(name: string): number {
  return MATERIALS.find((m) => m.label === name)?.lambda ?? 0;
}

/* ── Luftlag: fast R per NS-EN ISO 6946:2017 Tabell 2 ── */
const AIR_R: Record<AirDirection, number> = { horisontal: 0.18, opp: 0.13, ned: 0.22 };
const AIR_DIR_LABELS: Record<AirDirection, string> = {
  horisontal: "Horisontal varmestrøm (vegg) — R = 0,18",
  opp:        "Oppadgående varmestrøm (tak) — R = 0,13",
  ned:        "Nedadgående varmestrøm (gulv) — R = 0,22",
};

/* ── ΔU_tb forhåndsvalg per NS-EN ISO 14683 ── */
const DELTA_PRESETS = [
  { value: 0.02, label: "0,02 W/m²K — Detaljerte kuldebroberegninger utført" },
  { value: 0.05, label: "0,05 W/m²K — Standard (NS-EN ISO 14683)" },
  { value: 0.10, label: "0,10 W/m²K — Forenklet / eldre konstruksjon" },
];
const DELTA_PRESET_VALUES = DELTA_PRESETS.map((p) => p.value);

/* ── TEK17 §14-3 minstekrav + §14-2(2) tiltaksmodellen (boliger) ── */
const TEK17_GRENSER: Record<Tek17Type, { minstekrav: number; tiltaksmodell: number; label: string }> = {
  yttervegg:    { minstekrav: 0.22, tiltaksmodell: 0.18, label: "Yttervegg" },
  tak:          { minstekrav: 0.18, tiltaksmodell: 0.13, label: "Tak/loft" },
  "gulv-fri":   { minstekrav: 0.18, tiltaksmodell: 0.13, label: "Gulv mot det fri" },
  "gulv-grunn": { minstekrav: 0.18, tiltaksmodell: 0.10, label: "Gulv mot grunn/kjeller" },
  vindu:        { minstekrav: 1.20, tiltaksmodell: 0.80, label: "Vindu/glassdør (inkl. karm)" },
};

/* ── Auto Rsi/Rse per konstruksjonstype (ISO 6946 Tabell 1) ── */
const RSI_RSE_DEFAULTS: Record<Tek17Type, { rsi: number; rse: number }> = {
  yttervegg:    { rsi: 0.13, rse: 0.04 },
  tak:          { rsi: 0.10, rse: 0.04 },
  "gulv-fri":   { rsi: 0.13, rse: 0.04 },
  "gulv-grunn": { rsi: 0.17, rse: 0.00 },
  vindu:        { rsi: 0.13, rse: 0.04 },
};

/* ── SVG lag-farger ── */
const LAYER_COLORS = [
  "#c8e6c9", "#ffe082", "#b3e5fc", "#f8bbd0",
  "#d1c4e9", "#ffccbc", "#b2dfdb", "#fce4ec",
  "#e8f5e9", "#fff9c4",
];

/* ── Eksempel-konstruksjoner ── */
const TEK17_WALL: Omit<Layer, "id">[] = [
  { material: "Gipsplate",                 lambda: 0.25,  lambdaOverride: false, thickness: 13  },
  { material: "Mineralull (standard)",     lambda: 0.036, lambdaOverride: false, thickness: 198 },
  { material: "OSB-plate",                 lambda: 0.13,  lambdaOverride: false, thickness: 12  },
  { material: "Annet",                     lambda: 0.35,  lambdaOverride: true,  thickness: 3   },
  { material: "Treverk/Konstruksjonsvirke", lambda: 0.13, lambdaOverride: false, thickness: 23  },
];
const TEK17_TAK: Omit<Layer, "id">[] = [
  { material: "Gipsplate",             lambda: 0.25,  lambdaOverride: false, thickness: 13  },
  { material: "Mineralull (standard)", lambda: 0.036, lambdaOverride: false, thickness: 350 },
  { material: "OSB-plate",             lambda: 0.13,  lambdaOverride: false, thickness: 18  },
];
const TEK17_GULV: Omit<Layer, "id">[] = [
  { material: "Betong", lambda: 1.70,  lambdaOverride: false, thickness: 100 },
  { material: "EPS",    lambda: 0.038, lambdaOverride: false, thickness: 250 },
  { material: "Betong", lambda: 1.70,  lambdaOverride: false, thickness: 60  },
];
// NS 3700 passivhus yttervegg — U ≈ 0,11 W/m²K
const PASSIVHUS_WALL: Omit<Layer, "id">[] = [
  { material: "Gipsplate",                  lambda: 0.25,  lambdaOverride: false, thickness: 13  },
  { material: "Mineralull (standard)",      lambda: 0.036, lambdaOverride: false, thickness: 300 },
  { material: "OSB-plate",                  lambda: 0.13,  lambdaOverride: false, thickness: 12  },
  { material: "Treverk/Konstruksjonsvirke", lambda: 0.13,  lambdaOverride: false, thickness: 23  },
];

let idCounter = 100;
function makeLayer(base: Omit<Layer, "id">): Layer {
  return { ...base, id: ++idCounter };
}

/* ── Delte stiler ── */
const S = {
  card: {
    backgroundColor: "#fff",
    borderRadius: "0.875rem",
    boxShadow: "0 1px 6px rgba(0,81,71,0.07)",
    padding: "1.25rem 1.375rem",
    marginBottom: "1.25rem",
  } as React.CSSProperties,
  label: {
    fontSize: "0.6875rem",
    fontWeight: 700,
    letterSpacing: "0.07em",
    textTransform: "uppercase" as const,
    color: "#64748b",
    marginBottom: "0.25rem",
    display: "block",
  },
  inputUnderline: {
    width: "100%",
    background: "none",
    border: "none",
    borderBottom: "1.5px solid rgba(0,81,71,0.2)",
    fontSize: "0.875rem",
    fontFamily: "Manrope, sans-serif",
    color: "#1e293b",
    outline: "none",
    padding: "0.25rem 0",
    transition: "border-color 150ms",
    boxSizing: "border-box" as const,
  } as React.CSSProperties,
  inputNumber: {
    width: "100%",
    background: "none",
    border: "none",
    borderBottom: "1.5px solid rgba(0,81,71,0.2)",
    fontSize: "0.875rem",
    fontFamily: "Manrope, sans-serif",
    color: "#1e293b",
    outline: "none",
    padding: "0.25rem 0.125rem",
    transition: "border-color 150ms",
    boxSizing: "border-box" as const,
    textAlign: "right" as const,
  } as React.CSSProperties,
  inputSelect: {
    width: "100%",
    background: "#fff",
    border: "1.5px solid #e2e8f0",
    borderRadius: "0.375rem",
    fontSize: "0.8125rem",
    fontFamily: "Manrope, sans-serif",
    color: "#1e293b",
    outline: "none",
    padding: "0.3125rem 0.25rem",
    boxSizing: "border-box" as const,
  } as React.CSSProperties,
  inputBoxed: {
    width: "100%",
    padding: "0.4375rem 0.625rem",
    border: "1.5px solid #e2e8f0",
    borderRadius: "0.5rem",
    fontSize: "0.875rem",
    fontFamily: "Manrope, sans-serif",
    color: "#1e293b",
    backgroundColor: "#fff",
    outline: "none",
    boxSizing: "border-box" as const,
  } as React.CSSProperties,
  btn: {
    padding: "0.4375rem 0.875rem",
    borderRadius: "0.5rem",
    border: "none",
    cursor: "pointer",
    fontFamily: "Manrope, sans-serif",
    fontWeight: 600,
    fontSize: "0.8125rem",
  } as React.CSSProperties,
  thCell: {
    fontSize: "0.65rem",
    fontWeight: 700,
    letterSpacing: "0.06em",
    textTransform: "uppercase" as const,
    color: "#ffffff",
    backgroundColor: "#005147",
    padding: "0.5rem 0.5rem",
    textAlign: "left" as const,
  } as React.CSSProperties,
  tdCell: {
    padding: "0.3125rem 0.375rem",
    verticalAlign: "middle" as const,
  } as React.CSSProperties,
};

/* ── Sortable rad-komponent ── */
interface SortableLayerRowProps {
  layer: Layer;
  index: number;
  r: number;
  rTot: number;
  rowBg: string;
  updateLayer: (id: number, field: keyof Layer, value: string | number | boolean) => void;
  removeLayer: (id: number) => void;
}

function SortableLayerRow({ layer, index, r, rTot, rowBg, updateLayer, removeLayer }: SortableLayerRowProps) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: layer.id });
  const rPct = rTot > 0 ? (r / rTot) * 100 : 0;
  const trStyle: React.CSSProperties = {
    transform: CSS.Transform.toString(transform),
    transition,
    borderBottom: "1px solid #f1f5f9",
    backgroundColor: isDragging ? "#e8f5f3" : rowBg,
    opacity: isDragging ? 0.85 : 1,
  };

  return (
    <tr ref={setNodeRef} style={trStyle}>
      {/* Drag-håndtak + nummer */}
      <td style={{ ...S.tdCell, textAlign: "center" }}>
        <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: "2px" }}>
          <button
            {...attributes}
            {...listeners}
            style={{
              background: "none",
              border: "none",
              cursor: "grab",
              padding: "2px 4px",
              color: "#94a3b8",
              display: "flex",
              alignItems: "center",
              touchAction: "none",
            }}
            title="Dra for å endre rekkefølge"
          >
            <span className="material-symbols-outlined" style={{ fontSize: "16px" }}>drag_indicator</span>
          </button>
          <span style={{ fontSize: "0.625rem", color: "#94a3b8", fontWeight: 700, lineHeight: 1 }}>{index + 1}</span>
        </div>
      </td>

      {/* Materiale */}
      <td style={S.tdCell}>
        <select
          value={layer.material}
          onChange={(e) => updateLayer(layer.id, "material", e.target.value)}
          style={S.inputSelect}
        >
          <optgroup label="Isolasjon">
            {MATERIALS.filter((m) => m.gruppe === "Isolasjon").map((m) => (
              <option key={m.label} value={m.label}>{m.label} (λ={m.lambda})</option>
            ))}
          </optgroup>
          <optgroup label="Betong/Murverk">
            {MATERIALS.filter((m) => m.gruppe === "Betong/Murverk").map((m) => (
              <option key={m.label} value={m.label}>{m.label} (λ={m.lambda})</option>
            ))}
          </optgroup>
          <optgroup label="Tre/Plater">
            {MATERIALS.filter((m) => m.gruppe === "Tre/Plater").map((m) => (
              <option key={m.label} value={m.label}>{m.label} (λ={m.lambda})</option>
            ))}
          </optgroup>
          <option value="Luft">Luft (fast R per ISO 6946)</option>
          <option value="Annet">Annet (angi λ manuelt)</option>
        </select>
      </td>

      {/* Tykkelse */}
      <td style={{ ...S.tdCell, textAlign: "right" }}>
        {layer.material === "Luft" ? (
          <span style={{ fontSize: "0.75rem", color: "#94a3b8", fontStyle: "italic" }}>≥5mm (fast)</span>
        ) : (
          <input
            type="number" min={0} step={1} value={layer.thickness}
            onChange={(e) => updateLayer(layer.id, "thickness", parseFloat(e.target.value) || 0)}
            style={{ ...S.inputNumber, borderBottomColor: layer.thickness <= 0 ? "#ef4444" : "rgba(0,81,71,0.2)" }}
            onFocus={(e) => (e.currentTarget.style.borderBottomColor = "#005147")}
            onBlur={(e)  => (e.currentTarget.style.borderBottomColor = layer.thickness <= 0 ? "#ef4444" : "rgba(0,81,71,0.2)")}
          />
        )}
      </td>

      {/* Lambda */}
      <td style={{ ...S.tdCell, textAlign: "right" }}>
        {layer.material === "Luft" ? (
          <select
            value={layer.airDirection ?? "horisontal"}
            onChange={(e) => updateLayer(layer.id, "airDirection", e.target.value as AirDirection)}
            style={{ ...S.inputSelect, fontSize: "0.7rem" }}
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
            style={{ ...S.inputNumber, borderBottomColor: (layer.lambda <= 0 && layer.material !== "Annet") ? "#ef4444" : "rgba(0,81,71,0.2)" }}
            onFocus={(e) => (e.currentTarget.style.borderBottomColor = "#005147")}
            onBlur={(e)  => (e.currentTarget.style.borderBottomColor = (layer.lambda <= 0 && layer.material !== "Annet") ? "#ef4444" : "rgba(0,81,71,0.2)")}
          />
        )}
      </td>

      {/* R-verdi */}
      <td style={{ ...S.tdCell, textAlign: "right" }}>
        <span style={{ fontSize: "0.875rem", fontWeight: 700, color: "#005147", fontVariantNumeric: "tabular-nums" }}>
          {r.toFixed(4)}
        </span>
      </td>

      {/* R-bidrag % */}
      <td style={{ ...S.tdCell, textAlign: "right" }}>
        <span style={{ fontSize: "0.75rem", color: "#64748b", fontVariantNumeric: "tabular-nums" }}>
          {rTot > 0 ? rPct.toFixed(1) + "%" : "—"}
        </span>
      </td>

      {/* Slett */}
      <td style={{ ...S.tdCell, textAlign: "center" }}>
        <button
          onClick={() => removeLayer(layer.id)}
          style={{ background: "none", border: "none", cursor: "pointer", color: "#94a3b8",
            padding: "0.25rem", borderRadius: "0.375rem", display: "flex", alignItems: "center" }}
          title="Fjern lag"
        >
          <span className="material-symbols-outlined" style={{ fontSize: "16px" }}>delete</span>
        </button>
      </td>
    </tr>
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
    // eslint-disable-next-line react-hooks/exhaustive-deps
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
  const layerR = useMemo(
    () => layers.map((l) =>
      l.material === "Luft"
        ? AIR_R[l.airDirection ?? "horisontal"]
        : l.lambda > 0 && !isNaN(l.lambda) ? (l.thickness / 1000) / l.lambda : 0
    ),
    [layers]
  );
  const rTot   = useMemo(() => rsi + layerR.reduce((a, b) => a + b, 0) + rse, [rsi, rse, layerR]);
  const uValue = useMemo(() => (rTot > 0 ? 1 / rTot : 0), [rTot]);
  const uKorr  = uValue + deltaUTb;

  const ugyldigeLag = useMemo(
    () => layers.filter((l) =>
      l.material !== "Luft" && l.material !== "Annet" &&
      (l.thickness <= 0 || l.lambda <= 0 || isNaN(l.lambda))
    ),
    [layers]
  );

  /* TEK17 tre-nivå sjekk */
  const grense = TEK17_GRENSER[tek17Type];
  const passesTiltaksmodell = uKorr <= grense.tiltaksmodell;
  const passesMinstekrav    = uKorr <= grense.minstekrav;
  const tek17Status = passesTiltaksmodell ? "tiltaks" : passesMinstekrav ? "minstekrav" : "ingen";

  const STATUS = {
    tiltaks:    { bg: "#f0fdf4", border: "#16a34a", text: "#16a34a", icon: "check_circle"  as const },
    minstekrav: { bg: "#fefce8", border: "#ca8a04", text: "#92400e", icon: "warning"       as const },
    ingen:      { bg: "#fff1f2", border: "#dc2626", text: "#dc2626", icon: "cancel"        as const },
  };
  const ss = STATUS[tek17Status];

  /* Isolasjonstips — mangler X mm for tiltaksmodellen */
  const isolationHint = useMemo(() => {
    if (tek17Status === "tiltaks") return null;
    const isolasjonsLag = layers.filter((l) => MATERIALS.find((m) => m.label === l.material && m.gruppe === "Isolasjon"));
    if (isolasjonsLag.length === 0) return null;
    const lastIso = isolasjonsLag[isolasjonsLag.length - 1];
    const targetU = grense.tiltaksmodell - deltaUTb;
    if (targetU <= 0) return null;
    const targetRtot = 1 / targetU;
    const extraR = targetRtot - rTot;
    if (extraR <= 0) return null;
    const extraMm = Math.ceil(extraR * lastIso.lambda * 1000);
    return { mm: extraMm, material: lastIso.material };
  }, [tek17Status, layers, grense, deltaUTb, rTot]);

  /* Lag-mutasjoner */
  const updateLayer = useCallback((id: number, field: keyof Layer, value: string | number | boolean) => {
    setLayers((prev) => prev.map((l) => {
      if (l.id !== id) return l;
      if (field === "material" && typeof value === "string") {
        if (value === "Luft")
          return { ...l, material: "Luft", lambda: 0, lambdaOverride: false, airDirection: l.airDirection ?? "horisontal" };
        const preset = lambdaForMaterial(value);
        return { ...l, material: value, lambda: preset > 0 ? preset : l.lambda, lambdaOverride: preset === 0, airDirection: undefined };
      }
      return { ...l, [field]: value };
    }));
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
      const TEAL: [number, number, number] = [0, 81, 71];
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
          : [240, 248, 246];
        doc.setFillColor(...bg);
        doc.roundedRect(bx, y, boxW, boxH, 2, 2, "F");
        doc.setTextColor(...TEAL); doc.setFont("helvetica", "bold"); doc.setFontSize(i === 4 ? 6.5 : 10);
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
        headStyles:          { fillColor: TEAL, textColor: [255, 255, 255], fontSize: 7, fontStyle: "bold" },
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
          doc.setTextColor(...TEAL); doc.setFont("helvetica", "bold"); doc.setFontSize(8);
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
        headStyles:  { fillColor: TEAL, textColor: [255, 255, 255], fontSize: 7, fontStyle: "bold" },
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
  const SVG_BAR_H = 80, SVG_BAR_Y = 30, SVG_H = 150, SVG_W = 500, AIR_SVG_W = 30;
  const airCount       = layers.filter((l) => l.material === "Luft").length;
  const solidThickness = layers.reduce((s, l) => l.material === "Luft" ? s : s + l.thickness, 0);
  const solidSVGW      = Math.max(SVG_W - airCount * AIR_SVG_W, 10);

  const svgLayers = useMemo(() => {
    let x = 0;
    return layers.map((l, i) => {
      const isAir = l.material === "Luft";
      const w = isAir ? AIR_SVG_W : solidThickness > 0 ? (l.thickness / solidThickness) * solidSVGW : 0;
      const color = isAir ? "url(#airHatch)" : LAYER_COLORS[i % LAYER_COLORS.length];
      const rect = { x, w, color };
      x += w;
      return { ...l, ...rect, isAir };
    });
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [layers, solidThickness, solidSVGW]);

  /* Guide-panel */
  const guide = (
    <>
      <GuideSection title="Varmegjennomgang">
        <p style={{ marginBottom: "0.5rem" }}>
          U-verdien angir varmestrøm gjennom 1 m² per grad temperaturforskjell.
          Lavere U-verdi = bedre isolasjon.
        </p>
        <p>Standard: <strong>NS-EN ISO 6946:2017</strong></p>
      </GuideSection>

      <GuideSection title="Formel">
        <GuideFormula>
          <div style={{ fontSize: "0.8125rem", color: "#005147", fontFamily: "monospace" }}>
            U = 1 / (Rsi + ΣRn + Rse)
          </div>
          <div style={{ fontSize: "0.75rem", color: "#64748b", marginTop: "0.25rem" }}>
            Rn = dn / λn &nbsp;|&nbsp; U_korr = U + ΔU_tb
          </div>
        </GuideFormula>
      </GuideSection>

      <GuideSection title="TEK17-krav (boliger)">
        <table style={{ width: "100%", fontSize: "0.75rem", borderCollapse: "collapse" }}>
          <thead>
            <tr>
              <th style={{ textAlign: "left",  padding: "0.2rem 0", color: "#64748b", fontWeight: 700, fontSize: "0.625rem" }}>Bygningsdel</th>
              <th style={{ textAlign: "right", padding: "0.2rem 0", color: "#ca8a04", fontWeight: 700, fontSize: "0.625rem" }}>§14-3 min.</th>
              <th style={{ textAlign: "right", padding: "0.2rem 0", color: "#005147", fontWeight: 700, fontSize: "0.625rem" }}>§14-2 tiltaks.</th>
            </tr>
          </thead>
          <tbody>
            {(Object.values(TEK17_GRENSER)).map((g) => (
              <tr key={g.label} style={{ borderTop: "1px solid #f1f5f9" }}>
                <td style={{ padding: "0.2rem 0", color: "#334155", fontSize: "0.7rem" }}>{g.label}</td>
                <td style={{ padding: "0.2rem 0", color: "#ca8a04", fontWeight: 700, textAlign: "right" }}>≤{g.minstekrav.toFixed(2)}</td>
                <td style={{ padding: "0.2rem 0", color: "#005147", fontWeight: 700, textAlign: "right" }}>≤{g.tiltaksmodell.toFixed(2)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p style={{ fontSize: "0.625rem", color: "#94a3b8", marginTop: "0.375rem" }}>
          Alle verdier W/m²K. §14-3 = absolutt minimum. §14-2 = preakseptert ytelse.
        </p>
      </GuideSection>

      <GuideExampleButton onClick={() => loadExample(TEK17_WALL,     "yttervegg",  0.05)} label="Last inn TEK17 Yttervegg (≤0,18)" />
      <GuideExampleButton onClick={() => loadExample(TEK17_TAK,      "tak",        0.05)} label="Last inn TEK17 Tak (≤0,13)" />
      <GuideExampleButton onClick={() => loadExample(TEK17_GULV,     "gulv-grunn", 0.03)} label="Last inn TEK17 Gulv mot grunn (≤0,10)" />
      <GuideExampleButton onClick={() => loadExample(PASSIVHUS_WALL, "yttervegg",  0.02)} label="Last inn Passivhus NS 3700 (≤0,12)" />
    </>
  );

  return (
    <EngineeringLayout
      title="U-verdi Kalkulator"
      standard="NS-EN ISO 6946"
      category="Tekniske Beregninger"
      categoryHref="/kalkulatorer"
      guide={guide}
    >
      {/* ── Prosjektinfo ── */}
      <div style={S.card}>
        <div style={{ display: "flex", gap: "1.5rem", flexWrap: "wrap", alignItems: "flex-end" }}>
          {([
            { label: "Prosjektnavn", value: prosjektnavn, setter: setProsjektnavn, placeholder: "Navn på prosjekt…" },
            { label: "Ansvarlig",    value: ansvarlig,    setter: setAnsvarlig,    placeholder: "Navn på ansvarlig…" },
          ] as const).map(({ label, value, setter, placeholder }) => (
            <div key={label} style={{ flex: 1, minWidth: "180px" }}>
              <label style={S.label}>{label}</label>
              <input
                type="text"
                value={value}
                onChange={(e) => setter(e.target.value)}
                placeholder={placeholder}
                style={S.inputUnderline}
                onFocus={(e) => (e.currentTarget.style.borderBottomColor = "#005147")}
                onBlur={(e)  => (e.currentTarget.style.borderBottomColor = "rgba(0,81,71,0.2)")}
              />
            </div>
          ))}
          {user && draftStatus !== "idle" && (
            <span style={{ fontSize: "0.65rem", color: draftStatus === "saved" ? "#16a34a" : "#94a3b8", display: "flex", alignItems: "center", gap: "0.25rem", paddingBottom: "0.25rem" }}>
              <span className="material-symbols-outlined" style={{ fontSize: "13px" }}>
                {draftStatus === "saved" ? "cloud_done" : "cloud_sync"}
              </span>
              {draftStatus === "saving" ? "Lagrer kladd…" : "Kladd lagret"}
            </span>
          )}
        </div>
      </div>

      {/* ── Konstruksjonstype og Rsi/Rse ── */}
      <div style={S.card}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "0.75rem", flexWrap: "wrap", gap: "0.5rem" }}>
          <p style={{ ...S.label, margin: 0 }}>Konstruksjonstype</p>
          <select
            value={tek17Type}
            onChange={(e) => { setTek17Type(e.target.value as Tek17Type); setRsiManuallySet(false); }}
            style={{ ...S.inputSelect, width: "auto", minWidth: "220px" }}
          >
            <option value="yttervegg">Yttervegg</option>
            <option value="tak">Tak/loft</option>
            <option value="gulv-fri">Gulv mot det fri</option>
            <option value="gulv-grunn">Gulv mot grunn/kjeller</option>
            <option value="vindu">Vindu/glassdør</option>
          </select>
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "1rem" }}>
          <div>
            <label style={S.label}>Rsi (m²K/W) — Innvendig overgangsm.</label>
            <input type="number" step="0.01" value={rsi}
              onChange={(e) => { setRsi(parseFloat(e.target.value) || 0); setRsiManuallySet(true); }}
              style={S.inputBoxed} />
          </div>
          <div>
            <label style={S.label}>Rse (m²K/W) — Utvendig overgangsm.</label>
            <input type="number" step="0.01" value={rse}
              onChange={(e) => { setRse(parseFloat(e.target.value) || 0); setRsiManuallySet(true); }}
              style={S.inputBoxed} />
          </div>
        </div>
        <p style={{ fontSize: "0.7rem", color: "#94a3b8", marginTop: "0.5rem" }}>
          Standardverdier per NS-EN ISO 6946 Tabell 1. Oppdateres automatisk ved bytte av konstruksjonstype.
        </p>
      </div>

      {/* ── Konstruksjonslag ── */}
      <div style={S.card}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "0.875rem" }}>
          <p style={{ ...S.label, margin: 0 }}>Konstruksjonslag</p>
          <button onClick={addLayer}
            style={{ ...S.btn, backgroundColor: "#005147", color: "#fff", display: "flex", alignItems: "center", gap: "0.375rem" }}>
            <span className="material-symbols-outlined" style={{ fontSize: "15px" }}>add</span>
            Legg til lag
          </button>
        </div>

        <div style={{ overflowX: "auto" }}>
          <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
            <SortableContext items={layers.map((l) => l.id)} strategy={verticalListSortingStrategy}>
              <table style={{ width: "100%", borderCollapse: "collapse", minWidth: "600px" }}>
                <thead>
                  <tr>
                    <th style={{ ...S.thCell, width: "5%",  textAlign: "center" }}>#</th>
                    <th style={{ ...S.thCell, width: "30%" }}>Materiale</th>
                    <th style={{ ...S.thCell, width: "14%", textAlign: "right" }}>Tykkelse (mm)</th>
                    <th style={{ ...S.thCell, width: "16%", textAlign: "right" }}>λ (W/mK)</th>
                    <th style={{ ...S.thCell, width: "14%", textAlign: "right" }}>R (m²K/W)</th>
                    <th style={{ ...S.thCell, width: "9%",  textAlign: "right" }}>R%</th>
                    <th style={{ ...S.thCell, width: "12%" }}></th>
                  </tr>
                </thead>
                <tbody>
                  {layers.map((layer, i) => (
                    <SortableLayerRow
                      key={layer.id}
                      layer={layer}
                      index={i}
                      r={layerR[i]}
                      rTot={rTot}
                      rowBg={i % 2 === 0 ? "#fff" : "#f8fafc"}
                      updateLayer={updateLayer}
                      removeLayer={removeLayer}
                    />
                  ))}
                </tbody>
              </table>
            </SortableContext>
          </DndContext>
        </div>
      </div>

      {/* ── Valideringsvarsling ── */}
      {ugyldigeLag.length > 0 && (
        <div style={{ display: "flex", alignItems: "flex-start", gap: "0.625rem", padding: "0.75rem 1rem",
          backgroundColor: "#fef2f2", border: "1px solid #fecaca", borderRadius: "0.625rem", marginBottom: "0.75rem" }}>
          <span className="material-symbols-outlined" style={{ fontSize: "18px", color: "#ef4444", flexShrink: 0, marginTop: "0.05rem" }}>warning</span>
          <div style={{ fontSize: "0.8125rem", color: "#b91c1c", lineHeight: 1.55 }}>
            <strong>Ugyldig input:</strong>{" "}
            {ugyldigeLag.map((l) => l.material).join(", ")} har tykkelse eller λ ≤ 0. Disse lagene bidrar ikke til R_tot.
          </div>
        </div>
      )}

      {/* ── Isolasjonstips ── */}
      {isolationHint && (
        <div style={{ display: "flex", alignItems: "flex-start", gap: "0.625rem", padding: "0.75rem 1rem",
          backgroundColor: "#eff6ff", border: "1px solid #bfdbfe", borderRadius: "0.625rem", marginBottom: "0.75rem" }}>
          <span className="material-symbols-outlined" style={{ fontSize: "18px", color: "#2563eb", flexShrink: 0, marginTop: "0.05rem" }}>info</span>
          <div style={{ fontSize: "0.8125rem", color: "#1d4ed8", lineHeight: 1.55 }}>
            Legg til ca. <strong>{isolationHint.mm} mm</strong> ekstra {isolationHint.material.toLowerCase()} for å nå
            tiltaksmodellen (§14-2, ≤{grense.tiltaksmodell} W/m²K).
          </div>
        </div>
      )}

      {/* ── Resultater ── */}
      <div style={{ ...S.card, borderLeft: `4px solid ${ss.border}` }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: "0.875rem", flexWrap: "wrap", gap: "0.5rem" }}>
          <span style={{ ...S.label, margin: 0 }}>Resultater</span>
          <div style={{ display: "flex", gap: "0.5rem", alignItems: "center" }}>
            <button onClick={lagreProsjekt} disabled={saving}
              style={{ ...S.btn,
                backgroundColor: savedOk ? "#16a34a" : user ? "#005147" : "transparent",
                color: user || savedOk ? "#fff" : "#005147",
                border: user || savedOk ? "none" : "1.5px solid #005147",
                opacity: saving ? 0.7 : 1, display: "flex", alignItems: "center", gap: "0.375rem" }}>
              <span className="material-symbols-outlined" style={{ fontSize: "15px" }}>
                {savedOk ? "check_circle" : user ? "save" : "login"}
              </span>
              {savedOk ? "Lagret!" : saving ? "Lagrer…" : user ? "Lagre" : "Logg inn"}
            </button>
            <button onClick={eksporterPDF}
              style={{ ...S.btn, backgroundColor: "#723521", color: "#fff", display: "flex", alignItems: "center", gap: "0.375rem" }}>
              <span className="material-symbols-outlined" style={{ fontSize: "15px" }}>picture_as_pdf</span>
              PDF
            </button>
          </div>
        </div>

        {/* Nøkkeltall */}
        <div style={{ display: "flex", gap: "1.25rem", flexWrap: "wrap", alignItems: "flex-start", marginBottom: "1rem" }}>
          <div style={{ flex: 1, minWidth: "100px" }}>
            <p style={S.label}>R_tot</p>
            <p style={{ fontSize: "1.125rem", fontWeight: 800, color: "#005147", margin: 0, fontVariantNumeric: "tabular-nums" }}>
              {rTot.toFixed(3)} <span style={{ fontSize: "0.75rem", fontWeight: 500, color: "#64748b" }}>m²K/W</span>
            </p>
          </div>
          <div style={{ flex: 1, minWidth: "130px" }}>
            <p style={S.label}>U-verdi (uten ΔU_tb)</p>
            <p style={{ fontSize: "1.375rem", fontWeight: 800, color: "#005147", margin: 0, fontVariantNumeric: "tabular-nums" }}>
              {uValue.toFixed(3)} <span style={{ fontSize: "0.75rem", fontWeight: 500, color: "#64748b" }}>W/m²K</span>
            </p>
          </div>
          <div style={{ flex: 1, minWidth: "210px" }}>
            <p style={S.label}>ΔU_tb kuldebroer (NS-EN ISO 14683)</p>
            <select
              value={DELTA_PRESET_VALUES.includes(deltaUTb) ? deltaUTb.toString() : "custom"}
              onChange={(e) => { if (e.target.value !== "custom") setDeltaUTb(parseFloat(e.target.value)); else setDeltaUTb(0); }}
              style={S.inputBoxed}>
              {DELTA_PRESETS.map((p) => (
                <option key={p.value} value={p.value.toString()}>{p.label}</option>
              ))}
              <option value="custom">Egendefinert…</option>
            </select>
            {!DELTA_PRESET_VALUES.includes(deltaUTb) && (
              <input type="number" step="0.01" min={0} max={0.5} value={deltaUTb}
                onChange={(e) => setDeltaUTb(Math.max(0, parseFloat(e.target.value) || 0))}
                style={{ ...S.inputBoxed, marginTop: "0.375rem" }} placeholder="F.eks. 0.08" />
            )}
          </div>
          <div style={{ flex: 1, minWidth: "130px" }}>
            <p style={S.label}>U_korrigert</p>
            <p style={{ fontSize: "1.75rem", fontWeight: 800, color: ss.text, margin: 0, fontVariantNumeric: "tabular-nums" }}>
              {uKorr.toFixed(3)} <span style={{ fontSize: "0.75rem", fontWeight: 500, color: "#64748b" }}>W/m²K</span>
            </p>
          </div>
        </div>

        {/* TEK17 tre-nivå indikator */}
        <div style={{ padding: "0.75rem 1rem", borderRadius: "0.625rem", backgroundColor: ss.bg, border: `1px solid ${ss.border}` }}>
          <div style={{ display: "flex", alignItems: "center", gap: "0.5rem", marginBottom: "0.625rem" }}>
            <span className="material-symbols-outlined" style={{ fontSize: "18px", color: ss.text }}>{ss.icon}</span>
            <span style={{ fontSize: "0.875rem", fontWeight: 700, color: ss.text }}>
              {tek17Status === "tiltaks"
                ? `Tilfredsstiller tiltaksmodellen §14-2 — U_korr ${uKorr.toFixed(3)} ≤ ${grense.tiltaksmodell} W/m²K`
                : tek17Status === "minstekrav"
                ? `Oppfyller kun minstekrav §14-3 — U_korr ${uKorr.toFixed(3)} ≤ ${grense.minstekrav}, men > ${grense.tiltaksmodell} W/m²K`
                : `Tilfredsstiller ikke minstekrav §14-3 — U_korr ${uKorr.toFixed(3)} > ${grense.minstekrav} W/m²K`
              }
            </span>
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "0.5rem", fontSize: "0.75rem" }}>
            <div style={{ display: "flex", alignItems: "center", gap: "0.375rem" }}>
              <span style={{ width: 10, height: 10, borderRadius: "50%", backgroundColor: passesMinstekrav ? "#ca8a04" : "#dc2626", flexShrink: 0 }} />
              <span style={{ color: "#64748b" }}>§14-3 Minstekrav: ≤{grense.minstekrav} W/m²K</span>
              <span style={{ fontWeight: 700, color: passesMinstekrav ? "#ca8a04" : "#dc2626" }}>{passesMinstekrav ? "✓" : "✗"}</span>
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: "0.375rem" }}>
              <span style={{ width: 10, height: 10, borderRadius: "50%", backgroundColor: passesTiltaksmodell ? "#16a34a" : "#dc2626", flexShrink: 0 }} />
              <span style={{ color: "#64748b" }}>§14-2 Tiltaksmodellen: ≤{grense.tiltaksmodell} W/m²K</span>
              <span style={{ fontWeight: 700, color: passesTiltaksmodell ? "#16a34a" : "#dc2626" }}>{passesTiltaksmodell ? "✓" : "✗"}</span>
            </div>
          </div>
          {tek17Status === "minstekrav" && (
            <p style={{ fontSize: "0.7rem", color: "#92400e", marginTop: "0.5rem", lineHeight: 1.5 }}>
              Absolutt minstekrav er oppfylt. For godkjenning via tiltaksmodellen kreves ytterligere isolasjon,
              eller bruk av omfordelingsmodellen (§14-2(2)) der kompensasjon mellom bygningsdeler er tillatt.
            </p>
          )}
        </div>
      </div>

      {/* ── SVG tverrsnitt ── */}
      <div style={S.card}>
        <p style={{ ...S.label, marginBottom: "0.875rem" }}>Tverrsnitt (innside → utside, proporsjonal)</p>
        {layers.length === 0 || (solidThickness === 0 && airCount === 0) ? (
          <p style={{ color: "#94a3b8", fontSize: "0.8125rem" }}>Legg til lag for å se tverrsnitt.</p>
        ) : (
          <div ref={svgContainerRef} style={{ overflowX: "auto", backgroundColor: "#fff" }}>
            <svg width="100%" viewBox={`0 0 ${SVG_W} ${SVG_H}`}
              style={{ display: "block", minWidth: "320px", maxWidth: "560px" }}>
              <defs>
                <pattern id="airHatch" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
                  <line x1="0" y1="0" x2="0" y2="8" stroke="#5bb3ad" strokeWidth="2" opacity="0.45" />
                </pattern>
              </defs>
              <text x={4} y={SVG_BAR_Y - 6} fontSize="8" fill="#64748b" fontFamily="Manrope, sans-serif" fontWeight="700">INNSIDE</text>
              <text x={SVG_W - 4} y={SVG_BAR_Y - 6} fontSize="8" fill="#64748b" fontFamily="Manrope, sans-serif" fontWeight="700" textAnchor="end">UTSIDE</text>
              {svgLayers.map((l, i) => (
                <g key={l.id}>
                  <rect x={l.x} y={SVG_BAR_Y} width={Math.max(l.w, 1)} height={SVG_BAR_H}
                    fill={l.color} stroke="#e2e8f0" strokeWidth={0.75} />
                  {l.w > 28 && (
                    <text x={l.x + l.w / 2} y={SVG_BAR_Y + SVG_BAR_H / 2 - 5}
                      textAnchor="middle" dominantBaseline="middle" fontSize="7.5"
                      fill={l.isAir ? "#005147" : "#1e293b"} fontFamily="Manrope, sans-serif" fontWeight="700">
                      {l.isAir ? "Luft" : (l.material.length > 12 ? l.material.slice(0, 11) + "…" : l.material)}
                    </text>
                  )}
                  {l.w > 22 && (
                    <text x={l.x + l.w / 2} y={SVG_BAR_Y + SVG_BAR_H / 2 + 9}
                      textAnchor="middle" fontSize="7"
                      fill={l.isAir ? "#005147" : "#64748b"} fontFamily="Manrope, sans-serif" fontWeight={l.isAir ? "700" : "400"}>
                      {l.isAir ? `R=${layerR[i].toFixed(2)}` : `${l.thickness}mm`}
                    </text>
                  )}
                  <text x={l.x + l.w / 2} y={SVG_BAR_Y + SVG_BAR_H + 14}
                    textAnchor="middle" fontSize="7" fill="#94a3b8" fontFamily="Manrope, sans-serif">{i + 1}</text>
                  {i > 0 && (
                    <line x1={l.x} y1={SVG_BAR_Y - 4} x2={l.x} y2={SVG_BAR_Y + SVG_BAR_H + 4}
                      stroke="#b0bec5" strokeWidth={0.75} />
                  )}
                </g>
              ))}
              <rect x={0} y={SVG_BAR_Y} width={SVG_W} height={SVG_BAR_H}
                fill="none" stroke="#64748b" strokeWidth={1.5} />
            </svg>
            <p style={{ fontSize: "0.7rem", color: "#94a3b8", marginTop: "0.375rem" }}>
              Tallene under svarer til lagnummer i tabellen over.
            </p>
          </div>
        )}
      </div>

      {/* ── Vis beregning ── */}
      <div style={S.card}>
        <button onClick={() => setShowCalc((v) => !v)}
          style={{ width: "100%", background: "none", border: "none", cursor: "pointer",
            display: "flex", justifyContent: "space-between", alignItems: "center", padding: 0, fontFamily: "Manrope, sans-serif" }}>
          <span style={{ fontSize: "0.875rem", fontWeight: 700, color: "#005147" }}>Vis beregning</span>
          <span className="material-symbols-outlined" style={{ fontSize: "18px", color: "#005147" }}>
            {showCalc ? "expand_less" : "expand_more"}
          </span>
        </button>
        {showCalc && (
          <div style={{ marginTop: "1rem" }}>
            <p style={{ ...S.label, marginBottom: "0.5rem" }}>Steg 1 — R for hvert lag</p>
            {layers.map((l, i) => (
              <div key={l.id} style={{ marginBottom: "0.5rem" }}>
                {l.material === "Luft" ? (
                  <BlockMath math={`R_{${i + 1}} = ${layerR[i].toFixed(2)}\\,\\text{m}^2\\text{K/W}\\;\\text{(fast, ISO 6946 Tabell 2)}`} />
                ) : (
                  <BlockMath math={`R_{${i + 1}} = \\frac{${(l.thickness / 1000).toFixed(3)}\\,\\text{m}}{${l.lambda}\\,\\text{W/mK}} = ${layerR[i].toFixed(4)}\\,\\text{m}^2\\text{K/W}`} />
                )}
              </div>
            ))}
            <p style={{ ...S.label, marginTop: "1rem", marginBottom: "0.5rem" }}>Steg 2 — R_tot</p>
            <BlockMath math={`R_{tot} = ${rsi} + ${layers.map((_, i) => layerR[i].toFixed(4)).join(" + ")} + ${rse} = ${rTot.toFixed(4)}\\,\\text{m}^2\\text{K/W}`} />
            <p style={{ ...S.label, marginTop: "1rem", marginBottom: "0.5rem" }}>Steg 3 — U-verdi</p>
            <BlockMath math={`U = \\frac{1}{${rTot.toFixed(4)}} = ${uValue.toFixed(3)}\\,\\text{W/m}^2\\text{K}`} />
            <p style={{ ...S.label, marginTop: "1rem", marginBottom: "0.5rem" }}>Steg 4 — Kuldebrokorreksjon (NS-EN ISO 14683)</p>
            <BlockMath math={`U_{korr} = ${uValue.toFixed(3)} + ${deltaUTb.toFixed(3)} = ${uKorr.toFixed(3)}\\,\\text{W/m}^2\\text{K}`} />
            <p style={{ fontSize: "0.8125rem", color: "#64748b", marginTop: "0.375rem" }}>
              §14-3 minstekrav ≤{grense.minstekrav} | §14-2 tiltaksmodell ≤{grense.tiltaksmodell} W/m²K
              → {tek17Status === "tiltaks" ? "✓ Tiltaksmodellen oppfylt" : tek17Status === "minstekrav" ? "△ Kun minstekrav oppfylt" : "✗ Ikke godkjent"}
            </p>
          </div>
        )}
      </div>
    </EngineeringLayout>
  );
}
