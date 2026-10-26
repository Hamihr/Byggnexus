"use client";
import { useState, useEffect, useMemo, useCallback, useSyncExternalStore } from "react";
import TallInput from "@/components/ui/TallInput";
import { Symbol } from "@/components/ui/Symbol";
import dynamic from "next/dynamic";
import { BlockMath } from "react-katex";
import { AnimatePresence, motion } from "framer-motion";
import EngineeringLayout, {
  GuideSection,
  GuideFormula,
  GuideExampleButton,
} from "@/components/layout/EngineeringLayout";
import {
  Panel, Field, Input, Select, FieldGrid, TABLE_CONTROL, Button, Badge, Alert, Icon,
  ResultPanel, ResultValue, ResultList, ResultRow, Segmented,
} from "@/components/ui";
import { lagRapport, rapportDato, rapportFilnavn, svgTilPng } from "@/lib/pdfRapport";
import Veggsnitt2D from "@/components/uverdi/Veggsnitt2D";
import Tek17Sammenligning from "@/components/uverdi/Tek17Sammenligning";
import { KLASSE_STIL, materialKlasse } from "@/components/uverdi/materialstil";
import { forhandslastInnlogging, useBruker } from "@/lib/bruker";
import { loggInnMedGoogle } from "@/lib/innlogging";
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
  TEK17_WALL, TEK17_TAK, TEK17_GULV, PASSIVHUS_WALL,
  beregnLagR, beregnRTot, beregnU, beregnUKorr, finnUgyldigeLag, tek17Kontroll, isolasjonsTips,
  oppdaterLag,
} from "@/lib/beregninger/uverdi";

const Veggsnitt3D = dynamic(() => import("@/components/uverdi/Veggsnitt3D"), { ssr: false });

/** 3D-snittet brukes kun på desktop med WebGL og uten redusert bevegelse. */
let harWebGL: boolean | null = null; // testes én gang (hver test oppretter en WebGL-kontekst)
function stotter3D(): boolean {
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return false;
  if (!window.matchMedia("(min-width: 1024px)").matches) return false;
  if (harWebGL === null) {
    try {
      const c = document.createElement("canvas");
      const gl = c.getContext("webgl2") || c.getContext("webgl");
      harWebGL = !!gl;
      gl?.getExtension("WEBGL_lose_context")?.loseContext();
    } catch {
      harWebGL = false;
    }
  }
  return harWebGL;
}
const ingenAbonnement = () => () => {};
const tall = (v: number, d: number) => v.toFixed(d).replace(".", ",");

let idCounter = 100;
function makeLayer(base: Omit<Layer, "id">): Layer {
  return { ...base, id: ++idCounter };
}

const NUM_CELL = `${TABLE_CONTROL} num text-right aria-[invalid=true]:border-danger`;
const ICON_BTN = "grid place-items-center w-9 h-9 rounded-md text-steel hover:bg-navy-100 hover:text-navy transition-colors";
const STEG_LABEL = "text-[0.6875rem] font-semibold uppercase tracking-[0.08em] text-steel mt-4 mb-2";

/* ── Sortable rad-komponent ── */
interface SortableLayerRowProps {
  layer: Layer;
  index: number;
  r: number;
  rTot: number;
  updateLayer: (id: number, field: keyof Layer, value: string | number | boolean) => void;
  removeLayer: (id: number) => void;
  aktiv: boolean;
  settAktiv: (id: number | null) => void;
}

