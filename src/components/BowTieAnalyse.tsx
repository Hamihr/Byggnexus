"use client";
import { useState, useEffect, useRef, useLayoutEffect, useCallback, useMemo } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { generateByggNexusPDF } from "@/lib/pdfUtils";
import { useProjectSync } from "@/hooks/useProjectSync";
import { onAuthStateChanged, type User } from "firebase/auth";
import { auth } from "@/lib/firebase";
import { useFirestoreDraft, type DraftStatus } from "@/hooks/useFirestoreDraft";
import { CalculatorLayout, Panel, Field, Input, FieldGrid, Button, Icon } from "@/components/ui";
import { GuideSection } from "@/components/layout/EngineeringLayout";
import {
  type BTNode, type BowTieState,
  lagNode, STANDARD_STATE, safe, pdfNodeRader,
} from "@/lib/beregninger/bowtie";

/* Pilfarger som hex: SVG-en serialiseres av html2canvas til PDF, der CSS-variabler ikke løses opp. */
const PIL_TRUSSEL = "#C21F32";    // danger
const PIL_KONSEKVENS = "#A15C00"; // warn

/* ─── Pil-koordinater via DOM-måling ─────────────────────────────────────── */
interface ArrowDef {
  id: string;
  /** SVG-sti (ortogonale linjer) */
  d: string;
  color: string;
  /** Pilspiss i enden */
  pil: boolean;
}

type KolonneNøkkel = keyof Omit<BowTieState, "topphendelse">;

/* Utseende per kolonne. Trusler (rød) og konsekvenser (gul/brun) beholder sin semantiske farge. */
const KOLONNE_STIL: Record<KolonneNøkkel, {
  tittel: string; entall: string; ikon: string; boks: string; ikonFarge: string; leggTil: string; rolle?: string;
}> = {
  trusler:      { tittel: "Trusler",                entall: "trussel",               ikon: "warning",   boks: "bg-danger-50 border-danger", ikonFarge: "text-danger", leggTil: "text-danger border-danger hover:bg-danger-50", rolle: "trussel" },
  forebyggende: { tittel: "Forebyggende barrierer", entall: "forebyggende barriere", ikon: "shield",    boks: "bg-blue-50 border-blue",     ikonFarge: "text-blue",   leggTil: "text-blue border-blue hover:bg-blue-50" },
  reaktive:     { tittel: "Reaktive barrierer",     entall: "reaktiv barriere",      ikon: "emergency", boks: "bg-navy-100 border-navy",    ikonFarge: "text-navy",   leggTil: "text-navy border-navy hover:bg-navy-100" },
  konsekvenser: { tittel: "Konsekvenser",           entall: "konsekvens",            ikon: "output",    boks: "bg-warn-50 border-warn",     ikonFarge: "text-warn",   leggTil: "text-warn border-warn hover:bg-warn-50", rolle: "konsekvens" },
};

/* ─── Redigerbar node-boks ───────────────────────────────────────────────── */
function NodeBoks({
  node, onOppdater, onFjern, boks, entall,
  editingId, setEditingId,
}: {
  node: BTNode;
  onOppdater: (tekst: string) => void;
  onFjern: () => void;
  boks: string;
  entall: string;
  editingId: string | null;
  setEditingId: (id: string | null) => void;
}) {
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const erRedigerer = editingId === node.id;

  useEffect(() => {
    if (erRedigerer) inputRef.current?.focus();
  }, [erRedigerer]);

  return (
    <div
      data-nodeid={node.id}
      className={`relative min-h-12 rounded-lg border-2 shadow-card ${boks} ${erRedigerer ? "ring-2 ring-blue" : ""}`}
    >
      {erRedigerer ? (
        <textarea
          ref={inputRef}
          value={node.tekst}
          onChange={(e) => onOppdater(e.target.value)}
          onBlur={() => setEditingId(null)}
          onKeyDown={(e) => {
            if ((e.key === "Enter" && !e.shiftKey) || e.key === "Escape") { e.preventDefault(); setEditingId(null); }
          }}
          aria-label={`Tekst for ${entall}`}
          className="block w-full min-h-8 resize-none bg-transparent py-2.5 pl-3 pr-10 text-[0.8125rem] leading-[1.4] text-navy outline-none"
          rows={2}
        />
      ) : (
        <button
          type="button"
          onClick={() => setEditingId(node.id)}
          className="block w-full min-h-11 py-2.5 pl-3 pr-10 text-left text-[0.8125rem] leading-[1.4] text-navy cursor-pointer rounded-lg"
        >
          {node.tekst || <em className="text-steel">Klikk for å redigere…</em>}
          <span className="sr-only"> – rediger {entall}</span>
        </button>
      )}
      <button
        type="button"
        onClick={(e) => { e.stopPropagation(); onFjern(); }}
        title="Fjern"
        aria-label={`Fjern ${entall}${node.tekst ? `: ${node.tekst}` : ""}`}
        className="absolute top-0 right-0 grid place-items-center w-10 h-10 rounded-md text-danger opacity-60 hover:opacity-100 transition-opacity"
      >
        <Icon name="close" size={16} />
      </button>
    </div>
  );
}

