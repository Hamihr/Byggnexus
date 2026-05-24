"use client";
import { useState, useMemo, useEffect, useCallback } from "react";
import { onAuthStateChanged, type User } from "firebase/auth";
import { auth } from "@/lib/firebase";
import { useFirestoreDraft, type DraftStatus } from "@/hooks/useFirestoreDraft";
import { BlockMath } from "react-katex";
import EngineeringLayout, {
  GuideSection,
  GuideFormula,
  GuideExampleButton,
} from "@/components/layout/EngineeringLayout";
import { generateStandardPDF } from "@/lib/pdfUtils";

// ── Typer ─────────────────────────────────────────────────────────────────────

interface Aktivitet {
  id: string;
  navn: string;
  varighet: number;
  forutsetninger: string[];
}

interface BeregnetAktivitet extends Aktivitet {
  ES: number;
  EF: number;
  LS: number;
  LF: number;
  TF: number;
  erKritisk: boolean;
}

// ── Demo-prosjekt: Nybygg ─────────────────────────────────────────────────────

const DEMO_AKTIVITETER: Aktivitet[] = [
  { id: "A", navn: "Grunnarbeid",    varighet: 5,  forutsetninger: [] },
  { id: "B", navn: "Betong/mur",     varighet: 8,  forutsetninger: ["A"] },
  { id: "C", navn: "Stålmontasje",   varighet: 4,  forutsetninger: ["A"] },
  { id: "D", navn: "Isolasjon",      varighet: 3,  forutsetninger: ["B"] },
  { id: "E", navn: "Taktekking",     varighet: 6,  forutsetninger: ["C"] },
  { id: "F", navn: "Fasadearbeid",   varighet: 5,  forutsetninger: ["D", "E"] },
  { id: "G", navn: "Innredning",     varighet: 4,  forutsetninger: ["F"] },
];

// ── CPM-algoritme ─────────────────────────────────────────────────────────────

function beregnCPM(aktiviteter: Aktivitet[]): BeregnetAktivitet[] {
  if (aktiviteter.length === 0) return [];

  const map = new Map(aktiviteter.map((a) => [a.id, a]));
  const inDegree: Record<string, number> = {};
  const etterfolgere: Record<string, string[]> = {};
  for (const a of aktiviteter) { inDegree[a.id] = 0; etterfolgere[a.id] = []; }
  for (const a of aktiviteter) {
    for (const p of a.forutsetninger) {
      if (etterfolgere[p]) etterfolgere[p].push(a.id);
      inDegree[a.id]++;
    }
  }
  const kø = aktiviteter.filter((a) => inDegree[a.id] === 0).map((a) => a.id);
  const sortering: string[] = [];
  while (kø.length > 0) {
    const curr = kø.shift()!;
    sortering.push(curr);
    for (const neste of etterfolgere[curr]) {
      inDegree[neste]--;
      if (inDegree[neste] === 0) kø.push(neste);
    }
  }
  const gyldig = sortering.filter((id) => map.has(id));
  const ES: Record<string, number> = {};
  const EF: Record<string, number> = {};
  for (const id of gyldig) {
    const a = map.get(id)!;
    const foreldre = a.forutsetninger.filter((p) => EF[p] !== undefined);
    ES[id] = foreldre.length === 0 ? 0 : Math.max(...foreldre.map((p) => EF[p]));
    EF[id] = ES[id] + a.varighet;
  }
  const maxEF = Math.max(0, ...Object.values(EF));
  const LF: Record<string, number> = {};
  const LS: Record<string, number> = {};
  for (const id of [...gyldig].reverse()) {
    const succs = etterfolgere[id].filter((s) => LS[s] !== undefined);
    LF[id] = succs.length === 0 ? maxEF : Math.min(...succs.map((s) => LS[s]));
    LS[id] = LF[id] - map.get(id)!.varighet;
  }
  return gyldig.map((id) => {
    const a = map.get(id)!;
    const tf = (LF[id] ?? 0) - (EF[id] ?? 0);
    return { ...a, ES: ES[id] ?? 0, EF: EF[id] ?? 0, LS: LS[id] ?? 0, LF: LF[id] ?? 0, TF: tf, erKritisk: tf === 0 };
  });
}

// ── SVG Gantt-diagram ─────────────────────────────────────────────────────────

