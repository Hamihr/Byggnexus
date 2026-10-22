"use client";
import { brukInter } from "@/lib/pdfRapport";
import { useState, useEffect, useMemo, useCallback } from "react";
import { useRouter } from "next/navigation";
import { useProjectSync } from "@/hooks/useProjectSync";
import { AnimatedTbody, AnimatedRow } from "@/components/AnimatedTable";
import BegrepTooltip from "@/components/Tooltip";
import { onAuthStateChanged, type User } from "firebase/auth";
import { auth } from "@/lib/firebase";
import { useFirestoreDraft, type DraftStatus } from "@/hooks/useFirestoreDraft";
import { PieChart, Pie, Cell, Tooltip as ChartTooltip, ResponsiveContainer } from "recharts";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import { drawPDFHeader, PDF_FARGER } from "@/lib/pdfUtils";
import {
  CalculatorLayout, Panel, Card, Field, Input, FieldGrid, TABLE_CONTROL, Button,
  StatGrid, Stat, EmptyState, Segmented, Icon, SectionLabel,
} from "@/components/ui";
import {
  type ROSRad, type StatusType, type FilterType,
  lagId, lagRad, migrerRader, risikofarge, risikoLabel, statusLabel, hexToRgb, radRisiko,
  STANDARD_RAD, risikoStatistikk, lagPieData, filtrerRader, tellMatrise, statusAndel,
  høyRisikoIkkeGjennomført, pdfDato, pdfNøkkeltall, pdfTabellRader, pdfFilnavn,
} from "@/lib/beregninger/ros";

/* ─── Fargebetydning (samme terskler via risikoLabel: HØY ≥ 15, MIDDELS 8–14, LAV ≤ 7) ─── */
const RISIKO_KLASSE: Record<string, string> = {
  HØY: "bg-danger-50 text-danger",
  MIDDELS: "bg-warn-50 text-warn",
  LAV: "bg-ok-50 text-ok",
};
const RISIKO_TEKST: Record<string, string> = { HØY: "text-danger", MIDDELS: "text-warn", LAV: "text-ok" };
const RISIKO_TELLER: Record<string, string> = {
  HØY: "bg-danger text-white",
  MIDDELS: "bg-warn text-white",
  LAV: "bg-ok text-white",
};
/** Diagramfarger per risikonivå (status-tokens). */
const RISIKO_HEX: Record<string, string> = { HØY: "#C21F32", MIDDELS: "#E59400", LAV: "#0F7B4F" };

const STATUS_KLASSE: Record<StatusType, string> = {
  gjennomført: "bg-ok-50 text-ok border-ok/40",
  pågår: "bg-warn-50 text-warn border-[#E59400]/50",
  planlagt: "bg-blue-50 text-blue border-blue/30",
};
const STATUS_TEKST: Record<StatusType, string> = { gjennomført: "text-ok", pågår: "text-warn", planlagt: "text-blue" };
const STATUS_BAR: Record<StatusType, string> = {
  gjennomført: "bg-ok",
  pågår: "bg-[#E59400]",
  planlagt: "bg-blue",
};

/** Kompakt tabellkontroll — 40 px høy på mobil for trykkflate. */
const CELL_CONTROL = `${TABLE_CONTROL} max-sm:h-10`;

