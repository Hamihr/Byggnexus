"use client";

import { brukInter } from "@/lib/pdfRapport";
import { useState, useCallback, useEffect, useMemo } from "react";
import { useBruker } from "@/lib/bruker";
import { useFirestoreDraft } from "@/hooks/useFirestoreDraft";
import { AnimatePresence, motion } from "framer-motion";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import { drawPDFHeader, PDF_FARGER } from "@/lib/pdfUtils";
import {
  CalculatorLayout, Panel, Field, Input, Select, Textarea, FieldGrid, TABLE_CONTROL,
  Button, Stat, StatGrid, Badge, Alert, EmptyState, SectionLabel, Icon,
} from "@/components/ui";
import { GuideSection, GuideFormula } from "@/components/layout/EngineeringLayout";
import {
  type SHAProsjekt, type SHARisiko, type SHAFremdrift,
  STORAGE_KEY, SKADERISIKO_KEY, DEFAULT_PROSJEKT,
  riskLabel, newRisiko, newFremdrift, erFase1Gyldig, maksApenFase, antallHoyrisiko,
  tolkSkaderisikoImport, slaSammenImport,
  pdfInfoRader, pdfRisikoRader, pdfTiltakRader, pdfFremdriftRader, pdfProduktUtheving, pdfFilnavn,
} from "@/lib/beregninger/shaPlan";

// Semantisk risikofarge per nivå (samme terskler som riskLabel: Lav ≤ 5, Moderat ≤ 14, Høy ≥ 15)
const NIVA_TONE: Record<string, "ok" | "warn" | "danger"> = { Lav: "ok", Moderat: "warn", Høy: "danger" };
const NIVA_CELLE: Record<string, string> = { Lav: "bg-ok-50 text-ok", Moderat: "bg-warn-50 text-warn", Høy: "bg-danger-50 text-danger" };
const NIVA_KANT: Record<string, string> = { Lav: "border-l-ok", Moderat: "border-l-[#E59400]", Høy: "border-l-danger" };

const FASER = ["Prosjektinfo", "Risikoanalyse", "Vernetiltak", "Fremdrift & PDF"];

const ROW_ANIM = {
  initial: { opacity: 0, y: -4 },
  animate: { opacity: 1, y: 0 },
  exit: { opacity: 0 },
  transition: { duration: 0.15 },
};

const SLETT_KNAPP = "grid place-items-center w-10 h-10 mx-auto rounded-md text-steel hover:text-danger hover:bg-danger-50 transition-colors";

// ─── Step indicator ───────────────────────────────────────────────────────────

