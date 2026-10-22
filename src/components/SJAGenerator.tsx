"use client";
import { brukInter } from "@/lib/pdfRapport";
import { useState, useEffect, useCallback, useRef, useMemo, type KeyboardEvent } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { onAuthStateChanged, type User } from "firebase/auth";
import { auth } from "@/lib/firebase";
import { useFirestoreDraft, type DraftStatus } from "@/hooks/useFirestoreDraft";
import {
  CalculatorLayout, Panel, Field, Input, FieldGrid, TABLE_CONTROL, Button,
  StatGrid, Stat, Badge, Alert, EmptyState, Icon,
} from "@/components/ui";
import {
  type SJARad, type SJAHeader, type Mal,
  riskLabel, alarpBrudd, harAlarpAdvarsel as finnAlarpAdvarsel, oppsummering,
  lagRad, raderForMal, standardHeader,
  dokumentId, pdfMeta, pdfTabellRad, pdfRisikoFarge, pdfFilnavn,
} from "@/lib/beregninger/sja";

/* Samme terskler som riskLabel: Lav ≤ 5, Middels ≤ 12, Høy ellers */
const RISIKO_TONE: Record<string, "ok" | "warn" | "danger"> = { Lav: "ok", Middels: "warn", Høy: "danger" };

/* ─── Dropdown ───────────────────────────────────────────── */
function TallDropdown({ value, onChange, label }: { value: number; onChange: (v: number) => void; label: string }) {
  return (
    <select
      value={value}
      onChange={(e) => onChange(Number(e.target.value))}
      aria-label={label}
      className={`${TABLE_CONTROL} num w-14 text-center cursor-pointer`}
    >
      {[1, 2, 3, 4, 5].map((n) => <option key={n} value={n}>{n}</option>)}
    </select>
  );
}

/* ─── RisikoBadge ────────────────────────────────────────── */
function RisikoBadge({ s, k }: { s: number; k: number }) {
  const r = s * k;
  const label = riskLabel(r);
  return (
    <Badge tone={RISIKO_TONE[label]}>
      <span className="num text-[0.8125rem]">{r}</span>
      <span className="uppercase">{label}</span>
    </Badge>
  );
}

/* ─── Mal-dialog ─────────────────────────────────────────── */
const MALER: { id: Mal; ikon: string; navn: string; besk: string }[] = [
  { id: "tom", ikon: "description", navn: "Tom SJA", besk: "Tomt skjema — fyll inn selv" },
  { id: "stilas", ikon: "construction", navn: "Stilas / Høydearbeid", besk: "Forhåndsutfylt med typiske fallrisikoer" },
  { id: "graving", ikon: "agriculture", navn: "Graving / Grøftearbeid", besk: "Rasefare, kabelpåvisning og adgangskontroll" },
  { id: "elektro", ikon: "bolt", navn: "Elektro / LOTO", besk: "Spenningstesting, låsing av tavle, sluttkontroll" },
];