const GANTT_ROW_H = 36;
const GANTT_LABEL_W = 130;
const GANTT_ARROW_OFFSET = 6; // px arrow bend offset

function SvgGantt({ beregnet }: { beregnet: BeregnetAktivitet[] }) {
  if (beregnet.length === 0) return null;

  const maxDag = Math.max(0, ...beregnet.map((a) => a.LF));
  if (maxDag === 0) return null;

  const dayW = Math.max(14, Math.min(28, 600 / maxDag));
  const svgW = GANTT_LABEL_W + maxDag * dayW + 20;
  const svgH = beregnet.length * GANTT_ROW_H + 28;

  // Index map for Y positions
  const rowY = (id: string) => {
    const idx = beregnet.findIndex((a) => a.id === id);
    return idx * GANTT_ROW_H + 28 + GANTT_ROW_H / 2;
  };

  const barY   = (a: BeregnetAktivitet) => rowY(a.id) - 11;
  const barX   = (es: number) => GANTT_LABEL_W + es * dayW;
  const barW   = (dur: number) => Math.max(2, dur * dayW);

  // Grid lines (per 5 days)
  const gridLines: React.ReactElement[] = [];
  for (let d = 0; d <= maxDag; d++) {
    if (d % 5 !== 0) continue;
    const x = GANTT_LABEL_W + d * dayW;
    gridLines.push(
      <line key={`g-${d}`} x1={x} y1={24} x2={x} y2={svgH}
        stroke="#f1f5f9" strokeWidth={d === 0 ? 1.5 : 1} />
    );
    gridLines.push(
      <text key={`t-${d}`} x={x} y={14} textAnchor="middle"
        style={{ fontSize: "8px", fill: "#94a3b8", fontFamily: "Manrope, sans-serif" }}>
        {d}
      </text>
    );
  }

  // Float bars
  const floatBars = beregnet
    .filter((a) => a.TF > 0)
    .map((a) => (
      <rect key={`float-${a.id}`}
        x={barX(a.ES)} y={barY(a) + 3}
        width={GANTT_LABEL_W + a.LF * dayW - barX(a.ES)}
        height={16} rx={3}
        fill="rgba(0,81,71,0.07)" />
    ));

  // Activity bars
  const bars = beregnet.map((a) => (
    <g key={`bar-${a.id}`}>
      <rect
        x={barX(a.ES)} y={barY(a)}
        width={barW(a.varighet)} height={22} rx={4}
        fill={a.erKritisk ? "#b71c1c" : "#005147"}
        opacity={a.erKritisk ? 1 : 0.75}
      />
      {barW(a.varighet) > 28 && (
        <text x={barX(a.ES) + barW(a.varighet) / 2} y={barY(a) + 14}
          textAnchor="middle"
          style={{ fontSize: "8px", fontWeight: 700, fill: "#fff", fontFamily: "Manrope, sans-serif", pointerEvents: "none" }}>
          {a.varighet}d
        </text>
      )}
    </g>
  ));

  // Activity labels
  const labels = beregnet.map((a) => (
    <text key={`lbl-${a.id}`} x={GANTT_LABEL_W - 6} y={rowY(a.id) + 4}
      textAnchor="end"
      style={{
        fontSize: "9px", fontWeight: a.erKritisk ? 800 : 600,
        fill: a.erKritisk ? "#b71c1c" : "#334155",
        fontFamily: "Manrope, sans-serif",
      }}>
      {a.id}: {a.navn.length > 13 ? a.navn.slice(0, 12) + "…" : a.navn}
    </text>
  ));

  // Dependency arrows: Finish-To-Start
  const arrows: React.ReactElement[] = [];
  for (const a of beregnet) {
    for (const predId of a.forutsetninger) {
      const pred = beregnet.find((x) => x.id === predId);
      if (!pred) continue;
      const x1 = barX(pred.EF);
      const y1 = rowY(predId);
      const x2 = barX(a.ES);
      const y2 = rowY(a.id);
      const midX = x1 + GANTT_ARROW_OFFSET;
      const arrowColor = pred.erKritisk && a.erKritisk ? "#b71c1c" : "#94a3b8";

      if (Math.abs(y1 - y2) < 4) {
        // Same row - straight line
        arrows.push(
          <path key={`arr-${predId}-${a.id}`}
            d={`M${x1},${y1} L${x2},${y2}`}
            fill="none" stroke={arrowColor} strokeWidth={1.5}
            markerEnd="url(#arrowhead)" />
        );
      } else {
        // Orthogonal routing
        arrows.push(
          <path key={`arr-${predId}-${a.id}`}
            d={`M${x1},${y1} L${midX},${y1} L${midX},${y2} L${x2},${y2}`}
            fill="none" stroke={arrowColor} strokeWidth={1.2}
            markerEnd="url(#arrowhead)" />
        );
      }
    }
  }

  return (
    <div style={{ overflowX: "auto", marginTop: "0.5rem" }}>
      <svg width={svgW} height={svgH} style={{ display: "block", minWidth: "400px" }}>
        <defs>
          <marker id="arrowhead" markerWidth="6" markerHeight="4" refX="3" refY="2" orient="auto">
            <polygon points="0 0, 6 2, 0 4" fill="#94a3b8" />
          </marker>
        </defs>

        {/* Background */}
        {beregnet.map((a, i) => (
          <rect key={`row-bg-${a.id}`}
            x={0} y={24 + i * GANTT_ROW_H}
            width={svgW} height={GANTT_ROW_H}
            fill={i % 2 === 0 ? "#fafafa" : "#ffffff"} />
        ))}

        {gridLines}
        {floatBars}
        {arrows}
        {bars}
        {labels}

        {/* Separator line */}
        <line x1={GANTT_LABEL_W} y1={24} x2={GANTT_LABEL_W} y2={svgH} stroke="#e2e8f0" strokeWidth={1.5} />
        <line x1={0} y1={24} x2={svgW} y2={24} stroke="#e2e8f0" strokeWidth={1} />
      </svg>

      <div style={{ display: "flex", gap: "1.25rem", marginTop: "0.5rem", flexWrap: "wrap" }}>
        {[
          { color: "#b71c1c", label: "Kritisk sti" },
          { color: "rgba(0,81,71,0.75)", label: "Ikke-kritisk" },
          { color: "rgba(0,81,71,0.07)", label: "Float-rom", border: "1px solid #e2e8f0" },
        ].map(({ color, label, border }) => (
          <div key={label} style={{ display: "flex", alignItems: "center", gap: "0.375rem" }}>
            <div style={{ width: "14px", height: "14px", borderRadius: "3px", backgroundColor: color, border }} />
            <span style={{ fontSize: "0.75rem", color: "#64748b" }}>{label}</span>
          </div>
        ))}
        <span style={{ fontSize: "0.75rem", color: "#94a3b8" }}>Avhengighetspiler: Finish-To-Start</span>
      </div>
    </div>
  );
}