/* ─── PDF-eksport ────────────────────────────────────────────────────────── */
async function eksporterROSPDF(
  rader: ROSRad[], prosjektNavn: string, prosjektDato: string, ansvarlig: string
) {
  const doc = new jsPDF({ orientation: "landscape", format: "a4" });
  await brukInter(doc);
  const W = doc.internal.pageSize.getWidth();
  const H = doc.internal.pageSize.getHeight();
  const margin = 14;
  const NAVY_RGB: [number, number, number] = [...PDF_FARGER.navy];
  const MIST_RGB: [number, number, number] = [...PDF_FARGER.mist];

  const datoDisplay = pdfDato(prosjektDato);

  drawPDFHeader(doc, "ROS-analyse", datoDisplay, W);

  let y = 24;
  doc.setFontSize(8); doc.setTextColor(40, 40, 40);
  doc.setFont("helvetica", "bold"); doc.text("Prosjekt:", margin, y);
  doc.setFont("helvetica", "normal"); doc.text(prosjektNavn || "—", margin + 28, y);
  doc.setFont("helvetica", "bold"); doc.text("Ansvarlig:", margin + 120, y);
  doc.setFont("helvetica", "normal"); doc.text(ansvarlig || "—", margin + 150, y);
  doc.setFont("helvetica", "bold"); doc.text("Standard:", margin + 200, y);
  doc.setFont("helvetica", "normal"); doc.text("NS 5814:2021 · ISO 31000", margin + 225, y);
  y += 6;

  // Nøkkeltall-bokser (Totalt i marineblå; risikofargene uendret)
  const farger = ["#071B33", "#dc2626", "#d97706", "#16a34a", "#1d4ed8"];
  const stats = pdfNøkkeltall(rader).map((s, i) => ({ ...s, color: farger[i] }));
  stats.forEach((kr, i) => {
    const bx = margin + i * 52;
    doc.setFillColor(...MIST_RGB);
    doc.roundedRect(bx, y, 48, 14, 2, 2, "F");
    const [cr, cg, cb] = hexToRgb(kr.color);
    doc.setTextColor(cr, cg, cb);
    doc.setFont("helvetica", "bold"); doc.setFontSize(11);
    doc.text(String(kr.value), bx + 3, y + 9);
    doc.setTextColor(100, 100, 100);
    doc.setFont("helvetica", "normal"); doc.setFontSize(6.5);
    doc.text(kr.label, bx + 3, y + 13);
  });
  y += 19;

  autoTable(doc, {
    startY: y,
    head: [
      [
        { content: "Nr",         rowSpan: 2, styles: { valign: "middle", halign: "center" } },
        { content: "Aktivitet",  rowSpan: 2, styles: { valign: "middle" } },
        { content: "Faremoment", rowSpan: 2, styles: { valign: "middle" } },
        { content: "Før tiltak", colSpan: 3, styles: { halign: "center" } },
        { content: "Tiltak / Barrierer", rowSpan: 2, styles: { valign: "middle" } },
        { content: "Ansvarlig",  rowSpan: 2, styles: { valign: "middle" } },
        { content: "Frist",      rowSpan: 2, styles: { valign: "middle", halign: "center" } },
        { content: "Status",     rowSpan: 2, styles: { valign: "middle", halign: "center" } },
        { content: "Etter tiltak", colSpan: 3, styles: { halign: "center" } },
      ],
      [
        { content: "S", styles: { halign: "center" } },
        { content: "K", styles: { halign: "center" } },
        { content: "R",  styles: { halign: "center" } },
        { content: "S",  styles: { halign: "center" } },
        { content: "K",  styles: { halign: "center" } },
        { content: "R",  styles: { halign: "center" } },
      ],
    ],
    body: pdfTabellRader(rader),
    styles:           { fontSize: 6.5, cellPadding: 1.5 },
    headStyles:       { fillColor: NAVY_RGB, textColor: [255,255,255], fontSize: 6.5, fontStyle: "bold" },
    bodyStyles:       { textColor: [50,50,50] },
    alternateRowStyles: { fillColor: MIST_RGB },
    columnStyles: {
      0:  { halign: "center", cellWidth: 8  },
      1:  { cellWidth: 27 },
      2:  { cellWidth: 27 },
      3:  { halign: "center", cellWidth: 7  },
      4:  { halign: "center", cellWidth: 7  },
      5:  { halign: "center", cellWidth: 11 },
      6:  { cellWidth: 45 },
      7:  { cellWidth: 20 },
      8:  { halign: "center", cellWidth: 16 },
      9:  { halign: "center", cellWidth: 16 },
      10: { halign: "center", cellWidth: 7  },
      11: { halign: "center", cellWidth: 7  },
      12: { halign: "center", cellWidth: 11 },
    },
    didDrawCell: (data) => {
      // Fargelegg R-kolonnene (indeks 5 og 12)
      if (data.section === "body" && (data.column.index === 5 || data.column.index === 12)) {
        const val = Number(data.cell.raw ?? 0);
        const f = risikofarge(val);
        const [r, g, b] = hexToRgb(f.bg);
        doc.setFillColor(r, g, b);
        doc.rect(data.cell.x, data.cell.y, data.cell.width, data.cell.height, "F");
        const [tr, tg, tb] = hexToRgb(f.text);
        doc.setTextColor(tr, tg, tb);
        doc.setFont("helvetica", "bold"); doc.setFontSize(6.5);
        doc.text(
          String(data.cell.raw ?? ""),
          data.cell.x + data.cell.width / 2,
          data.cell.y + data.cell.height / 2 + 2,
          { align: "center" }
        );
      }
      // Fargelegg Status-kolonne (indeks 9)
      if (data.section === "body" && data.column.index === 9) {
        const txt = String(data.cell.raw ?? "");
        const sMap: Record<string, { bg: string; text: string }> = {
          "Gjennomført": { bg: "#dcfce7", text: "#16a34a" },
          "Pågår":       { bg: "#fef3c7", text: "#d97706" },
          "Planlagt":    { bg: "#eff6ff", text: "#1d4ed8" },
        };
        const c = sMap[txt];
        if (c) {
          const [r, g, b] = hexToRgb(c.bg);
          doc.setFillColor(r, g, b);
          doc.rect(data.cell.x, data.cell.y, data.cell.width, data.cell.height, "F");
          const [tr, tg, tb] = hexToRgb(c.text);
          doc.setTextColor(tr, tg, tb);
          doc.setFont("helvetica", "bold"); doc.setFontSize(6);
          doc.text(txt, data.cell.x + data.cell.width / 2, data.cell.y + data.cell.height / 2 + 2, { align: "center" });
        }
      }
    },
    didDrawPage: (data) => {
      drawPDFHeader(doc, "ROS-analyse", datoDisplay, W);
      doc.setFontSize(7); doc.setTextColor(160, 160, 160);
      doc.text(`Side ${data.pageNumber}`, margin, H - 5);
      doc.text("ByggNexus · NS 5814:2021 · ISO 31000", W - margin, H - 5, { align: "right" });
    },
    margin: { left: margin, right: margin, top: 22 },
  });

  doc.save(pdfFilnavn(prosjektNavn, datoDisplay));
}

