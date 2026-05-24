"use client";

import { useState, useEffect, useCallback, useMemo } from "react";
import { onAuthStateChanged, type User } from "firebase/auth";
import { auth } from "@/lib/firebase";
import { useFirestoreDraft } from "@/hooks/useFirestoreDraft";
import {
  PieChart, Pie, Cell, Tooltip, Legend, ResponsiveContainer,
} from "recharts";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import { drawPDFHeader } from "@/lib/pdfUtils";

// ─── Konstanter ──────────────────────────────────────────────────────────────
const TEAL   = "#005147";
const TEAL_D = "#003d35";
const TEAL_L = "#f0faf8";
const BORD   = "rgba(0,81,71,0.13)";

const PIE_COLORS = ["#005147", "#0ea5e9", "#f59e0b", "#ef4444"];

const TEK17_U: Record<string, number> = {
  vegg: 0.22, tak: 0.18, gulv: 0.18, vindu: 0.80, dor: 0.80,
};
const TEK17_LABELS: Record<string, string> = {
  vegg: "Yttervegg", tak: "Tak", gulv: "Gulv mot grunn", vindu: "Vindu", dor: "Dør",
};

// ─── Typer ────────────────────────────────────────────────────────────────────
interface Meta { prosjekt: string; dato: string; ansvarlig: string }
interface Klima {
  bra: string; volum: string; ute_temp: string; inne_temp: string;
  gt: string; n50: string;
}
interface BygningsDel {
  uid: number;
  type: "vegg" | "tak" | "gulv" | "vindu" | "dor";
  navn: string; areal: string; u_verdi: string;
}
interface KuldeBru { uid: number; navn: string; psi: string; lengde: string }
interface Ventilasjon { q_vent: string; eta: string }
interface IndreLaster {
  antall_pers: string; timer_dag: string;
  belysning: string;
  g_verdi: string; glass_areal: string; sol_innstraling: string;
}

