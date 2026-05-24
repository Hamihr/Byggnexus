"use client";
import { useState, useEffect, useRef, useLayoutEffect, useCallback, useMemo } from "react";
import { generateByggNexusPDF } from "@/lib/pdfUtils";
import { useProjectSync } from "@/hooks/useProjectSync";
import { onAuthStateChanged, type User } from "firebase/auth";
import { auth } from "@/lib/firebase";
import { useFirestoreDraft, type DraftStatus } from "@/hooks/useFirestoreDraft";

/* ─── Typer ──────────────────────────────────────────────────────────────── */
interface BTNode {
  id: string;
  tekst: string;
}

interface BowTieState {
  topphendelse: string;
  trusler: BTNode[];
  forebyggende: BTNode[];
  reaktive: BTNode[];
  konsekvenser: BTNode[];
}

/* ─── Hjelpere ───────────────────────────────────────────────────────────── */
function lagId() {
  return Math.random().toString(36).slice(2, 9);
}
function lagNode(tekst = ""): BTNode {
  return { id: lagId(), tekst };
}

const STANDARD_STATE: BowTieState = {
  topphendelse: "Kran mister last",
  trusler: [lagNode("Defekt løfteutstyr"), lagNode("Sterk vind")],
  forebyggende: [lagNode("Sertifisering og sjekkliste"), lagNode("Vindmåler med stopp-grense")],
  reaktive: [lagNode("Avsperret løftesone"), lagNode("Bruk av hjelm og verneutstyr")],
  konsekvenser: [lagNode("Alvorlig personskade"), lagNode("Materiell skade")],
};

const TEAL = "#005147";

/* ─── Pil-koordinater via DOM-måling ─────────────────────────────────────── */
interface ArrowDef {
  id: string;
  x1: number; y1: number;
  x2: number; y2: number;
  color: string;
}

/* ─── Redigerbar node-boks ───────────────────────────────────────────────── */
function NodeBoks({
  node, onOppdater, onFjern, farge, borderFarge,
  editingId, setEditingId,
}: {
  node: BTNode;
  onOppdater: (tekst: string) => void;
  onFjern: () => void;
  farge: string;
  borderFarge: string;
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
      style={{
        position: "relative",
        backgroundColor: farge,
        border: `2px solid ${borderFarge}`,
        borderRadius: "0.625rem",
        padding: "0.625rem 2rem 0.625rem 0.75rem",
        cursor: erRedigerer ? "text" : "pointer",
        minHeight: "48px",
        boxShadow: erRedigerer ? `0 0 0 3px ${borderFarge}44` : "0 1px 3px rgba(0,0,0,0.08)",
        transition: "box-shadow 150ms",
      }}
      onClick={() => !erRedigerer && setEditingId(node.id)}
    >
      {erRedigerer ? (
        <textarea
          ref={inputRef}
          value={node.tekst}
          onChange={(e) => onOppdater(e.target.value)}
          onBlur={() => setEditingId(null)}
          onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); setEditingId(null); } }}
          style={{
            width: "100%", border: "none", background: "transparent",
            fontSize: "0.8125rem", fontFamily: "Manrope, sans-serif",
            color: "#1e293b", outline: "none", resize: "none",
            minHeight: "32px", lineHeight: 1.4,
          }}
          rows={2}
        />
      ) : (
        <span style={{ fontSize: "0.8125rem", color: "#1e293b", lineHeight: 1.4, display: "block" }}>
          {node.tekst || <em style={{ color: "#94a3b8" }}>Klikk for å redigere…</em>}
        </span>
      )}
      {/* Slett-knapp */}
      <button
        onClick={(e) => { e.stopPropagation(); onFjern(); }}
        style={{
          position: "absolute", top: "0.25rem", right: "0.25rem",
          background: "none", border: "none", cursor: "pointer",
          padding: "0.125rem", borderRadius: "0.25rem",
          display: "flex", alignItems: "center",
          opacity: 0.5, transition: "opacity 150ms",
        }}
        onMouseEnter={(e) => (e.currentTarget.style.opacity = "1")}
        onMouseLeave={(e) => (e.currentTarget.style.opacity = "0.5")}
        title="Fjern"
      >
        <span className="material-symbols-outlined" style={{ fontSize: "13px", color: "#ef4444" }}>close</span>
      </button>
    </div>
  );
}