function MalDialog({ onValg, onLukk }: { onValg: (m: Mal) => void; onLukk: () => void }) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const forrige = document.activeElement as HTMLElement | null;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    ref.current?.querySelector<HTMLElement>("[data-mal]")?.focus();
    return () => {
      document.body.style.overflow = overflow;
      forrige?.focus?.();
    };
  }, []);

  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === "Escape") { e.preventDefault(); onLukk(); return; }
    if (e.key !== "Tab" || !ref.current) return;
    // Hold fokus inne i dialogen
    const knapper = ref.current.querySelectorAll<HTMLElement>("button");
    const første = knapper[0], siste = knapper[knapper.length - 1];
    if (e.shiftKey && document.activeElement === første) { e.preventDefault(); siste.focus(); }
    else if (!e.shiftKey && document.activeElement === siste) { e.preventDefault(); første.focus(); }
  };

  return (
    <motion.div
      className="fixed inset-0 z-[1000] flex items-center justify-center p-4 bg-navy/50"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.15 }}
      onMouseDown={onLukk}
    >
      <motion.div
        ref={ref}
        role="dialog"
        aria-modal="true"
        aria-labelledby="sja-mal-tittel"
        aria-describedby="sja-mal-besk"
        onKeyDown={onKeyDown}
        onMouseDown={(e) => e.stopPropagation()}
        className="w-full max-w-[34rem] max-h-[calc(100dvh-2rem)] overflow-y-auto bg-paper rounded-xl border border-line shadow-pop"
        initial={{ opacity: 0, y: 8, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: 6, scale: 0.98 }}
        transition={{ duration: 0.18, ease: "easeOut" }}
      >
        <div className="flex items-start gap-3 px-5 pt-5 pb-4 border-b border-line">
          <span className="grid place-items-center w-9 h-9 rounded-lg bg-navy text-white shrink-0">
            <Icon name="verified_user" size={18} />
          </span>
          <div className="min-w-0 flex-1">
            <h2 id="sja-mal-tittel" className="text-[1.125rem] font-extrabold leading-snug">Start ny SJA</h2>
            <p id="sja-mal-besk" className="text-[0.8125rem] text-steel mt-0.5">Velg en mal eller start med tomt skjema.</p>
          </div>
          <button
            type="button"
            onClick={onLukk}
            aria-label="Lukk dialogen"
            className="grid place-items-center w-10 h-10 -mr-2 -mt-1 rounded-md text-steel hover:bg-navy-100 hover:text-navy transition-colors"
          >
            <Icon name="close" size={20} />
          </button>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-5">
          {MALER.map((m) => (
            <button
              key={m.id}
              type="button"
              data-mal
              onClick={() => onValg(m.id)}
              className="text-left p-4 rounded-lg border border-line-strong bg-paper transition-[border-color,box-shadow,transform] duration-150 hover:border-navy hover:shadow-card-hover hover:-translate-y-0.5"
            >
              <span className={`grid place-items-center w-9 h-9 rounded-md mb-2.5 ${m.id === "tom" ? "bg-mist text-steel-700" : "bg-orange-50 text-orange-ink"}`}>
                <Icon name={m.ikon} size={20} />
              </span>
              <span className="block font-display font-bold text-[0.875rem] text-navy">{m.navn}</span>
              <span className="block text-[0.75rem] text-steel mt-1 leading-snug">{m.besk}</span>
            </button>
          ))}
        </div>
      </motion.div>
    </motion.div>
  );
}

const KOLONNER = [
  "Arbeidsoperasjon", "Identifisert fare",
  "S", "K", "R (init)",
  "Tiltak / Barrierer",
  "Rest-S", "Rest-K", "Restrisiko",
  "Ansvarlig", "NS-ref.",
];
const SENTRERT = new Set(["S", "K", "R (init)", "Rest-S", "Rest-K", "Restrisiko"]);