function SortableLayerRow({ layer, index, r, rTot, updateLayer, removeLayer, aktiv, settAktiv }: SortableLayerRowProps) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: layer.id });
  const rPct = rTot > 0 ? (r / rTot) * 100 : 0;
  const nr = index + 1;

  // Feltene brukes både i egne kolonner (PC) og under materialvalget (mobil)
  const tykkelseFelt = (
    <>
      {layer.material === "Luft" ? (
        <span className="text-[0.75rem] text-steel italic">≥5mm (fast)</span>
      ) : (
        <TallInput raw
          value={layer.thickness}
          onVerdi={(n) => updateLayer(layer.id, "thickness", n || 0)}
          className={NUM_CELL}
          aria-label={`Tykkelse i mm, lag ${nr}`}
          aria-invalid={layer.thickness <= 0}
        />
      )}
    </>
  );
  const lambdaFelt = (
    <>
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
        <TallInput raw
          value={layer.lambda}
          onVerdi={(n) => {
            updateLayer(layer.id, "lambda", n || 0);
            updateLayer(layer.id, "lambdaOverride", true);
          }}
          className={NUM_CELL}
          aria-label={`Varmekonduktivitet λ i W/mK, lag ${nr}`}
          aria-invalid={layer.lambda <= 0 && layer.material !== "Annet"}
        />
      )}
    </>
  );

  return (
    <motion.tr
      ref={setNodeRef}
      initial={{ opacity: 0 }}
      animate={{ opacity: isDragging ? 0.85 : 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.15 }}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className={isDragging ? "bg-blue-50 relative z-10" : aktiv ? "bg-orange-50/60" : ""}
      onMouseEnter={() => settAktiv(layer.id)}
      onFocus={() => settAktiv(layer.id)}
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
          <span
            className={`grid place-items-center w-6 h-6 rounded-sm border num text-[0.6875rem] font-semibold ${aktiv ? "border-orange text-navy" : "border-line-strong text-steel-700"}`}
            style={{ background: KLASSE_STIL[materialKlasse(layer.material)].fyll }}
          >{nr}</span>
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
                <option key={m.label} value={m.label}>{m.label}</option>
              ))}
            </optgroup>
          ))}
          <option value="Luft">Luft (fast R per ISO 6946)</option>
          <option value="Annet">Annet (angi λ manuelt)</option>
        </select>
        {/* Mobil: fullt materialnavn og R under valget, siden kolonnene er smale */}
        <p className="sm:hidden mt-1 text-[0.6875rem] leading-snug text-steel">
          <span className="num">R {tall(r, 3)} m²K/W</span>{rTot > 0 && <span className="num"> · {tall(rPct, 0)} % av R<sub>tot</sub></span>}
        </p>
        <div className="sm:hidden mt-2 grid grid-cols-2 gap-2">
          <div><p className="mb-1 text-[0.6875rem] font-medium text-steel-700">Tykkelse, mm</p>{tykkelseFelt}</div>
          <div><p className="mb-1 text-[0.6875rem] font-medium text-steel-700">{layer.material === "Luft" ? "Retning" : "λ, W/mK"}</p>{lambdaFelt}</div>
        </div>
      </td>

      {/* Tykkelse */}
      <td className="hidden sm:table-cell text-right">
        {tykkelseFelt}
      </td>

      {/* Lambda */}
      <td className="hidden sm:table-cell text-right">
        {lambdaFelt}
      </td>

      {/* R-verdi */}
      <td className="hidden sm:table-cell text-right num font-semibold text-navy">{tall(r, 4)}</td>

      {/* R-bidrag % med stolpe */}
      <td className="hidden sm:table-cell text-right">
        <span className="num text-[0.75rem] text-steel-700">{rTot > 0 ? tall(rPct, 1) + " %" : "—"}</span>
        <span className="mt-1 block h-1 bg-mist" aria-hidden>
          <span className="block h-full bg-navy/70" style={{ width: `${Math.min(100, rPct)}%` }} />
        </span>
      </td>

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
  const user = useBruker();
  const [saving, setSaving] = useState(false);
  const [savedOk, setSavedOk] = useState(false);
  /* Snitt: aktivt lag (synkronisert mellom tabell og snitt) og visning */
  const [aktivLag, setAktivLag] = useState<number | null>(null);
  const [visningValg, setVisningValg] = useState<"3d" | "2d" | null>(null);
  const [feil3D, setFeil3D] = useState(false);
  const kan3D = useSyncExternalStore(ingenAbonnement, stotter3D, () => false);
  const visning = !kan3D || feil3D ? "2d" : visningValg ?? "3d";
  const onFeil3D = useCallback(() => setFeil3D(true), []);

  /* dnd-kit sensors */
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 5 } }));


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
      const feil = await loggInnMedGoogle();
      if (feil) toast.error(feil);
      return;
    }
    setSaving(true);
    try {
      const [{ db }, { collection, addDoc, serverTimestamp }] = await Promise.all([import("@/lib/firebase"), import("firebase/firestore")]);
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

  /* PDF-eksport (felles rapportmal) */
  async function eksporterPDF() {
    try {
      const dato = rapportDato();
      const lagNavn = (l: Layer) =>
        l.material === "Luft" ? `Luftlag (${AIR_DIR_LABELS[l.airDirection ?? "horisontal"].split("—")[0].trim().toLowerCase()})` : l.material;

      // Snittet tegnes på nytt som frittstående SVG og gjøres om til bilde
      let snitt: { dataUrl: string; forhold: number } | null = null;
      if (layers.length > 0) {
        try {
          const { renderToStaticMarkup } = await import("react-dom/server");
          const markup = renderToStaticMarkup(
            <Veggsnitt2D lag={layers} lagR={layerR} rsi={rsi} rse={rse} rTot={rTot} idPrefiks="pdf" />,
          );
          snitt = await svgTilPng(markup);
        } catch { /* snittet er valgfritt i rapporten */ }
      }

      const sammenlign = (navn: string, grenseverdi: number, innenfor: boolean) =>
        `${navn} (≤ ${tall(grenseverdi, 2)} W/m²K): ${innenfor ? "innenfor" : "over"} grenseverdien`;

      await lagRapport({
        tittel: "U-verdi",
        undertittel: `Varmegjennomgangskoeffisient for ${grense.label.toLowerCase()}, beregnet lag for lag etter NS-EN ISO 6946.`,
        standard: "NS-EN ISO 6946 · NS-EN ISO 14683",
        prosjekt: prosjektnavn,
        ansvarlig,
        dato,
        meta: [{ label: "Konstruksjonstype", verdi: grense.label }],
        hovedresultat: { label: "U_korrigert (U + ΔU_tb)", verdi: tall(uKorr, 3), enhet: "W/m²K" },
        nokkeltall: [
          { label: "R_tot", verdi: tall(rTot, 3), enhet: "m²K/W" },
          { label: "U (uten ΔU_tb)", verdi: tall(uValue, 3), enhet: "W/m²K" },
          { label: "ΔU_tb", verdi: tall(deltaUTb, 3), enhet: "W/m²K" },
        ],
        merknader: [
          `Sammenligning med TEK17-grenseverdier for boliger: ${sammenlign("§ 14-3 minstekrav", grense.minstekrav, passesMinstekrav)}; ${sammenlign("§ 14-2 tiltaksmodell", grense.tiltaksmodell, passesTiltaksmodell)}. Sammenligningen gjelder denne bygningsdelen alene og er ikke en dokumentasjon av at energikravene for bygningen er oppfylt.`,
          ...(ugyldigeLag.length > 0 ? [`Advarsel: ${ugyldigeLag.map((l) => l.material).join(", ")} har tykkelse eller λ ≤ 0 og bidrar ikke til R_tot.`] : []),
        ],
        seksjoner: [
          {
            type: "tabell",
            tittel: "Konstruksjonsoppbygging (innside → utside)",
            kolonner: ["Nr.", "Materiale", "Tykkelse (mm)", "λ (W/mK)", "R (m²K/W)", "Andel av R_tot"],
            hoyrejuster: [2, 3, 4, 5],
            rader: [
              ["", "Rsi — innvendig overgangsmotstand", "", "", tall(rsi, 4), rTot > 0 ? tall(rsi / rTot * 100, 1) + " %" : "—"],
              ...layers.map((l, i) => [
                String(i + 1),
                lagNavn(l),
                l.material === "Luft" ? "—" : String(l.thickness).replace(".", ","),
                l.material === "Luft" ? "fast R" : String(l.lambda).replace(".", ","),
                tall(layerR[i], 4),
                rTot > 0 ? tall(layerR[i] / rTot * 100, 1) + " %" : "—",
              ]),
              ["", "Rse — utvendig overgangsmotstand", "", "", tall(rse, 4), rTot > 0 ? tall(rse / rTot * 100, 1) + " %" : "—"],
              ["", "R_tot", "", "", tall(rTot, 4), "100 %"],
            ],
            uthev: [layers.length + 2],
            fotnote: "Luftlag har fast R etter NS-EN ISO 6946 tabell 2 (vegg 0,18 · tak 0,13 · gulv 0,22 m²K/W).",
          },
          ...(snitt ? [{ type: "bilde" as const, tittel: "Snitt", dataUrl: snitt.dataUrl, forhold: snitt.forhold, maksHoyde: 85, fotnote: "Bredder er proporsjonale med tykkelsen (tynne sjikt vises med minste bredde). Stolpen nederst viser hvert lags andel av R_tot." }] : []),
          {
            type: "tabell",
            tittel: "Resultat",
            kolonner: ["Størrelse", "Uttrykk", "Verdi"],
            hoyrejuster: [2],
            rader: [
              ["R_tot", "Rsi + ΣR + Rse", `${tall(rTot, 4)} m²K/W`],
              ["U", "1 / R_tot", `${tall(uValue, 3)} W/m²K`],
              ["ΔU_tb", "Kuldebrotillegg (NS-EN ISO 14683)", `${tall(deltaUTb, 3)} W/m²K`],
              ["U_korrigert", "U + ΔU_tb", `${tall(uKorr, 3)} W/m²K`],
            ],
            uthev: [3],
          },
          ...(isolationHint ? [{ type: "tekst" as const, tittel: "Merknad om isolasjon", avsnitt: [`Med de samme forutsetningene gir ca. ${isolationHint.mm} mm ekstra ${isolationHint.material.toLowerCase()} en U_korrigert på eller under tiltaksmodellens grenseverdi (≤ ${tall(grense.tiltaksmodell, 2)} W/m²K).`] }] : []),
        ],
        metode: [
          "Hvert lag: R = d / λ (d i meter). Luftlag: fast R etter NS-EN ISO 6946 tabell 2.",
          "R_tot = Rsi + ΣR + Rse.  U = 1 / R_tot.  U_korrigert = U + ΔU_tb.",
        ],
        forutsetninger: [
          `Rsi = ${String(rsi).replace(".", ",")} m²K/W og Rse = ${String(rse).replace(".", ",")} m²K/W${rsiManuallySet ? " (angitt av bruker)" : " (standardverdier for konstruksjonstypen, NS-EN ISO 6946 tabell 1)"}.`,
          `Kuldebrotillegg ΔU_tb = ${String(deltaUTb).replace(".", ",")} W/m²K.`,
          "λ-verdier fra materialbiblioteket eller angitt av bruker. Lagene antas homogene og plane.",
        ],
        begrensninger: [
          "Lagene regnes som homogene. Inhomogene sjikt (f.eks. stendere i isolasjonen) er ikke beregnet med øvre og nedre grenseverdi for R_tot etter NS-EN ISO 6946.",
          "Fukt, konveksjon og materialaldring er ikke medregnet.",
        ],
        referanser: [
          "NS-EN ISO 6946:2017 Bygningskomponenter og bygningselementer — Termisk motstand og varmegjennomgangskoeffisient — Beregningsmetoder.",
          "NS-EN ISO 14683:2017 Kuldebroer i bygningskonstruksjoner — Lineær varmegjennomgangskoeffisient — Forenklede metoder og standardverdier.",
          "Byggteknisk forskrift (TEK17) § 14-2 og § 14-3.",
        ],
        filnavn: rapportFilnavn(prosjektnavn, "U-verdi", dato),
      });
    } catch (err) {
      toast.error("PDF-eksport feilet. Prøv igjen.");
      console.error("[ByggNexus] PDF eksport feil:", err);
    }
  }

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
              <div className="num text-[0.75rem] text-steel mt-1"><Symbol s="R_n" /> = <Symbol s="d_n" /> / <Symbol s="λ_n" /> &nbsp;|&nbsp; <Symbol s="U_korr" /> = <Symbol s="U" /> + <Symbol s="ΔU_tb" /></div>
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
                    <td className="py-1 text-right num text-navy">≤ {tall(g.minstekrav, 2)}</td>
                    <td className="py-1 text-right num text-navy">≤ {tall(g.tiltaksmodell, 2)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="text-[0.6875rem] text-steel mt-1.5">
              Alle verdier W/m²K. § 14-3 er minstekrav for bygningsdeler. § 14-2 tiltaksmodellen er én av to måter å dokumentere energikravet for bygningen på.
            </p>
          </GuideSection>
    
          <GuideSection title="Eksempler">
            <GuideExampleButton onClick={() => loadExample(TEK17_WALL,     "yttervegg",  0.05)} label="Yttervegg · 198 mm mineralull" />
            <GuideExampleButton onClick={() => loadExample(TEK17_TAK,      "tak",        0.05)} label="Tak/loft · 350 mm mineralull" />
            <GuideExampleButton onClick={() => loadExample(TEK17_GULV,     "gulv-grunn", 0.03)} label="Gulv på grunn · 250 mm EPS" />
            <GuideExampleButton onClick={() => loadExample(PASSIVHUS_WALL, "yttervegg",  0.02)} label="Passivhusvegg · 300 mm mineralull" />
          </GuideSection>
    </>
  );

  /* Resultat (høyre kolonne) */
  const result = (
    <ResultPanel title="Resultat">
      <ResultValue label={<><Symbol s="U_korrigert" /> (<Symbol s="U" /> + <Symbol s="ΔU_tb" />)</>} value={tall(uKorr, 3)} unit="W/m²K" tone="default" />
      <ResultList className="mt-4">
        <ResultRow label={<Symbol s="R_tot" />} value={tall(rTot, 3)} unit="m²K/W" />
        <ResultRow label={<>U-verdi (uten <Symbol s="ΔU_tb" />)</>} value={tall(uValue, 3)} unit="W/m²K" />
        <ResultRow label={<><Symbol s="ΔU_tb" /> kuldebroer</>} value={tall(deltaUTb, 3)} unit="W/m²K" />
      </ResultList>

      <div className="mt-5">
        <Tek17Sammenligning uKorr={uKorr} type={tek17Type} innenforMinstekrav={passesMinstekrav} innenforTiltaksmodell={passesTiltaksmodell} />
      </div>

      {isolationHint && (
        <p className="mt-4 border-l-2 border-navy pl-3 text-[0.8125rem] leading-relaxed text-steel-700">
          Med samme forutsetninger gir ca. <strong className="text-navy">{isolationHint.mm} mm</strong> ekstra{" "}
          {isolationHint.material.toLowerCase()} en <Symbol s="U_korrigert" /> innenfor tiltaksmodellens grenseverdi (≤ {tall(grense.tiltaksmodell, 2)} W/m²K).
        </p>
      )}
    </ResultPanel>
  );

  const actions = (
    <>
        <Button
            variant="secondary"
            onClick={lagreProsjekt}
            onPointerEnter={user ? undefined : forhandslastInnlogging}
            onFocus={user ? undefined : forhandslastInnlogging}
            onTouchStart={user ? undefined : forhandslastInnlogging}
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
      title="U-verdi"
      standard="NS-EN ISO 6946"
      category="Tekniske Beregninger"
      categoryHref="/kalkulatorer"
      guide={guide}
      result={result}
      actions={actions}
      mobilSammendrag={
        <>
          <span className="text-[0.75rem] text-steel-700 whitespace-nowrap"><Symbol s="U_korr" /></span>
          <span className="num text-[1.25rem] font-semibold">{tall(uKorr, 3)}</span>
          <span className="num text-[0.75rem] text-steel">W/m²K</span>
        </>
      }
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

      {/* ── Konstruksjonstype, kuldebroer og overgangsmotstander ── */}
      <Panel title="Konstruksjon" icon="home_work">
        <FieldGrid>
          <Field label="Konstruksjonstype" tip="Velger standardverdier for Rsi/Rse og hvilke TEK17-grenseverdier resultatet sammenlignes med.">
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
          <Field label={<><Symbol s="ΔU_tb" /> kuldebroer</>} tip="Tillegg for kuldebroer etter NS-EN ISO 14683. 0,05 W/m²K er en vanlig standardverdi når detaljene ikke er beregnet.">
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
              <TallInput unit="W/m²K" value={deltaUTb}
                onVerdi={(n) => setDeltaUTb(Math.max(0, n || 0))}
                placeholder="F.eks. 0.08" />
            </Field>
          )}
        </FieldGrid>

        <details className="group mt-4 border-t border-line pt-3">
          <summary className="flex flex-wrap cursor-pointer list-none items-center gap-x-2 gap-y-0.5 text-[0.8125rem] font-medium text-navy [&::-webkit-details-marker]:hidden">
            <Icon name="chevron_right" size={16} className="text-steel transition-transform group-open:rotate-90" />
            Overgangsmotstander
            <span className="num text-[0.75rem] font-normal text-steel">
              Rsi {tall(rsi, 2)} · Rse {tall(rse, 2)} m²K/W{rsiManuallySet ? " · egendefinert" : " · standard"}
            </span>
          </summary>
          <div className="mt-3">
            <FieldGrid>
              <Field label="Rsi — innvendig" tip="Standardverdier etter NS-EN ISO 6946 tabell 1. Settes automatisk ved bytte av konstruksjonstype.">
                <TallInput unit="m²K/W" value={rsi}
                  onVerdi={(n) => { setRsi(n || 0); setRsiManuallySet(true); }} />
              </Field>
              <Field label="Rse — utvendig">
                <TallInput unit="m²K/W" value={rse}
                  onVerdi={(n) => { setRse(n || 0); setRsiManuallySet(true); }} />
              </Field>
            </FieldGrid>
          </div>
        </details>
      </Panel>

      {/* ── Konstruksjonslag ── */}
      <Panel
        title="Konstruksjonslag"
        icon="layers"
        description="Fra innside til utside. Dra i håndtaket for å endre rekkefølge."
        bodyClassName="p-0"
        actions={<Button variant="navy" size="sm" icon="add" onClick={addLayer}>Legg til lag</Button>}
      >
        <div className="overflow-x-auto">
          <DndContext id="uverdi-lag" sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
            <SortableContext items={layers.map((l) => l.id)} strategy={verticalListSortingStrategy}>
              <table className="bn-table sm:min-w-[640px]" onMouseLeave={() => setAktivLag(null)}>
                <thead>
                  <tr>
                    <th className="w-[9%]">#</th>
                    <th className="sm:w-[31%]">Materiale</th>
                    <th className="hidden sm:table-cell w-[14%] !text-right">Tykkelse (mm)</th>
                    <th className="hidden sm:table-cell w-[16%] !text-right">λ (W/mK)</th>
                    <th className="hidden sm:table-cell w-[13%] !text-right">R (m²K/W)</th>
                    <th className="hidden sm:table-cell w-[9%] !text-right">Andel</th>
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
                        aktiv={aktivLag === layer.id}
                        settAktiv={setAktivLag}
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

      {/* ── Snitt (3D på desktop, målsatt 2D-snitt ellers og i PDF) ── */}
      <Panel
        title="Snitt"
        icon="view_week"
        description={visning === "3d" ? "Innside til venstre. Pek på et lag for å markere det, dra for å rotere." : "Innside → utside, målsatt i mm. Pek på et lag for å markere det i tabellen."}
        actions={kan3D && !feil3D ? (
          <Segmented
            size="sm"
            label="Visning av snitt"
            value={visning}
            onChange={(v) => setVisningValg(v)}
            options={[{ value: "3d", label: "3D" }, { value: "2d", label: "2D-snitt" }]}
          />
        ) : undefined}
      >
        {layers.length === 0 ? (
          <p className="text-[0.8125rem] text-steel">Legg til lag for å se snittet.</p>
        ) : visning === "3d" ? (
          <div className="h-[340px] -mx-1">
            <Veggsnitt3D lag={layers} aktiv={aktivLag} settAktiv={setAktivLag} onFeil={onFeil3D} />
          </div>
        ) : (
          <div className="overflow-x-auto -mx-1 px-1">
            <div className="min-w-[520px]">
              <Veggsnitt2D lag={layers} lagR={layerR} rsi={rsi} rse={rse} rTot={rTot} aktiv={aktivLag} settAktiv={setAktivLag} />
            </div>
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
          className="w-full flex items-center justify-between gap-2 px-4 sm:px-5 min-h-12 text-left font-semibold text-navy hover:bg-mist rounded-lg"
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
                → U_korr {passesMinstekrav ? "innenfor" : "over"} minstekravet og {passesTiltaksmodell ? "innenfor" : "over"} tiltaksmodellens grenseverdi
              </p>
            </motion.div>
          )}
        </AnimatePresence>
      </Panel>
    </EngineeringLayout>
  );
}
