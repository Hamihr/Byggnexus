"use client";

import { useState, useEffect, useCallback, useMemo } from "react";
import { onAuthStateChanged, type User } from "firebase/auth";
import { AnimatePresence, motion } from "framer-motion";
import { auth } from "@/lib/firebase";
import { useFirestoreDraft } from "@/hooks/useFirestoreDraft";
import {
  PieChart, Pie, Cell, Tooltip, Legend, ResponsiveContainer,
} from "recharts";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import { drawPDFHeader, PDF_FARGER } from "@/lib/pdfUtils";
import {
  CalculatorLayout, Panel, Field, Input, Select, FieldGrid, TABLE_CONTROL, Button,
  ResultPanel, ResultValue, ResultList, ResultRow, Badge, Alert, EmptyState, Segmented, Icon,
} from "@/components/ui";
import {
  NORSKE_BYER, TEK17_U, TEK17_LABELS, pN, f0, f1, f2, f6, mkDel, mkBru, beregn,
  heatDaysForBy, infFaktorFraTekst, volBraForhold, volBraAdvarsel, uMaxFor, delH, kbProd,
  harResultat, kakeTooltip,
  type Meta, type Klima, type BygningsDel, type KuldeBru, type Ventilasjon, type IndreLaster,
  type VarmetapResultat,
} from "@/lib/beregninger/varmetap";

// Rekkefølge: Transmisjon, Kuldebroer, Infiltrasjon, Ventilasjon — matcher tabell (designsystemets farger)
const PIE_COLORS = ["#071B33", "#FF6500", "#3563F6", "#64748B"];

// Lyse tabellflater i PDF (mist-toner i stedet for teal)
const PDF_ALT: [number, number, number] = [248, 250, 252];
const PDF_CALC = PDF_FARGER.mist;