/* ─── Kolonne med noder + legg-til ──────────────────────────────────────── */
function Kolonne({
  kol, noder, onLeggTil, onOppdater, onFjern, editingId, setEditingId,
}: {
  kol: KolonneNøkkel;
  noder: BTNode[];
  onLeggTil: () => void;
  onOppdater: (id: string, tekst: string) => void;
  onFjern: (id: string) => void;
  editingId: string | null;
  setEditingId: (id: string | null) => void;
}) {
  const s = KOLONNE_STIL[kol];
  return (
    <div className="flex flex-col gap-2 min-w-0">
      <div className="flex items-center gap-1.5 mb-1.5">
        <Icon name={s.ikon} size={16} className={s.ikonFarge} />
        <span className="text-[0.6875rem] font-semibold uppercase tracking-[0.06em] text-steel">{s.tittel}</span>
      </div>

      {noder.map((node) => (
        // Kun opacity: transform ville forskjøvet DOM-målingen pilene bygger på
        <motion.div
          key={node.id}
          data-rolle={s.rolle}
          data-nodeid={node.id}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.18 }}
        >
          <NodeBoks
            node={node}
            onOppdater={(tekst) => onOppdater(node.id, tekst)}
            onFjern={() => onFjern(node.id)}
            boks={s.boks}
            entall={s.entall}
            editingId={editingId}
            setEditingId={setEditingId}
          />
        </motion.div>
      ))}

      <button
        type="button"
        onClick={onLeggTil}
        aria-label={`Legg til ${s.entall}`}
        className={`flex items-center gap-1.5 h-10 px-2.5 rounded-md border-[1.5px] border-dashed bg-transparent text-[0.75rem] font-semibold transition-colors ${s.leggTil}`}
      >
        <Icon name="add" size={16} />
        Legg til
      </button>
    </div>
  );
}