/* ─── Små visningskomponenter ────────────────────────────────────────────── */
function RisikoMerke({ r }: { r: number }) {
  const label = risikoLabel(r);
  return (
    <div className={`inline-flex min-w-[54px] flex-col items-center rounded-md px-2 py-0.5 ${RISIKO_KLASSE[label]}`}>
      <span className="num text-base font-bold leading-tight">{r}</span>
      <span className="text-[0.5625rem] font-bold tracking-[0.05em]">{label}</span>
    </div>
  );
}

function GradVelger({ value, onChange, label }: { value: number; onChange: (v: number) => void; label: string }) {
  return (
    <div className="mx-auto w-14">
      <select
        value={value}
        onChange={e => onChange(Number(e.target.value))}
        aria-label={label}
        className={`${CELL_CONTROL} num cursor-pointer text-center font-semibold`}
      >
        {[1,2,3,4,5].map(v => <option key={v} value={v}>{v}</option>)}
      </select>
    </div>
  );
}

/* ─── Komponent ──────────────────────────────────────────────────────────── */
export default function ROSAnalyse() {
  const router = useRouter();
  const { prosjektNavn, setNavn, prosjektDato, setDato } = useProjectSync();
  const [hydrated, setHydrated]   = useState(false);
  const [ansvarlig, setAnsvarlig] = useState("");
  const [rader, setRader]         = useState<ROSRad[]>([STANDARD_RAD]);
  const [pdfLaster, setPdfLaster] = useState(false);
  const [filter, setFilter]       = useState<FilterType>("alle");
  const [user, setUser]           = useState<User | null>(null);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, setUser);
    return () => unsub();
  }, []);

  const draftData = useMemo(() => ({ ansvarlig, rader }), [ansvarlig, rader]);

  const handleDraftLoad = useCallback((draft: Partial<typeof draftData>) => {
    if (draft.ansvarlig !== undefined) setAnsvarlig(draft.ansvarlig);
    if (Array.isArray(draft.rader)) {
      // Migrer gamle rader (uten nye felt) til ny struktur
      setRader(migrerRader(draft.rader));
    }
  }, []);

  const draftStatus: DraftStatus = useFirestoreDraft("ros", user?.uid ?? null, draftData, handleDraftLoad);

  /* ── sessionStorage ── */
  useEffect(() => {
    try {
      const raw = sessionStorage.getItem("ros-v2");
      if (raw) {
        const p = JSON.parse(raw);
        if (p.ansvarlig !== undefined) setAnsvarlig(p.ansvarlig);
        if (Array.isArray(p.rader) && p.rader.length)
          setRader(migrerRader(p.rader));
      }
    } catch { /* ignoreres */ }
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try { sessionStorage.setItem("ros-v2", JSON.stringify({ ansvarlig, rader })); }
    catch { /* ignoreres */ }
  }, [hydrated, ansvarlig, rader]);

  /* ── Rad-operasjoner ── */
  function leggTilRad() { setRader(p => [...p, lagRad()]); }
  function fjernRad(id: string) { setRader(p => p.filter(r => r.id !== id)); }
  function oppdaterRad<K extends keyof ROSRad>(id: string, felt: K, val: ROSRad[K]) {
    setRader(p => p.map(r => r.id === id ? { ...r, [felt]: val } : r));
  }
  function nullstill() {
    if (!confirm("Nullstill hele analysen?")) return;
    setRader([{ ...STANDARD_RAD, id: lagId() }]);
    setAnsvarlig("");
    sessionStorage.removeItem("ros-v2");
  }
  function sendTilBowTie(rad: ROSRad) {
    sessionStorage.setItem("pending_bowtie_data", JSON.stringify({
      aktivitet: rad.aktivitet, faremoment: rad.faremoment,
    }));
    router.push("/bowtie");
  }

  /* ── PDF ── */
  async function handlePDF() {
    setPdfLaster(true);
    try { eksporterROSPDF(rader, prosjektNavn, prosjektDato, ansvarlig); }
    finally { setPdfLaster(false); }
  }

  /* ── Statistikk ── */
  const { høyRisiko, middelRisiko, lavRisiko, gjennomført } = risikoStatistikk(rader);
  const pieData = lagPieData(høyRisiko, middelRisiko, lavRisiko);

  /* ── Filtrerte rader ── */
  const filtrerte = useMemo(() => filtrerRader(rader, filter), [rader, filter]);

  /* ── Matrise-teller: antall risikoer per (s, k) ── */
  const matriseTeller = useMemo(() => tellMatrise(rader), [rader]);

  const oppfølging = høyRisikoIkkeGjennomført(rader);

  /* ── Sidetopp-handlinger ── */
  const actions = (
    <>
      {user && draftStatus !== "idle" && (
        <span role="status" className="inline-flex items-center gap-1 text-[0.75rem] text-steel">
          <Icon name={draftStatus === "saved" ? "cloud_done" : "cloud_sync"} size={15}
            className={draftStatus === "saved" ? "text-ok" : ""} />
          {draftStatus === "saving" ? "Lagrer kladd…" : "Kladd lagret"}
        </span>
      )}
      <Button variant="danger" icon="restart_alt" onClick={nullstill}>Nullstill</Button>
      <Button variant="secondary" icon={pdfLaster ? "hourglass_empty" : "picture_as_pdf"}
        onClick={handlePDF} disabled={pdfLaster}>
        {pdfLaster ? "Genererer…" : "Eksporter PDF"}
      </Button>
      <Button variant="primary" icon="add" onClick={leggTilRad}>Legg til rad</Button>
    </>
  );

  /* ── Nøkkeltall + fordeling (over tabellen) ── */
  const nøkkeltall = (
    <section aria-label="Nøkkeltall" className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_15rem] gap-3 items-stretch">
      <StatGrid className="sm:grid-cols-3 xl:grid-cols-5">
        <Stat label="Totalt fareforhold"  value={rader.length} icon="list" />
        <Stat label="HØY risiko (R ≥ 15)" value={høyRisiko}    tone="danger" />
        <Stat label="MIDDELS risiko"      value={middelRisiko} tone="warn" />
        <Stat label="LAV risiko (R ≤ 7)"  value={lavRisiko}    tone="ok" />
        <Stat label="Tiltak gjennomført"  value={gjennomført}  icon="task_alt" />
      </StatGrid>

      {/* Donut chart */}
      {pieData.length > 0 && (
        <Card className="px-4 py-3">
          <SectionLabel>Fordeling</SectionLabel>
          <div className="flex items-center gap-3 lg:block">
            <div className="w-[120px] shrink-0 lg:w-full" role="img"
              aria-label={`Fordeling: ${pieData.map(d => `${d.name} ${d.value}`).join(", ")}`}>
              <ResponsiveContainer width="100%" height={120}>
                <PieChart>
                  <Pie data={pieData} dataKey="value" cx="50%" cy="50%"
                    innerRadius={30} outerRadius={52} paddingAngle={2} isAnimationActive={false}>
                    {pieData.map(d => <Cell key={d.name} fill={RISIKO_HEX[d.name]} />)}
                  </Pie>
                  {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
                  <ChartTooltip formatter={(v: any) => [v, ""]} />
                </PieChart>
              </ResponsiveContainer>
            </div>
            <ul className="flex flex-1 flex-col gap-1 mt-1">
              {pieData.map(d => (
                <li key={d.name} className="flex items-center gap-1.5 text-[0.75rem]">
                  <span aria-hidden className="h-2 w-2 shrink-0 rounded-[2px]" style={{ background: RISIKO_HEX[d.name] }} />
                  <span className="text-steel">{d.name}</span>
                  <span className={`num ml-auto font-semibold ${RISIKO_TEKST[d.name]}`}>{d.value}</span>
                </li>
              ))}
            </ul>
          </div>
        </Card>
      )}
    </section>
  );

  /* ── Veiledning ── */
  const guide = (
    <div className="space-y-3">
      <p>
        Risikotallet beregnes som <span className="num font-semibold text-navy">R = S × K</span>, der S er{" "}
        <BegrepTooltip term="Sannsynlighetsgrad">sannsynlighetsgrad</BegrepTooltip> (1–5) og K er{" "}
        <BegrepTooltip term="Konsekvensgrad">konsekvensgrad</BegrepTooltip> (1–5). Kolonnene «Etter tiltak» dokumenterer{" "}
        <BegrepTooltip term="Restrisiko">restrisikoen</BegrepTooltip> når tiltakene er gjennomført.
      </p>
      <p>
        Ikonet <Icon name="hub" size={14} className="align-[-2px] text-blue" /> i hver rad sender aktivitet og faremoment
        videre til Bow tie-analysen.
      </p>
      <p className="text-steel">
        Analysen er basert på <BegrepTooltip term="NS 5814">NS 5814:2021</BegrepTooltip> og{" "}
        <BegrepTooltip term="ISO 31000">ISO 31000</BegrepTooltip>. Bruk som støtteverktøy — kritiske risikoanalyser i reelle
        prosjekter skal gjennomgås og godkjennes av ansvarlig HMS-leder eller prosjekterende.
      </p>
    </div>
  );

  const thGruppe = "text-center border-l border-line bg-navy-100 text-navy";
  const thSub = "text-center px-1 w-[52px]";

  return (
    <CalculatorLayout wide actions={actions} result={nøkkeltall} guide={guide}>
      <div className="flex flex-col gap-6">

        {/* ── Prosjektinfo ── */}
        <Panel title="Prosjektinformasjon" icon="info">
          <FieldGrid cols={3}>
            <Field label="Prosjektnavn" hint="Synkronisert med de andre HMS-verktøyene">
              <Input type="text" value={prosjektNavn} onChange={e => setNavn(e.target.value)}
                placeholder="F.eks. Nybygg Storgata 14" />
            </Field>
            <Field label="Analysedato" hint="Synkronisert med de andre HMS-verktøyene">
              <Input type="date" value={prosjektDato} onChange={e => setDato(e.target.value)} />
            </Field>
            <Field label="Ansvarlig person">
              <Input type="text" value={ansvarlig} onChange={e => setAnsvarlig(e.target.value)}
                placeholder="Navn" />
            </Field>
          </FieldGrid>
        </Panel>

        {/* ── ROS-tabell ── */}
        <Panel
          title="Risikoregister"
          icon="table_rows"
          description="Velg sannsynlighet (S) og konsekvens (K) før og etter tiltak — R = S × K beregnes automatisk."
          bodyClassName="p-0"
        >
          <div className="flex flex-wrap items-center gap-x-3 gap-y-2 px-4 sm:px-5 py-3 border-b border-line">
            <span className="text-[0.75rem] font-medium text-steel">Vis:</span>
            <Segmented<FilterType>
              label="Filtrer etter risikonivå"
              value={filter}
              onChange={setFilter}
              options={[
                { value: "alle",    label: `Alle (${rader.length})` },
                { value: "høy",     label: `HØY (${høyRisiko})` },
                { value: "middels", label: `MIDDELS (${middelRisiko})` },
                { value: "lav",     label: `LAV (${lavRisiko})` },
              ]}
            />
            <span className="text-[0.75rem] text-steel sm:hidden">Tabellen kan rulles sideveis.</span>
          </div>

          <div className="overflow-x-auto">
            <table className="bn-table min-w-[1200px]">
              <thead>
                <tr>
                  <th rowSpan={2} className="w-[13%] align-middle">Aktivitet</th>
                  <th rowSpan={2} className="w-[14%] align-middle">Faremoment</th>
                  <th colSpan={3} className={thGruppe}>Før tiltak</th>
                  <th rowSpan={2} className="align-middle border-l border-line">Tiltak / Barrierer</th>
                  <th rowSpan={2} className="w-[10%] align-middle border-l border-line">Ansvarlig</th>
                  <th rowSpan={2} className="w-[7%] align-middle border-l border-line">Frist</th>
                  <th rowSpan={2} className="w-[8%] align-middle border-l border-line">Status</th>
                  <th colSpan={3} className={thGruppe}>Etter tiltak</th>
                  <th rowSpan={2} className="w-[40px] align-middle border-l border-line"><span className="sr-only">Slett</span></th>
                  <th rowSpan={2} className="w-[50px] align-middle text-center px-1">BowTie</th>
                </tr>
                <tr>
                  <th className={`${thSub} border-l border-line`} title="Sannsynlighet">S</th>
                  <th className={thSub} title="Konsekvens">K</th>
                  <th className={thSub} title="Risiko">R</th>
                  <th className={`${thSub} border-l border-line`} title="Sannsynlighet">S</th>
                  <th className={thSub} title="Konsekvens">K</th>
                  <th className={thSub} title="Risiko">R</th>
                </tr>
              </thead>
              <AnimatedTbody>
                {filtrerte.map((rad, idx) => {
                  const { risk, riskNy } = radRisiko(rad);
                  const nr = idx + 1;
                  return (
                    <AnimatedRow key={rad.id} className="hover:bg-mist/60">
                      <td>
                        <input value={rad.aktivitet} aria-label={`Aktivitet, rad ${nr}`}
                          onChange={e => oppdaterRad(rad.id, "aktivitet", e.target.value)}
                          placeholder="Beskriv aktivitet…" className={CELL_CONTROL} />
                      </td>
                      <td>
                        <input value={rad.faremoment} aria-label={`Faremoment, rad ${nr}`}
                          onChange={e => oppdaterRad(rad.id, "faremoment", e.target.value)}
                          placeholder="Identifiser fare…" className={CELL_CONTROL} />
                      </td>
                      <td className="px-1 border-l border-line">
                        <GradVelger value={rad.s} label={`Sannsynlighet før tiltak, rad ${nr}`}
                          onChange={v => oppdaterRad(rad.id, "s", v)} />
                      </td>
                      <td className="px-1">
                        <GradVelger value={rad.k} label={`Konsekvens før tiltak, rad ${nr}`}
                          onChange={v => oppdaterRad(rad.id, "k", v)} />
                      </td>
                      <td className="px-1 text-center"><RisikoMerke r={risk} /></td>
                      <td className="border-l border-line">
                        <input value={rad.tiltak} aria-label={`Tiltak, rad ${nr}`}
                          onChange={e => oppdaterRad(rad.id, "tiltak", e.target.value)}
                          placeholder="Beskriv tiltak…" className={CELL_CONTROL} />
                      </td>
                      <td className="border-l border-line">
                        <input value={rad.ansvarlig} aria-label={`Ansvarlig, rad ${nr}`}
                          onChange={e => oppdaterRad(rad.id, "ansvarlig", e.target.value)}
                          placeholder="Navn" className={CELL_CONTROL} />
                      </td>
                      <td className="border-l border-line">
                        <input type="date" value={rad.frist} aria-label={`Frist, rad ${nr}`}
                          onChange={e => oppdaterRad(rad.id, "frist", e.target.value)}
                          className={`${CELL_CONTROL} num cursor-pointer px-1 text-[0.75rem]`} />
                      </td>
                      <td className="border-l border-line px-1.5">
                        <select value={rad.status} aria-label={`Status for tiltak, rad ${nr}`}
                          onChange={e => oppdaterRad(rad.id, "status", e.target.value as StatusType)}
                          className={`w-full h-8 max-sm:h-10 cursor-pointer rounded-md border px-1.5 text-[0.75rem] font-semibold outline-none transition-[box-shadow] focus:ring-[3px] focus:ring-blue/15 ${STATUS_KLASSE[rad.status]}`}>
                          <option value="planlagt">Planlagt</option>
                          <option value="pågår">Pågår</option>
                          <option value="gjennomført">Gjennomført</option>
                        </select>
                      </td>
                      <td className="px-1 border-l border-line">
                        <GradVelger value={rad.s_ny} label={`Sannsynlighet etter tiltak, rad ${nr}`}
                          onChange={v => oppdaterRad(rad.id, "s_ny", v)} />
                      </td>
                      <td className="px-1">
                        <GradVelger value={rad.k_ny} label={`Konsekvens etter tiltak, rad ${nr}`}
                          onChange={v => oppdaterRad(rad.id, "k_ny", v)} />
                      </td>
                      <td className="px-1 text-center"><RisikoMerke r={riskNy} /></td>
                      <td className="px-1 text-center border-l border-line">
                        <button type="button" onClick={() => fjernRad(rad.id)}
                          aria-label={`Slett rad ${nr}`} title="Slett rad"
                          className="inline-grid h-10 w-10 sm:h-8 sm:w-8 place-items-center rounded-md text-danger transition-colors hover:bg-danger-50">
                          <Icon name="delete" size={17} />
                        </button>
                      </td>
                      <td className="px-1 text-center">
                        <button type="button" onClick={() => sendTilBowTie(rad)}
                          aria-label={`Send rad ${nr} til Bow tie-analyse`} title="Send til Bow Tie-analyse"
                          className="inline-grid h-10 w-10 sm:h-8 sm:w-8 place-items-center rounded-md text-blue transition-colors hover:bg-blue-50">
                          <Icon name="hub" size={17} />
                        </button>
                      </td>
                    </AnimatedRow>
                  );
                })}
              </AnimatedTbody>
            </table>
          </div>

          {rader.length === 0 && (
            <EmptyState icon="table_rows" title="Ingen rader">
              Klikk «Legg til rad» for å starte analysen.
            </EmptyState>
          )}
          {filtrerte.length === 0 && rader.length > 0 && (
            <div className="flex flex-wrap items-center justify-center gap-2 px-4 py-6 text-[0.8125rem] text-steel">
              Ingen rader med valgt filter.
              <Button variant="ghost" size="sm" onClick={() => setFilter("alle")}>Vis alle</Button>
            </div>
          )}

          <button type="button" onClick={leggTilRad}
            className="flex w-full min-h-11 items-center gap-2 rounded-b-xl border-t border-dashed border-line-strong px-4 sm:px-5 text-[0.8125rem] font-semibold text-blue transition-colors hover:bg-blue-50">
            <Icon name="add_circle" size={18} />
            Legg til ny rad
          </button>
        </Panel>

        {/* ── Risikomatrise + tiltaksstatus ── */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
          <Panel title="Risikomatrise — S × K" icon="grid_on"
            description="Tallene i cellene viser antall risikoer fra analysen som befinner seg der.">
            <div className="overflow-x-auto">
              <table className="border-collapse text-[0.75rem]">
                <thead>
                  <tr>
                    <th scope="col" className="border border-line bg-navy-100 px-3 py-1.5 text-center font-semibold text-navy">S \ K</th>
                    {[1,2,3,4,5].map(k => (
                      <th key={k} scope="col" className="num border border-line bg-navy-100 px-3.5 py-1.5 text-center font-semibold text-navy">
                        K={k}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {[5,4,3,2,1].map(s => (
                    <tr key={s}>
                      <th scope="row" className="num border border-line bg-navy-100 px-3 py-1.5 text-center font-semibold text-navy">
                        S={s}
                      </th>
                      {[1,2,3,4,5].map(k => {
                        const r     = s * k;
                        const label = risikoLabel(r);
                        const count = matriseTeller[`${s}-${k}`] ?? 0;
                        return (
                          <td key={k} className={`relative min-w-[52px] border border-line px-3.5 py-2 text-center font-bold ${RISIKO_KLASSE[label]}`}>
                            <span className="num text-[0.82rem]">{r}</span>
                            {count > 0 && (
                              <span className={`num absolute right-0.5 top-0.5 grid h-4 min-w-4 place-items-center rounded-full px-0.5 text-[0.6rem] font-extrabold leading-none ${RISIKO_TELLER[label]}`}>
                                {count}
                                <span className="sr-only"> {count === 1 ? "risiko" : "risikoer"}</span>
                              </span>
                            )}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <ul className="mt-3.5 flex flex-wrap gap-x-5 gap-y-2">
              {[
                { label: "LAV — R ≤ 7",      niva: "LAV" },
                { label: "MIDDELS — R 8–14", niva: "MIDDELS" },
                { label: "HØY — R ≥ 15",     niva: "HØY" },
              ].map(l => (
                <li key={l.label} className="flex items-center gap-1.5">
                  <span aria-hidden className={`h-3 w-3 rounded-[3px] border-[1.5px] border-current ${RISIKO_KLASSE[l.niva]}`} />
                  <span className={`text-[0.75rem] font-semibold ${RISIKO_TEKST[l.niva]}`}>{l.label}</span>
                </li>
              ))}
            </ul>
          </Panel>

          <Panel title="Tiltaksstatus" icon="task_alt"
            description="Oversikt over gjennomføringsstatus for identifiserte tiltak.">
            <div className="flex flex-col gap-3">
              {(["planlagt", "pågår", "gjennomført"] as StatusType[]).map(s => {
                const { count, pct } = statusAndel(rader, s);
                return (
                  <div key={s}>
                    <div className="mb-1 flex justify-between gap-2">
                      <span className={`text-[0.8125rem] font-semibold ${STATUS_TEKST[s]}`}>{statusLabel(s)}</span>
                      <span className="num text-[0.75rem] text-steel">{count} ({pct}%)</span>
                    </div>
                    <div className="h-2 overflow-hidden rounded-full bg-mist" aria-hidden>
                      <div className={`h-full rounded-full transition-[width] duration-200 motion-reduce:transition-none ${STATUS_BAR[s]}`}
                        style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Høy-risiko rader som trenger oppfølging */}
            {oppfølging.length > 0 && (
              <div className="mt-5">
                <p className="mb-2 flex items-center gap-1.5 text-[0.75rem] font-bold uppercase tracking-[0.06em] text-danger">
                  <Icon name="warning" size={15} />
                  HØY risiko — tiltak ikke gjennomført
                </p>
                <ul className="flex flex-col gap-1.5">
                  {oppfølging.map(r => (
                    <li key={r.id} className="rounded-md border border-danger/25 bg-danger-50 px-3 py-2 text-[0.75rem]">
                      <span className="font-bold text-danger">{r.faremoment || "—"}</span>
                      {r.ansvarlig && <span className="text-steel-700"> · {r.ansvarlig}</span>}
                      {r.frist && <span className="text-steel-700"> · Frist: {r.frist}</span>}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </Panel>
        </div>
      </div>
    </CalculatorLayout>
  );
}