// ─── PDF Export ───────────────────────────────────────────────────────────────
function exportVarmetapPDF(
  meta: Meta, klima: Klima, deler: BygningsDel[],
  kuldebruModus: "sjablon" | "detaljert", kuldebroer: KuldeBru[],
  vent: Ventilasjon, indre: IndreLaster,
  res: VarmetapResultat,
  valgtBy: string, infiltrasjonFaktor: string,
) {
  if (!res || res.H_total === 0) return;

  const NAVY = PDF_FARGER.navy;
  const INK  = PDF_FARGER.orangeInk;
  const doc  = new jsPDF({ orientation: "portrait", format: "a4" });
  const W    = doc.internal.pageSize.getWidth();
  const PH   = doc.internal.pageSize.getHeight();
  const mg   = 14;
  const dato = meta.dato
    ? meta.dato.split("-").reverse().join(".")
    : new Date().toLocaleDateString("nb-NO");

  const hdr    = () => drawPDFHeader(doc, "Varmetap & Energibehov — TEK17", dato, W);
  const footer = () => {
    doc.setFontSize(7); doc.setTextColor(160, 160, 160);
    doc.text("NS 3031 gradtallsmetode · TEK17 §14", mg, PH - 5);
    doc.text("ByggNexus", W - mg, PH - 5, { align: "right" });
  };

  hdr();
  let y = 25;

  // ── Metadata ──
  doc.setFontSize(8); doc.setTextColor(40, 40, 40);
  const gtKorrStr = res.gt_korr !== 0
    ? `${res.gt_base} Kd/år (ref.) ${res.gt_korr > 0 ? "+" : ""}${res.gt_korr} (korreksjon) = ${f0(res.gt)} Kd/år`
    : `${f0(res.gt)} Kd/år`;

  ([
    ["Prosjekt:",        meta.prosjekt || "—"],
    ["Ansvarlig:",       meta.ansvarlig || "—"],
    ["BRA / Volum:",     `${klima.bra} m² / ${klima.volum} m³`],
    ["By:",              valgtBy || "Manuelt"],
    ["Ute / Inne temp:", `${klima.ute_temp} °C / ${klima.inne_temp} °C  (ΔT = ${res.dT} K)`],
    ["Graddagtall Gt:",  gtKorrStr],
  ] as [string, string][]).forEach(([k, v]) => {
    doc.setFont("helvetica", "bold");   doc.text(k, mg, y);
    doc.setFont("helvetica", "normal"); doc.text(v, 58, y);
    y += 5;
  });
  y += 4;

  // ── Varmetapskomponenter ──
  doc.setFont("helvetica", "bold"); doc.setFontSize(8.5); doc.setTextColor(...NAVY);
  doc.text("Varmetapskomponenter", mg, y); y += 4;
  autoTable(doc, {
    startY: y,
    head: [["Komponent", "H [W/K]", "Q [kWh/år]", "Andel [%]"]],
    body: [
      ["Transmisjon (U×A)",   f2(res.H_T),    f0(res.Q_T),    f2(res.pct_T)    + " %"],
      ["Kuldebroer (ψ×l)",    f2(res.H_kb),   f0(res.Q_kb),   f2(res.pct_kb)   + " %"],
      ["Infiltrasjon",         f2(res.H_inf),  f0(res.Q_inf),  f2(res.pct_inf)  + " %"],
      ["Ventilasjon",          f2(res.H_vent), f0(res.Q_vent), f2(res.pct_vent) + " %"],
      [
        { content: "TOTAL", styles: { fontStyle: "bold" } },
        { content: f2(res.H_total), styles: { fontStyle: "bold" } },
        { content: f0(res.Q_heat),  styles: { fontStyle: "bold" } },
        { content: "100 %",         styles: { fontStyle: "bold" } },
      ],
    ],
    styles:            { fontSize: 8, cellPadding: 2.5 },
    headStyles:        { fillColor: NAVY, textColor: [255, 255, 255], fontStyle: "bold" },
    alternateRowStyles:{ fillColor: PDF_ALT },
    columnStyles:      { 0: { cellWidth: 65 }, 1: { halign: "right" }, 2: { halign: "right" }, 3: { halign: "right" } },
    margin:            { left: mg, right: mg },
    didDrawPage:       () => { hdr(); footer(); },
  });
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  y = (doc as any).lastAutoTable.finalY + 8;

  // ── Bygningsdeler ──
  if (y > PH - 50) { doc.addPage(); hdr(); footer(); y = 25; }
  doc.setFont("helvetica", "bold"); doc.setFontSize(8.5); doc.setTextColor(...NAVY);
  doc.text("Bygningsdeler", mg, y); y += 4;
  autoTable(doc, {
    startY: y,
    head: [["Type", "Navn", "Areal [m²]", "U [W/m²K]", "H [W/K]", "TEK17"]],
    body: deler.map(d => {
      const uMax = TEK17_U[d.type] ?? 0.22;
      const u    = pN(d.u_verdi);
      const h    = (pN(d.areal) !== null && u !== null) ? f2(pN(d.areal)! * u) : "—";
      const ok   = u !== null ? (u <= uMax ? "✓" : `✗ max ${uMax}`) : "—";
      return [TEK17_LABELS[d.type] ?? d.type, d.navn || "—", d.areal || "—", d.u_verdi || "—", h, ok];
    }),
    styles:            { fontSize: 7.5, cellPadding: 2 },
    headStyles:        { fillColor: NAVY, textColor: [255, 255, 255], fontStyle: "bold" },
    alternateRowStyles:{ fillColor: PDF_ALT },
    columnStyles:      { 0: { cellWidth: 30 }, 2: { halign: "right" }, 3: { halign: "right" }, 4: { halign: "right" }, 5: { halign: "center" } },
    margin:            { left: mg, right: mg },
    didDrawPage:       () => { hdr(); footer(); },
  });
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  y = (doc as any).lastAutoTable.finalY + 8;

  // ── Kuldebroer (detaljert) ──
  if (kuldebruModus === "detaljert" && kuldebroer.length > 0) {
    if (y > PH - 50) { doc.addPage(); hdr(); footer(); y = 25; }
    doc.setFont("helvetica", "bold"); doc.setFontSize(8.5); doc.setTextColor(...NAVY);
    doc.text("Kuldebroer — Detaljert (ψ × l)", mg, y); y += 4;
    autoTable(doc, {
      startY: y,
      head: [["Navn / beskrivelse", "ψ [W/mK]", "Lengde l [m]", "ψ×l [W/K]"]],
      body: [
        ...kuldebroer.map(b => {
          const prod = (pN(b.psi) ?? 0) * (pN(b.lengde) ?? 0);
          return [b.navn || "—", b.psi || "—", b.lengde || "—", prod > 0 ? f2(prod) : "—"];
        }),
        [
          { content: "TOTAL H_kb", styles: { fontStyle: "bold" } }, "", "",
          { content: f2(res.H_kb) + " W/K", styles: { fontStyle: "bold" } },
        ],
      ],
      styles:            { fontSize: 7.5, cellPadding: 2 },
      headStyles:        { fillColor: NAVY, textColor: [255, 255, 255], fontStyle: "bold" },
      alternateRowStyles:{ fillColor: PDF_ALT },
      columnStyles:      { 0: { cellWidth: 85 }, 1: { halign: "right" }, 2: { halign: "right" }, 3: { halign: "right" } },
      margin:            { left: mg, right: mg },
      didDrawPage:       () => { hdr(); footer(); },
    });
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    y = (doc as any).lastAutoTable.finalY + 8;
  }

  // ── Infiltrasjon (spreadsheet-tabell) ──
  if (y > PH - 55) { doc.addPage(); hdr(); footer(); y = 25; }
  doc.setFont("helvetica", "bold"); doc.setFontSize(8.5); doc.setTextColor(...NAVY);
  doc.text("Infiltrasjon", mg, y); y += 4;
  autoTable(doc, {
    startY: y,
    head: [["Parameter", "Symbol", "Verdi", "Enhet"]],
    body: [
      ["Tetthetstall",           "n₅₀",   klima.n50,              "h⁻¹"],
      ["Romvolum",               "V",     klima.volum || "—",     "m³"],
      ["Faktor (n₅₀ → n_inf)",  "÷",     infiltrasjonFaktor,      "—"],
      [
        { content: "Reelt infiltrasjonstall", styles: { fillColor: PDF_CALC } },
        { content: "n_inf",   styles: { fillColor: PDF_CALC, fontStyle: "bold", textColor: INK } },
        { content: res.n_inf > 0 ? res.n_inf.toFixed(6).replace(".", ",") : "—",
          styles: { fillColor: PDF_CALC, halign: "right", fontStyle: "bold", textColor: INK } },
        { content: "h⁻¹",    styles: { fillColor: PDF_CALC } },
      ],
      [
        { content: "Varmetapskoeffisient for infiltrasjon", styles: { fillColor: PDF_CALC, fontStyle: "bold" } },
        { content: "H_inf",  styles: { fillColor: PDF_CALC, fontStyle: "bold", textColor: INK } },
        { content: res.H_inf > 0 ? f2(res.H_inf) : "—",
          styles: { fillColor: PDF_CALC, halign: "right", fontStyle: "bold", textColor: INK } },
        { content: "W/K",    styles: { fillColor: PDF_CALC, fontStyle: "bold" } },
      ],
    ],
    styles:       { fontSize: 7.5, cellPadding: 2 },
    headStyles:   { fillColor: NAVY, textColor: [255, 255, 255], fontStyle: "bold" },
    columnStyles: { 1: { halign: "center", fontStyle: "italic" }, 2: { halign: "right" } },
    margin:       { left: mg, right: mg },
    didDrawPage:  () => { hdr(); footer(); },
  });
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  y = (doc as any).lastAutoTable.finalY + 4;
  doc.setFontSize(7.5); doc.setFont("helvetica", "italic"); doc.setTextColor(80, 80, 80);
  doc.text(
    `H_inf = 0,33 × n_inf × V = 0,33 × ${res.n_inf.toFixed(6).replace(".", ",")} × ${klima.volum} = ${f2(res.H_inf)} W/K`,
    mg, y
  );
  y += 8;

  // ── Ventilasjon ──
  if (y > PH - 40) { doc.addPage(); hdr(); footer(); y = 25; }
  doc.setFont("helvetica", "bold"); doc.setFontSize(8.5); doc.setTextColor(...NAVY);
  doc.text("Ventilasjon", mg, y); y += 4;
  autoTable(doc, {
    startY: y,
    head: [["Parameter", "Verdi", "TEK17-krav"]],
    body: [
      ["Luftmengde q_vent",    `${vent.q_vent} m³/h`, "≥ 1,2 m³/h per m² BRA"],
      ["Varmegjenvinning η",   `${vent.eta} %`,        "≥ 80 %"],
      ["Varmetapstall H_vent", `${f2(res.H_vent)} W/K`, `= 0,33 × ${vent.q_vent} × (1 − ${vent.eta}%)`],
    ],
    styles:            { fontSize: 7.5, cellPadding: 2 },
    headStyles:        { fillColor: NAVY, textColor: [255, 255, 255], fontStyle: "bold" },
    alternateRowStyles:{ fillColor: PDF_ALT },
    margin:            { left: mg, right: mg },
    didDrawPage:       () => { hdr(); footer(); },
  });
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  y = (doc as any).lastAutoTable.finalY + 8;

  // ── Indre laster & Gratisvarme ──
  if (y > PH - 45) { doc.addPage(); hdr(); footer(); y = 25; }
  doc.setFont("helvetica", "bold"); doc.setFontSize(8.5); doc.setTextColor(...NAVY);
  doc.text("Indre laster & Gratisvarme", mg, y); y += 4;
  autoTable(doc, {
    startY: y,
    head: [["Post", "Grunnlag", "Q [kWh/år]"]],
    body: [
      ["Personvarme",        `${indre.antall_pers} pers × 80 W × ${indre.timer_dag} h/dag × 365`, f0(res.Q_pers)],
      ["Belysning / utstyr", `${indre.belysning} W/m² × ${klima.bra} m² × ${indre.timer_dag} h/dag × 365`, f0(res.Q_equip)],
      ["Solvarme (glass)",   `${indre.sol_innstraling} kWh/m²·år × ${indre.glass_areal} m² × g=${indre.g_verdi}`, f0(res.Q_sol)],
      [
        { content: "Total gratisvarme (95 % utnyttelse)", styles: { fontStyle: "bold" } }, "",
        { content: `${f0(res.Q_gains)} → ${f0(res.Q_gains * 0.95)} kWh/år netto`, styles: { fontStyle: "bold" } },
      ],
    ],
    styles:            { fontSize: 7.5, cellPadding: 2 },
    headStyles:        { fillColor: NAVY, textColor: [255, 255, 255], fontStyle: "bold" },
    alternateRowStyles:{ fillColor: PDF_ALT },
    margin:            { left: mg, right: mg },
    didDrawPage:       () => { hdr(); footer(); },
  });
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  y = (doc as any).lastAutoTable.finalY + 8;

  // ── Resultatboks ──
  if (y > PH - 68) { doc.addPage(); hdr(); footer(); y = 25; }
  const passed = res.q_net <= res.q_limit && res.q_net > 0;
  doc.setFillColor(passed ? 240 : 255, passed ? 253 : 241, passed ? 244 : 242);
  doc.roundedRect(mg, y, W - 2 * mg, 58, 3, 3, "F");
  doc.setDrawColor(passed ? 22 : 239, passed ? 163 : 68, passed ? 74 : 68);
  doc.setLineWidth(0.5);
  doc.roundedRect(mg, y, W - 2 * mg, 58, 3, 3, "S");

  doc.setTextColor(...INK); doc.setFont("helvetica", "bold"); doc.setFontSize(13);
  doc.text(`q_net = ${f2(res.q_net)} kWh/m²·år`, W / 2, y + 12, { align: "center" });
  doc.setFontSize(8); doc.setFont("helvetica", "normal"); doc.setTextColor(60, 60, 60);
  doc.text(`Netto: ${f0(res.Q_net)} kWh/år  |  Brutto: ${f0(res.Q_heat)} kWh/år  |  TEK17-grense: ${f2(res.q_limit)} kWh/m²·år`, W / 2, y + 20, { align: "center" });
  doc.setFontSize(9.5); doc.setFont("helvetica", "bold");
  doc.setTextColor(passed ? 21 : 185, passed ? 128 : 28, passed ? 61 : 28);
  doc.text(passed ? "✓ Tilfredsstiller TEK17 §14-2" : "✗ Overskrider TEK17 §14-2-grensen", W / 2, y + 30, { align: "center" });
  doc.setDrawColor(...PDF_FARGER.orange); doc.setLineWidth(0.2);
  doc.line(mg + 4, y + 35, W - mg - 4, y + 35);
  doc.setTextColor(...INK); doc.setFont("helvetica", "bold"); doc.setFontSize(11);
  doc.text(`P_dim = ${f0(res.P_dim)} W  (${f1(res.P_dim / 1000)} kW)`, W / 2, y + 44, { align: "center" });
  doc.setFontSize(8); doc.setFont("helvetica", "normal"); doc.setTextColor(80, 80, 80);
  doc.text(`${Math.round(res.p_dim)} W/m²  |  ΔT = ${res.dT} K (${klima.inne_temp} °C − ${klima.ute_temp} °C)`, W / 2, y + 52, { align: "center" });

  // ── Oppsummering (slutt-tabell) ──
  y += 66; // resultatboks-høyde (58) + margin (8)
  if (y > PH - 70) { doc.addPage(); hdr(); y = 25; }
  doc.setFont("helvetica", "bold"); doc.setFontSize(8.5); doc.setTextColor(...NAVY);
  doc.text("Oppsummering — Varmetapskomponenter", mg, y); y += 4;
  autoTable(doc, {
    startY: y,
    head: [["Komponent", "H [W/K]", "Q [kWh/år]", "Andel [%]"]],
    body: [
      ["Transmisjon",  f2(res.H_T),    f0(res.Q_T),    f2(res.pct_T)    + " %"],
      ["Kuldebroer",   f2(res.H_kb),   f0(res.Q_kb),   f2(res.pct_kb)   + " %"],
      ["Infiltrasjon", f2(res.H_inf),  f0(res.Q_inf),  f2(res.pct_inf)  + " %"],
      ["Ventilasjon",  f2(res.H_vent), f0(res.Q_vent), f2(res.pct_vent) + " %"],
      [
        { content: "TOTAL", styles: { fontStyle: "bold" } },
        { content: f2(res.H_total), styles: { fontStyle: "bold" } },
        { content: f0(res.Q_heat),  styles: { fontStyle: "bold" } },
        { content: "100 %",         styles: { fontStyle: "bold" } },
      ],
    ],
    styles:            { fontSize: 8.5, cellPadding: 3 },
    headStyles:        { fillColor: NAVY, textColor: [255, 255, 255], fontStyle: "bold" },
    alternateRowStyles:{ fillColor: PDF_ALT },
    columnStyles:      { 0: { cellWidth: 68 }, 1: { halign: "right" }, 2: { halign: "right" }, 3: { halign: "right" } },
    margin:            { left: mg, right: mg },
    didDrawPage:       () => { hdr(); footer(); },
  });

  footer();
  const safeName = (meta.prosjekt || "varmetap").replace(/[^a-zA-Z0-9æøåÆØÅ]/g, "_");
  doc.save(`${safeName}_varmetap_${dato.replace(/\./g, "-")}.pdf`);
}