/* ─── Hoved-komponent ────────────────────────────────────── */
export default function SJAGenerator() {
  const [visModal, setVisModal] = useState(true);
  const [header, setHeader] = useState<SJAHeader>(standardHeader);
  const [rader, setRader] = useState<SJARad[]>([]);
  const [user, setUser] = useState<User | null>(null);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, setUser);
    return () => unsub();
  }, []);

  const draftData = useMemo(() => ({ header, rader }), [header, rader]);

  const handleDraftLoad = useCallback((draft: Partial<typeof draftData>) => {
    if (draft.header) setHeader(draft.header);
    if (Array.isArray(draft.rader) && draft.rader.length > 0) {
      setRader(draft.rader);
      setVisModal(false);
    }
  }, []);

  const draftStatus: DraftStatus = useFirestoreDraft("sja", user?.uid ?? null, draftData, handleDraftLoad);

  // sessionStorage persistering
  useEffect(() => {
    const lagret = sessionStorage.getItem("sja-data");
    if (lagret) {
      try {
        const data = JSON.parse(lagret);
        if (data.header) setHeader(data.header);
        if (data.rader?.length > 0) {
          setRader(data.rader);
          setVisModal(false);
        }
      } catch { /* ignore */ }
    }
  }, []);

  useEffect(() => {
    if (!visModal) {
      sessionStorage.setItem("sja-data", JSON.stringify({ header, rader }));
    }
  }, [header, rader, visModal]);

  const velgMal = useCallback((mal: Mal) => {
    setRader(raderForMal(mal));
    setVisModal(false);
  }, []);

  const oppdaterHeader = (felt: keyof SJAHeader, val: string) =>
    setHeader((h) => ({ ...h, [felt]: val }));

  const oppdaterRad = (id: string, felt: keyof SJARad, val: string | number) =>
    setRader((rs) => rs.map((r) => r.id === id ? { ...r, [felt]: val } : r));

  const leggTilRad = () => setRader((rs) => [...rs, lagRad()]);
  const fjernRad = (id: string) => setRader((rs) => rs.filter((r) => r.id !== id));
  const nullstill = () => { setRader([]); setVisModal(true); sessionStorage.removeItem("sja-data"); };

  /* PDF-eksport */
  const eksporterPDF = useCallback(async () => {
    const { default: jsPDF } = await import("jspdf");
    const { default: autoTable } = await import("jspdf-autotable");
    const { drawPDFLogo, PDF_FARGER } = await import("@/lib/pdfUtils");

    const doc = new jsPDF({ orientation: "landscape", unit: "mm", format: "a4" });
    await brukInter(doc);
    const navy = PDF_FARGER.navy;
    const W = doc.internal.pageSize.getWidth();

    // Header
    doc.setFillColor(...navy);
    doc.rect(0, 0, W, 22, "F");
    const logoW = drawPDFLogo(doc, 6, 2, 14);
    doc.setFontSize(14);
    doc.setFont("helvetica", "bold");
    doc.setTextColor(255, 255, 255);
    doc.text("SIKKER JOBB ANALYSE (SJA)", 6 + logoW + 4, 9);
    doc.setFontSize(9);
    doc.setFont("helvetica", "normal");
    doc.text("ByggNexus · Digital HMS-styring", 6 + logoW + 4, 15);

    // Dokument-ID
    const docId = dokumentId(header.dato);
    doc.setFontSize(8);
    doc.setTextColor(255, 255, 255);
    doc.text(`Dok-ID: ${docId}`, W - 14, 9, { align: "right" });

    // Metadata-blokk
    doc.setTextColor(30, 30, 30);
    doc.setFontSize(9);
    const meta = pdfMeta(header);
    let y = 28;
    meta.forEach((row) => {
      doc.setFont("helvetica", "bold"); doc.text(row[0], 14, y);
      doc.setFont("helvetica", "normal"); doc.text(row[1], 38, y);
      if (row[2]) { doc.setFont("helvetica", "bold"); doc.text(row[2], 120, y); }
      if (row[3]) { doc.setFont("helvetica", "normal"); doc.text(row[3], 145, y); }
      y += 5;
    });

    // Separator (tynn aksentlinje)
    doc.setDrawColor(...PDF_FARGER.orange);
    doc.setLineWidth(0.5);
    doc.line(14, y + 1, W - 14, y + 1);

    // Tabell
    autoTable(doc, {
      startY: y + 5,
      head: [[
        "Arbeidsoperasjon", "Identifisert fare",
        "S", "K", "R",
        "Tiltak / Barrierer",
        "Rest-S", "Rest-K", "Rest-R",
        "Ansvarlig", "Ref."
      ]],
      body: rader.map(pdfTabellRad),
      headStyles: {
        fillColor: navy, textColor: [255, 255, 255],
        fontStyle: "bold", fontSize: 7.5,
      },
      bodyStyles: { fontSize: 7.5, font: "helvetica" },
      columnStyles: {
        2: { halign: "center", cellWidth: 8 },
        3: { halign: "center", cellWidth: 8 },
        4: { halign: "center", cellWidth: 12, fontStyle: "bold" },
        6: { halign: "center", cellWidth: 8 },
        7: { halign: "center", cellWidth: 8 },
        8: { halign: "center", cellWidth: 12, fontStyle: "bold" },
        10: { cellWidth: 18 },
      },
      didParseCell(data) {
        if (data.section === "body" && (data.column.index === 4 || data.column.index === 8)) {
          data.cell.styles.textColor = pdfRisikoFarge(Number(data.cell.raw));
        }
      },
      alternateRowStyles: { fillColor: PDF_FARGER.mist },
      margin: { left: 14, right: 14 },
    });

    // Footer per side
    const sider = doc.getNumberOfPages();
    for (let i = 1; i <= sider; i++) {
      doc.setPage(i);
      doc.setFontSize(7.5);
      doc.setFont("helvetica", "normal");
      doc.setTextColor(100, 116, 139);
      const yF = doc.internal.pageSize.getHeight() - 6;
      doc.text("Utarbeidet iht. metodikk i NS 5814", 14, yF);
      doc.text(`Side ${i} av ${sider}`, W / 2, yF, { align: "center" });
      doc.setTextColor(...PDF_FARGER.orangeInk);
      doc.text("ByggNexus v3 | Digital HMS-styring", W - 14, yF, { align: "right" });
    }

    doc.save(pdfFilnavn(header));
  }, [header, rader]);

  const harAlarpAdvarsel = finnAlarpAdvarsel(rader);
  const sum = oppsummering(rader);

  const actions = (
    <>
      {user && draftStatus !== "idle" && (
        <span role="status" className={`flex items-center gap-1 text-[0.75rem] ${draftStatus === "saved" ? "text-ok" : "text-steel"}`}>
          <Icon name={draftStatus === "saved" ? "cloud_done" : "cloud_sync"} size={15} />
          {draftStatus === "saving" ? "Lagrer kladd…" : "Kladd lagret"}
        </span>
      )}
      <Button variant="ghost" icon="restart_alt" onClick={nullstill}>Ny SJA</Button>
      <Button variant="primary" icon="picture_as_pdf" onClick={eksporterPDF}>Eksporter til PDF</Button>
    </>
  );

  const result = (
    <div className="flex flex-col gap-3">
      <StatGrid>
        <Stat label="Arbeidsoperasjoner" value={sum.antall} icon="list_alt" />
        <Stat label="Høy risiko før tiltak" value={sum.hoyInitial} icon="warning" tone={sum.hoyInitial > 0 ? "warn" : "default"} />
        <Stat
          label="Høyeste restrisiko"
          value={sum.maksRest ?? "–"}
          icon="shield"
          tone={sum.maksRest === null ? "default" : RISIKO_TONE[riskLabel(sum.maksRest)]}
        />
        <Stat label="ALARP-brudd" value={sum.alarp} icon="gpp_maybe" tone={sum.alarp > 0 ? "danger" : "ok"} />
      </StatGrid>
      {harAlarpAdvarsel && (
        <Alert tone="danger" title="Restrisiko ≥ 15">
          En eller flere rader har restrisiko ≥ 15 — Tiltak er utilstrekkelige iht. <strong>ALARP-prinsippet</strong>. Vurder ytterligere barrierer.
        </Alert>
      )}
    </div>
  );

  const guide = (
    <div className="flex flex-col gap-3">
      <p>
        Risiko <span className="num">R = S × K</span> vurderes for hver arbeidsoperasjon før tiltak (S, K) og etter tiltak
        (Rest-S, Rest-K), på en skala fra 1 til 5. Restrisiko ≥ 15 er ikke akseptabel iht. ALARP-prinsippet.
      </p>
      <p className="text-[0.6875rem] font-semibold uppercase tracking-[0.08em] text-steel">Risikomatrise — fargeskala (S × K)</p>
      <ul className="flex flex-wrap gap-2">
        <li><Badge tone="ok">Lav (R ≤ 5)</Badge></li>
        <li><Badge tone="warn">Middels (R 6–12)</Badge></li>
        <li><Badge tone="danger">Høy (R ≥ 15) — ALARP-krav</Badge></li>
      </ul>
    </div>
  );

  return (
    <>
      <AnimatePresence>
        {visModal && <MalDialog onValg={velgMal} onLukk={() => setVisModal(false)} />}
      </AnimatePresence>

      <CalculatorLayout wide actions={actions} result={result} guide={guide} guideTitle="Risikovurdering">
        <div className="flex flex-col gap-6">
          <Panel title="Prosjektinformasjon" icon="assignment" description="Vises i toppen av PDF-en.">
            <FieldGrid cols={3}>
              {([
                ["prosjekt", "Prosjektnavn", "text"],
                ["dato", "Dato", "date"],
                ["sted", "Sted / Lokasjon", "text"],
                ["ansvarlig", "Ansvarlig (UTF.)", "text"],
                ["leder", "Arbeidsleder / HMS", "text"],
              ] as [keyof SJAHeader, string, string][]).map(([felt, label, type]) => (
                <Field key={felt} label={label}>
                  <Input
                    type={type}
                    value={header[felt]}
                    onChange={(e) => oppdaterHeader(felt, e.target.value)}
                    className={type === "date" ? "num" : ""}
                  />
                </Field>
              ))}
            </FieldGrid>
          </Panel>

          <Panel
            title="Arbeidsoperasjoner og risiko"
            icon="table_chart"
            description="S = sannsynlighet, K = konsekvens (1–5). R = S × K."
            bodyClassName=""
            actions={<Button size="sm" variant="secondary" icon="add" onClick={leggTilRad} className="max-sm:hidden">Legg til rad</Button>}
          >
            {rader.length === 0 ? (
              <EmptyState
                icon="playlist_add"
                title="Ingen arbeidsoperasjoner ennå"
                action={
                  <div className="flex flex-wrap justify-center gap-2">
                    <Button variant="primary" icon="library_add" onClick={() => setVisModal(true)}>Velg mal</Button>
                    <Button variant="secondary" icon="add" onClick={leggTilRad}>Legg til rad</Button>
                  </div>
                }
              >
                Start fra en mal eller legg til rader manuelt.
              </EmptyState>
            ) : (
              <>
                <div className="overflow-x-auto">
                  <table className="bn-table">
                    <thead>
                      <tr>
                        {KOLONNER.map((h) => (
                          <th key={h} scope="col" className={SENTRERT.has(h) ? "text-center" : ""}>{h}</th>
                        ))}
                        <th scope="col"><span className="sr-only">Handlinger</span></th>
                      </tr>
                    </thead>
                    <tbody>
                      <AnimatePresence initial={false}>
                        {rader.map((rad, idx) => {
                          const advarsel = alarpBrudd(rad.restS * rad.restK);
                          const n = idx + 1;
                          return (
                            <motion.tr
                              key={rad.id}
                              initial={{ opacity: 0 }}
                              animate={{ opacity: 1 }}
                              exit={{ opacity: 0 }}
                              transition={{ duration: 0.15 }}
                              className={advarsel ? "bg-danger-50" : idx % 2 === 1 ? "bg-mist/60" : ""}
                            >
                              <td className="min-w-[11rem]">
                                <input value={rad.operasjon} onChange={(e) => oppdaterRad(rad.id, "operasjon", e.target.value)}
                                  placeholder="Hva skal gjøres?" aria-label={`Arbeidsoperasjon, rad ${n}`} className={TABLE_CONTROL} />
                              </td>
                              <td className="min-w-[11rem]">
                                <input value={rad.fare} onChange={(e) => oppdaterRad(rad.id, "fare", e.target.value)}
                                  placeholder="Hva kan gå galt?" aria-label={`Identifisert fare, rad ${n}`} className={TABLE_CONTROL} />
                              </td>
                              <td className="text-center">
                                <TallDropdown value={rad.s} onChange={(v) => oppdaterRad(rad.id, "s", v)} label={`Sannsynlighet, rad ${n}`} />
                              </td>
                              <td className="text-center">
                                <TallDropdown value={rad.k} onChange={(v) => oppdaterRad(rad.id, "k", v)} label={`Konsekvens, rad ${n}`} />
                              </td>
                              <td className="text-center">
                                <RisikoBadge s={rad.s} k={rad.k} />
                              </td>
                              <td className="min-w-[13rem]">
                                <input value={rad.tiltak} onChange={(e) => oppdaterRad(rad.id, "tiltak", e.target.value)}
                                  placeholder="Beskriv tiltak..." aria-label={`Tiltak / barrierer, rad ${n}`} className={TABLE_CONTROL} />
                              </td>
                              <td className="text-center">
                                <TallDropdown value={rad.restS} onChange={(v) => oppdaterRad(rad.id, "restS", v)} label={`Rest-sannsynlighet, rad ${n}`} />
                              </td>
                              <td className="text-center">
                                <TallDropdown value={rad.restK} onChange={(v) => oppdaterRad(rad.id, "restK", v)} label={`Rest-konsekvens, rad ${n}`} />
                              </td>
                              <td className="text-center">
                                <span className="inline-flex items-center gap-1">
                                  <RisikoBadge s={rad.restS} k={rad.restK} />
                                  {advarsel && (
                                    <span title="ALARP: restrisiko er ikke akseptabel" className="text-danger">
                                      <Icon name="warning" size={18} label="ALARP: restrisiko er ikke akseptabel" />
                                    </span>
                                  )}
                                </span>
                              </td>
                              <td className="min-w-[8rem]">
                                <input value={rad.ansvarlig} onChange={(e) => oppdaterRad(rad.id, "ansvarlig", e.target.value)}
                                  placeholder="Navn / rolle" aria-label={`Ansvarlig, rad ${n}`} className={TABLE_CONTROL} />
                              </td>
                              <td className="min-w-[7rem]">
                                <input value={rad.nsRef} onChange={(e) => oppdaterRad(rad.id, "nsRef", e.target.value)}
                                  aria-label={`NS-referanse, rad ${n}`} className={TABLE_CONTROL} />
                              </td>
                              <td className="text-center">
                                <button
                                  type="button"
                                  onClick={() => fjernRad(rad.id)}
                                  aria-label={`Slett rad ${n}`}
                                  title="Slett rad"
                                  className="grid place-items-center w-10 h-10 rounded-md text-steel hover:bg-danger-50 hover:text-danger transition-colors"
                                >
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
                <div className="border-t border-line px-4 sm:px-5 py-3">
                  <Button variant="secondary" icon="add" onClick={leggTilRad}>Legg til rad</Button>
                </div>
              </>
            )}
          </Panel>
        </div>
      </CalculatorLayout>
    </>
  );
}