// ─── Hjelpere ─────────────────────────────────────────────────────────────────
const pN = (s: string) => { const n = parseFloat(s.replace(",", ".")); return isNaN(n) ? null : n; };
const f2 = (n: number) => n.toLocaleString("nb-NO", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const f0 = (n: number) => Math.round(n).toLocaleString("nb-NO");
const mkDel = (uid: number): BygningsDel => ({ uid, type: "vegg", navn: "", areal: "", u_verdi: "" });
const mkBru = (uid: number): KuldeBru => ({ uid, navn: "", psi: "", lengde: "" });

// ─── PDF Export ───────────────────────────────────────────────────────────────
function exportVarmetapPDF(
  meta: Meta, klima: Klima, deler: BygningsDel[],
  kuldebruModus: "sjablon" | "detaljert", kuldebroer: KuldeBru[],
  vent: Ventilasjon, indre: IndreLaster,
  res: ReturnType<typeof beregn> | null
) {
  if (!res) return;
  const doc = new jsPDF({ orientation: "portrait", format: "a4" });
  const W = doc.internal.pageSize.getWidth();
  const H = doc.internal.pageSize.getHeight();
  const margin = 14;
  const dato = meta.dato
    ? meta.dato.split("-").reverse().join(".")
    : new Date().toLocaleDateString("nb-NO");

  drawPDFHeader(doc, "Varmetap & Energibehov — TEK17", dato, W);

  let y = 25;
  doc.setFontSize(8); doc.setTextColor(40, 40, 40);
  [
    ["Prosjekt:", meta.prosjekt || "—"],
    ["Ansvarlig:", meta.ansvarlig || "—"],
    ["BRA:", `${klima.bra} m²`],
    ["Oppv. volum:", `${klima.volum} m³`],
    ["Graddagtall Gt:", `${klima.gt} Kd/år`],
    ["Ute/inne temp:", `${klima.ute_temp}°C / ${klima.inne_temp}°C`],
    ["n50:", `${klima.n50} h⁻¹`],
  ].forEach(([k, v]) => {
    doc.setFont("helvetica", "bold"); doc.text(k, margin, y);
    doc.setFont("helvetica", "normal"); doc.text(v, 55, y);
    y += 5;
  });

  // Varmetapstabell
  y += 4;
  doc.setFont("helvetica", "bold"); doc.setFontSize(8.5); doc.setTextColor(0, 81, 71);
  doc.text("Varmetapskomponenter", margin, y); y += 4;

  autoTable(doc, {
    startY: y,
    head: [["Komponent", "H [W/K]", "Q [kWh/år]", "Andel [%]"]],
    body: [
      ["Transmisjon (U×A)", f2(res.H_T), f0(res.Q_T), f2(res.pct_T) + " %"],
      ["Kuldebroer (ψ×l)", f2(res.H_kb), f0(res.Q_kb), f2(res.pct_kb) + " %"],
      ["Infiltrasjon", f2(res.H_inf), f0(res.Q_inf), f2(res.pct_inf) + " %"],
      ["Ventilasjon", f2(res.H_vent), f0(res.Q_vent), f2(res.pct_vent) + " %"],
      [{ content: "TOTAL", styles: { fontStyle: "bold" } },
        { content: f2(res.H_total), styles: { fontStyle: "bold" } },
        { content: f0(res.Q_heat), styles: { fontStyle: "bold" } },
        { content: "100 %", styles: { fontStyle: "bold" } }],
    ],
    styles: { fontSize: 8, cellPadding: 2.5 },
    headStyles: { fillColor: [0, 81, 71], textColor: [255, 255, 255], fontStyle: "bold" },
    alternateRowStyles: { fillColor: [248, 252, 251] },
    columnStyles: { 0: { cellWidth: 60 }, 1: { halign: "right" }, 2: { halign: "right" }, 3: { halign: "right" } },
    margin: { left: margin, right: margin },
  });

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  y = (doc as any).lastAutoTable.finalY + 8;

  // Bygningsdeler
  doc.setFont("helvetica", "bold"); doc.setFontSize(8.5); doc.setTextColor(0, 81, 71);
  doc.text("Bygningsdeler", margin, y); y += 4;
  autoTable(doc, {
    startY: y,
    head: [["Type", "Navn", "Areal [m²]", "U [W/m²K]", "H [W/K]"]],
    body: deler.map(d => [
      TEK17_LABELS[d.type] ?? d.type, d.navn || "—", d.areal || "—", d.u_verdi || "—",
      (pN(d.areal) !== null && pN(d.u_verdi) !== null) ? f2(pN(d.areal)! * pN(d.u_verdi)!) : "—",
    ]),
    styles: { fontSize: 7.5, cellPadding: 2 },
    headStyles: { fillColor: [0, 81, 71], textColor: [255, 255, 255], fontStyle: "bold" },
    alternateRowStyles: { fillColor: [248, 252, 251] },
    columnStyles: { 0: { cellWidth: 30 }, 2: { halign: "right" }, 3: { halign: "right" }, 4: { halign: "right" } },
    margin: { left: margin, right: margin },
  });

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  y = (doc as any).lastAutoTable.finalY + 8;

  // Resultatboks
  if (y > H - 60) { doc.addPage(); y = 25; }
  drawPDFHeader(doc, "Varmetap & Energibehov — TEK17", dato, W);

  const passed = res.q_net <= res.q_limit;
  doc.setFillColor(passed ? 220 : 254, passed ? 252 : 226, passed ? 231 : 226);
  doc.roundedRect(margin, y, W - 2 * margin, 40, 3, 3, "F");
  doc.setDrawColor(0, 81, 71); doc.setLineWidth(0.4);
  doc.roundedRect(margin, y, W - 2 * margin, 40, 3, 3, "S");

  doc.setTextColor(0, 81, 71); doc.setFont("helvetica", "bold"); doc.setFontSize(13);
  doc.text(`q_net = ${f2(res.q_net)} kWh/m²·år`, W / 2, y + 13, { align: "center" });
  doc.setFontSize(9); doc.setFont("helvetica", "normal"); doc.setTextColor(60, 60, 60);
  doc.text(`Netto energibehov: ${f0(res.Q_net)} kWh/år  |  TEK17-grense: ${f2(res.q_limit)} kWh/m²·år`, W / 2, y + 21, { align: "center" });
  doc.setFontSize(10); doc.setFont("helvetica", "bold");
  doc.setTextColor(passed ? 21 : 185, passed ? 128 : 28, passed ? 61 : 28);
  doc.text(passed ? "✓ Tilfredsstiller TEK17 §14" : "✗ Overskrider TEK17 §14-grensen", W / 2, y + 31, { align: "center" });

  const safeName = (meta.prosjekt || "varmetap").replace(/[^a-zA-Z0-9æøåÆØÅ]/g, "_");
  doc.save(`${safeName}_varmetap_${dato.replace(/\./g, "-")}.pdf`);
  void kuldebruModus; void kuldebroer; void vent; void indre;
}

// ─── Beregning ────────────────────────────────────────────────────────────────
function beregn(
  klima: Klima, deler: BygningsDel[],
  kuldebruModus: "sjablon" | "detaljert", kuldebroer: KuldeBru[],
  vent: Ventilasjon, indre: IndreLaster,
) {
  const bra  = pN(klima.bra)   ?? 0;
  const vol  = pN(klima.volum) ?? 0;
  const gt   = pN(klima.gt)    ?? 0;
  const n50  = pN(klima.n50)   ?? 0;
  const qv   = pN(vent.q_vent) ?? 0;
  const eta  = pN(vent.eta)    ?? 0;

  // Transmisjon
  let H_T = 0;
  deler.forEach(d => {
    const a = pN(d.areal); const u = pN(d.u_verdi);
    if (a !== null && u !== null) H_T += a * u;
  });

  // Kuldebroer
  let H_kb = 0;
  if (kuldebruModus === "sjablon") {
    H_kb = 0.03 * bra;
  } else {
    kuldebroer.forEach(b => {
      const psi = pN(b.psi); const l = pN(b.lengde);
      if (psi !== null && l !== null) H_kb += psi * l;
    });
  }

  // Ventilasjon (H_vent = 0.33 W·h/m³·K × q_vent × (1 - η))
  const H_vent = 0.33 * qv * (1 - eta / 100);

  // Infiltrasjon (NS 3031: q_inf = n50 × V / 20)
  const q_inf = vol > 0 ? n50 * vol / 20 : 0;
  const H_inf = 0.33 * q_inf;

  // Totalt varmetapstall
  const H_total = H_T + H_kb + H_vent + H_inf;

  // Brutto varmebehov (gradtallsmetode)
  const Q_heat = H_total * gt * 24 / 1000;  // [kWh/år]

  // Komponent-bidrag til Q
  const toQ = (H: number) => H_total > 0 ? (H / H_total) * Q_heat : 0;
  const Q_T    = toQ(H_T);
  const Q_kb   = toQ(H_kb);
  const Q_vent_ = toQ(H_vent);
  const Q_inf_  = toQ(H_inf);
  const pct = (Q: number) => Q_heat > 0 ? Q / Q_heat * 100 : 0;

  // Indre laster & gratisvarme
  const nPers = pN(indre.antall_pers) ?? 0;
  const tDag  = pN(indre.timer_dag)   ?? 16;
  const belys = pN(indre.belysning)   ?? 0;
  const gVal  = pN(indre.g_verdi)     ?? 0;
  const aGl   = pN(indre.glass_areal) ?? 0;
  const iSol  = pN(indre.sol_innstraling) ?? 0;

  const Q_pers  = nPers * 80 * tDag * 365 / 1000;       // [kWh/år]
  const Q_equip = belys * bra * 8760 * 0.5 / 1000;      // 50% of el becomes heat
  const Q_sol   = iSol * aGl * gVal;                     // [kWh/år]
  const Q_gains = Q_pers + Q_equip + Q_sol;

  // Netto med utnyttelsesfaktor 0.95
  const Q_net = Math.max(0, Q_heat - 0.95 * Q_gains);
  const q_net = bra > 0 ? Q_net / bra : 0;

  // TEK17 §14 grense for enebolig
  const q_limit = bra <= 250 ? 95 : 95 + 1400 / bra;

  return {
    H_T, H_kb, H_vent, H_inf, H_total,
    Q_T, Q_kb, Q_vent: Q_vent_, Q_inf: Q_inf_, Q_heat,
    Q_gains, Q_pers, Q_equip, Q_sol, Q_net, q_net,
    q_limit, passed: q_net <= q_limit && q_net > 0,
    pct_T: pct(Q_T), pct_kb: pct(Q_kb), pct_vent: pct(Q_vent_), pct_inf: pct(Q_inf_),
    pieData: [
      { name: "Transmisjon", value: Math.round(Q_T) },
      { name: "Ventilasjon", value: Math.round(Q_vent_) },
      { name: "Infiltrasjon", value: Math.round(Q_inf_) },
      { name: "Kuldebroer", value: Math.round(Q_kb) },
    ].filter(d => d.value > 0),
  };
}

// ─── Stil-hjelpere ────────────────────────────────────────────────────────────
const CARD: React.CSSProperties = {
  background: "#fff", border: `1px solid ${BORD}`,
  borderRadius: "0.75rem", padding: "1rem 1.1rem", marginBottom: "1rem",
};
const TH: React.CSSProperties = {
  background: TEAL, color: "#fff", fontWeight: 700,
  padding: "0.4rem 0.65rem", fontSize: "0.72rem",
  textAlign: "left", whiteSpace: "nowrap",
};
const tdSt = (alt: boolean): React.CSSProperties => ({
  border: `1px solid ${BORD}`, padding: "0.3rem 0.55rem",
  fontSize: "0.82rem", background: alt ? "#f9fffe" : "#fff",
  verticalAlign: "middle",
});
const inputSt: React.CSSProperties = {
  border: `1px solid ${BORD}`, borderRadius: "0.35rem",
  padding: "0.3rem 0.5rem", fontSize: "0.82rem",
  width: "100%", outline: "none", background: "#fff",
};
const labelSt: React.CSSProperties = {
  fontSize: "0.72rem", fontWeight: 600, color: "#475569",
  display: "block", marginBottom: "0.2rem",
};
const secHeadSt: React.CSSProperties = {
  fontSize: "0.58rem", fontWeight: 700, color: TEAL,
  letterSpacing: ".12em", textTransform: "uppercase", marginBottom: "0.6rem",
};

// ─── Hoved-komponent ──────────────────────────────────────────────────────────
export default function VarmetapsKalkulator() {
  const [user, setUser] = useState<User | null>(null);
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, setUser);
    return () => unsub();
  }, []);

  // ── State ──
  const [meta, setMeta] = useState<Meta>({
    prosjekt: "", dato: new Date().toISOString().slice(0, 10), ansvarlig: "",
  });
  const [klima, setKlima] = useState<Klima>({
    bra: "", volum: "", ute_temp: "-15", inne_temp: "20", gt: "4000", n50: "1.5",
  });
  const [deler, setDeler] = useState<BygningsDel[]>([
    { uid: 1, type: "vegg",  navn: "Yttervegg",   areal: "", u_verdi: "" },
    { uid: 2, type: "tak",   navn: "Tak",          areal: "", u_verdi: "" },
    { uid: 3, type: "gulv",  navn: "Gulv mot mark",areal: "", u_verdi: "" },
    { uid: 4, type: "vindu", navn: "Vinduer/Dører",areal: "", u_verdi: "" },
  ]);
  const [nextDelUid, setNextDelUid] = useState(5);
  const [kbModus, setKbModus] = useState<"sjablon" | "detaljert">("sjablon");
  const [kuldebroer, setKuldebroer] = useState<KuldeBru[]>([{ uid: 1, navn: "", psi: "", lengde: "" }]);
  const [nextKbUid, setNextKbUid] = useState(2);
  const [vent, setVent] = useState<Ventilasjon>({ q_vent: "", eta: "80" });
  const [indre, setIndre] = useState<IndreLaster>({
    antall_pers: "2", timer_dag: "16",
    belysning: "4", g_verdi: "0.5",
    glass_areal: "", sol_innstraling: "400",
  });
  const [fieldMode, setFieldMode] = useState(false);

  // ── Beregning ──
  const res = useMemo(
    () => beregn(klima, deler, kbModus, kuldebroer, vent, indre),
    [klima, deler, kbModus, kuldebroer, vent, indre]
  );
  const hasResult = res.H_total > 0 && (pN(klima.bra) ?? 0) > 0 && (pN(klima.gt) ?? 0) > 0;

  // ── Draft data for Firestore / sessionStorage ──
  const draftData = useMemo(() => ({
    meta, klima, deler, nextDelUid, kbModus, kuldebroer, nextKbUid, vent, indre,
  }), [meta, klima, deler, nextDelUid, kbModus, kuldebroer, nextKbUid, vent, indre]);

  const handleDraftLoad = useCallback((d: Partial<typeof draftData>) => {
    if (d.meta)        setMeta(d.meta);
    if (d.klima)       setKlima(d.klima);
    if (d.deler)       setDeler(d.deler);
    if (d.nextDelUid)  setNextDelUid(d.nextDelUid);
    if (d.kbModus)     setKbModus(d.kbModus);
    if (d.kuldebroer)  setKuldebroer(d.kuldebroer);
    if (d.nextKbUid)   setNextKbUid(d.nextKbUid);
    if (d.vent)        setVent(d.vent);
    if (d.indre)       setIndre(d.indre);
  }, []);

  const draftStatus = useFirestoreDraft("varmetap", user?.uid ?? null, draftData, handleDraftLoad);

  // SessionStorage
  useEffect(() => {
    try {
      const s = sessionStorage.getItem("varmetap-v1");
      if (s) handleDraftLoad(JSON.parse(s));
    } catch { /* ignore */ }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    try { sessionStorage.setItem("varmetap-v1", JSON.stringify(draftData)); }
    catch { /* ignore */ }
  }, [draftData]);

  // ── Handlers: bygningsdeler ──
  const updateDel = (idx: number, field: keyof BygningsDel, val: string) =>
    setDeler(ds => ds.map((d, i) => i === idx ? { ...d, [field]: val } : d));
  const addDel = () => {
    setDeler(ds => [...ds, mkDel(nextDelUid)]);
    setNextDelUid(n => n + 1);
  };
  const removeDel = (uid: number) => setDeler(ds => ds.filter(d => d.uid !== uid));

  // ── Handlers: kuldebroer ──
  const updateKb = (idx: number, field: keyof KuldeBru, val: string) =>
    setKuldebroer(bs => bs.map((b, i) => i === idx ? { ...b, [field]: val } : b));
  const addKb = () => {
    setKuldebroer(bs => [...bs, mkBru(nextKbUid)]);
    setNextKbUid(n => n + 1);
  };
  const removeKb = (uid: number) => setKuldebroer(bs => bs.filter(b => b.uid !== uid));

  // ── Draft badge ──
  const draftBadge = draftStatus === "saving"
    ? <span style={{ fontSize: "0.7rem", color: "#94a3b8" }}>Lagrer…</span>
    : draftStatus === "saved"
    ? <span style={{ fontSize: "0.7rem", color: TEAL }}>✓ Lagret</span>
    : null;

  // ── Felt-modus-farger ──
  const bg = fieldMode ? "#0f172a" : "#f8fafc";
  const cardBg = fieldMode ? "#1e293b" : "#fff";
  const textCol = fieldMode ? "#f1f5f9" : "#1e293b";
  const subText = fieldMode ? "#94a3b8" : "#64748b";

  // ─────────────────────────────────────────────────────────────────────────────
  return (
    <div style={{ minHeight: "100vh", background: bg, color: textCol, transition: "background 0.2s" }}>

      {/* ── Toppbar ── */}
      <div style={{ background: TEAL_D, color: "#fff", padding: "1rem 1.1rem 0.6rem" }}>
        <div style={{ fontSize: "0.58rem", fontWeight: 700, letterSpacing: ".12em", opacity: 0.7, textTransform: "uppercase" }}>
          BYGGNEXUS
        </div>
        <div style={{ fontSize: "1.18rem", fontWeight: 700, margin: "0.1rem 0 0.15rem" }}>
          Varmetap &amp; Energibehov
        </div>
        <div style={{ fontSize: "0.72rem", opacity: 0.75 }}>
          NS 3031 gradtallsmetode · TEK17 §14 · Transmisjon · Kuldebroer · Infiltrasjon · Ventilasjon
        </div>
        <div style={{ marginTop: "0.6rem", display: "flex", gap: "0.5rem", flexWrap: "wrap" }}>
          <button
            onClick={() => setFieldMode(f => !f)}
            style={{
              background: fieldMode ? "#f59e0b" : "rgba(255,255,255,0.15)",
              color: "#fff", border: "none", borderRadius: "0.4rem",
              padding: "0.3rem 0.75rem", fontSize: "0.72rem",
              fontWeight: 600, cursor: "pointer", display: "flex", alignItems: "center", gap: "0.3rem",
            }}>
            <span className="material-symbols-outlined" style={{ fontSize: "14px" }}>wb_sunny</span>
            {fieldMode ? "Felt-modus PÅ" : "Felt"}
          </button>
          <button
            onClick={() => hasResult && exportVarmetapPDF(meta, klima, deler, kbModus, kuldebroer, vent, indre, res)}
            disabled={!hasResult}
            style={{
              background: hasResult ? "rgba(255,255,255,0.18)" : "rgba(255,255,255,0.06)",
              color: hasResult ? "#fff" : "rgba(255,255,255,0.35)",
              border: "none", borderRadius: "0.4rem",
              padding: "0.3rem 0.75rem", fontSize: "0.72rem",
              fontWeight: 600,
              cursor: hasResult ? "pointer" : "not-allowed",
              display: "flex", alignItems: "center", gap: "0.3rem",
            }}>
            <span className="material-symbols-outlined" style={{ fontSize: "14px" }}>picture_as_pdf</span>
            {hasResult ? "Eksporter PDF" : "PDF (fyll inn data)"}
          </button>
          {draftStatus === "saving" && <span style={{ fontSize: "0.7rem", color: "rgba(255,255,255,0.6)" }}>Lagrer…</span>}
          {draftStatus === "saved"  && <span style={{ fontSize: "0.7rem", color: "rgba(255,255,255,0.8)" }}>✓ Lagret</span>}
        </div>
      </div>

      <div style={{ maxWidth: "860px", margin: "0 auto", padding: "1rem 0.75rem 3rem" }}>

        {/* ── Seksjon 1: Prosjektinformasjon ── */}
        <div style={{ ...CARD, background: cardBg, border: `1px solid ${BORD}` }}>
          <div style={secHeadSt}>Prosjektinformasjon</div>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "0.75rem" }}>
            <div>
              <label style={labelSt}>Prosjektnavn</label>
              <input style={inputSt} value={meta.prosjekt}
                onChange={e => setMeta(m => ({ ...m, prosjekt: e.target.value }))}
                placeholder="Prosjektnavn" />
            </div>
            <div>
              <label style={labelSt}>Dato</label>
              <input type="date" style={inputSt} value={meta.dato}
                onChange={e => setMeta(m => ({ ...m, dato: e.target.value }))} />
            </div>
            <div style={{ gridColumn: "1 / -1" }}>
              <label style={labelSt}>Ansvarlig</label>
              <input style={inputSt} value={meta.ansvarlig}
                onChange={e => setMeta(m => ({ ...m, ansvarlig: e.target.value }))}
                placeholder="Navn" />
            </div>
          </div>
        </div>

        {/* ── Seksjon 2: Klimadata & Geometri ── */}
        <div style={{ ...CARD, background: cardBg, border: `1px solid ${BORD}` }}>
          <div style={secHeadSt}>Klimadata &amp; Bygningsgeometri</div>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: "0.75rem" }}>
            {([
              ["bra",      "BRA [m²]",                "150"],
              ["volum",    "Oppvarmet volum [m³]",     "375"],
              ["gt",       "Graddagtall Gt [Kd/år]",  "4000"],
              ["ute_temp", "Dim. utetemperatur [°C]",  "-15"],
              ["inne_temp","Innetemperatur [°C]",       "20"],
              ["n50",      "Lufttetthet n50 [h⁻¹]",    "1.5"],
            ] as [keyof Klima, string, string][]).map(([k, lbl, ph]) => (
              <div key={k}>
                <label style={labelSt}>{lbl}</label>
                <input
                  style={{
                    ...inputSt,
                    borderColor: k === "n50" && pN(klima[k]) !== null && pN(klima[k])! > 1.5
                      ? "#ef4444" : BORD,
                  }}
                  value={klima[k]}
                  onChange={e => setKlima(kl => ({ ...kl, [k]: e.target.value }))}
                  placeholder={ph}
                />
                {k === "n50" && pN(klima.n50) !== null && pN(klima.n50)! > 1.5 && (
                  <div style={{ fontSize: "0.65rem", color: "#ef4444", marginTop: "0.15rem" }}>
                    ↑ Overskrider TEK17-krav (≤ 1,5 h⁻¹)
                  </div>
                )}
              </div>
            ))}
          </div>
          <div style={{ marginTop: "0.65rem", fontSize: "0.68rem", color: subText }}>
            Typiske graddagtall (NS 3031): Oslo ≈ 4 000 · Bergen ≈ 3 600 · Trondheim ≈ 4 400 · Tromsø ≈ 5 200 Kd/år
          </div>
        </div>

        {/* ── Seksjon 3: Bygningsdeler ── */}
        <div style={{ ...CARD, background: cardBg, border: `1px solid ${BORD}` }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "0.6rem" }}>
            <div style={secHeadSt}>Bygningsdeler (Transmisjon)</div>
            <div style={{ fontSize: "0.65rem", color: subText }}>Røde U-verdier overskrider TEK17-krav</div>
          </div>
          <div style={{ overflowX: "auto" }}>
            <table style={{ borderCollapse: "collapse", width: "100%", minWidth: "580px" }}>
              <thead>
                <tr>
                  {["Type", "Navn", "Areal [m²]", "U-verdi [W/m²K]", "H = U×A [W/K]", ""].map((h, i) => (
                    <th key={i} style={{ ...TH, ...(i === 5 ? { width: "32px" } : {}) }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {deler.map((d, i) => {
                  const hti = (pN(d.areal) ?? 0) * (pN(d.u_verdi) ?? 0);
                  const uMax = TEK17_U[d.type] ?? 0.22;
                  const uOver = pN(d.u_verdi) !== null && pN(d.u_verdi)! > uMax;
                  const alt = i % 2 === 1;
                  return (
                    <tr key={d.uid}>
                      <td style={tdSt(alt)}>
                        <select
                          value={d.type}
                          onChange={e => updateDel(i, "type", e.target.value)}
                          style={{ ...inputSt, padding: "0.25rem 0.4rem" }}>
                          {Object.entries(TEK17_LABELS).map(([v, l]) => (
                            <option key={v} value={v}>{l}</option>
                          ))}
                        </select>
                      </td>
                      <td style={tdSt(alt)}>
                        <input style={inputSt} value={d.navn}
                          onChange={e => updateDel(i, "navn", e.target.value)}
                          placeholder={TEK17_LABELS[d.type]} />
                      </td>
                      <td style={tdSt(alt)}>
                        <input style={{ ...inputSt, textAlign: "right" }}
                          value={d.areal}
                          onChange={e => updateDel(i, "areal", e.target.value)}
                          placeholder="0.0" />
                      </td>
                      <td style={tdSt(alt)}>
                        <input
                          style={{ ...inputSt, textAlign: "right", borderColor: uOver ? "#ef4444" : BORD }}
                          value={d.u_verdi}
                          onChange={e => updateDel(i, "u_verdi", e.target.value)}
                          placeholder={`≤${uMax}`} />
                        {uOver && (
                          <div style={{ fontSize: "0.6rem", color: "#ef4444" }}>
                            Max {uMax} W/m²K
                          </div>
                        )}
                      </td>
                      <td style={{ ...tdSt(alt), textAlign: "right", fontFamily: "monospace", color: TEAL, fontWeight: 600 }}>
                        {hti > 0 ? f2(hti) : "—"}
                      </td>
                      <td style={{ ...tdSt(alt), textAlign: "center", padding: "0.2rem" }}>
                        <button onClick={() => removeDel(d.uid)}
                          style={{ background: "none", border: "none", cursor: "pointer", color: "#ef4444" }}>
                          <span className="material-symbols-outlined" style={{ fontSize: "16px" }}>delete</span>
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <div style={{ marginTop: "0.65rem", display: "flex", alignItems: "center", justifyContent: "space-between" }}>
            <button onClick={addDel} style={{
              background: TEAL, color: "#fff", border: "none", borderRadius: "0.4rem",
              padding: "0.35rem 0.85rem", fontSize: "0.75rem", fontWeight: 600, cursor: "pointer",
              display: "flex", alignItems: "center", gap: "0.3rem",
            }}>
              <span className="material-symbols-outlined" style={{ fontSize: "14px" }}>add</span>
              Legg til bygningsdel
            </button>
            <div style={{ fontFamily: "monospace", fontSize: "0.85rem", color: TEAL, fontWeight: 700 }}>
              H_T = {f2(res.H_T)} W/K
            </div>
          </div>
        </div>

        {/* ── Seksjon 4: Kuldebroer ── */}
        <div style={{ ...CARD, background: cardBg, border: `1px solid ${BORD}` }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "0.7rem", flexWrap: "wrap", gap: "0.5rem" }}>
            <div style={secHeadSt}>Kuldebroer</div>
            <div style={{ display: "flex", gap: "0.4rem" }}>
              {(["sjablon", "detaljert"] as const).map(m => (
                <button key={m} onClick={() => setKbModus(m)} style={{
                  background: kbModus === m ? TEAL : "transparent",
                  color: kbModus === m ? "#fff" : TEAL,
                  border: `1px solid ${TEAL}`, borderRadius: "0.35rem",
                  padding: "0.2rem 0.7rem", fontSize: "0.72rem", fontWeight: 600, cursor: "pointer",
                }}>
                  {m === "sjablon" ? "Sjablon (0,03 W/m²K)" : "Detaljert (ψ × l)"}
                </button>
              ))}
            </div>
          </div>

          {kbModus === "sjablon" ? (
            <div style={{ background: TEAL_L, borderRadius: "0.5rem", padding: "0.65rem 0.85rem", fontSize: "0.8rem" }}>
              <span style={{ color: TEAL, fontWeight: 700 }}>Sjablonverdi:</span>
              <span style={{ marginLeft: "0.5rem", color: subText }}>
                H_kb = 0,03 × BRA = 0,03 ×&nbsp;
                <span style={{ fontFamily: "monospace", color: TEAL, fontWeight: 700 }}>
                  {pN(klima.bra) ?? "—"}
                </span>
                &nbsp;=&nbsp;
                <span style={{ fontFamily: "monospace", color: TEAL, fontWeight: 700 }}>
                  {f2(res.H_kb)} W/K
                </span>
              </span>
              <div style={{ fontSize: "0.65rem", color: subText, marginTop: "0.3rem" }}>
                Forenklet metode iht. TEK17 §14-3 — bytt til Detaljert for nøyaktig beregning per kuldebru.
              </div>
            </div>
          ) : (
            <>
              <div style={{ overflowX: "auto" }}>
                <table style={{ borderCollapse: "collapse", width: "100%", minWidth: "480px" }}>
                  <thead>
                    <tr>
                      {["Navn / beskrivelse", "ψ [W/mK]", "Lengde l [m]", "ψ×l [W/K]", ""].map((h, i) => (
                        <th key={i} style={{ ...TH, ...(i === 4 ? { width: "32px" } : {}) }}>{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {kuldebroer.map((b, i) => {
                      const prod = (pN(b.psi) ?? 0) * (pN(b.lengde) ?? 0);
                      return (
                        <tr key={b.uid}>
                          <td style={tdSt(i % 2 === 1)}>
                            <input style={inputSt} value={b.navn}
                              onChange={e => updateKb(i, "navn", e.target.value)}
                              placeholder="Fundamentkant, hjørne…" />
                          </td>
                          <td style={tdSt(i % 2 === 1)}>
                            <input style={{ ...inputSt, textAlign: "right" }}
                              value={b.psi}
                              onChange={e => updateKb(i, "psi", e.target.value)}
                              placeholder="0.000" />
                          </td>
                          <td style={tdSt(i % 2 === 1)}>
                            <input style={{ ...inputSt, textAlign: "right" }}
                              value={b.lengde}
                              onChange={e => updateKb(i, "lengde", e.target.value)}
                              placeholder="0.0" />
                          </td>
                          <td style={{ ...tdSt(i % 2 === 1), textAlign: "right", fontFamily: "monospace", color: TEAL, fontWeight: 600 }}>
                            {prod > 0 ? f2(prod) : "—"}
                          </td>
                          <td style={{ ...tdSt(i % 2 === 1), textAlign: "center", padding: "0.2rem" }}>
                            <button onClick={() => removeKb(b.uid)}
                              style={{ background: "none", border: "none", cursor: "pointer", color: "#ef4444" }}>
                              <span className="material-symbols-outlined" style={{ fontSize: "16px" }}>delete</span>
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              <div style={{ marginTop: "0.65rem", display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                <button onClick={addKb} style={{
                  background: TEAL, color: "#fff", border: "none", borderRadius: "0.4rem",
                  padding: "0.35rem 0.85rem", fontSize: "0.75rem", fontWeight: 600, cursor: "pointer",
                  display: "flex", alignItems: "center", gap: "0.3rem",
                }}>
                  <span className="material-symbols-outlined" style={{ fontSize: "14px" }}>add</span>
                  Legg til kuldebru
                </button>
                <div style={{ fontFamily: "monospace", fontSize: "0.85rem", color: TEAL, fontWeight: 700 }}>
                  H_kb = {f2(res.H_kb)} W/K
                </div>
              </div>
            </>
          )}
        </div>

        {/* ── Seksjon 5: Ventilasjon ── */}
        <div style={{ ...CARD, background: cardBg, border: `1px solid ${BORD}` }}>
          <div style={secHeadSt}>Ventilasjon &amp; Luftmengder</div>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "0.75rem" }}>
            <div>
              <label style={labelSt}>Luftmengde q_vent [m³/h]</label>
              <input style={inputSt} value={vent.q_vent}
                onChange={e => setVent(v => ({ ...v, q_vent: e.target.value }))}
                placeholder="f.eks. 120" />
              <div style={{ fontSize: "0.65rem", color: subText, marginTop: "0.2rem" }}>
                TEK17: ≥ 1,2 m³/h per m² BRA for bolig
              </div>
            </div>
            <div>
              <label style={labelSt}>Varmegjenvinning η [%]</label>
              <input
                style={{
                  ...inputSt,
                  borderColor: pN(vent.eta) !== null && pN(vent.eta)! < 80 ? "#ef4444" : BORD,
                }}
                value={vent.eta}
                onChange={e => setVent(v => ({ ...v, eta: e.target.value }))}
                placeholder="80" />
              {pN(vent.eta) !== null && pN(vent.eta)! < 80 && (
                <div style={{ fontSize: "0.65rem", color: "#ef4444", marginTop: "0.15rem" }}>
                  ↓ Under TEK17-krav (≥ 80%)
                </div>
              )}
            </div>
          </div>
          {res.H_vent > 0 && (
            <div style={{ marginTop: "0.65rem", fontFamily: "monospace", fontSize: "0.8rem", color: subText }}>
              H_vent = 0,33 × {vent.q_vent} × (1 − {vent.eta}%) ={" "}
              <span style={{ color: TEAL, fontWeight: 700 }}>{f2(res.H_vent)} W/K</span>
            </div>
          )}
        </div>

        {/* ── Seksjon 6: Indre laster & Gratisvarme ── */}
        <div style={{ ...CARD, background: cardBg, border: `1px solid ${BORD}` }}>
          <div style={secHeadSt}>Indre laster &amp; Gratisvarme</div>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: "0.75rem" }}>
            <div>
              <label style={labelSt}>Antall personer</label>
              <input style={inputSt} value={indre.antall_pers}
                onChange={e => setIndre(i => ({ ...i, antall_pers: e.target.value }))}
                placeholder="2" />
            </div>
            <div>
              <label style={labelSt}>Brukstimer per dag [h]</label>
              <input style={inputSt} value={indre.timer_dag}
                onChange={e => setIndre(i => ({ ...i, timer_dag: e.target.value }))}
                placeholder="16" />
            </div>
            <div>
              <label style={labelSt}>Belysning + utstyr [W/m²]</label>
              <input style={inputSt} value={indre.belysning}
                onChange={e => setIndre(i => ({ ...i, belysning: e.target.value }))}
                placeholder="4.0" />
              <div style={{ fontSize: "0.63rem", color: subText, marginTop: "0.15rem" }}>TEK17 sjablon: 4 W/m²</div>
            </div>
            <div>
              <label style={labelSt}>Glassareal (sør-orientert) [m²]</label>
              <input style={inputSt} value={indre.glass_areal}
                onChange={e => setIndre(i => ({ ...i, glass_areal: e.target.value }))}
                placeholder="f.eks. 12" />
            </div>
            <div>
              <label style={labelSt}>g-verdi (solenergikoeffisient)</label>
              <input style={inputSt} value={indre.g_verdi}
                onChange={e => setIndre(i => ({ ...i, g_verdi: e.target.value }))}
                placeholder="0.50" />
              <div style={{ fontSize: "0.63rem", color: subText, marginTop: "0.15rem" }}>Typisk: 0,5–0,6 for 2-lags</div>
            </div>
            <div>
              <label style={labelSt}>Solinnstråling mot glass [kWh/m²·år]</label>
              <input style={inputSt} value={indre.sol_innstraling}
                onChange={e => setIndre(i => ({ ...i, sol_innstraling: e.target.value }))}
                placeholder="400" />
              <div style={{ fontSize: "0.63rem", color: subText, marginTop: "0.15rem" }}>Sør ≈ 650 · Øst/Vest ≈ 400 · Nord ≈ 150</div>
            </div>
          </div>
          {res.Q_gains > 0 && (
            <div style={{ marginTop: "0.75rem", background: TEAL_L, borderRadius: "0.45rem", padding: "0.55rem 0.75rem", fontSize: "0.75rem", color: subText }}>
              <span style={{ color: TEAL, fontWeight: 700 }}>Gratisvarme: </span>
              Personvarme {f0(res.Q_pers)} + Belysning/utstyr {f0(res.Q_equip)} + Sol {f0(res.Q_sol)} ={" "}
              <span style={{ color: TEAL, fontWeight: 700 }}>{f0(res.Q_gains)} kWh/år</span>
              <span style={{ marginLeft: "0.5rem", color: subText }}>(utnyttelse 95%)</span>
            </div>
          )}
        </div>

        {/* ── Seksjon 7: Resultater ── */}
        {hasResult && (
          <>
            {/* TEK17-status */}
            <div style={{
              background: res.passed ? "#f0fdf4" : "#fff1f2",
              border: `2px solid ${res.passed ? "#16a34a" : "#ef4444"}`,
              borderRadius: "0.75rem", padding: "1rem 1.1rem", marginBottom: "1rem",
              display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: "0.75rem",
            }}>
              <div>
                <div style={{ fontSize: "0.58rem", fontWeight: 700, letterSpacing: ".1em", textTransform: "uppercase", color: res.passed ? "#16a34a" : "#dc2626", marginBottom: "0.25rem" }}>
                  TEK17 §14 — {res.passed ? "TILFREDSSTILT" : "IKKE TILFREDSSTILT"}
                </div>
                <div style={{ fontSize: "1.4rem", fontWeight: 800, fontFamily: "monospace", color: res.passed ? "#15803d" : "#b91c1c" }}>
                  {f2(res.q_net)} kWh/m²·år
                </div>
                <div style={{ fontSize: "0.72rem", color: "#64748b" }}>
                  Grense for enebolig: ≤ {f2(res.q_limit)} kWh/m²·år
                </div>
              </div>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "0.5rem 1.5rem", fontSize: "0.78rem" }}>
                <div><span style={{ color: "#64748b" }}>Q_brutto: </span><b>{f0(res.Q_heat)} kWh/år</b></div>
                <div><span style={{ color: "#64748b" }}>Q_netto: </span><b>{f0(res.Q_net)} kWh/år</b></div>
                <div><span style={{ color: "#64748b" }}>H_total: </span><b>{f2(res.H_total)} W/K</b></div>
                <div><span style={{ color: "#64748b" }}>Gratisvarme: </span><b>{f0(res.Q_gains)} kWh/år</b></div>
              </div>
            </div>

            {/* Pie-chart + tabell */}
            <div style={{ ...CARD, background: cardBg, border: `2px solid ${TEAL}` }}>
              <div style={secHeadSt}>Varmetap per komponent — Brutto</div>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "1rem", alignItems: "center" }}>
                {/* Pie */}
                <div style={{ height: "220px" }}>
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={res.pieData}
                        dataKey="value"
                        nameKey="name"
                        cx="50%" cy="50%"
                        outerRadius={85}
                        innerRadius={40}
                        // eslint-disable-next-line @typescript-eslint/no-explicit-any
                        label={({ percent }: any) => `${((percent ?? 0) * 100).toFixed(0)}%`}
                        labelLine={false}
                      >
                        {res.pieData.map((_, idx) => (
                          <Cell key={idx} fill={PIE_COLORS[idx % PIE_COLORS.length]} />
                        ))}
                      </Pie>
                      {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
                      <Tooltip formatter={(v: any) => [`${f0(Number(v))} kWh/år`, ""]} />
                      <Legend />
                    </PieChart>
                  </ResponsiveContainer>
                </div>

                {/* Tabell */}
                <div style={{ overflowX: "auto" }}>
                  <table style={{ borderCollapse: "collapse", width: "100%", fontSize: "0.8rem" }}>
                    <thead>
                      <tr>
                        {["Komponent", "H [W/K]", "Q [kWh/år]", "%"].map((h, i) => (
                          <th key={i} style={{ ...TH, fontSize: "0.68rem", padding: "0.35rem 0.55rem", textAlign: i > 0 ? "right" : "left" }}>{h}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {[
                        ["Transmisjon", res.H_T,    res.Q_T,    res.pct_T],
                        ["Kuldebroer",  res.H_kb,   res.Q_kb,   res.pct_kb],
                        ["Infiltrasjon",res.H_inf,  res.Q_inf,  res.pct_inf],
                        ["Ventilasjon", res.H_vent, res.Q_vent, res.pct_vent],
                      ].map(([lbl, H, Q, pct], i) => (
                        <tr key={i}>
                          <td style={{ ...tdSt(i % 2 === 1), display: "flex", alignItems: "center", gap: "0.4rem", border: "none", borderBottom: `1px solid ${BORD}` }}>
                            <span style={{ display: "inline-block", width: "10px", height: "10px", borderRadius: "2px", background: PIE_COLORS[i], flexShrink: 0 }} />
                            {lbl as string}
                          </td>
                          <td style={{ ...tdSt(i % 2 === 1), textAlign: "right", fontFamily: "monospace" }}>{f2(H as number)}</td>
                          <td style={{ ...tdSt(i % 2 === 1), textAlign: "right", fontFamily: "monospace" }}>{f0(Q as number)}</td>
                          <td style={{ ...tdSt(i % 2 === 1), textAlign: "right", fontFamily: "monospace" }}>{f2(pct as number)}</td>
                        </tr>
                      ))}
                      <tr style={{ background: TEAL_L }}>
                        <td style={{ border: `1px solid ${BORD}`, padding: "0.35rem 0.55rem", fontWeight: 700, color: TEAL }}>TOTAL</td>
                        <td style={{ border: `1px solid ${BORD}`, padding: "0.35rem 0.55rem", textAlign: "right", fontFamily: "monospace", fontWeight: 700, color: TEAL }}>{f2(res.H_total)}</td>
                        <td style={{ border: `1px solid ${BORD}`, padding: "0.35rem 0.55rem", textAlign: "right", fontFamily: "monospace", fontWeight: 700, color: TEAL }}>{f0(res.Q_heat)}</td>
                        <td style={{ border: `1px solid ${BORD}`, padding: "0.35rem 0.55rem", textAlign: "right", fontFamily: "monospace", fontWeight: 700, color: TEAL }}>100</td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Knapperad */}
              <div style={{ marginTop: "0.75rem", borderTop: `1px solid ${BORD}`, paddingTop: "0.65rem", display: "flex", justifyContent: "flex-end", alignItems: "center", gap: "0.5rem" }}>
                {draftBadge}
                <button
                  onClick={() => exportVarmetapPDF(meta, klima, deler, kbModus, kuldebroer, vent, indre, res)}
                  style={{
                    background: TEAL, color: "#fff", border: "none",
                    borderRadius: "0.45rem", padding: "0.4rem 0.9rem",
                    fontWeight: 600, fontSize: "0.75rem", cursor: "pointer",
                    display: "flex", alignItems: "center", gap: "0.35rem",
                  }}>
                  <span className="material-symbols-outlined" style={{ fontSize: "15px" }}>picture_as_pdf</span>
                  Eksporter PDF
                </button>
              </div>
            </div>

            {/* TEK17 komponent-sjekk */}
            <div style={{ ...CARD, background: cardBg, border: `1px solid ${BORD}` }}>
              <div style={secHeadSt}>TEK17 §14 — Komponentkrav</div>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "0.5rem" }}>
                {deler.map(d => {
                  const u = pN(d.u_verdi);
                  const uMax = TEK17_U[d.type] ?? 0.22;
                  const ok = u !== null && u <= uMax;
                  const bad = u !== null && u > uMax;
                  return (
                    <div key={d.uid} style={{
                      background: bad ? "#fff1f2" : ok ? "#f0fdf4" : "#f8fafc",
                      border: `1px solid ${bad ? "#fca5a5" : ok ? "#86efac" : BORD}`,
                      borderRadius: "0.45rem", padding: "0.45rem 0.7rem",
                      display: "flex", alignItems: "center", justifyContent: "space-between",
                    }}>
                      <span style={{ fontSize: "0.75rem" }}>{d.navn || TEK17_LABELS[d.type]}</span>
                      <span style={{ fontSize: "0.72rem", fontFamily: "monospace", color: bad ? "#b91c1c" : ok ? "#15803d" : "#94a3b8", fontWeight: 600 }}>
                        {u !== null ? `${u} / ≤${uMax}` : `— / ≤${uMax}`}
                      </span>
                    </div>
                  );
                })}
                {/* n50 */}
                {(() => {
                  const n = pN(klima.n50);
                  const ok = n !== null && n <= 1.5;
                  const bad = n !== null && n > 1.5;
                  return (
                    <div style={{
                      background: bad ? "#fff1f2" : ok ? "#f0fdf4" : "#f8fafc",
                      border: `1px solid ${bad ? "#fca5a5" : ok ? "#86efac" : BORD}`,
                      borderRadius: "0.45rem", padding: "0.45rem 0.7rem",
                      display: "flex", alignItems: "center", justifyContent: "space-between",
                    }}>
                      <span style={{ fontSize: "0.75rem" }}>Lufttetthet n50</span>
                      <span style={{ fontSize: "0.72rem", fontFamily: "monospace", color: bad ? "#b91c1c" : ok ? "#15803d" : "#94a3b8", fontWeight: 600 }}>
                        {n !== null ? `${n} h⁻¹ / ≤1,5 h⁻¹` : "— / ≤1,5 h⁻¹"}
                      </span>
                    </div>
                  );
                })()}
                {/* Varmegjenvinning */}
                {(() => {
                  const e = pN(vent.eta);
                  const ok = e !== null && e >= 80;
                  const bad = e !== null && e < 80;
                  return (
                    <div style={{
                      background: bad ? "#fff1f2" : ok ? "#f0fdf4" : "#f8fafc",
                      border: `1px solid ${bad ? "#fca5a5" : ok ? "#86efac" : BORD}`,
                      borderRadius: "0.45rem", padding: "0.45rem 0.7rem",
                      display: "flex", alignItems: "center", justifyContent: "space-between",
                    }}>
                      <span style={{ fontSize: "0.75rem" }}>Varmegjenvinning</span>
                      <span style={{ fontSize: "0.72rem", fontFamily: "monospace", color: bad ? "#b91c1c" : ok ? "#15803d" : "#94a3b8", fontWeight: 600 }}>
                        {e !== null ? `${e}% / ≥80%` : "— / ≥80%"}
                      </span>
                    </div>
                  );
                })()}
              </div>
            </div>
          </>
        )}

        {/* Tom tilstand */}
        {!hasResult && (
          <div style={{ textAlign: "center", padding: "2rem", color: subText, fontSize: "0.85rem" }}>
            <span className="material-symbols-outlined" style={{ fontSize: "40px", display: "block", marginBottom: "0.5rem", opacity: 0.4 }}>
              thermostat
            </span>
            Fyll inn BRA, graddagtall og minst én bygningsdel for å se beregningen.
          </div>
        )}
      </div>
    </div>
  );
}