// ── Shared styles ─────────────────────────────────────────────────────────────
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
  input: {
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
};

// ── Hoveddkomponent ───────────────────────────────────────────────────────────

export default function CPMKalkulator() {
  const [aktiviteter, setAktiviteter] = useState<Aktivitet[]>(DEMO_AKTIVITETER);
  const [prosjektNavn, setProsjektNavn] = useState("");
  const [user, setUser] = useState<User | null>(null);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, setUser);
    return () => unsub();
  }, []);

  const draftData = useMemo(() => ({ prosjektNavn, aktiviteter }), [prosjektNavn, aktiviteter]);

  const handleDraftLoad = useCallback((draft: Partial<typeof draftData>) => {
    if (draft.prosjektNavn !== undefined) setProsjektNavn(draft.prosjektNavn);
    if (Array.isArray(draft.aktiviteter) && draft.aktiviteter.length > 0) setAktiviteter(draft.aktiviteter);
  }, []);

  const draftStatus: DraftStatus = useFirestoreDraft("cpm", user?.uid ?? null, draftData, handleDraftLoad);
  const [nyNavn, setNyNavn] = useState("");
  const [nyVarighet, setNyVarighet] = useState("");
  const [nyForutsetninger, setNyForutsetninger] = useState("");
  const [valgtId, setValgtId] = useState<string | null>("A");
  const [wbsImportMsg, setWbsImportMsg] = useState("");
  const [showCalc, setShowCalc] = useState(false);
  const [hydrated, setHydrated] = useState(false);

  // ── sessionStorage ─────────────────────────────────────────────────────────────
  useEffect(() => {
    try {
      const raw = sessionStorage.getItem("cpm-data");
      if (raw) {
        const d = JSON.parse(raw);
        if (d.prosjektNavn) setProsjektNavn(d.prosjektNavn);
        if (Array.isArray(d.aktiviteter) && d.aktiviteter.length > 0) setAktiviteter(d.aktiviteter);
      }
    } catch { /* ignore */ }
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try {
      sessionStorage.setItem("cpm-data", JSON.stringify({ prosjektNavn, aktiviteter }));
    } catch { /* ignore */ }
  }, [prosjektNavn, aktiviteter, hydrated]);

  // ── WBS-import ────────────────────────────────────────────────────────────────
  function importFraWBS() {
    try {
      const raw = sessionStorage.getItem("cpm-import-wbs");
      if (!raw) { setWbsImportMsg("Ingen WBS-data funnet. Eksporter fra WBS-siden først."); return; }
      const parsed: Aktivitet[] = JSON.parse(raw);
      if (!Array.isArray(parsed) || parsed.length === 0) { setWbsImportMsg("WBS-data er tom."); return; }
      setAktiviteter(parsed);
      setWbsImportMsg(`✓ Importerte ${parsed.length} aktiviteter fra WBS`);
      setTimeout(() => setWbsImportMsg(""), 4000);
    } catch {
      setWbsImportMsg("Klarte ikke å lese WBS-data.");
    }
  }

  // ── CPM ───────────────────────────────────────────────────────────────────────
  const beregnet = useMemo(() => beregnCPM(aktiviteter), [aktiviteter]);
  const kritiskSti = beregnet.filter((a) => a.erKritisk).map((a) => a.id).join(" → ");
  const prosjektLengde = beregnet.length > 0 ? Math.max(...beregnet.map((a) => a.EF)) : 0;

  function leggTilAktivitet() {
    const navn = nyNavn.trim();
    if (!navn) return;
    const varighet = Math.max(1, parseInt(nyVarighet) || 1);
    const forutsetninger = nyForutsetninger
      .split(",")
      .map((s) => s.trim().toUpperCase())
      .filter((s) => s && aktiviteter.some((a) => a.id === s));
    const id = navn.substring(0, 1).toUpperCase() + (aktiviteter.length + 1);
    setAktiviteter((prev) => [...prev, { id, navn, varighet, forutsetninger }]);
    setNyNavn(""); setNyVarighet(""); setNyForutsetninger("");
  }

  function fjernAktivitet(id: string) {
    setAktiviteter((prev) =>
      prev.filter((a) => a.id !== id)
          .map((a) => ({ ...a, forutsetninger: a.forutsetninger.filter((p) => p !== id) }))
    );
  }

  // ── PDF ───────────────────────────────────────────────────────────────────────
  function eksporterPDF() {
    generateStandardPDF({
      title: "CPM-Analyse",
      standard: "NS-EN ISO 21500",
      prosjekt: prosjektNavn || "Nybygg",
      keyResults: [
        { label: "Prosjektlengde", value: `${prosjektLengde} dager` },
        { label: "Kritiske aktiviteter", value: String(beregnet.filter((a) => a.erKritisk).length) },
        { label: "Kritisk sti", value: kritiskSti || "—" },
        { label: "Totalt aktiviteter", value: String(aktiviteter.length) },
      ],
      tables: [
        {
          title: "CPM Beregningsresultater",
          columns: ["ID", "Aktivitet", "Var. (d)", "ES", "EF", "LS", "LF", "TF", "Kritisk"],
          rows: beregnet.map((a) => [
            a.id, a.navn, a.varighet, a.ES, a.EF, a.LS, a.LF, a.TF, a.erKritisk ? "Ja ★" : "Nei",
          ]),
          columnStyles: {
            0: { fontStyle: "bold" },
            8: { textColor: [183, 28, 28] },
          },
        },
      ],
    });
  }

  // ── Guide ─────────────────────────────────────────────────────────────────────
  const guide = (
    <>
      <GuideSection title="Critical Path Method">
        <p style={{ marginBottom: "0.5rem" }}>
          CPM beregner hvilke aktiviteter som ikke har slakktid (Total Float = 0). Disse
          aktivitetene utgjør den <strong>kritiske stien</strong> — forsinkelse her forsinker
          hele prosjektet.
        </p>
      </GuideSection>
      <GuideFormula>
        <div style={{ fontSize: "0.8125rem", color: "#005147", fontFamily: "monospace" }}>
          ES = max(EF forgjengere) · EF = ES + Var.
        </div>
        <div style={{ fontSize: "0.75rem", color: "#64748b", marginTop: "0.25rem" }}>
          LF = min(LS etterfølgere) · LS = LF − Var. · TF = LF − EF
        </div>
      </GuideFormula>
      <GuideSection title="Referanse">
        NS-EN ISO 21500 · PMI PMBOK 7
      </GuideSection>
      <GuideExampleButton
        label="Last inn Nybygg-demo"
        onClick={() => { setAktiviteter(DEMO_AKTIVITETER); setProsjektNavn("Nybygg Demo"); }}
      />
    </>
  );

  return (
    <EngineeringLayout
      title="CPM-Kalkulator"
      subtitle="Critical Path Method · Kritisk sti og slakktid"
      standard="NS-EN ISO 21500"
      category="Prosjektstyring"
      categoryHref="/kalkulatorer"
      guide={guide}
    >
      {/* ── Prosjektinfo ── */}
      <div style={S.card}>
        <div style={{ display: "grid", gridTemplateColumns: "1fr auto", gap: "0.75rem", alignItems: "flex-end" }}>
          <div>
            <label style={S.label}>Prosjektnavn</label>
            <input
              type="text" value={prosjektNavn}
              onChange={(e) => setProsjektNavn(e.target.value)}
              placeholder="f.eks. Nybygg Sentrum"
              style={S.input}
            />
          </div>
          <div style={{ display: "flex", gap: "0.5rem", alignItems: "center", flexWrap: "wrap" }}>
            {user && draftStatus !== "idle" && (
              <span style={{ fontSize: "0.65rem", color: draftStatus === "saved" ? "#16a34a" : "#94a3b8", display: "flex", alignItems: "center", gap: "0.25rem" }}>
                <span className="material-symbols-outlined" style={{ fontSize: "13px" }}>
                  {draftStatus === "saved" ? "cloud_done" : "cloud_sync"}
                </span>
                {draftStatus === "saving" ? "Lagrer kladd…" : "Kladd lagret"}
              </span>
            )}
            <button
              onClick={importFraWBS}
              style={{ ...S.btn, backgroundColor: "rgba(0,81,71,0.08)", color: "#005147" }}
              title="Importer aktiviteter fra WBS-siden"
            >
              <span className="material-symbols-outlined" style={{ fontSize: "14px", verticalAlign: "middle", marginRight: "4px" }}>account_tree</span>
              Importer fra WBS
            </button>
            <button
              onClick={eksporterPDF}
              style={{ ...S.btn, backgroundColor: "#723521", color: "#fff" }}
            >
              <span className="material-symbols-outlined" style={{ fontSize: "14px", verticalAlign: "middle", marginRight: "4px" }}>picture_as_pdf</span>
              PDF
            </button>
          </div>
        </div>
        {wbsImportMsg && (
          <p style={{ fontSize: "0.8125rem", color: wbsImportMsg.startsWith("✓") ? "#16a34a" : "#dc2626", marginTop: "0.5rem" }}>
            {wbsImportMsg}
          </p>
        )}
      </div>

      {/* ── KPI-rad ── */}
      {beregnet.length > 0 && (
        <div style={{ ...S.card, display: "flex", gap: "1.5rem", flexWrap: "wrap", borderLeft: "4px solid #005147" }}>
          <div>
            <p style={{ fontSize: "2rem", fontWeight: 800, color: "#005147", margin: 0 }}>{prosjektLengde}</p>
            <p style={{ fontSize: "0.75rem", color: "#64748b" }}>Dager totalt</p>
          </div>
          <div>
            <p style={{ fontSize: "2rem", fontWeight: 800, color: "#b71c1c", margin: 0 }}>{beregnet.filter((a) => a.erKritisk).length}</p>
            <p style={{ fontSize: "0.75rem", color: "#64748b" }}>Kritiske aktiviteter</p>
          </div>
          <div style={{ flex: 1, minWidth: "180px" }}>
            <p style={{ fontSize: "0.875rem", fontWeight: 800, color: "#b71c1c", fontFamily: "monospace" }}>{kritiskSti || "—"}</p>
            <p style={{ fontSize: "0.75rem", color: "#64748b" }}>Kritisk sti</p>
          </div>
        </div>
      )}

      {/* ── Legg til aktivitet ── */}
      <div style={S.card}>
        <p style={{ ...S.label, marginBottom: "0.875rem" }}>Legg til aktivitet</p>
        <div style={{ display: "grid", gridTemplateColumns: "2fr 1fr 2fr auto", gap: "0.75rem", alignItems: "flex-end" }}>
          <div>
            <label style={S.label}>Navn</label>
            <input type="text" value={nyNavn} onChange={(e) => setNyNavn(e.target.value)}
              placeholder="Aktivitetsnavn" style={S.input}
              onKeyDown={(e) => e.key === "Enter" && leggTilAktivitet()} />
          </div>
          <div>
            <label style={S.label}>Varighet (dager)</label>
            <input type="number" value={nyVarighet} onChange={(e) => setNyVarighet(e.target.value)}
              placeholder="dager" style={S.input} min="1"
              onKeyDown={(e) => e.key === "Enter" && leggTilAktivitet()} />
          </div>
          <div>
            <label style={S.label}>Forutsetninger (ID, kommasep.)</label>
            <input type="text" value={nyForutsetninger} onChange={(e) => setNyForutsetninger(e.target.value)}
              placeholder="f.eks. A, B" style={S.input}
              onKeyDown={(e) => e.key === "Enter" && leggTilAktivitet()} />
          </div>
          <button onClick={leggTilAktivitet}
            style={{ ...S.btn, backgroundColor: "#005147", color: "#fff", height: "36px", alignSelf: "flex-end" }}>
            + Legg til
          </button>
        </div>
        <div style={{ display: "flex", justifyContent: "flex-end", marginTop: "0.5rem" }}>
          <button
            onClick={() => { setAktiviteter(DEMO_AKTIVITETER); setProsjektNavn("Nybygg Demo"); }}
            style={{ ...S.btn, backgroundColor: "transparent", color: "#64748b", fontSize: "0.75rem" }}
          >
            ↺ Last inn demo-prosjekt
          </button>
        </div>
      </div>

      {/* ── Aktivitetsliste ── */}
      <div style={S.card}>
        <p style={{ ...S.label, marginBottom: "0.875rem" }}>Aktiviteter ({aktiviteter.length})</p>
        <div style={{ display: "flex", flexDirection: "column", gap: "0.375rem" }}>
          {aktiviteter.map((a) => {
            const b = beregnet.find((x) => x.id === a.id);
            return (
              <div key={a.id} style={{
                display: "flex", alignItems: "center", gap: "0.625rem",
                padding: "0.5rem 0.75rem",
                backgroundColor: b?.erKritisk ? "rgba(183,28,28,0.04)" : "#f8fafc",
                borderRadius: "0.5rem",
                border: b?.erKritisk ? "1px solid rgba(183,28,28,0.12)" : "1px solid #f1f5f9",
              }}>
                <span style={{
                  minWidth: "2rem", height: "2rem", borderRadius: "0.375rem", flexShrink: 0,
                  backgroundColor: b?.erKritisk ? "#ffebee" : "rgba(0,81,71,0.08)",
                  display: "flex", alignItems: "center", justifyContent: "center",
                  fontSize: "0.75rem", fontWeight: 800,
                  color: b?.erKritisk ? "#b71c1c" : "#005147",
                }}>
                  {a.id}
                </span>
                <div style={{ flex: 1 }}>
                  <p style={{ fontSize: "0.8125rem", fontWeight: 600, color: "#1e293b" }}>{a.navn}</p>
                  <p style={{ fontSize: "0.7rem", color: "#64748b" }}>
                    {a.varighet} dager
                    {a.forutsetninger.length > 0 ? ` · Etter: ${a.forutsetninger.join(", ")}` : " · Startaktivitet"}
                    {b && <> · TF={b.TF}d</>}
                  </p>
                </div>
                {b?.erKritisk && (
                  <span style={{ fontSize: "0.625rem", fontWeight: 700, color: "#b71c1c", backgroundColor: "#ffebee", padding: "2px 6px", borderRadius: "9999px" }}>KRITISK</span>
                )}
                <button onClick={() => fjernAktivitet(a.id)}
                  style={{ background: "none", border: "none", cursor: "pointer", color: "#94a3b8", padding: "0.25rem" }}>
                  <span className="material-symbols-outlined" style={{ fontSize: "16px" }}>delete</span>
                </button>
              </div>
            );
          })}
        </div>
      </div>

      {/* ── Beregningsresultater ── */}
      {beregnet.length > 0 && (
        <div style={S.card}>
          <p style={{ ...S.label, marginBottom: "0.875rem" }}>Beregningsresultater</p>
          <div style={{ overflowX: "auto" }}>
            <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "0.8125rem", minWidth: "520px" }}>
              <thead>
                <tr>
                  {["ID", "Aktivitet", "Var.", "ES", "EF", "LS", "LF", "TF", ""].map((h) => (
                    <th key={h} style={{
                      padding: "0.5rem",
                      textAlign: h === "Aktivitet" ? "left" : "center",
                      fontWeight: 700,
                      color: "#64748b",
                      fontSize: "0.65rem",
                      textTransform: "uppercase",
                      letterSpacing: "0.04em",
                      borderBottom: "2px solid #e2e8f0",
                      whiteSpace: "nowrap",
                    }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {beregnet.map((a) => (
                  <tr
                    key={a.id}
                    onClick={() => setValgtId(a.id === valgtId ? null : a.id)}
                    style={{
                      backgroundColor: a.id === valgtId ? "rgba(0,81,71,0.06)" : a.erKritisk ? "rgba(183,28,28,0.04)" : "transparent",
                      cursor: "pointer",
                      outline: a.id === valgtId ? "2px solid #005147" : "none",
                      outlineOffset: "-1px",
                    }}
                  >
                    <td style={{ padding: "0.5rem", textAlign: "center" }}>
                      <span style={{ fontWeight: 800, fontSize: "0.875rem", color: a.erKritisk ? "#b71c1c" : "#005147" }}>{a.id}</span>
                    </td>
                    <td style={{ padding: "0.5rem", fontWeight: 600, color: "#1e293b", maxWidth: "120px", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{a.navn}</td>
                    <td style={{ padding: "0.5rem", textAlign: "center", color: "#64748b" }}>{a.varighet}d</td>
                    <td style={{ padding: "0.5rem", textAlign: "center", fontVariantNumeric: "tabular-nums" }}>{a.ES}</td>
                    <td style={{ padding: "0.5rem", textAlign: "center", fontVariantNumeric: "tabular-nums" }}>{a.EF}</td>
                    <td style={{ padding: "0.5rem", textAlign: "center", fontVariantNumeric: "tabular-nums" }}>{a.LS}</td>
                    <td style={{ padding: "0.5rem", textAlign: "center", fontVariantNumeric: "tabular-nums" }}>{a.LF}</td>
                    <td style={{ padding: "0.5rem", textAlign: "center" }}>
                      <span style={{ fontWeight: 700, color: a.TF === 0 ? "#b71c1c" : "#1b5e20" }}>{a.TF}d</span>
                    </td>
                    <td style={{ padding: "0.5rem" }}>
                      {a.erKritisk && (
                        <span style={{ fontSize: "0.6rem", fontWeight: 700, padding: "2px 6px", borderRadius: "9999px", backgroundColor: "#ffebee", color: "#b71c1c" }}>KRITISK</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p style={{ fontSize: "0.7rem", color: "#94a3b8", marginTop: "0.5rem" }}>
            ES=Earliest Start · EF=Earliest Finish · LS=Latest Start · LF=Latest Finish · TF=Total Float (slakktid)
            · Klikk en rad for trinnvis beregning
          </p>

          {/* Trinnvis for valgt aktivitet */}
          {valgtId && (() => {
            const a = beregnet.find((b) => b.id === valgtId);
            if (!a) return null;
            return (
              <div style={{ marginTop: "1rem", padding: "0.875rem 1rem", backgroundColor: "#f8fafc", borderRadius: "0.625rem", borderLeft: "3px solid #005147" }}>
                <p style={{ fontSize: "0.75rem", fontWeight: 700, color: "#005147", marginBottom: "0.5rem" }}>
                  Aktivitet {a.id}: {a.navn}
                </p>
                <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: "0.5rem", fontSize: "0.75rem" }}>
                  <div style={{ background: "#fff", padding: "0.5rem 0.625rem", borderRadius: "0.375rem" }}>
                    <p style={{ color: "#64748b", fontSize: "0.625rem", fontWeight: 700, textTransform: "uppercase" }}>Fremoverpassering</p>
                    <p style={{ marginTop: "4px", fontFamily: "monospace" }}>ES = {a.ES}</p>
                    <p style={{ fontFamily: "monospace", fontWeight: 700, color: "#005147" }}>EF = {a.ES} + {a.varighet} = {a.EF}</p>
                  </div>
                  <div style={{ background: "#fff", padding: "0.5rem 0.625rem", borderRadius: "0.375rem" }}>
                    <p style={{ color: "#64748b", fontSize: "0.625rem", fontWeight: 700, textTransform: "uppercase" }}>Bakoverpassering</p>
                    <p style={{ marginTop: "4px", fontFamily: "monospace" }}>LF = {a.LF}</p>
                    <p style={{ fontFamily: "monospace", fontWeight: 700, color: "#005147" }}>LS = {a.LF} − {a.varighet} = {a.LS}</p>
                  </div>
                  <div style={{ background: "#fff", padding: "0.5rem 0.625rem", borderRadius: "0.375rem" }}>
                    <p style={{ color: "#64748b", fontSize: "0.625rem", fontWeight: 700, textTransform: "uppercase" }}>Total Float</p>
                    <p style={{ marginTop: "4px", fontFamily: "monospace" }}>TF = LF − EF = LS − ES</p>
                    <p style={{ fontFamily: "monospace", fontWeight: 700, color: a.TF === 0 ? "#b71c1c" : "#1b5e20" }}>
                      TF = {a.LF} − {a.EF} = {a.TF} dager {a.TF === 0 ? "★ Kritisk" : ""}
                    </p>
                  </div>
                </div>
              </div>
            );
          })()}
        </div>
      )}

      {/* ── SVG Gantt ── */}
      {beregnet.length > 0 && (
        <div style={S.card}>
          <p style={{ ...S.label, marginBottom: "0.5rem" }}>Gantt-diagram (SVG)</p>
          <SvgGantt beregnet={beregnet} />
        </div>
      )}

      {/* ── Vis beregning ── */}
      <div style={S.card}>
        <button
          onClick={() => setShowCalc((v) => !v)}
          style={{ width: "100%", background: "none", border: "none", cursor: "pointer", display: "flex", justifyContent: "space-between", alignItems: "center", padding: 0, fontFamily: "Manrope, sans-serif" }}
        >
          <span style={{ fontSize: "0.875rem", fontWeight: 700, color: "#005147" }}>Vis beregning</span>
          <span className="material-symbols-outlined" style={{ fontSize: "18px", color: "#005147" }}>
            {showCalc ? "expand_less" : "expand_more"}
          </span>
        </button>
        {showCalc && (
          <div style={{ marginTop: "1rem" }}>
            <p style={{ ...S.label, marginBottom: "0.5rem" }}>Fremoverpassering (Forward Pass)</p>
            <BlockMath math="ES_i = \max_{j \in \text{pred}(i)} EF_j, \quad EF_i = ES_i + d_i" />
            <p style={{ ...S.label, marginTop: "1rem", marginBottom: "0.5rem" }}>Bakoverpassering (Backward Pass)</p>
            <BlockMath math="LF_i = \min_{j \in \text{succ}(i)} LS_j, \quad LS_i = LF_i - d_i" />
            <p style={{ ...S.label, marginTop: "1rem", marginBottom: "0.5rem" }}>Total Float</p>
            <BlockMath math="TF_i = LF_i - EF_i = LS_i - ES_i" />
            <p style={{ fontSize: "0.8125rem", color: "#64748b", marginTop: "0.5rem" }}>
              Kritisk sti: TF = 0. Prosjektlengde = {prosjektLengde} dager.
            </p>
          </div>
        )}
      </div>
    </EngineeringLayout>
  );
}