/* ─── Kolonne med noder + legg-til ──────────────────────────────────────── */
function Kolonne({
  tittel, farge, borderFarge, ikon, noder,
  onLeggTil, onOppdater, onFjern, editingId, setEditingId,
}: {
  tittel: string;
  farge: string;
  borderFarge: string;
  ikon: string;
  noder: BTNode[];
  onLeggTil: () => void;
  onOppdater: (id: string, tekst: string) => void;
  onFjern: (id: string) => void;
  editingId: string | null;
  setEditingId: (id: string | null) => void;
}) {
  return (
    <div style={{
      display: "flex", flexDirection: "column", gap: "0.5rem",
      minWidth: "160px", flex: "1 1 160px",
    }}>
      {/* Kolonnetittel */}
      <div style={{
        display: "flex", alignItems: "center", gap: "0.375rem",
        marginBottom: "0.375rem",
      }}>
        <span className="material-symbols-outlined" style={{ fontSize: "15px", color: borderFarge }}>{ikon}</span>
        <span style={{ fontSize: "0.7rem", fontWeight: 700, color: "#64748b", letterSpacing: "0.06em", textTransform: "uppercase" }}>{tittel}</span>
      </div>

      {/* Noder */}
      {noder.map((node) => (
        <NodeBoks
          key={node.id}
          node={node}
          onOppdater={(tekst) => onOppdater(node.id, tekst)}
          onFjern={() => onFjern(node.id)}
          farge={farge}
          borderFarge={borderFarge}
          editingId={editingId}
          setEditingId={setEditingId}
        />
      ))}

      {/* Legg til-knapp */}
      <button
        onClick={onLeggTil}
        style={{
          display: "flex", alignItems: "center", gap: "0.375rem",
          padding: "0.4rem 0.625rem",
          backgroundColor: "transparent",
          border: `1.5px dashed ${borderFarge}66`,
          borderRadius: "0.5rem", cursor: "pointer",
          fontSize: "0.72rem", fontWeight: 600,
          color: borderFarge, fontFamily: "Manrope, sans-serif",
          transition: "background 150ms, border-color 150ms",
        }}
        onMouseEnter={(e) => { e.currentTarget.style.backgroundColor = farge; e.currentTarget.style.borderColor = borderFarge; }}
        onMouseLeave={(e) => { e.currentTarget.style.backgroundColor = "transparent"; e.currentTarget.style.borderColor = `${borderFarge}66`; }}
      >
        <span className="material-symbols-outlined" style={{ fontSize: "14px" }}>add</span>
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
  type Kolonne = keyof Omit<BowTieState, "topphendelse">;
  function leggTilNode(kol: Kolonne) {
    setState((prev) => ({ ...prev, [kol]: [...prev[kol], lagNode()] }));
  }
  function oppdaterNode(kol: Kolonne, id: string, tekst: string) {
    setState((prev) => ({
      ...prev,
      [kol]: prev[kol].map((n) => (n.id === id ? { ...n, tekst } : n)),
    }));
  }
  function fjernNode(kol: Kolonne, id: string) {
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
      const safe = (s: string) => s.replace(/[^a-zA-Z0-9æøåÆØÅ]/g, "_").slice(0, 30);
      const nodeRows: (string | number)[][] = [
        ...state.trusler.map((n) => [n.tekst, "Trussel", "Venstre side"]),
        ...state.forebyggende.map((n) => [n.tekst, "Barriere", "Forebyggende"]),
        [state.topphendelse, "Topphendelse", "Sentral"],
        ...state.reaktive.map((n) => [n.tekst, "Barriere", "Reaktiv"]),
        ...state.konsekvenser.map((n) => [n.tekst, "Konsekvens", "Høyre side"]),
      ];
      await generateByggNexusPDF({
        title: "Bow Tie-analyse",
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
    if (!containerRef.current) return;
    const cRect = containerRef.current.getBoundingClientRect();
    const newArrows: ArrowDef[] = [];

    const toppEl = containerRef.current.querySelector("[data-rolle='topphendelse']");
    if (!toppEl) return;
    const toppRect = toppEl.getBoundingClientRect();
    const toppCX = toppRect.left - cRect.left + toppRect.width / 2;
    const toppCY = toppRect.top - cRect.top + toppRect.height / 2;

    /* Trusler → Topphendelse (venstre side) */
    const truslerEls = containerRef.current.querySelectorAll("[data-rolle='trussel']");
    truslerEls.forEach((el) => {
      const r = el.getBoundingClientRect();
      const x1 = r.right - cRect.left;
      const y1 = r.top - cRect.top + r.height / 2;
      const x2 = toppCX - toppRect.width / 2;
      const y2 = toppCY;
      newArrows.push({ id: `t-${Math.random()}`, x1, y1, x2, y2, color: "#dc2626" });
    });

    /* Topphendelse → Konsekvenser (høyre side) */
    const konsEls = containerRef.current.querySelectorAll("[data-rolle='konsekvens']");
    konsEls.forEach((el) => {
      const r = el.getBoundingClientRect();
      const x1 = toppCX + toppRect.width / 2;
      const y1 = toppCY;
      const x2 = r.left - cRect.left;
      const y2 = r.top - cRect.top + r.height / 2;
      newArrows.push({ id: `k-${Math.random()}`, x1, y1, x2, y2, color: "#d97706" });
    });

    setArrows(newArrows);
  }, []);

  /* Beregn piler etter render */
  useLayoutEffect(() => {
    beregnPiler();
  }, [state, beregnPiler]);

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

  /* Kubisk bezier-path */
  function pilPath(x1: number, y1: number, x2: number, y2: number) {
    const cx = (x1 + x2) / 2;
    return `M${x1},${y1} C${cx},${y1} ${cx},${y2} ${x2},${y2}`;
  }

  /* Midtpunkt for pilspiss */
  function arrowhead(x2: number, y2: number, x1: number, y1: number) {
    /* Retningsvektor ved endepunkt (langs bezier, approx fra cx til x2) */
    const cx = (x1 + x2) / 2;
    const dx = x2 - cx;
    const dy = y2 - y2; // 0 - flat ankomst
    const len = Math.sqrt(dx * dx + dy * dy) || 1;
    const ux = dx / len;
    const uy = dy / len;
    const sz = 7;
    return `${x2},${y2} ${x2 - ux * sz - uy * sz * 0.5},${y2 - uy * sz + ux * sz * 0.5} ${x2 - ux * sz + uy * sz * 0.5},${y2 - uy * sz - ux * sz * 0.5}`;
  }

  return (
    <div style={{ maxWidth: "100rem", margin: "0 auto", padding: "2.5rem 2rem 4rem" }}>

      {/* ── Toast ── */}
      {toastMelding && (
        <div style={{
          position: "fixed", bottom: "1.5rem", left: "50%", transform: "translateX(-50%)",
          zIndex: 9999, display: "flex", alignItems: "center", gap: "0.625rem",
          backgroundColor: TEAL, color: "white",
          padding: "0.75rem 1.25rem", borderRadius: "0.875rem",
          fontSize: "0.875rem", fontWeight: 600, fontFamily: "Manrope, sans-serif",
          boxShadow: "0 8px 24px rgba(0,81,71,0.35)",
          animation: "toast-in 300ms ease",
          whiteSpace: "nowrap", maxWidth: "90vw",
        }}>
          <span className="material-symbols-outlined" style={{ fontSize: "18px" }}>check_circle</span>
          {toastMelding}
          <style>{`@keyframes toast-in { from { opacity:0; transform:translateX(-50%) translateY(8px); } to { opacity:1; transform:translateX(-50%) translateY(0); } }`}</style>
        </div>
      )}

      {/* ── Hero ── */}
      <div style={{
        borderRadius: "1.5rem",
        background: "linear-gradient(135deg, #004038 0%, #006b5e 100%)",
        padding: "2.5rem 2.5rem 2.25rem",
        marginBottom: "2rem",
        position: "relative", overflow: "hidden",
      }}>
        <div style={{
          position: "absolute", inset: 0, borderRadius: "1.5rem", pointerEvents: "none",
          backgroundImage: "linear-gradient(rgba(255,255,255,0.03) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.03) 1px, transparent 1px)",
          backgroundSize: "48px 48px",
        }} />
        <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", flexWrap: "wrap", gap: "1rem", position: "relative" }}>
          <div>
            <h1 style={{ fontSize: "clamp(1.375rem, 3vw, 1.875rem)", fontWeight: 800, color: "white", letterSpacing: "-0.025em", marginBottom: "0.5rem" }}>
              Bow Tie-analyse
            </h1>
            <p style={{ fontSize: "0.9rem", color: "rgba(255,255,255,0.85)", maxWidth: "56rem", lineHeight: 1.75 }}>
              <strong style={{ color: "white" }}>Sløyfemodellen (Bow Tie)</strong> brukes for dybdeanalyse av én spesifikk topphendelse.
              Den kobler <span style={{ color: "#86efac" }}>trusler</span> (venstre) og <span style={{ color: "#fca5a5" }}>konsekvenser</span> (høyre) gjennom en felles topphendelse i midten,
              med <strong style={{ color: "white" }}>forebyggende barrierer</strong> (stopper årsaker) og <strong style={{ color: "white" }}>reaktive barrierer</strong> (demper konsekvenser).
              Metoden er sentral i iht. <strong style={{ color: "white" }}>NS 5814:2021</strong> og brukes i ALARP-dokumentasjon.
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
            <button
              onClick={eksporterPDF}
              disabled={pdfLaster}
              style={{
                display: "inline-flex", alignItems: "center", gap: "0.375rem",
                padding: "0.625rem 1.25rem",
                backgroundColor: "white", color: TEAL,
                borderRadius: "0.75rem", border: "none", cursor: pdfLaster ? "wait" : "pointer",
                fontSize: "0.875rem", fontWeight: 700, fontFamily: "Manrope, sans-serif",
                opacity: pdfLaster ? 0.7 : 1,
              }}
            >
              <span className="material-symbols-outlined" style={{ fontSize: "18px" }}>
                {pdfLaster ? "hourglass_empty" : "picture_as_pdf"}
              </span>
              {pdfLaster ? "Genererer PDF…" : "Eksporter PDF"}
            </button>
            <button
              onClick={nullstill}
              style={{
                display: "inline-flex", alignItems: "center", gap: "0.375rem",
                padding: "0.625rem 1rem",
                backgroundColor: "transparent", color: "rgba(255,255,255,0.65)",
                borderRadius: "0.75rem", border: "1.5px solid rgba(255,255,255,0.2)", cursor: "pointer",
                fontSize: "0.8125rem", fontWeight: 500, fontFamily: "Manrope, sans-serif",
              }}
            >
              <span className="material-symbols-outlined" style={{ fontSize: "16px" }}>restart_alt</span>
              Nullstill
            </button>
          </div>
        </div>
      </div>

      {/* ── Prosjektinfo ── */}
      <div style={{
        backgroundColor: "white", borderRadius: "1rem",
        border: "1.5px solid rgba(0,81,71,0.12)", padding: "1.125rem 1.5rem",
        marginBottom: "1rem",
        display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: "1rem",
      }}>
        <div>
          <label style={{ display: "block", fontSize: "0.72rem", fontWeight: 700, color: "#64748b", letterSpacing: "0.06em", textTransform: "uppercase", marginBottom: "0.375rem" }}>
            Prosjektnavn <span style={{ color: TEAL, fontWeight: 500, textTransform: "none", letterSpacing: 0 }}>— synkronisert</span>
          </label>
          <input value={prosjektNavn} onChange={(e) => setNavn(e.target.value)}
            placeholder="F.eks. Nybygg Storgata 14" className="input-field" style={{ fontSize: "0.875rem" }} />
        </div>
        <div>
          <label style={{ display: "block", fontSize: "0.72rem", fontWeight: 700, color: "#64748b", letterSpacing: "0.06em", textTransform: "uppercase", marginBottom: "0.375rem" }}>
            Analysedato <span style={{ color: TEAL, fontWeight: 500, textTransform: "none", letterSpacing: 0 }}>— synkronisert</span>
          </label>
          <input type="date" value={prosjektDato} onChange={(e) => setDato(e.target.value)}
            className="input-field" style={{ fontSize: "0.875rem" }} />
        </div>
      </div>

      {/* ── Topphendelse-input ── */}
      <div style={{
        backgroundColor: "white", borderRadius: "1rem",
        border: "1.5px solid rgba(0,81,71,0.12)", padding: "1.125rem 1.5rem",
        marginBottom: "1.5rem", display: "flex", alignItems: "center", gap: "1rem",
      }}>
        <span className="material-symbols-outlined" style={{ fontSize: "22px", color: TEAL, flexShrink: 0 }}>crisis_alert</span>
        <div style={{ flex: 1 }}>
          <label style={{ display: "block", fontSize: "0.72rem", fontWeight: 700, color: "#64748b", letterSpacing: "0.06em", textTransform: "uppercase", marginBottom: "0.25rem" }}>
            Topphendelse
          </label>
          <input
            value={state.topphendelse}
            onChange={(e) => setState((prev) => ({ ...prev, topphendelse: e.target.value }))}
            placeholder="Beskriv den sentrale hendelsen…"
            className="input-field"
            style={{ fontSize: "1rem", fontWeight: 700, color: "#1e293b" }}
          />
        </div>
      </div>

      {/* ── Diagram ── */}
      <div
        ref={diagramRef}
        style={{
          backgroundColor: "white", borderRadius: "1.25rem",
          border: "1.5px solid rgba(0,81,71,0.12)",
          padding: "2rem 1.5rem", marginBottom: "1.5rem",
          boxShadow: "0 2px 12px rgba(0,0,0,0.05)",
        }}
      >
        {/* Legend */}
        <div style={{ display: "flex", gap: "1.5rem", marginBottom: "1.5rem", flexWrap: "wrap" }}>
          {[
            { farge: "#dc2626", label: "Trusler / Årsaker (piler mot topphendelse)" },
            { farge: TEAL, label: "Forebyggende barrierer" },
            { farge: "#7c3aed", label: "Reaktive barrierer" },
            { farge: "#d97706", label: "Konsekvenser (piler fra topphendelse)" },
          ].map((l) => (
            <div key={l.label} style={{ display: "flex", alignItems: "center", gap: "0.375rem" }}>
              <div style={{ width: "10px", height: "10px", borderRadius: "50%", backgroundColor: l.farge }} />
              <span style={{ fontSize: "0.7rem", color: "#64748b" }}>{l.label}</span>
            </div>
          ))}
        </div>

        {/* 5-kolonne layout med SVG-overlay — overflow-x for mobil */}
        <div style={{ overflowX: "auto", overflowY: "hidden", WebkitOverflowScrolling: "touch" as unknown as undefined }}>
        <div ref={containerRef} style={{ position: "relative", minWidth: "640px" }}>

          {/* SVG pil-lag */}
          <svg
            style={{ position: "absolute", inset: 0, width: "100%", height: "100%", pointerEvents: "none", overflow: "visible" }}
            aria-hidden="true"
          >
            <defs>
              <marker id="arrow-red" markerWidth="8" markerHeight="8" refX="6" refY="3" orient="auto">
                <polygon points="0,0 8,3 0,6" fill="#dc2626" />
              </marker>
              <marker id="arrow-orange" markerWidth="8" markerHeight="8" refX="6" refY="3" orient="auto">
                <polygon points="0,0 8,3 0,6" fill="#d97706" />
              </marker>
            </defs>
            {arrows.map((a) => (
              <path
                key={a.id}
                d={pilPath(a.x1, a.y1, a.x2, a.y2)}
                fill="none"
                stroke={a.color}
                strokeWidth="1.75"
                strokeDasharray={a.color === "#dc2626" ? "none" : "none"}
                markerEnd={`url(#arrow-${a.color === "#dc2626" ? "red" : "orange"})`}
                opacity={0.75}
              />
            ))}
          </svg>

          {/* Kolonne-rad */}
          <div style={{
            display: "grid",
            gridTemplateColumns: "1fr 180px auto 180px 1fr",
            gap: "1rem",
            alignItems: "center",
          }}>

            {/* Kol 1: Trusler */}
            <div style={{ display: "flex", flexDirection: "column", gap: "0.5rem" }}>
              <div style={{ display: "flex", alignItems: "center", gap: "0.375rem", marginBottom: "0.375rem" }}>
                <span className="material-symbols-outlined" style={{ fontSize: "15px", color: "#dc2626" }}>warning</span>
                <span style={{ fontSize: "0.7rem", fontWeight: 700, color: "#64748b", letterSpacing: "0.06em", textTransform: "uppercase" }}>Trusler</span>
              </div>
              {state.trusler.map((node) => (
                <div key={node.id} data-rolle="trussel" data-nodeid={node.id}>
                  <NodeBoks
                    node={node}
                    onOppdater={(tekst) => oppdaterNode("trusler", node.id, tekst)}
                    onFjern={() => fjernNode("trusler", node.id)}
                    farge="#fee2e2"
                    borderFarge="#dc2626"
                    editingId={editingId}
                    setEditingId={setEditingId}
                  />
                </div>
              ))}
              <button
                onClick={() => leggTilNode("trusler")}
                style={{
                  display: "flex", alignItems: "center", gap: "0.375rem",
                  padding: "0.4rem 0.625rem",
                  backgroundColor: "transparent", border: "1.5px dashed #dc262655",
                  borderRadius: "0.5rem", cursor: "pointer",
                  fontSize: "0.72rem", fontWeight: 600,
                  color: "#dc2626", fontFamily: "Manrope, sans-serif",
                  transition: "background 150ms",
                }}
                onMouseEnter={(e) => (e.currentTarget.style.backgroundColor = "#fee2e2")}
                onMouseLeave={(e) => (e.currentTarget.style.backgroundColor = "transparent")}
              >
                <span className="material-symbols-outlined" style={{ fontSize: "14px" }}>add</span>
                Legg til
              </button>
            </div>

            {/* Kol 2: Forebyggende barrierer */}
            <Kolonne
              tittel="Foreby. barrierer"
              farge="rgba(0,81,71,0.07)"
              borderFarge={TEAL}
              ikon="shield_check"
              noder={state.forebyggende}
              onLeggTil={() => leggTilNode("forebyggende")}
              onOppdater={(id, tekst) => oppdaterNode("forebyggende", id, tekst)}
              onFjern={(id) => fjernNode("forebyggende", id)}
              editingId={editingId}
              setEditingId={setEditingId}
            />

            {/* Kol 3: Topphendelse (senter) */}
            <div
              data-rolle="topphendelse"
              style={{
                backgroundColor: TEAL, color: "white",
                borderRadius: "1rem", padding: "1.25rem 1.5rem",
                textAlign: "center", minWidth: "140px", maxWidth: "180px",
                boxShadow: "0 4px 20px rgba(0,81,71,0.35)",
                flexShrink: 0,
              }}
            >
              <span className="material-symbols-outlined" style={{ fontSize: "24px", display: "block", marginBottom: "0.5rem" }}>crisis_alert</span>
              <div style={{ fontSize: "0.625rem", fontWeight: 700, letterSpacing: "0.1em", textTransform: "uppercase", opacity: 0.8, marginBottom: "0.375rem" }}>
                Topphendelse
              </div>
              <div style={{ fontSize: "0.9rem", fontWeight: 700, lineHeight: 1.3 }}>
                {state.topphendelse || "—"}
              </div>
            </div>

            {/* Kol 4: Reaktive barrierer */}
            <Kolonne
              tittel="Reaktive barrierer"
              farge="rgba(124,58,237,0.07)"
              borderFarge="#7c3aed"
              ikon="emergency"
              noder={state.reaktive}
              onLeggTil={() => leggTilNode("reaktive")}
              onOppdater={(id, tekst) => oppdaterNode("reaktive", id, tekst)}
              onFjern={(id) => fjernNode("reaktive", id)}
              editingId={editingId}
              setEditingId={setEditingId}
            />

            {/* Kol 5: Konsekvenser */}
            <div style={{ display: "flex", flexDirection: "column", gap: "0.5rem" }}>
              <div style={{ display: "flex", alignItems: "center", gap: "0.375rem", marginBottom: "0.375rem" }}>
                <span className="material-symbols-outlined" style={{ fontSize: "15px", color: "#d97706" }}>output</span>
                <span style={{ fontSize: "0.7rem", fontWeight: 700, color: "#64748b", letterSpacing: "0.06em", textTransform: "uppercase" }}>Konsekvenser</span>
              </div>
              {state.konsekvenser.map((node) => (
                <div key={node.id} data-rolle="konsekvens" data-nodeid={node.id}>
                  <NodeBoks
                    node={node}
                    onOppdater={(tekst) => oppdaterNode("konsekvenser", node.id, tekst)}
                    onFjern={() => fjernNode("konsekvenser", node.id)}
                    farge="#fef3c7"
                    borderFarge="#d97706"
                    editingId={editingId}
                    setEditingId={setEditingId}
                  />
                </div>
              ))}
              <button
                onClick={() => leggTilNode("konsekvenser")}
                style={{
                  display: "flex", alignItems: "center", gap: "0.375rem",
                  padding: "0.4rem 0.625rem",
                  backgroundColor: "transparent", border: "1.5px dashed #d9770655",
                  borderRadius: "0.5rem", cursor: "pointer",
                  fontSize: "0.72rem", fontWeight: 600,
                  color: "#d97706", fontFamily: "Manrope, sans-serif",
                  transition: "background 150ms",
                }}
                onMouseEnter={(e) => (e.currentTarget.style.backgroundColor = "#fef3c7")}
                onMouseLeave={(e) => (e.currentTarget.style.backgroundColor = "transparent")}
              >
                <span className="material-symbols-outlined" style={{ fontSize: "14px" }}>add</span>
                Legg til
              </button>
            </div>

          </div>
        </div>
        </div>{/* /overflow-x wrapper */}

        {/* Flytlinje-legend */}
        <div style={{ marginTop: "1.5rem", paddingTop: "1rem", borderTop: "1px solid rgba(0,81,71,0.08)", display: "flex", gap: "2rem", flexWrap: "wrap" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
            <svg width="40" height="10"><line x1="0" y1="5" x2="35" y2="5" stroke="#dc2626" strokeWidth="1.75" markerEnd="url(#arrow-red)" /><defs><marker id="arrow-red-leg" markerWidth="8" markerHeight="8" refX="6" refY="3" orient="auto"><polygon points="0,0 8,3 0,6" fill="#dc2626" /></marker></defs></svg>
            <span style={{ fontSize: "0.72rem", color: "#64748b" }}>Trusselpil (årsak → hendelse)</span>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
            <svg width="40" height="10"><line x1="0" y1="5" x2="35" y2="5" stroke="#d97706" strokeWidth="1.75" markerEnd="url(#arrow-orange-leg)" /><defs><marker id="arrow-orange-leg" markerWidth="8" markerHeight="8" refX="6" refY="3" orient="auto"><polygon points="0,0 8,3 0,6" fill="#d97706" /></marker></defs></svg>
            <span style={{ fontSize: "0.72rem", color: "#64748b" }}>Konsekvenspil (hendelse → utfall)</span>
          </div>
          <span style={{ fontSize: "0.72rem", color: "#94a3b8" }}>Klikk en boks for å redigere teksten</span>
        </div>
      </div>

      {/* ── Pedagogisk info ── */}
      <div style={{
        display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
        gap: "1rem", marginBottom: "2rem",
      }}>
        {[
          { tittel: "Venstre side — Trusler", tekst: "Identifiser alle årsaker som kan utløse topphendelsen. Forebyggende barrierer skal stoppe at trusselen fører til hendelsen.", farge: "#fee2e2", acc: "#dc2626", ikon: "warning" },
          { tittel: "Senter — Topphendelse", tekst: "Den uønskede hendelsen som analyseres. Valg av topphendelse er avgjørende for analysekvaliteten (NS 5814 §6).", farge: "rgba(0,81,71,0.08)", acc: TEAL, ikon: "crisis_alert" },
          { tittel: "Høyre side — Konsekvenser", tekst: "Mulige utfall etter at topphendelsen har inntruffet. Reaktive barrierer skal begrense skaden.", farge: "#fef3c7", acc: "#d97706", ikon: "output" },
        ].map((k) => (
          <div key={k.tittel} style={{ backgroundColor: k.farge, borderRadius: "1rem", padding: "1.125rem 1.25rem", border: `1.5px solid ${k.acc}33` }}>
            <div style={{ display: "flex", alignItems: "center", gap: "0.5rem", marginBottom: "0.5rem" }}>
              <span className="material-symbols-outlined" style={{ fontSize: "18px", color: k.acc }}>{k.ikon}</span>
              <span style={{ fontSize: "0.8rem", fontWeight: 700, color: "#1e293b" }}>{k.tittel}</span>
            </div>
            <p style={{ fontSize: "0.78rem", color: "#475569", lineHeight: 1.6 }}>{k.tekst}</p>
          </div>
        ))}
      </div>

      {/* ── Fotnote ── */}
      <div style={{
        padding: "0.875rem 1.125rem",
        backgroundColor: "rgba(0,81,71,0.04)", borderRadius: "0.875rem",
        border: "1px solid rgba(0,81,71,0.1)", fontSize: "0.72rem", color: "#64748b", lineHeight: 1.7,
      }}>
        Bow Tie-analysen er et supplement til ROS-analysen og brukes for dybdeanalyse av enkeltscenarier.
        Barrierevalg og dokumentasjon skal gjennomgås av kvalifisert HMS-ansvarlig iht. NS 5814:2021 og AML §3-1.
      </div>
    </div>
  );
}