function FaseIndikator({ fase, setFase, maxUnlocked }: { fase: number; setFase: (f: number) => void; maxUnlocked: number }) {
  return (
    <nav aria-label="Faser i SHA-planen" className="overflow-x-auto -mx-1 px-1 pb-1">
      <ol className="flex items-center min-w-max">
        {FASER.map((label, i) => {
          const n = i + 1;
          const active = fase === n;
          const done = n < fase;
          const locked = n > maxUnlocked;
          return (
            <li key={n} className="flex items-center">
              <button
                type="button"
                onClick={() => !locked && setFase(n)}
                disabled={locked}
                aria-current={active ? "step" : undefined}
                className={`flex items-center gap-2 h-10 px-3.5 rounded-lg text-[0.8125rem] whitespace-nowrap transition-colors border ${
                  active
                    ? "bg-navy text-white border-navy font-semibold"
                    : locked
                      ? "bg-mist text-steel border-line cursor-not-allowed"
                      : "bg-paper text-navy border-line hover:border-navy font-medium"
                }`}
              >
                <span
                  className={`grid place-items-center w-5 h-5 rounded-full text-[0.6875rem] font-bold num shrink-0 ${
                    active ? "bg-orange text-navy" : done ? "bg-ok text-white" : "bg-line-strong text-white"
                  }`}
                >
                  {done ? <Icon name="check" size={13} /> : n}
                </span>
                {label}
                {locked && <Icon name="lock" size={14} label="Låst" />}
              </button>
              {i < FASER.length - 1 && <span className={`w-6 h-0.5 shrink-0 ${done ? "bg-ok" : "bg-line"}`} aria-hidden />}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

// ─── Main component ───────────────────────────────────────────────────────────

export default function SHAPlanGenerator() {
  const [fase, setFase] = useState(1);
  const [prosjekt, setProsjekt] = useState<SHAProsjekt>(DEFAULT_PROSJEKT);
  const [risikoer, setRisikoer] = useState<SHARisiko[]>([newRisiko()]);
  const [fremdrift, setFremdrift] = useState<SHAFremdrift[]>([newFremdrift()]);
  const [importStatus, setImportStatus] = useState<string | null>(null);

  // Automatisk lagring: lokalt i nettleseren, eller på kontoen når brukeren er innlogget
  const user = useBruker();
  const draftData = useMemo(() => ({ prosjekt, risikoer, fremdrift }), [prosjekt, risikoer, fremdrift]);
  const handleDraftLoad = useCallback((d: Partial<{ prosjekt: SHAProsjekt; risikoer: SHARisiko[]; fremdrift: SHAFremdrift[] }>) => {
    if (d.prosjekt) setProsjekt({ ...DEFAULT_PROSJEKT, ...d.prosjekt });
    if (Array.isArray(d.risikoer) && d.risikoer.length) setRisikoer(d.risikoer);
    if (Array.isArray(d.fremdrift) && d.fremdrift.length) setFremdrift(d.fremdrift);
  }, []);
  useFirestoreDraft("sha-plan", user?.uid ?? null, draftData, handleDraftLoad);

  // Tidligere versjon lagret bare i fanen (sessionStorage): hent den inn én gang hvis den finnes
  useEffect(() => {
    try {
      const raw = sessionStorage.getItem(STORAGE_KEY);
      if (raw) {
        // Engangs migrering fra eldre lagring etter hydrering
        // eslint-disable-next-line react-hooks/set-state-in-effect
        handleDraftLoad(JSON.parse(raw));
        sessionStorage.removeItem(STORAGE_KEY);
      }
    } catch { /* ignore */ }
  }, [handleDraftLoad]);

  // Validation
  const fase1Gyldig = erFase1Gyldig(prosjekt);
  const maxUnlocked = maksApenFase(fase1Gyldig);

  // Prosjekt field updater
  const updP = useCallback(<K extends keyof SHAProsjekt>(key: K, val: SHAProsjekt[K]) => {
    setProsjekt((p) => ({ ...p, [key]: val }));
  }, []);

  // Risiko updater
  const updR = useCallback((id: string, key: keyof SHARisiko, val: unknown) => {
    setRisikoer((rs) => rs.map((r) => r.id === id ? { ...r, [key]: val } : r));
  }, []);

  // Fremdrift updater
  const updF = useCallback((id: string, key: keyof SHAFremdrift, val: string) => {
    setFremdrift((fs) => fs.map((f) => f.id === id ? { ...f, [key]: val } : f));
  }, []);

  // Import from Skaderisikovurdering (sessionStorage key: "skaderisiko-v3")
  const importerFraSkaderisiko = useCallback(() => {
    let raw: string | null;
    try {
      raw = sessionStorage.getItem(SKADERISIKO_KEY);
    } catch {
      setImportStatus("Feil ved import — kontroller at data er gyldig JSON.");
      setTimeout(() => setImportStatus(null), 4000);
      return;
    }
    const res = tolkSkaderisikoImport(raw);
    setImportStatus(res.melding);
    if (res.ok) setRisikoer((prev) => slaSammenImport(prev, res.importerte));
    // Som før: «ingen data/hendelser» blir stående, import og parse-feil skjules etter 4 s
    if (res.ok || res.melding.startsWith("Feil")) setTimeout(() => setImportStatus(null), 4000);
  }, []);

  // PDF export
  const genererPDF = useCallback(async () => {
    const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
    await brukInter(doc);
    const TW = 190;
    const pageW = 210;
    let y = 15;

    // Felles topptekst + tittelblokk
    drawPDFHeader(doc, "SHA-plan", new Date().toLocaleDateString("nb-NO"), pageW);
    doc.setTextColor(...PDF_FARGER.navy);
    doc.setFontSize(18);
    doc.setFont("helvetica", "bold");
    doc.text("SHA-plan", 15, 29);
    doc.setFontSize(9);
    doc.setFont("helvetica", "normal");
    doc.setTextColor(71, 85, 105);
    doc.text("iht. Byggherreforskriften 2009 (FOR-2009-08-03-1028)", 15, 35);
    doc.setFontSize(11);
    doc.setFont("helvetica", "bold");
    doc.setTextColor(...PDF_FARGER.navy);
    doc.text(prosjekt.prosjektnavn || "(Prosjektnavn mangler)", 15, 42);
    y = 52;

    // Project info table
    doc.setTextColor(30, 41, 59);
    doc.setFontSize(11);
    doc.setFont("helvetica", "bold");
    doc.text("1. PROSJEKTINFORMASJON", 15, y);
    y += 5;

    const infoRows = pdfInfoRader(prosjekt);
    autoTable(doc, {
      startY: y, margin: { left: 15, right: 15 },
      head: [],
      body: infoRows.map(([k, v]) => [k, v]),
      theme: "grid",
      styles: { fontSize: 8.5, cellPadding: 2.5 },
      columnStyles: { 0: { fontStyle: "bold", cellWidth: 65, fillColor: [248, 250, 252] }, 1: { cellWidth: TW - 65 } },
    });
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    y = (doc as any).lastAutoTable.finalY + 8;

    // Prosjektbeskrivelse
    if (prosjekt.prosjektbeskrivelse) {
      if (y > 240) { doc.addPage(); y = 20; }
      doc.setFontSize(11); doc.setFont("helvetica", "bold"); doc.setTextColor(30, 41, 59);
      doc.text("Prosjektbeskrivelse", 15, y); y += 5;
      const lines = doc.splitTextToSize(prosjekt.prosjektbeskrivelse, TW);
      doc.setFontSize(9); doc.setFont("helvetica", "normal");
      doc.text(lines, 15, y);
      y += lines.length * 4.5 + 8;
    }

    // Risk section
    if (y > 220) { doc.addPage(); y = 20; }
    doc.setFontSize(11); doc.setFont("helvetica", "bold"); doc.setTextColor(30, 41, 59);
    doc.text("2. RISIKOANALYSE (SHA-risiko)", 15, y); y += 4;

    const risikoHead = [["Arbeidsfase", "Farekilder", "Risikobeskrivelse", "S", "K", "R", "Risikonivå"]];
    const risikoBody = pdfRisikoRader(risikoer);
    autoTable(doc, {
      startY: y, margin: { left: 15, right: 15 },
      head: risikoHead,
      body: risikoBody,
      theme: "grid",
      headStyles: { fillColor: [...PDF_FARGER.navy], textColor: 255, fontSize: 8, fontStyle: "bold" },
      styles: { fontSize: 7.5, cellPadding: 2 },
      columnStyles: {
        0: { cellWidth: 30 }, 1: { cellWidth: 28 }, 2: { cellWidth: 72 },
        3: { cellWidth: 8, halign: "center" }, 4: { cellWidth: 8, halign: "center" },
        5: { cellWidth: 8, halign: "center" }, 6: { cellWidth: 22, halign: "center" },
      },
      didParseCell: (data) => {
        if (data.section === "body" && data.column.index === 6) {
          const val = String(data.cell.raw);
          if (val === "Høy") { data.cell.styles.fillColor = [254, 226, 226]; data.cell.styles.textColor = [185, 28, 28]; }
          else if (val === "Moderat") { data.cell.styles.fillColor = [254, 243, 199]; data.cell.styles.textColor = [146, 64, 14]; }
          else { data.cell.styles.fillColor = [209, 250, 229]; data.cell.styles.textColor = [5, 95, 70]; }
        }
        if (data.section === "body" && data.column.index === 5) {
          const utheving = pdfProduktUtheving(Number(data.cell.raw));
          if (utheving === "høy") { data.cell.styles.fontStyle = "bold"; data.cell.styles.textColor = [185, 28, 28]; }
          else if (utheving === "moderat") { data.cell.styles.fontStyle = "bold"; data.cell.styles.textColor = [146, 64, 14]; }
        }
      },
    });
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    y = (doc as any).lastAutoTable.finalY + 8;

    // Vernetiltak section
    if (y > 220) { doc.addPage(); y = 20; }
    doc.setFontSize(11); doc.setFont("helvetica", "bold"); doc.setTextColor(30, 41, 59);
    doc.text("3. VERNETILTAK OG RUTINER", 15, y); y += 4;

    const tiltakHead = [["Risikobeskrivelse", "Vernetiltak", "Ansvarlig", "Frist", "Status"]];
    const tiltakBody = pdfTiltakRader(risikoer);
    autoTable(doc, {
      startY: y, margin: { left: 15, right: 15 },
      head: tiltakHead,
      body: tiltakBody,
      theme: "grid",
      headStyles: { fillColor: [...PDF_FARGER.navy], textColor: 255, fontSize: 8, fontStyle: "bold" },
      styles: { fontSize: 7.5, cellPadding: 2 },
      columnStyles: {
        0: { cellWidth: 60 }, 1: { cellWidth: 62 }, 2: { cellWidth: 28 },
        3: { cellWidth: 22 }, 4: { cellWidth: 18, halign: "center" },
      },
    });
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    y = (doc as any).lastAutoTable.finalY + 8;

    // Fremdrift section
    if (y > 220) { doc.addPage(); y = 20; }
    doc.setFontSize(11); doc.setFont("helvetica", "bold"); doc.setTextColor(30, 41, 59);
    doc.text("4. FREMDRIFTSPLAN", 15, y); y += 4;

    const fremdriftHead = [["Arbeidsfase / aktivitet", "Oppstart", "Ferdig", "Ansvarlig", "Notat"]];
    const fremdriftBody = pdfFremdriftRader(fremdrift);
    autoTable(doc, {
      startY: y, margin: { left: 15, right: 15 },
      head: fremdriftHead,
      body: fremdriftBody,
      theme: "grid",
      headStyles: { fillColor: [...PDF_FARGER.navy], textColor: 255, fontSize: 8, fontStyle: "bold" },
      styles: { fontSize: 7.5, cellPadding: 2 },
      columnStyles: {
        0: { cellWidth: 55 }, 1: { cellWidth: 22 }, 2: { cellWidth: 22 },
        3: { cellWidth: 35 }, 4: { cellWidth: 56 },
      },
    });

    // Footer on all pages
    const pageCount = doc.getNumberOfPages();
    for (let i = 1; i <= pageCount; i++) {
      doc.setPage(i);
      doc.setDrawColor(226, 232, 240);
      doc.line(15, 282, pageW - 15, 282);
      doc.setFontSize(7); doc.setFont("helvetica", "normal"); doc.setTextColor(100, 116, 139);
      doc.text("ByggNexus · SHA-Plan iht. Byggherreforskriften 2009", 15, 287);
      doc.text(`Side ${i} av ${pageCount}`, pageW - 15, 287, { align: "right" });
    }

    doc.save(pdfFilnavn(prosjekt.prosjektnavn));
  }, [prosjekt, risikoer, fremdrift]);

  const nullstill = useCallback(() => {
    if (!confirm("Nullstill hele SHA-planen? All data slettes.")) return;
    setProsjekt(DEFAULT_PROSJEKT);
    setRisikoer([newRisiko()]);
    setFremdrift([newFremdrift()]);
    setFase(1);
  }, []);

  const hoyrisiko = antallHoyrisiko(risikoer);

  // ── Render ────────────────────────────────────────────────────────────────

  const actions = (
    <>
      <Button variant="primary" icon="picture_as_pdf" onClick={genererPDF} disabled={!fase1Gyldig}>
        Eksporter PDF
      </Button>
      <Button variant="danger" icon="delete_sweep" onClick={nullstill}>
        Nullstill
      </Button>
    </>
  );

  const status = (
    <StatGrid>
      <Stat label="Påkrevde felt (fase 1)" icon="fact_check" value={fase1Gyldig ? "Utfylt" : "Mangler"} tone={fase1Gyldig ? "ok" : "warn"} />
      <Stat label="SHA-risikoer" icon="warning" value={risikoer.length} />
      <Stat label="Høyrisikoer (R ≥ 15)" icon="report" value={hoyrisiko} tone={hoyrisiko > 0 ? "danger" : "default"} />
      <Stat label="Fremdriftsfaser" icon="calendar_today" value={fremdrift.length} />
    </StatGrid>
  );

  const guide = (
    <div className="grid gap-x-8 md:grid-cols-2">
      <div>
        <GuideSection title="Arbeidsflyt">
          Fyll ut prosjektinformasjon (fase 1), kartlegg SHA-risikoer (fase 2), beskriv vernetiltak med ansvarlig og frist
          (fase 3), og legg inn fremdriftsplan før du laster ned PDF (fase 4). Utkastet lagres i nettleseren så lenge fanen er åpen.
        </GuideSection>
        <GuideSection title="Krav for å gå videre">
          Prosjektnavn, adresse og SHA-koordinator for utførelsesfasen (KU) må fylles ut før fase 2–4 og PDF-eksport låses opp.
        </GuideSection>
      </div>
      <div>
        <GuideSection title="Risikotall">
          <GuideFormula><span className="num">R = S × K</span> (sannsynlighet 1–5 × konsekvens 1–5)</GuideFormula>
          <span className="flex flex-wrap gap-2">
            <Badge tone="ok">Lav R ≤ 5</Badge>
            <Badge tone="warn">Moderat R 6–14</Badge>
            <Badge tone="danger">Høy R ≥ 15</Badge>
          </span>
        </GuideSection>
        <GuideSection title="PDF-innhold">
          Prosjektinformasjon, risikoanalyse, vernetiltak og fremdriftsplan, strukturert etter innholdet byggherreforskriften krever i en SHA-plan. Planen må kvalitetssikres av byggherren eller koordinatoren før den tas i bruk.
        </GuideSection>
      </div>
    </div>
  );

  return (
    <CalculatorLayout wide actions={actions} result={status} guide={guide}>
      <div className="flex flex-col gap-6">
        <FaseIndikator fase={fase} setFase={setFase} maxUnlocked={maxUnlocked} />

        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={fase}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.15 }}
            className="flex flex-col gap-6"
          >
            {/* ── FASE 1: Prosjektinformasjon ───────────────────────────────── */}
            {fase === 1 && (
              <>
                <div className="grid gap-6 lg:grid-cols-2 items-start">
                  <Panel title="Prosjektinformasjon" icon="business">
                    <FieldGrid>
                      <Field label="Prosjektnavn *" className="sm:col-span-2">
                        <Input value={prosjekt.prosjektnavn} onChange={(e) => updP("prosjektnavn", e.target.value)} placeholder="f.eks. Nybygg Storgata 12" required aria-invalid={!prosjekt.prosjektnavn} />
                      </Field>
                      <Field label="Adresse / lokasjon *" className="sm:col-span-2">
                        <Input value={prosjekt.adresse} onChange={(e) => updP("adresse", e.target.value)} placeholder="Gateadresse, postnummer, sted" required aria-invalid={!prosjekt.adresse} />
                      </Field>
                      <Field label="Kontrakttype" className="sm:col-span-2">
                        <Input value={prosjekt.kontrakttype} onChange={(e) => updP("kontrakttype", e.target.value)} placeholder="f.eks. NS 8405 / NS 8406 / NS 8407" />
                      </Field>
                      <Field label="Planlagt oppstart">
                        <Input type="date" value={prosjekt.oppstart} onChange={(e) => updP("oppstart", e.target.value)} />
                      </Field>
                      <Field label="Planlagt ferdigstillelse">
                        <Input type="date" value={prosjekt.ferdigstillelse} onChange={(e) => updP("ferdigstillelse", e.target.value)} />
                      </Field>
                    </FieldGrid>
                  </Panel>

                  <Panel title="Byggherre" icon="account_circle">
                    <FieldGrid>
                      <Field label="Byggherre (navn / firma)" className="sm:col-span-2">
                        <Input value={prosjekt.byggherre} onChange={(e) => updP("byggherre", e.target.value)} placeholder="Firma AS eller Fornavn Etternavn" />
                      </Field>
                      <Field label="Org.nr" optional>
                        <Input value={prosjekt.byggherreOrgnr} onChange={(e) => updP("byggherreOrgnr", e.target.value)} placeholder="999 999 999" />
                      </Field>
                      <Field label="Kontaktperson">
                        <Input value={prosjekt.byggherreKontakt} onChange={(e) => updP("byggherreKontakt", e.target.value)} placeholder="Navn + telefon" />
                      </Field>
                      <Field label="E-post byggherre" className="sm:col-span-2">
                        <Input type="email" value={prosjekt.byggherreEpost} onChange={(e) => updP("byggherreEpost", e.target.value)} placeholder="post@firma.no" />
                      </Field>
                    </FieldGrid>
                  </Panel>
                </div>

                <Panel
                  title="SHA-koordinatorer"
                  icon="supervisor_account"
                  description={<><strong className="text-navy">§ 13 Byggherreforskriften:</strong> Byggherre skal utpeke SHA-koordinator for prosjekteringsfasen og utførelsesfasen.</>}
                >
                  <div className="grid gap-6 lg:grid-cols-2">
                    <div>
                      <SectionLabel className="mb-3">Prosjekteringsfasen (KP)</SectionLabel>
                      <FieldGrid>
                        <Field label="Navn" className="sm:col-span-2">
                          <Input value={prosjekt.shaKoordProsjektering} onChange={(e) => updP("shaKoordProsjektering", e.target.value)} placeholder="Fornavn Etternavn" />
                        </Field>
                        <Field label="Telefon">
                          <Input type="tel" value={prosjekt.shaKoordProsjekteringTlf} onChange={(e) => updP("shaKoordProsjekteringTlf", e.target.value)} placeholder="+47 xxx xx xxx" />
                        </Field>
                        <Field label="E-post">
                          <Input type="email" value={prosjekt.shaKoordProsjekteringEpost} onChange={(e) => updP("shaKoordProsjekteringEpost", e.target.value)} placeholder="post@firma.no" />
                        </Field>
                      </FieldGrid>
                    </div>
                    <div>
                      <SectionLabel className="mb-3">Utførelsesfasen (KU) – påkrevd</SectionLabel>
                      <FieldGrid>
                        <Field label="Navn *" className="sm:col-span-2">
                          <Input value={prosjekt.shaKoordUtforelse} onChange={(e) => updP("shaKoordUtforelse", e.target.value)} placeholder="Fornavn Etternavn" required aria-invalid={!prosjekt.shaKoordUtforelse} />
                        </Field>
                        <Field label="Telefon">
                          <Input type="tel" value={prosjekt.shaKoordUtforelseTlf} onChange={(e) => updP("shaKoordUtforelseTlf", e.target.value)} placeholder="+47 xxx xx xxx" />
                        </Field>
                        <Field label="E-post">
                          <Input type="email" value={prosjekt.shaKoordUtforeseEpost} onChange={(e) => updP("shaKoordUtforeseEpost", e.target.value)} placeholder="post@firma.no" />
                        </Field>
                      </FieldGrid>
                    </div>
                  </div>
                </Panel>

                <Panel title="Prosjektbeskrivelse og utarbeidelse" icon="description">
                  <div className="grid gap-4">
                    <Field label="Prosjektbeskrivelse">
                      <Textarea
                        value={prosjekt.prosjektbeskrivelse}
                        onChange={(e) => updP("prosjektbeskrivelse", e.target.value)}
                        placeholder="Beskriv prosjektet, omfang, arbeidsoperasjoner og eventuelle spesielle risikoforhold..."
                        rows={4}
                      />
                    </Field>
                    <FieldGrid>
                      <Field label="Utarbeidet av">
                        <Input value={prosjekt.utarbeidetAv} onChange={(e) => updP("utarbeidetAv", e.target.value)} placeholder="Navn på utarbeider" />
                      </Field>
                      <Field label="Dato">
                        <Input type="date" value={prosjekt.utarbeidetDato} onChange={(e) => updP("utarbeidetDato", e.target.value)} />
                      </Field>
                    </FieldGrid>
                  </div>
                </Panel>

                {!fase1Gyldig && (
                  <Alert tone="warn">
                    Fyll ut <strong>Prosjektnavn</strong>, <strong>Adresse</strong> og <strong>SHA-koordinator (utførelse)</strong> for å låse opp neste fase.
                  </Alert>
                )}

                <div className="flex justify-end">
                  <Button variant="primary" size="lg" iconRight="arrow_forward" onClick={() => fase1Gyldig && setFase(2)} disabled={!fase1Gyldig}>
                    Neste: Risikoanalyse
                  </Button>
                </div>
              </>
            )}

            {/* ── FASE 2: Risikoanalyse ─────────────────────────────────────── */}
            {fase === 2 && (
              <>
                <Panel
                  title="SHA-risikoer"
                  icon="warning"
                  description="Sannsynlighet (S) og konsekvens (K) fra 1 til 5. Risikotallet R = S × K."
                >
                  <div className="flex flex-col gap-3 mb-4 sm:flex-row sm:flex-wrap sm:items-center">
                    <Button icon="download" onClick={importerFraSkaderisiko} className="whitespace-normal text-left h-auto min-h-10 py-2">
                      Importer fra Risikovurdering (NS 5815:2006)
                    </Button>
                    <div className="flex flex-wrap gap-2" role="group" aria-label="Fargeforklaring">
                      <Badge tone="ok">Lav R≤5</Badge>
                      <Badge tone="warn">Moderat R 6–14</Badge>
                      <Badge tone="danger">Høy R≥15</Badge>
                    </div>
                  </div>

                  {importStatus && (
                    <Alert tone={importStatus.startsWith("✓") ? "ok" : "danger"} className="mb-4">{importStatus}</Alert>
                  )}

                  <div className="overflow-x-auto border border-line rounded-lg">
                    <table className="bn-table">
                      <thead>
                        <tr>
                          <th scope="col">Arbeidsfase</th>
                          <th scope="col">Farekilder</th>
                          <th scope="col">Risikobeskrivelse</th>
                          <th scope="col" className="text-center"><abbr title="Sannsynlighet">S</abbr></th>
                          <th scope="col" className="text-center"><abbr title="Konsekvens">K</abbr></th>
                          <th scope="col" className="text-center"><abbr title="Risikotall">R</abbr></th>
                          <th scope="col"><span className="sr-only">Handlinger</span></th>
                        </tr>
                      </thead>
                      <tbody>
                        <AnimatePresence initial={false}>
                          {risikoer.map((r, i) => {
                            const prod = r.s * r.k;
                            const nivå = riskLabel(prod);
                            return (
                              <motion.tr key={r.id} {...ROW_ANIM}>
                                <td>
                                  <input className={`${TABLE_CONTROL} min-w-[7rem]`} value={r.arbeidsfase} onChange={(e) => updR(r.id, "arbeidsfase", e.target.value)}
                                    placeholder="Graving, stillas…" aria-label={`Arbeidsfase, risiko ${i + 1}`} />
                                </td>
                                <td>
                                  <input className={`${TABLE_CONTROL} min-w-[7rem]`} value={r.farekilder} onChange={(e) => updR(r.id, "farekilder", e.target.value)}
                                    placeholder="Fall, klem…" aria-label={`Farekilder, risiko ${i + 1}`} />
                                </td>
                                <td>
                                  <input className={`${TABLE_CONTROL} min-w-[10rem]`} value={r.risikobeskrivelse} onChange={(e) => updR(r.id, "risikobeskrivelse", e.target.value)}
                                    placeholder="Beskriv risikoen…" aria-label={`Risikobeskrivelse, risiko ${i + 1}`} />
                                </td>
                                <td className="text-center">
                                  <select className={`${TABLE_CONTROL} w-14! num`} value={r.s} onChange={(e) => updR(r.id, "s", Number(e.target.value))} aria-label={`Sannsynlighet, risiko ${i + 1}`}>
                                    {[1, 2, 3, 4, 5].map((n) => <option key={n} value={n}>{n}</option>)}
                                  </select>
                                </td>
                                <td className="text-center">
                                  <select className={`${TABLE_CONTROL} w-14! num`} value={r.k} onChange={(e) => updR(r.id, "k", Number(e.target.value))} aria-label={`Konsekvens, risiko ${i + 1}`}>
                                    {[1, 2, 3, 4, 5].map((n) => <option key={n} value={n}>{n}</option>)}
                                  </select>
                                </td>
                                <td className="text-center">
                                  <span title={nivå} className={`inline-grid place-items-center w-8 h-8 rounded-md num font-bold text-[0.875rem] ${NIVA_CELLE[nivå]}`}>
                                    {prod}
                                  </span>
                                  <span className="sr-only"> {nivå}</span>
                                </td>
                                <td>
                                  <button type="button" onClick={() => setRisikoer((rs) => rs.filter((x) => x.id !== r.id))}
                                    aria-label={`Slett risiko ${i + 1}`} title="Slett risiko" className={SLETT_KNAPP}>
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

                  <Button icon="add" className="mt-4" onClick={() => setRisikoer((rs) => [...rs, newRisiko()])}>
                    Legg til risiko
                  </Button>
                </Panel>

                <div className="flex justify-between gap-3">
                  <Button variant="ghost" size="lg" icon="arrow_back" onClick={() => setFase(1)}>Tilbake</Button>
                  <Button variant="primary" size="lg" iconRight="arrow_forward" onClick={() => setFase(3)}>Neste: Vernetiltak</Button>
                </div>
              </>
            )}

            {/* ── FASE 3: Vernetiltak ───────────────────────────────────────── */}
            {fase === 3 && (
              <>
                <Panel
                  title="Vernetiltak og rutiner"
                  icon="health_and_safety"
                  description="Fyll ut tiltak, ansvarlig og frist for hver risiko fra Fase 2. Disse kobles direkte til SHA-planen."
                >
                  <div className="flex flex-col gap-4">
                    {risikoer.map((r, i) => {
                      const prod = r.s * r.k;
                      const nivå = riskLabel(prod);
                      return (
                        <div key={r.id} className={`border border-line border-l-4 ${NIVA_KANT[nivå]} rounded-lg p-4 bg-mist/60`}>
                          <div className="flex items-start gap-3 mb-3">
                            <Badge tone={NIVA_TONE[nivå]} mono className="shrink-0">R={prod} {nivå}</Badge>
                            <div className="min-w-0">
                              <h3 className="font-sans text-[0.8125rem] font-semibold text-navy break-words">
                                {i + 1}. {r.arbeidsfase || "(Arbeidsfase ikke angitt)"} {r.farekilder ? `— ${r.farekilder}` : ""}
                              </h3>
                              {r.risikobeskrivelse && (
                                <p className="text-[0.75rem] text-steel mt-0.5 break-words">{r.risikobeskrivelse}</p>
                              )}
                            </div>
                          </div>
                          <FieldGrid cols={3}>
                            <Field label="Vernetiltak / forebyggende tiltak" className="sm:col-span-2 lg:col-span-3">
                              <Textarea value={r.tiltak} onChange={(e) => updR(r.id, "tiltak", e.target.value)}
                                placeholder="Beskriv konkrete tiltak som reduserer risikoen…" rows={2} />
                            </Field>
                            <Field label="Ansvarlig">
                              <Input value={r.ansvarlig} onChange={(e) => updR(r.id, "ansvarlig", e.target.value)} placeholder="Navn / funksjon" />
                            </Field>
                            <Field label="Frist">
                              <Input type="date" value={r.frist} onChange={(e) => updR(r.id, "frist", e.target.value)} />
                            </Field>
                            <Field label="Status">
                              <Select value={r.status} onChange={(e) => updR(r.id, "status", e.target.value)}>
                                <option value="åpen">Åpen</option>
                                <option value="pågår">Pågår</option>
                                <option value="lukket">Lukket</option>
                              </Select>
                            </Field>
                          </FieldGrid>
                        </div>
                      );
                    })}
                  </div>
                  {risikoer.length === 0 && (
                    <EmptyState icon="playlist_remove" title="Ingen risikoer lagt til i Fase 2.">
                      Gå tilbake og legg til risikoer.
                    </EmptyState>
                  )}
                </Panel>

                <div className="flex justify-between gap-3">
                  <Button variant="ghost" size="lg" icon="arrow_back" onClick={() => setFase(2)}>Tilbake</Button>
                  <Button variant="primary" size="lg" iconRight="arrow_forward" onClick={() => setFase(4)}>Neste: Fremdrift & PDF</Button>
                </div>
              </>
            )}

            {/* ── FASE 4: Fremdrift & PDF ───────────────────────────────────── */}
            {fase === 4 && (
              <>
                <Panel title="Fremdriftsplan" icon="calendar_today" description="Legg inn alle arbeidsfaser med oppstart, ferdigstillelse og ansvarlig.">
                  <div className="overflow-x-auto border border-line rounded-lg">
                    <table className="bn-table">
                      <thead>
                        <tr>
                          <th scope="col">Arbeidsfase / aktivitet</th>
                          <th scope="col">Oppstart</th>
                          <th scope="col">Ferdig</th>
                          <th scope="col">Ansvarlig</th>
                          <th scope="col">Notat</th>
                          <th scope="col"><span className="sr-only">Handlinger</span></th>
                        </tr>
                      </thead>
                      <tbody>
                        <AnimatePresence initial={false}>
                          {fremdrift.map((f, i) => (
                            <motion.tr key={f.id} {...ROW_ANIM}>
                              <td>
                                <input className={`${TABLE_CONTROL} min-w-[9rem]`} value={f.arbeidsfase} onChange={(e) => updF(f.id, "arbeidsfase", e.target.value)}
                                  placeholder="Grunnarbeider…" aria-label={`Arbeidsfase / aktivitet, rad ${i + 1}`} />
                              </td>
                              <td>
                                <input type="date" className={`${TABLE_CONTROL} w-auto! num`} value={f.startdato} onChange={(e) => updF(f.id, "startdato", e.target.value)}
                                  aria-label={`Oppstart, rad ${i + 1}`} />
                              </td>
                              <td>
                                <input type="date" className={`${TABLE_CONTROL} w-auto! num`} value={f.sluttdato} onChange={(e) => updF(f.id, "sluttdato", e.target.value)}
                                  aria-label={`Ferdig, rad ${i + 1}`} />
                              </td>
                              <td>
                                <input className={`${TABLE_CONTROL} min-w-[7rem]`} value={f.ansvarlig} onChange={(e) => updF(f.id, "ansvarlig", e.target.value)}
                                  placeholder="Navn / firma" aria-label={`Ansvarlig, rad ${i + 1}`} />
                              </td>
                              <td>
                                <input className={`${TABLE_CONTROL} min-w-[8rem]`} value={f.notat} onChange={(e) => updF(f.id, "notat", e.target.value)}
                                  placeholder="Notat…" aria-label={`Notat, rad ${i + 1}`} />
                              </td>
                              <td>
                                <button type="button" onClick={() => setFremdrift((fs) => fs.filter((x) => x.id !== f.id))}
                                  aria-label={`Slett fremdriftsfase ${i + 1}`} title="Slett fase" className={SLETT_KNAPP}>
                                  <Icon name="delete" size={18} />
                                </button>
                              </td>
                            </motion.tr>
                          ))}
                        </AnimatePresence>
                      </tbody>
                    </table>
                  </div>
                  <Button icon="add" className="mt-4" onClick={() => setFremdrift((fs) => [...fs, newFremdrift()])}>
                    Legg til fase
                  </Button>
                </Panel>

                {/* PDF summary card */}
                <section aria-labelledby="sha-eksport-tittel" className="relative overflow-hidden rounded-xl bg-navy text-white p-5 sm:p-6 shadow-card">
                  <span className="absolute inset-x-0 top-0 h-1 bg-orange" aria-hidden />
                  <div className="flex flex-col gap-4 md:flex-row md:items-center">
                    <div className="flex-1 min-w-0">
                      <h2 id="sha-eksport-tittel" className="text-[1.0625rem] font-extrabold text-white">Klar til å eksportere SHA-planen</h2>
                      <p className="mt-1 text-[0.8125rem] text-white/80 leading-relaxed">
                        PDF-dokumentet inneholder alle 4 seksjoner: prosjektinformasjon, risikoanalyse, vernetiltak og fremdriftsplan — klart til å levere iht. Byggherreforskriften § 8.
                      </p>
                      <ul className="flex flex-wrap gap-x-6 gap-y-1 mt-3 text-[0.8125rem] text-white/75">
                        <li><strong className="num text-white">{risikoer.length}</strong> SHA-risikoer</li>
                        <li><strong className="num text-white">{hoyrisiko}</strong> høyrisikoer</li>
                        <li><strong className="num text-white">{fremdrift.length}</strong> fremdriftsfaser</li>
                      </ul>
                    </div>
                    <Button variant="primary" size="lg" icon="picture_as_pdf" onClick={genererPDF} className="shrink-0">
                      Last ned SHA-plan PDF
                    </Button>
                  </div>
                </section>

                <div className="flex justify-start">
                  <Button variant="ghost" size="lg" icon="arrow_back" onClick={() => setFase(3)}>Tilbake</Button>
                </div>
              </>
            )}
          </motion.div>
        </AnimatePresence>
      </div>
    </CalculatorLayout>
  );
}