/* ─── Hoved-komponent ────────────────────────────────────────────────────── */
export default function BowTieAnalyse() {
  const { prosjektNavn, setNavn, prosjektDato, setDato } = useProjectSync();
  const [hydrated, setHydrated] = useState(false);
  const [state, setState] = useState<BowTieState>(STANDARD_STATE);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [pdfLaster, setPdfLaster] = useState(false);
  const [toastMelding, setToastMelding] = useState<string | null>(null);
  const [user, setUser] = useState<User | null>(null);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, setUser);
    return () => unsub();
  }, []);

  const draftData = useMemo(() => state, [state]);

  const handleDraftLoad = useCallback((draft: Partial<BowTieState>) => {
    if (draft.topphendelse !== undefined) setState(draft as BowTieState);
  }, []);

  const draftStatus: DraftStatus = useFirestoreDraft("bowtie", user?.uid ?? null, draftData, handleDraftLoad);

  const diagramRef = useRef<HTMLDivElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const resizeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [arrows, setArrows] = useState<ArrowDef[]>([]);

  /* ── pending_bowtie_data fra ROS ── */
  useEffect(() => {
    try {
      const pending = sessionStorage.getItem("pending_bowtie_data");
      if (pending) {
        const data = JSON.parse(pending) as { aktivitet: string; faremoment: string };
        sessionStorage.removeItem("pending_bowtie_data");
        setState((prev) => ({ ...prev, topphendelse: data.faremoment }));
        const melding = `Overført fra ROS-analyse: «${data.faremoment}»`;
        setToastMelding(melding);
        setTimeout(() => setToastMelding(null), 4500);
      }
    } catch { /* ignoreres */ }
  }, []);

  /* ── sessionStorage load ── */
  useEffect(() => {
    try {
      const raw = sessionStorage.getItem("bowtie-data");
      if (raw) {
        const parsed = JSON.parse(raw) as BowTieState;
        if (parsed.topphendelse !== undefined) setState(parsed);
      }
    } catch { /* ignoreres */ }
    setHydrated(true);
  }, []);

  /* ── sessionStorage save ── */
  useEffect(() => {
    if (!hydrated) return;
    sessionStorage.setItem("bowtie-data", JSON.stringify(state));
  }, [hydrated, state]);

  /* ── Node-operasjoner ── */
  function leggTilNode(kol: KolonneNøkkel) {
    setState((prev) => ({ ...prev, [kol]: [...prev[kol], lagNode()] }));
  }
  function oppdaterNode(kol: KolonneNøkkel, id: string, tekst: string) {
    setState((prev) => ({
      ...prev,
      [kol]: prev[kol].map((n) => (n.id === id ? { ...n, tekst } : n)),
    }));
  }
  function fjernNode(kol: KolonneNøkkel, id: string) {
    setState((prev) => ({ ...prev, [kol]: prev[kol].filter((n) => n.id !== id) }));
  }
  function nullstill() {
    setState(STANDARD_STATE);
    sessionStorage.removeItem("bowtie-data");
  }

  /* ── PDF-eksport ── */
  async function eksporterPDF() {
    if (!diagramRef.current) return;
    setPdfLaster(true);
    try {
      const nodeRows = pdfNodeRader(state);
      await generateByggNexusPDF({
        title: "Bow tie-analyse",
        prosjekt: prosjektNavn || undefined,
        dato: prosjektDato,
        standard: "NS 5814:2021",
        orientation: "landscape",
        visualElement: diagramRef.current,
        table: {
          columns: ["Navn", "Kategori", "Type"],
          rows: nodeRows,
        },
        filename: `ByggNexus_BowTie_${safe(prosjektNavn || "Ukjent")}_${prosjektDato}.pdf`,
      });
    } finally {
      setPdfLaster(false);
    }
  }

  /* ── SVG pil-beregning via DOM-posisjoner ── */
  const beregnPiler = useCallback(() => {
    const c = containerRef.current;
    if (!c) return;
    const cRect = c.getBoundingClientRect();
    const toppEl = c.querySelector("[data-rolle='topphendelse']");
    const kolonner = c.querySelector(".grid")?.children;
    if (!toppEl || !kolonner || kolonner.length < 5) return;
    const rel = (el: Element) => {
      const r = el.getBoundingClientRect();
      return { l: r.left - cRect.left, r: r.right - cRect.left, cy: r.top - cRect.top + r.height / 2 };
    };
    const topp = rel(toppEl);
    const forebygg = rel(kolonner[1]);
    const reaktive = rel(kolonner[3]);
    const nye: ArrowDef[] = [];

    /* Venstre: trusler → samleskinne → gjennom forebyggende barrierer → topphendelse */
    const trusler = Array.from(c.querySelectorAll("[data-rolle='trussel']")).map((el) => ({ id: el.getAttribute("data-nodeid"), ...rel(el) }));
    if (trusler.length) {
      const busX = (trusler[0].r + forebygg.l) / 2;
      trusler.forEach((t) => nye.push({ id: `t-${t.id}`, d: `M${t.r},${t.cy} H${busX}`, color: PIL_TRUSSEL, pil: false }));
      const ys = [...trusler.map((t) => t.cy), topp.cy];
      nye.push({ id: "t-skinne", d: `M${busX},${Math.min(...ys)} V${Math.max(...ys)} M${busX},${topp.cy} H${forebygg.r}`, color: PIL_TRUSSEL, pil: false });
      nye.push({ id: "t-inn", d: `M${forebygg.r},${topp.cy} H${topp.l - 2}`, color: PIL_TRUSSEL, pil: true });
    }

    /* Høyre: topphendelse → gjennom reaktive barrierer → samleskinne → konsekvenser */
    const kons = Array.from(c.querySelectorAll("[data-rolle='konsekvens']")).map((el) => ({ id: el.getAttribute("data-nodeid"), ...rel(el) }));
    if (kons.length) {
      const busX = (reaktive.r + kons[0].l) / 2;
      nye.push({ id: "k-ut", d: `M${topp.r},${topp.cy} H${busX}`, color: PIL_KONSEKVENS, pil: false });
      const ys = [...kons.map((k) => k.cy), topp.cy];
      nye.push({ id: "k-skinne", d: `M${busX},${Math.min(...ys)} V${Math.max(...ys)}`, color: PIL_KONSEKVENS, pil: false });
      kons.forEach((k) => nye.push({ id: `k-${k.id}`, d: `M${busX},${k.cy} H${k.l - 2}`, color: PIL_KONSEKVENS, pil: true }));
    }
    setArrows(nye);
  }, []);

  /* Beregn piler etter render (også når en boks bytter til/fra redigering og endrer høyde) */
  useLayoutEffect(() => {
    beregnPiler();
    // Boksene animeres inn og fontene kan lastes etter første måling: mål på nytt når de har satt seg
    const t = setTimeout(beregnPiler, 350);
    return () => clearTimeout(t);
  }, [state, editingId, beregnPiler]);

  useEffect(() => {
    let aktiv = true;
    document.fonts?.ready.then(() => { if (aktiv) beregnPiler(); });
    const el = containerRef.current;
    const ro = el ? new ResizeObserver(() => beregnPiler()) : null;
    if (el && ro) ro.observe(el);
    return () => { aktiv = false; ro?.disconnect(); };
  }, [beregnPiler]);

  useEffect(() => {
    const debouncedResize = () => {
      if (resizeTimerRef.current) clearTimeout(resizeTimerRef.current);
      resizeTimerRef.current = setTimeout(beregnPiler, 100);
    };
    window.addEventListener("resize", debouncedResize, { passive: true });
    return () => {
      window.removeEventListener("resize", debouncedResize);
      if (resizeTimerRef.current) clearTimeout(resizeTimerRef.current);
    };
  }, [beregnPiler]);

  const kolonneProps = (kol: KolonneNøkkel) => ({
    kol,
    noder: state[kol],
    onLeggTil: () => leggTilNode(kol),
    onOppdater: (id: string, tekst: string) => oppdaterNode(kol, id, tekst),
    onFjern: (id: string) => fjernNode(kol, id),
    editingId,
    setEditingId,
  });

  const actions = (
    <>
      {user && draftStatus !== "idle" && (
        <span className={`inline-flex items-center gap-1 text-[0.75rem] ${draftStatus === "saved" ? "text-ok" : "text-steel"}`} role="status">
          <Icon name={draftStatus === "saved" ? "cloud_done" : "cloud_sync"} size={15} />
          {draftStatus === "saving" ? "Lagrer kladd…" : "Kladd lagret"}
        </span>
      )}
      <Button
        variant="primary"
        icon={pdfLaster ? "hourglass_empty" : "picture_as_pdf"}
        onClick={eksporterPDF}
        disabled={pdfLaster}
        aria-busy={pdfLaster}
      >
        {pdfLaster ? "Genererer PDF…" : "Eksporter PDF"}
      </Button>
      <Button variant="ghost" icon="restart_alt" onClick={nullstill}>
        Nullstill
      </Button>
    </>
  );

  const guide = (
    <>
      <GuideSection title="Om metoden">
        <strong className="text-navy">Sløyfemodellen (Bow Tie)</strong> brukes for dybdeanalyse av én spesifikk topphendelse.
        Den kobler trusler (venstre) og konsekvenser (høyre) gjennom en felles topphendelse i midten,
        med <strong className="text-navy">forebyggende barrierer</strong> (stopper årsaker) og <strong className="text-navy">reaktive barrierer</strong> (demper konsekvenser).
        Metoden er sentral i iht. <strong className="text-navy">NS 5814:2021</strong> og brukes i ALARP-dokumentasjon.
      </GuideSection>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3 mb-4">
        {[
          { tittel: "Venstre side — Trusler", tekst: "Identifiser alle årsaker som kan utløse topphendelsen. Forebyggende barrierer skal stoppe at trusselen fører til hendelsen.", ikon: "warning", farge: "text-danger" },
          { tittel: "Senter — Topphendelse", tekst: "Den uønskede hendelsen som analyseres. Valg av topphendelse er avgjørende for analysekvaliteten (NS 5814 §6).", ikon: "crisis_alert", farge: "text-orange-ink" },
          { tittel: "Høyre side — Konsekvenser", tekst: "Mulige utfall etter at topphendelsen har inntruffet. Reaktive barrierer skal begrense skaden.", ikon: "output", farge: "text-warn" },
        ].map((k) => (
          <div key={k.tittel} className="rounded-lg border border-line bg-mist px-3.5 py-3">
            <div className="flex items-center gap-2 mb-1">
              <Icon name={k.ikon} size={18} className={k.farge} />
              <h3 className="text-[0.8125rem] font-bold text-navy">{k.tittel}</h3>
            </div>
            <p className="text-[0.78rem] leading-relaxed">{k.tekst}</p>
          </div>
        ))}
      </div>
      <p className="text-[0.75rem] text-steel">
        Bow Tie-analysen er et supplement til ROS-analysen og brukes for dybdeanalyse av enkeltscenarier.
        Barrierevalg og dokumentasjon skal gjennomgås av kvalifisert HMS-ansvarlig iht. NS 5814:2021 og AML §3-1.
      </p>
    </>
  );

  return (
    <>
      {/* ── Toast ── */}
      <div className="fixed inset-x-0 bottom-6 z-[9999] flex justify-center px-4 pointer-events-none">
        <AnimatePresence>
          {toastMelding && (
            <motion.div
              role="status"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 8 }}
              transition={{ duration: 0.2 }}
              className="flex items-center gap-2.5 max-w-[90vw] rounded-lg bg-navy px-5 py-3 text-sm font-semibold text-white shadow-pop"
            >
              <Icon name="check_circle" size={18} className="text-orange" />
              {toastMelding}
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      <CalculatorLayout wide actions={actions} guide={guide} guideTitle="Om Bow Tie-analysen">
        <div className="flex flex-col gap-6">
          {/* ── Prosjektinfo + topphendelse ── */}
          <Panel title="Prosjekt og topphendelse" icon="crisis_alert">
            <FieldGrid cols={2}>
              <Field label="Prosjektnavn" hint="Synkronisert mellom verktøyene">
                <Input value={prosjektNavn} onChange={(e) => setNavn(e.target.value)} placeholder="F.eks. Nybygg Storgata 14" />
              </Field>
              <Field label="Analysedato" hint="Synkronisert mellom verktøyene">
                <Input type="date" value={prosjektDato} onChange={(e) => setDato(e.target.value)} />
              </Field>
            </FieldGrid>
            <Field label="Topphendelse" className="mt-4">
              <Input
                value={state.topphendelse}
                onChange={(e) => setState((prev) => ({ ...prev, topphendelse: e.target.value }))}
                placeholder="Beskriv den sentrale hendelsen…"
                className="font-semibold"
              />
            </Field>
          </Panel>

          {/* ── Diagram ── */}
          <Panel title="Sløyfediagram" icon="hub" description="Årsaker og barrierer til venstre, konsekvenser til høyre" bodyClassName="p-0">
            {/* Elementet under fanges av html2canvas til PDF-ens første side */}
            <div ref={diagramRef} className="bg-paper rounded-b-xl px-4 sm:px-6 py-6">
              {/* Legend */}
              <ul className="flex flex-wrap gap-x-6 gap-y-2 mb-6" aria-label="Fargeforklaring">
                {[
                  { farge: "bg-danger", label: "Trusler / Årsaker (piler mot topphendelse)" },
                  { farge: "bg-blue", label: "Forebyggende barrierer" },
                  { farge: "bg-orange", label: "Topphendelse" },
                  { farge: "bg-navy", label: "Reaktive barrierer" },
                  { farge: "bg-warn", label: "Konsekvenser (piler fra topphendelse)" },
                ].map((l) => (
                  <li key={l.label} className="flex items-center gap-1.5">
                    <span className={`w-2.5 h-2.5 rounded-full ${l.farge}`} aria-hidden />
                    <span className="text-[0.72rem] text-steel">{l.label}</span>
                  </li>
                ))}
              </ul>

              {/* 5-kolonne layout med SVG-overlay — scroller horisontalt i egen container på mobil */}
              <div className="overflow-x-auto overflow-y-hidden">
                <div ref={containerRef} className="relative min-w-[640px]">
                  {/* SVG pil-lag */}
                  <svg
                    className="absolute inset-0 w-full h-full pointer-events-none overflow-visible"
                    aria-hidden="true"
                  >
                    <defs>
                      <marker id="bt-pil-trussel" markerWidth="8" markerHeight="8" refX="6" refY="3" orient="auto">
                        <polygon points="0,0 8,3 0,6" fill={PIL_TRUSSEL} />
                      </marker>
                      <marker id="bt-pil-konsekvens" markerWidth="8" markerHeight="8" refX="6" refY="3" orient="auto">
                        <polygon points="0,0 8,3 0,6" fill={PIL_KONSEKVENS} />
                      </marker>
                    </defs>
                    {arrows.map((a) => (
                      <path
                        key={a.id}
                        d={a.d}
                        fill="none"
                        stroke={a.color}
                        strokeWidth="1.75"
                        strokeLinejoin="round"
                        markerEnd={a.pil ? `url(#bt-pil-${a.color === PIL_TRUSSEL ? "trussel" : "konsekvens"})` : undefined}
                        opacity={0.85}
                      />
                    ))}
                  </svg>

                  {/* Kolonne-rad */}
                  <div className="grid grid-cols-[1fr_180px_auto_180px_1fr] gap-4 items-center">
                    <Kolonne {...kolonneProps("trusler")} />
                    <Kolonne {...kolonneProps("forebyggende")} />

                    {/* Topphendelse (senter) */}
                    <div
                      data-rolle="topphendelse"
                      className="min-w-[140px] max-w-[180px] shrink-0 rounded-xl bg-orange px-5 py-5 text-center text-navy shadow-card"
                    >
                      <Icon name="crisis_alert" size={24} className="block mx-auto mb-2" />
                      <div className="text-[0.625rem] font-bold uppercase tracking-[0.1em] mb-1.5">Topphendelse</div>
                      <div className="font-display text-[0.9rem] font-bold leading-[1.3] break-words">
                        {state.topphendelse || "—"}
                      </div>
                    </div>

                    <Kolonne {...kolonneProps("reaktive")} />
                    <Kolonne {...kolonneProps("konsekvenser")} />
                  </div>
                </div>
              </div>

              {/* Flytlinje-legend */}
              <div className="mt-6 pt-4 border-t border-line flex flex-wrap gap-x-8 gap-y-2">
                <div className="flex items-center gap-2">
                  <svg width="40" height="10" aria-hidden="true"><line x1="0" y1="5" x2="35" y2="5" stroke={PIL_TRUSSEL} strokeWidth="1.75" markerEnd="url(#bt-pil-trussel)" /></svg>
                  <span className="text-[0.72rem] text-steel">Trusselpil (årsak → hendelse)</span>
                </div>
                <div className="flex items-center gap-2">
                  <svg width="40" height="10" aria-hidden="true"><line x1="0" y1="5" x2="35" y2="5" stroke={PIL_KONSEKVENS} strokeWidth="1.75" markerEnd="url(#bt-pil-konsekvens)" /></svg>
                  <span className="text-[0.72rem] text-steel">Konsekvenspil (hendelse → utfall)</span>
                </div>
                <span className="text-[0.72rem] text-steel">Klikk en boks for å redigere teksten</span>
              </div>
            </div>
          </Panel>
        </div>
      </CalculatorLayout>
    </>
  );
}