// ─── Små visningshjelpere ─────────────────────────────────────────────────────
const ROW_MOTION = {
  initial: { opacity: 0, y: -4 },
  animate: { opacity: 1, y: 0 },
  exit: { opacity: 0 },
  transition: { duration: 0.15 },
} as const;

/** Kravrad i TEK17-komponentsjekken: grønn = ok, rød = brudd, nøytral = ikke utfylt. */
function KravRad({ label, verdi, ok, bad }: { label: string; verdi: string; ok: boolean; bad: boolean }) {
  const box = bad ? "bg-danger-50 border-danger/25" : ok ? "bg-ok-50 border-ok/25" : "bg-mist border-line";
  const txt = bad ? "text-danger" : ok ? "text-ok" : "text-steel";
  return (
    <li className={`flex items-center justify-between gap-3 rounded-md border px-3 py-2 ${box}`}>
      <span className="text-[0.8125rem] text-navy min-w-0 truncate">{label}</span>
      <span className={`num text-[0.75rem] font-semibold whitespace-nowrap ${txt}`}>
        <span className="sr-only">{bad ? "Ikke oppfylt: " : ok ? "Oppfylt: " : ""}</span>
        {verdi}
      </span>
    </li>
  );
}

// ─── Hoved-komponent ──────────────────────────────────────────────────────────
export default function VarmetapsKalkulator() {
  const [user, setUser] = useState<User | null>(null);
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, setUser);
    return () => unsub();
  }, []);

  // ── State ──
  const [meta, setMeta] = useState<Meta>({
    prosjekt: "", dato: new Date().toLocaleDateString("sv-SE") /* lokal dato ÅÅÅÅ-MM-DD (toISOString gir UTC) */, ansvarlig: "",
  });
  const [klima, setKlima] = useState<Klima>({
    bra: "", volum: "", ute_temp: "-15", inne_temp: "20", gt: "4000", n50: "1.5",
  });
  const [valgtBy, setValgtBy]                 = useState<string>("");
  const [infiltrasjonFaktor, setInfiltrasjonFaktor] = useState<string>("20");
  const [deler, setDeler]   = useState<BygningsDel[]>([
    { uid: 1, type: "vegg",  navn: "Yttervegg",    areal: "", u_verdi: "" },
    { uid: 2, type: "tak",   navn: "Tak",           areal: "", u_verdi: "" },
    { uid: 3, type: "gulv",  navn: "Gulv mot mark", areal: "", u_verdi: "" },
    { uid: 4, type: "vindu", navn: "Vinduer/Dører", areal: "", u_verdi: "" },
  ]);
  const [nextDelUid, setNextDelUid] = useState(5);
  const [kbModus, setKbModus]       = useState<"sjablon" | "detaljert">("sjablon");
  const [kuldebroer, setKuldebroer] = useState<KuldeBru[]>([{ uid: 1, navn: "", psi: "", lengde: "" }]);
  const [nextKbUid, setNextKbUid]   = useState(2);
  const [vent, setVent]             = useState<Ventilasjon>({ q_vent: "", eta: "80" });
  const [indre, setIndre]           = useState<IndreLaster>({
    antall_pers: "2", timer_dag: "16", belysning: "4",
    g_verdi: "0.5", glass_areal: "", sol_innstraling: "400",
  });
  const [fieldMode, setFieldMode]       = useState(false);
  const [visNullstill, setVisNullstill] = useState(false);

  // heatDays avledet fra valgtBy
  const heatDays = useMemo(() => heatDaysForBy(valgtBy), [valgtBy]);

  // ── Beregning ──
  const infFaktorNum = useMemo(() => infFaktorFraTekst(infiltrasjonFaktor), [infiltrasjonFaktor]);
  const res = useMemo(
    () => beregn(klima, deler, kbModus, kuldebroer, vent, indre, heatDays, infFaktorNum),
    [klima, deler, kbModus, kuldebroer, vent, indre, heatDays, infFaktorNum]
  );
  const hasResult = harResultat(res, klima.bra);

  // BRA/volum validering
  const volBraRatio = useMemo(() => volBraForhold(klima.bra, klima.volum), [klima.bra, klima.volum]);
  const volBraWarning = volBraAdvarsel(volBraRatio);

  // ── Draft data ──
  const draftData = useMemo(() => ({
    meta, klima, deler, nextDelUid, kbModus, kuldebroer, nextKbUid,
    vent, indre, valgtBy, infiltrasjonFaktor,
  }), [meta, klima, deler, nextDelUid, kbModus, kuldebroer, nextKbUid,
      vent, indre, valgtBy, infiltrasjonFaktor]);

  const handleDraftLoad = useCallback((d: Partial<typeof draftData>) => {
    if (d.meta)       setMeta(d.meta);
    if (d.klima)      setKlima(d.klima);
    if (d.deler)      setDeler(d.deler);
    if (d.nextDelUid) setNextDelUid(d.nextDelUid);
    if (d.kbModus)    setKbModus(d.kbModus);
    if (d.kuldebroer) setKuldebroer(d.kuldebroer);
    if (d.nextKbUid)  setNextKbUid(d.nextKbUid);
    if (d.vent)       setVent(d.vent);
    if (d.indre)      setIndre(d.indre);
    if (d.valgtBy !== undefined)           setValgtBy(d.valgtBy);
    if (d.infiltrasjonFaktor !== undefined) setInfiltrasjonFaktor(d.infiltrasjonFaktor);
  }, []);

  const draftStatus = useFirestoreDraft("varmetap", user?.uid ?? null, draftData, handleDraftLoad);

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

  // ── Nullstill ──
  const nullstill = useCallback(() => {
    setMeta({ prosjekt: "", dato: new Date().toLocaleDateString("sv-SE") /* lokal dato ÅÅÅÅ-MM-DD (toISOString gir UTC) */, ansvarlig: "" });
    setKlima({ bra: "", volum: "", ute_temp: "-15", inne_temp: "20", gt: "4000", n50: "1.5" });
    setValgtBy(""); setInfiltrasjonFaktor("20");
    setDeler([
      { uid: 1, type: "vegg",  navn: "Yttervegg",    areal: "", u_verdi: "" },
      { uid: 2, type: "tak",   navn: "Tak",           areal: "", u_verdi: "" },
      { uid: 3, type: "gulv",  navn: "Gulv mot mark", areal: "", u_verdi: "" },
      { uid: 4, type: "vindu", navn: "Vinduer/Dører", areal: "", u_verdi: "" },
    ]);
    setNextDelUid(5);
    setKbModus("sjablon");
    setKuldebroer([{ uid: 1, navn: "", psi: "", lengde: "" }]);
    setNextKbUid(2);
    setVent({ q_vent: "", eta: "80" });
    setIndre({ antall_pers: "2", timer_dag: "16", belysning: "4", g_verdi: "0.5", glass_areal: "", sol_innstraling: "400" });
    try { sessionStorage.removeItem("varmetap-v1"); } catch { /* ignore */ }
    setVisNullstill(false);
  }, []);

  // Nullstill-dialog: Esc lukker
  useEffect(() => {
    if (!visNullstill) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setVisNullstill(false); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [visNullstill]);

  // ── Handlers ──
  const updateDel = (idx: number, field: keyof BygningsDel, val: string) =>
    setDeler(ds => ds.map((d, i) => i === idx ? { ...d, [field]: val } : d));
  const addDel    = () => { setDeler(ds => [...ds, mkDel(nextDelUid)]); setNextDelUid(n => n + 1); };
  const removeDel = (uid: number) => setDeler(ds => ds.filter(d => d.uid !== uid));

  const updateKb = (idx: number, field: keyof KuldeBru, val: string) =>
    setKuldebroer(bs => bs.map((b, i) => i === idx ? { ...b, [field]: val } : b));
  const addKb    = () => { setKuldebroer(bs => [...bs, mkBru(nextKbUid)]); setNextKbUid(n => n + 1); };
  const removeKb = (uid: number) => setKuldebroer(bs => bs.filter(b => b.uid !== uid));

  const velgBy = useCallback((byNavn: string) => {
    setValgtBy(byNavn);
    const by = NORSKE_BYER.find(b => b.navn === byNavn);
    if (by) setKlima(kl => ({ ...kl, gt: String(by.gt) }));
  }, []);

  const eksporter = () => exportVarmetapPDF(meta, klima, deler, kbModus, kuldebroer, vent, indre, res, valgtBy, infiltrasjonFaktor);

  // ── Draft badge ──
  const draftBadge = draftStatus === "saving"
    ? <span className="text-[0.75rem] text-steel" role="status">Lagrer…</span>
    : draftStatus === "saved"
    ? <Badge tone="ok" icon="check">Lagret</Badge>
    : null;

  // ── n_inf display verdi ──
  const nInfDisplay = res.n_inf > 0 ? f6(res.n_inf) : "—";
  const nInfFormel  = res.n_inf > 0
    ? `= 0,33 × ${f6(res.n_inf)} × ${klima.volum || "—"} = `
    : "";

  const n50Over = pN(klima.n50) !== null && pN(klima.n50)! > 1.5;
  const etaUnder = pN(vent.eta) !== null && pN(vent.eta)! < 80;
  const valgtByData = NORSKE_BYER.find(b => b.navn === valgtBy);

  // ── Resultat (høyre kolonne) ──
  const resultat = (
    <>
      <ResultPanel
        title="Resultat"
        actions={hasResult ? <Badge tone={res.passed ? "ok" : "danger"} icon={res.passed ? "check_circle" : "cancel"}>TEK17 § 14</Badge> : undefined}
      >
        {hasResult ? (
          <div className="flex flex-col gap-5">
            <ResultValue
              label="Dimensjonerende effektbehov P_dim"
              value={f1(res.P_dim / 1000)}
              unit="kW"
              tone="primary"
              sub={<span className="num">{Math.round(res.p_dim)} W/m² · ΔT = {res.dT} K ({klima.inne_temp}°C − {klima.ute_temp}°C)</span>}
            />
            <div className={`rounded-lg border px-3.5 py-3 ${res.passed ? "bg-ok-50 border-ok/25" : "bg-danger-50 border-danger/25"}`}>
              <p className={`mb-2 text-[0.6875rem] font-semibold uppercase tracking-[0.08em] ${res.passed ? "text-ok" : "text-danger"}`}>
                TEK17 §14 — {res.passed ? "TILFREDSSTILT" : "IKKE TILFREDSSTILT"}
              </p>
              <ResultValue
                label="Netto energibehov"
                value={f2(res.q_net)}
                unit="kWh/m²·år"
                tone={res.passed ? "ok" : "danger"}
                size="md"
                sub={<>Grense for enebolig: ≤ <span className="num">{f2(res.q_limit)}</span> kWh/m²·år</>}
              />
            </div>
            <ResultList>
              <ResultRow label="Årlig energibehov, brutto (Q_brutto)" value={f0(res.Q_heat)} unit="kWh/år" strong />
              <ResultRow label="Årlig energibehov, netto (Q_netto)" value={f0(res.Q_net)} unit="kWh/år" />
              <ResultRow label="Varmetapstall H_total" value={f2(res.H_total)} unit="W/K" />
              <ResultRow label="Gratisvarme" value={f0(res.Q_gains)} unit="kWh/år" />
            </ResultList>
            {res.gt_korr !== 0 && (
              <p className="text-[0.75rem] text-steel italic">
                Gt brukt: <span className="num">{f0(res.gt)}</span> Kd/år (korrigert fra {res.gt_base} for T_inne={klima.inne_temp}°C
                med {heatDays} oppvarmingsdager{valgtBy ? "" : " — standardverdi når ingen by er valgt"})
              </p>
            )}

            {/* Fordeling — kakediagram + tabell */}
            <div>
              <h3 className="text-[0.8125rem] font-semibold mb-2">Varmetap per komponent — Brutto</h3>
              <div className="h-[240px]">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie data={res.pieData} dataKey="value" nameKey="name" cx="50%" cy="50%"
                      outerRadius={80} innerRadius={40}
                      // eslint-disable-next-line @typescript-eslint/no-explicit-any
                      label={({ percent }: any) => `${((percent ?? 0) * 100).toFixed(0)}%`}
                      labelLine={false}>
                      {res.pieData.map((entry, idx) => {
                        const colorMap: Record<string, string> = {
                          Transmisjon: PIE_COLORS[0], Kuldebroer: PIE_COLORS[1],
                          Infiltrasjon: PIE_COLORS[2], Ventilasjon: PIE_COLORS[3],
                        };
                        return <Cell key={idx} fill={colorMap[entry.name] ?? PIE_COLORS[idx % PIE_COLORS.length]} />;
                      })}
                    </Pie>
                    {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
                    <Tooltip formatter={(v: any) => [kakeTooltip(v, res.Q_heat), ""]} />
                    <Legend />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="overflow-x-auto mt-2">
                <table className="bn-table">
                  <caption className="sr-only">Varmetap per komponent</caption>
                  <thead>
                    <tr>
                      {["Komponent", "H [W/K]", "Q [kWh/år]", "%"].map((h, i) => (
                        <th key={i} scope="col" className={i > 0 ? "!text-right" : ""}>{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {[
                      ["Transmisjon", PIE_COLORS[0], res.H_T,    res.Q_T,    res.pct_T],
                      ["Kuldebroer",  PIE_COLORS[1], res.H_kb,   res.Q_kb,   res.pct_kb],
                      ["Infiltrasjon",PIE_COLORS[2], res.H_inf,  res.Q_inf,  res.pct_inf],
                      ["Ventilasjon", PIE_COLORS[3], res.H_vent, res.Q_vent, res.pct_vent],
                    ].map(([lbl, color, H, Q, pct], i) => (
                      <tr key={i}>
                        <td>
                          <span className="flex items-center gap-1.5">
                            <span className="inline-block w-2.5 h-2.5 rounded-sm shrink-0" style={{ background: color as string }} aria-hidden />
                            {lbl as string}
                          </span>
                        </td>
                        <td className="num text-right">{f2(H as number)}</td>
                        <td className="num text-right">{f0(Q as number)}</td>
                        <td className="num text-right">{f2(pct as number)}</td>
                      </tr>
                    ))}
                    <tr className="bg-mist font-semibold">
                      <td>TOTAL</td>
                      <td className="num text-right">{f2(res.H_total)}</td>
                      <td className="num text-right text-orange-ink">{f0(res.Q_heat)}</td>
                      <td className="num text-right">100</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2 pt-3 border-t border-line">
              {draftBadge}
              <Button variant="primary" icon="picture_as_pdf" onClick={eksporter}>Eksporter PDF</Button>
            </div>
          </div>
        ) : (
          <EmptyState icon="thermostat" title="Ingen beregning ennå">
            Fyll inn BRA, graddagtall og minst én bygningsdel for å se beregningen.
          </EmptyState>
        )}
      </ResultPanel>

      {hasResult && (
        <Panel title="TEK17 §14 — Komponentkrav" icon="rule">
          <ul className="flex flex-col gap-2">
            {deler.map(d => {
              const u = pN(d.u_verdi); const uMax = TEK17_U[d.type] ?? 0.22;
              const ok = u !== null && u <= uMax; const bad = u !== null && u > uMax;
              return <KravRad key={d.uid} label={d.navn || TEK17_LABELS[d.type]} ok={ok} bad={bad}
                verdi={u !== null ? `${u} / ≤${uMax}` : `— / ≤${uMax}`} />;
            })}
            {(() => {
              const n = pN(klima.n50); const ok = n !== null && n <= 1.5; const bad = n !== null && n > 1.5;
              return <KravRad label="Lufttetthet n50" ok={ok} bad={bad} verdi={n !== null ? `${n} h⁻¹ / ≤1,5 h⁻¹` : "— / ≤1,5 h⁻¹"} />;
            })()}
            {(() => {
              const e = pN(vent.eta); const ok = e !== null && e >= 80; const bad = e !== null && e < 80;
              return <KravRad label="Varmegjenvinning" ok={ok} bad={bad} verdi={e !== null ? `${e}% / ≥80%` : "— / ≥80%"} />;
            })()}
          </ul>
        </Panel>
      )}
    </>
  );

  // ─────────────────────────────────────────────────────────────────────────────
  return (
    <>
      {/* ── Nullstill-dialog ── */}
      <AnimatePresence>
        {visNullstill && (
          <motion.div
            key="nullstill"
            className="fixed inset-0 z-[1000] grid place-items-center bg-navy/50 p-4"
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.15 }}
            onClick={() => setVisNullstill(false)}
          >
            <motion.div
              role="dialog" aria-modal="true" aria-labelledby="vt-nullstill-tittel" aria-describedby="vt-nullstill-tekst"
              className="w-full max-w-sm rounded-xl bg-paper p-6 shadow-pop"
              initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 8 }} transition={{ duration: 0.15 }}
              onClick={e => e.stopPropagation()}
            >
              <h2 id="vt-nullstill-tittel" className="text-base font-bold">Nullstill kalkulator?</h2>
              <p id="vt-nullstill-tekst" className="mt-2 text-[0.8125rem] text-steel leading-relaxed">
                Alle feltene og beregningene vil bli slettet. Dette kan ikke angres.
              </p>
              <div className="mt-5 flex justify-end gap-2">
                <Button autoFocus variant="secondary" onClick={() => setVisNullstill(false)}>Avbryt</Button>
                <Button variant="danger" icon="restart_alt" onClick={nullstill}>Ja, nullstill</Button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* shortcut: felt-modus er en invertert (mørk) visning via CSS-filter, ikke egne mørke tokens; bytt til ekte mørkt tema når designsystemet får det */}
      <div className="transition-[filter] duration-200" style={fieldMode ? { filter: "invert(1) hue-rotate(180deg)" } : undefined}>
        <CalculatorLayout
          actions={
            <>
              {draftBadge}
              <Button variant="ghost" icon={fieldMode ? "light_mode" : "dark_mode"} aria-pressed={fieldMode} onClick={() => setFieldMode(f => !f)}>
                {fieldMode ? "Felt-modus PÅ" : "Felt"}
              </Button>
              <Button variant="ghost" icon="restart_alt" onClick={() => setVisNullstill(true)}>Nullstill</Button>
              <Button variant="primary" icon="picture_as_pdf" disabled={!hasResult} onClick={() => hasResult && eksporter()}>
                {hasResult ? "Eksporter PDF" : "PDF (fyll inn data)"}
              </Button>
            </>
          }
          result={resultat}
        >
          {/* ── Prosjektinformasjon ── */}
          <Panel title="Prosjektinformasjon" icon="folder">
            <FieldGrid>
              <Field label="Prosjektnavn">
                <Input value={meta.prosjekt} onChange={e => setMeta(m => ({ ...m, prosjekt: e.target.value }))} placeholder="Prosjektnavn" />
              </Field>
              <Field label="Dato">
                <Input type="date" value={meta.dato} onChange={e => setMeta(m => ({ ...m, dato: e.target.value }))} />
              </Field>
              <Field label="Ansvarlig" className="sm:col-span-2">
                <Input value={meta.ansvarlig} onChange={e => setMeta(m => ({ ...m, ansvarlig: e.target.value }))} placeholder="Navn" />
              </Field>
            </FieldGrid>
          </Panel>

          {/* ── Klimadata & geometri ── */}
          <Panel title="Klimadata og bygningsgeometri" icon="partly_cloudy_day"
            description="Velg by for å fylle inn graddagstall automatisk, eller skriv inn egne verdier.">
            <div className="flex flex-col gap-4">
              <Field label="By / klimasone"
                hint={valgtByData ? `${valgtByData.heatDays} oppvarmingsdager` : "Typiske Gt (NS 3031, T_inne = 17 °C): Oslo ≈ 4 000 · Bergen ≈ 3 600 · Trondheim ≈ 4 400 · Tromsø ≈ 5 200 Kd/år"}>
                <Select value={valgtBy} onChange={e => velgBy(e.target.value)}>
                  <option value="">— Velg by (auto-fyll Gt) —</option>
                  {NORSKE_BYER.map(b => (
                    <option key={b.navn} value={b.navn}>{b.navn} — Gt {b.gt} Kd/år</option>
                  ))}
                </Select>
              </Field>
              <FieldGrid cols={3}>
                {([
                  ["bra",      "BRA",                   "150",  "m²"],
                  ["volum",    "Oppvarmet volum",       "375",  "m³"],
                  ["gt",       "Graddagtall Gt",        "4000", "Kd/år"],
                  ["ute_temp", "Dim. utetemperatur",    "-15",  "°C"],
                  ["inne_temp","Innetemperatur",        "20",   "°C"],
                ] as [keyof Klima, string, string, string][]).map(([k, lbl, ph, unit]) => (
                  <Field key={k} label={lbl}>
                    <Input inputMode="decimal" unit={unit} value={klima[k]}
                      onChange={e => setKlima(kl => ({ ...kl, [k]: e.target.value }))}
                      placeholder={ph} />
                  </Field>
                ))}
              </FieldGrid>

              {/* Gt-korreksjon info */}
              {pN(klima.inne_temp) !== null && pN(klima.inne_temp) !== 17 && pN(klima.gt) !== null && (
                <Alert tone="info" title={`Gt-korreksjon for T_inne = ${klima.inne_temp} °C`}>
                  <span className="num">{klima.gt}</span> (ref. 17°C) {res.gt_korr >= 0 ? "+" : ""}<span className="num">{f0(res.gt_korr)}</span> ={" "}
                  <strong className="num text-orange-ink">{f0(res.gt)} Kd/år</strong> (brukes i beregningen)
                </Alert>
              )}

              {/* BRA/volum advarsel */}
              {volBraWarning && (
                <Alert tone="warn">
                  Volum/BRA = <span className="num">{f1(volBraRatio!)}</span> — typisk bolig: 2,2–3,5. Sjekk at målene er riktige.
                </Alert>
              )}
            </div>
          </Panel>

          {/* ── Bygningsdeler (transmisjon) ── */}
          <Panel title="Bygningsdeler (transmisjon)" icon="home"
            description="Røde U-verdier overskrider TEK17-krav."
            actions={<span className="num text-[0.8125rem] font-semibold text-orange-ink whitespace-nowrap">H_T = {f2(res.H_T)} W/K</span>}>
            <div className="overflow-x-auto -mx-4 sm:-mx-5 px-4 sm:px-5">
              <table className="bn-table min-w-[620px]">
                <caption className="sr-only">Bygningsdeler med areal og U-verdi</caption>
                <thead>
                  <tr>
                    <th scope="col">Type</th>
                    <th scope="col">Navn</th>
                    <th scope="col" className="!text-right">Areal [m²]</th>
                    <th scope="col" className="!text-right">U-verdi [W/m²K]</th>
                    <th scope="col" className="!text-right">H = U×A [W/K]</th>
                    <th scope="col" className="w-12"><span className="sr-only">Handlinger</span></th>
                  </tr>
                </thead>
                <tbody>
                  <AnimatePresence initial={false}>
                    {deler.map((d, i) => {
                      const hti   = delH(d);
                      const uMax  = uMaxFor(d.type);
                      const uOver = pN(d.u_verdi) !== null && pN(d.u_verdi)! > uMax;
                      const rad   = d.navn || TEK17_LABELS[d.type];
                      return (
                        <motion.tr key={d.uid} {...ROW_MOTION}>
                          <td className="min-w-[8.5rem]">
                            <select aria-label={`Type, rad ${i + 1}`} className={TABLE_CONTROL} value={d.type} onChange={e => updateDel(i, "type", e.target.value)}>
                              {Object.entries(TEK17_LABELS).map(([v, l]) => (
                                <option key={v} value={v}>{l}</option>
                              ))}
                            </select>
                          </td>
                          <td className="min-w-[9rem]">
                            <input aria-label={`Navn, rad ${i + 1}`} className={TABLE_CONTROL} value={d.navn} onChange={e => updateDel(i, "navn", e.target.value)} placeholder={TEK17_LABELS[d.type]} />
                          </td>
                          <td>
                            <input aria-label={`Areal for ${rad} [m²]`} inputMode="decimal" className={`${TABLE_CONTROL} num text-right`} value={d.areal} onChange={e => updateDel(i, "areal", e.target.value)} placeholder="0.0" />
                          </td>
                          <td>
                            <input aria-label={`U-verdi for ${rad} [W/m²K]`} inputMode="decimal" aria-invalid={uOver || undefined}
                              aria-describedby={uOver ? `vt-u-${d.uid}` : undefined}
                              className={`${TABLE_CONTROL} num text-right ${uOver ? "!border-danger" : ""}`}
                              value={d.u_verdi} onChange={e => updateDel(i, "u_verdi", e.target.value)} placeholder={`≤${uMax}`} />
                            {uOver && <p id={`vt-u-${d.uid}`} className="mt-0.5 text-[0.6875rem] text-danger text-right">Maks {uMax} W/m²K</p>}
                          </td>
                          <td className="num text-right font-semibold text-orange-ink">
                            {hti > 0 ? f2(hti) : "—"}
                          </td>
                          <td className="text-center !px-1">
                            <button type="button" onClick={() => removeDel(d.uid)} aria-label={`Slett bygningsdel ${rad}`}
                              className="grid place-items-center w-10 h-10 rounded-md text-steel hover:text-danger hover:bg-danger-50 transition-colors">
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
            <div className="mt-4">
              <Button variant="secondary" icon="add" onClick={addDel}>Legg til bygningsdel</Button>
            </div>
          </Panel>

          {/* ── Kuldebroer ── */}
          <Panel title="Kuldebroer" icon="ac_unit"
            actions={<span className="num text-[0.8125rem] font-semibold text-orange-ink whitespace-nowrap">H_kb = {f2(res.H_kb)} W/K</span>}>
            <Segmented
              label="Metode for kuldebroer"
              value={kbModus}
              onChange={setKbModus}
              options={[
                { value: "sjablon", label: "Sjablon (0,03 W/m²K)" },
                { value: "detaljert", label: "Detaljert (ψ × l)" },
              ]}
            />
            <AnimatePresence mode="wait" initial={false}>
              <motion.div key={kbModus} className="mt-4"
                initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.15 }}>
                {kbModus === "sjablon" ? (
                  <div className="rounded-lg bg-mist border border-line px-3.5 py-3 text-[0.8125rem]">
                    <span className="font-semibold text-navy">Sjablonverdi:</span>
                    <span className="ml-2 text-steel-700">
                      H_kb = 0,03 × BRA = 0,03 × <span className="num font-semibold text-navy">{pN(klima.bra) ?? "—"}</span> = <span className="num font-semibold text-orange-ink">{f2(res.H_kb)} W/K</span>
                    </span>
                    <p className="mt-1 text-[0.75rem] text-steel">Forenklet metode iht. TEK17 §14-3 — bytt til Detaljert for nøyaktig beregning per kuldebru.</p>
                  </div>
                ) : (
                  <>
                    <div className="overflow-x-auto -mx-4 sm:-mx-5 px-4 sm:px-5">
                      <table className="bn-table min-w-[520px]">
                        <caption className="sr-only">Kuldebroer med ψ-verdi og lengde</caption>
                        <thead>
                          <tr>
                            <th scope="col">Navn / beskrivelse</th>
                            <th scope="col" className="!text-right">ψ [W/mK]</th>
                            <th scope="col" className="!text-right">Lengde l [m]</th>
                            <th scope="col" className="!text-right">ψ×l [W/K]</th>
                            <th scope="col" className="w-12"><span className="sr-only">Handlinger</span></th>
                          </tr>
                        </thead>
                        <tbody>
                          <AnimatePresence initial={false}>
                            {kuldebroer.map((b, i) => {
                              const prod = kbProd(b);
                              return (
                                <motion.tr key={b.uid} {...ROW_MOTION}>
                                  <td className="min-w-[10rem]"><input aria-label={`Navn, kuldebru ${i + 1}`} className={TABLE_CONTROL} value={b.navn} onChange={e => updateKb(i, "navn", e.target.value)} placeholder="Fundamentkant, hjørne…" /></td>
                                  <td><input aria-label={`ψ-verdi, kuldebru ${i + 1} [W/mK]`} inputMode="decimal" className={`${TABLE_CONTROL} num text-right`} value={b.psi} onChange={e => updateKb(i, "psi", e.target.value)} placeholder="0.000" /></td>
                                  <td><input aria-label={`Lengde, kuldebru ${i + 1} [m]`} inputMode="decimal" className={`${TABLE_CONTROL} num text-right`} value={b.lengde} onChange={e => updateKb(i, "lengde", e.target.value)} placeholder="0.0" /></td>
                                  <td className="num text-right font-semibold text-orange-ink">{prod > 0 ? f2(prod) : "—"}</td>
                                  <td className="text-center !px-1">
                                    <button type="button" onClick={() => removeKb(b.uid)} aria-label={`Slett kuldebru ${i + 1}`}
                                      className="grid place-items-center w-10 h-10 rounded-md text-steel hover:text-danger hover:bg-danger-50 transition-colors">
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
                    <div className="mt-4">
                      <Button variant="secondary" icon="add" onClick={addKb}>Legg til kuldebru</Button>
                    </div>
                  </>
                )}
              </motion.div>
            </AnimatePresence>
          </Panel>

          {/* ── Infiltrasjon (regneark-tabell) ── */}
          <Panel title="Infiltrasjonsvarmetap" icon="air">
            <div className="overflow-x-auto -mx-4 sm:-mx-5 px-4 sm:px-5">
              <table className="bn-table min-w-[420px]">
                <caption className="sr-only">Infiltrasjon: n50, volum, faktor og resultat</caption>
                <thead>
                  <tr>
                    <th scope="col" className="w-[45%]">Parameter</th>
                    <th scope="col" className="w-[13%]">Symbol</th>
                    <th scope="col" className="w-[28%] !text-right">Verdi</th>
                    <th scope="col" className="w-[14%]">Enhet</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td><label htmlFor="vt-n50">Tetthetstall</label></td>
                    <td className="num font-semibold">n₅₀</td>
                    <td className="text-right">
                      <input id="vt-n50" inputMode="decimal" aria-invalid={n50Over || undefined} aria-describedby={n50Over ? "vt-n50-err" : undefined}
                        className={`${TABLE_CONTROL} num text-right max-w-[120px] ml-auto block ${n50Over ? "!border-danger" : ""}`}
                        value={klima.n50}
                        onChange={e => setKlima(kl => ({ ...kl, n50: e.target.value }))}
                        placeholder="1.5" />
                      {n50Over && <p id="vt-n50-err" className="mt-0.5 text-[0.6875rem] text-danger">↑ TEK17-krav ≤ 1,5</p>}
                    </td>
                    <td className="num">h⁻¹</td>
                  </tr>
                  <tr>
                    <td>Romvolum</td>
                    <td className="num font-semibold">V</td>
                    <td className={`text-right ${pN(klima.volum) ? "num font-semibold" : "text-steel text-[0.75rem]"}`}>
                      {pN(klima.volum) ? klima.volum : "— (fyll inn i Klimadata)"}
                    </td>
                    <td className="num">m³</td>
                  </tr>
                  <tr>
                    <td><label htmlFor="vt-faktor">Faktor for å bestemme n_inf</label></td>
                    <td className="num font-semibold">÷</td>
                    <td className="text-right">
                      <input id="vt-faktor" inputMode="decimal" aria-describedby="vt-faktor-hint"
                        className={`${TABLE_CONTROL} num text-right max-w-[120px] ml-auto block`}
                        value={infiltrasjonFaktor}
                        onChange={e => setInfiltrasjonFaktor(e.target.value)}
                        placeholder="20" />
                      <p id="vt-faktor-hint" className="mt-0.5 text-[0.6875rem] text-steel">NS 3031: 15–25</p>
                    </td>
                    <td>—</td>
                  </tr>
                  <tr className="bg-orange-50">
                    <td>Reelt infiltrasjonstall</td>
                    <td className="num font-bold">n_inf</td>
                    <td className="num text-right font-bold text-orange-ink">{nInfDisplay}</td>
                    <td className="num">h⁻¹</td>
                  </tr>
                  <tr className="bg-orange-50">
                    <td className="font-semibold">Varmetapskoeffisient for infiltrasjon</td>
                    <td className="num font-bold">H_inf</td>
                    <td className="num text-right font-bold text-orange-ink text-[0.9375rem]">{res.H_inf > 0 ? f2(res.H_inf) : "—"}</td>
                    <td className="num font-semibold">W/K</td>
                  </tr>
                </tbody>
              </table>
            </div>
            {/* Formel-linje */}
            <p className="mt-3 num text-[0.8125rem] text-steel break-words">
              H_inf = 0,33 × n_inf × V
              {res.H_inf > 0 && (
                <span className="text-navy">
                  {" "}{nInfFormel}
                  <span className="font-semibold text-orange-ink">{f2(res.H_inf)} W/K</span>
                </span>
              )}
            </p>
          </Panel>

          {/* ── Ventilasjon ── */}
          <Panel title="Ventilasjon og luftmengder" icon="mode_fan">
            <FieldGrid>
              <Field label="Luftmengde q_vent" hint="TEK17: ≥ 1,2 m³/h per m² BRA for bolig">
                <Input inputMode="decimal" unit="m³/h" value={vent.q_vent} onChange={e => setVent(v => ({ ...v, q_vent: e.target.value }))} placeholder="f.eks. 120" />
              </Field>
              <Field label="Varmegjenvinning η" error={etaUnder ? "Under TEK17-krav (≥ 80 %)" : undefined}>
                <Input inputMode="decimal" unit="%" value={vent.eta} onChange={e => setVent(v => ({ ...v, eta: e.target.value }))} placeholder="80" />
              </Field>
            </FieldGrid>
            {res.H_vent > 0 && (
              <p className="mt-3 num text-[0.8125rem] text-steel break-words">
                H_vent = 0,33 × {vent.q_vent} × (1 − {vent.eta}%) = <span className="font-semibold text-orange-ink">{f2(res.H_vent)} W/K</span>
              </p>
            )}
          </Panel>

          {/* ── Indre laster & gratisvarme ── */}
          <Panel title="Indre laster og gratisvarme" icon="emoji_objects">
            <FieldGrid cols={3}>
              {([
                ["antall_pers", "Antall personer",               "2",    "",          ""],
                ["timer_dag",   "Brukstimer per dag",            "16",   "h",         "Brukes for personvarme og belysning"],
                ["belysning",   "Belysning + utstyr",            "4.0",  "W/m²",      "TEK17 sjablon: 4 W/m²"],
                ["glass_areal", "Glassareal (sør-orientert)",    "12",   "m²",        ""],
                ["g_verdi",     "g-verdi (solenergikoeffisient)", "0.50", "",          "Typisk: 0,5–0,6 for 2-lags"],
                ["sol_innstraling","Solinnstråling mot glass",   "400",  "kWh/m²·år", "Sør ≈ 650 · Øst/Vest ≈ 400 · Nord ≈ 150"],
              ] as [keyof IndreLaster, string, string, string, string][]).map(([k, lbl, ph, unit, hint]) => (
                <Field key={k} label={lbl} hint={hint || undefined}>
                  <Input inputMode="decimal" unit={unit || undefined} className={unit.length > 4 ? "!pr-24" : ""}
                    value={indre[k]} onChange={e => setIndre(i => ({ ...i, [k]: e.target.value }))} placeholder={ph} />
                </Field>
              ))}
            </FieldGrid>
            {res.Q_gains > 0 && (
              <div className="mt-4 rounded-lg bg-mist border border-line px-3.5 py-3 text-[0.8125rem] text-steel-700">
                <span className="font-semibold text-navy">Gratisvarme: </span>
                Personvarme <span className="num">{f0(res.Q_pers)}</span> + Belysning/utstyr <span className="num">{f0(res.Q_equip)}</span> + Sol <span className="num">{f0(res.Q_sol)}</span> ={" "}
                <span className="num font-semibold text-orange-ink">{f0(res.Q_gains)} kWh/år</span>
                <span className="ml-2">(utnyttelse 95%)</span>
              </div>
            )}
          </Panel>
        </CalculatorLayout>
      </div>
    </>
  );
}
