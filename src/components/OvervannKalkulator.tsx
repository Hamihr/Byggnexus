"use client";
import { useState, useEffect, useMemo, useCallback, type ReactNode } from "react";
import { onAuthStateChanged, type User } from "firebase/auth";
import { auth } from "@/lib/firebase";
import { useFirestoreDraft, type DraftStatus } from "@/hooks/useFirestoreDraft";
import { BlockMath } from "react-katex";
import { AnimatePresence, motion } from "framer-motion";
import EngineeringLayout, {
  GuideSection,
  GuideFormula,
  GuideExampleButton,
} from "@/components/layout/EngineeringLayout";
import {
  Button,
  Panel,
  SectionLabel,
  Field,
  Input,
  Select,
  FieldGrid,
  TABLE_CONTROL,
  ResultPanel,
  ResultValue,
  ResultList,
  ResultRow,
  Icon,
  Alert,
} from "@/components/ui";
import { lagRapport, rapportFilnavn, svgTilPng } from "@/lib/pdfRapport";
import Nedborsfelt from "@/components/overvann/Nedborsfelt";
import {
  type Surface,
  SURFACE_TYPES,
  PIPE_TYPES,
  DEFAULT_SURFACES,
  PARKING_EXAMPLE,
  cForType,
  beregnOvervann,
  overStorsteDimensjon,
} from "@/lib/beregninger/overvann";

const tall = (v: number, d: number) => v.toLocaleString("nb-NO", { minimumFractionDigits: d, maximumFractionDigits: d });

/* ── Default state ── */
let idCounter = 200;
function makeSurface(base: Omit<Surface, "id">): Surface {
  return { ...base, id: ++idCounter };
}

/** Sammenleggbar seksjon (Kirpich / Vis beregning). */
function Accordion({ title, open, onToggle, children }: { title: string; open: boolean; onToggle: () => void; children: ReactNode }) {
  return (
    <section className="bg-paper border border-line rounded-xl shadow-card min-w-0">
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={open}
        className="w-full flex items-center justify-between gap-3 px-4 sm:px-5 min-h-12 text-left rounded-xl hover:bg-mist transition-colors"
      >
        <span className="text-[0.9375rem] font-bold text-navy">{title}</span>
        <Icon name={open ? "expand_less" : "expand_more"} size={20} className="text-steel" />
      </button>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: -4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.15 }}
            className="px-4 sm:px-5 pb-5 pt-1 border-t border-line min-w-0"
          >
            {children}
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
}

export default function OvervannKalkulator() {
  const [prosjekt, setProsjekt] = useState("");
  const [gjentaks, setGjentaks] = useState<number>(10);
  const [klimafaktor, setKlimafaktor] = useState(1.25);
  const [surfaces, setSurfaces] = useState<Surface[]>(() => DEFAULT_SURFACES.map(makeSurface));
  const [ledningsfall, setLedningsfall] = useState(5);
  const [pipeType, setPipeType] = useState("PVC");
  const [showCalc, setShowCalc] = useState(false);
  const [hydrated, setHydrated] = useState(false);
  /* Tc inputs */
  const [tcL, setTcL] = useState(200);   // lengde nedbørfelt [m]
  const [tcH, setTcH] = useState(10);    // høydeforskjell [m]
  const [showTc, setShowTc] = useState(false);

  const [user, setUser] = useState<User | null>(null);
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, setUser);
    return () => unsub();
  }, []);

  const draftData = useMemo(
    () => ({ prosjekt, gjentaks, klimafaktor, surfaces, ledningsfall, pipeType }),
    [prosjekt, gjentaks, klimafaktor, surfaces, ledningsfall, pipeType]
  );

  const handleDraftLoad = useCallback((draft: Partial<typeof draftData>) => {
    if (draft.prosjekt !== undefined) setProsjekt(draft.prosjekt);
    if (draft.gjentaks !== undefined) setGjentaks(draft.gjentaks);
    if (draft.klimafaktor !== undefined) setKlimafaktor(draft.klimafaktor);
    if (Array.isArray(draft.surfaces)) setSurfaces(draft.surfaces);
    if (draft.ledningsfall !== undefined) setLedningsfall(draft.ledningsfall);
    if (draft.pipeType !== undefined) setPipeType(draft.pipeType);
  }, []);

  const draftStatus: DraftStatus = useFirestoreDraft("overvann", user?.uid ?? null, draftData, handleDraftLoad);

  /* sessionStorage */
  useEffect(() => {
    try {
      const raw = sessionStorage.getItem("overvann-data");
      if (raw) {
        const saved = JSON.parse(raw);
        if (saved.prosjekt !== undefined) setProsjekt(saved.prosjekt);
        if (saved.gjentaks !== undefined) setGjentaks(saved.gjentaks);
        if (saved.klimafaktor !== undefined) setKlimafaktor(saved.klimafaktor);
        if (Array.isArray(saved.surfaces)) setSurfaces(saved.surfaces);
        if (saved.ledningsfall !== undefined) setLedningsfall(saved.ledningsfall);
        if (saved.pipeType !== undefined) setPipeType(saved.pipeType);
      }
    } catch {}
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try {
      sessionStorage.setItem(
        "overvann-data",
        JSON.stringify({ prosjekt, gjentaks, klimafaktor, surfaces, ledningsfall, pipeType })
      );
    } catch {}
  }, [prosjekt, gjentaks, klimafaktor, surfaces, ledningsfall, pipeType, hydrated]);

  /* Calculations */
  const { I_base, I_design, surfaceContribs, totalAreal, compositeC, qTotal, dCalc, dStd, tcMin, tcS } = useMemo(
    () => beregnOvervann({ gjentaks, klimafaktor, surfaces, ledningsfall, pipeType, tcL, tcH }),
    [gjentaks, klimafaktor, surfaces, ledningsfall, pipeType, tcL, tcH]
  );

  /* Visningsvalidering (samme grenser som feltenes min/max – påvirker ikke beregningen) */
  const ugyldigFlate = surfaces.some((s) => s.c < 0 || s.c > 1 || s.areal < 0);

  /* Surface mutations */
  const updateSurface = useCallback(
    (id: number, field: keyof Surface, value: string | number) => {
      setSurfaces((prev) =>
        prev.map((s) => {
          if (s.id !== id) return s;
          if (field === "type" && typeof value === "string") {
            return { ...s, type: value, c: cForType(value) };
          }
          return { ...s, [field]: value };
        })
      );
    },
    []
  );

  const addSurface = useCallback(() => {
    setSurfaces((prev) => [
      ...prev,
      makeSurface({ type: "Asfalt", c: 0.85, areal: 500 }),
    ]);
  }, []);

  const removeSurface = useCallback((id: number) => {
    setSurfaces((prev) => prev.filter((s) => s.id !== id));
  }, []);

  const loadExample = useCallback(() => {
    setProsjekt("Parkeringsplass-case");
    setGjentaks(20);
    setKlimafaktor(1.25);
    setSurfaces(PARKING_EXAMPLE.map(makeSurface));
    setTcL(300); setTcH(8);
  }, []);

  /* PDF */
  async function eksporterPDF() {
    try {
      let skjema: { dataUrl: string; forhold: number } | null = null;
      try {
        const { renderToStaticMarkup } = await import("react-dom/server");
        skjema = await svgTilPng(renderToStaticMarkup(
          <Nedborsfelt flater={surfaceContribs} qTotal={qTotal} dn={dStd} kompositC={compositeC} />,
        ));
      } catch { /* skjemaet er valgfritt */ }
      await lagRapport({
        tittel: "Overvann",
        undertittel: "Dimensjonerende avrenning etter den rasjonelle metoden og rørdimensjon etter Manning (fullt rør).",
        standard: "Rasjonell metode · Manning · SVV håndbok V110",
        prosjekt,
        meta: [
          { label: "Gjentaksintervall / klimafaktor", verdi: `${gjentaks} år / ${tall(klimafaktor, 2)}` },
          { label: "Rør / ledningsfall", verdi: `${pipeType} / ${ledningsfall} ‰` },
        ],
        hovedresultat: { label: "Total avrenning Q", verdi: tall(qTotal, 2), enhet: "l/s" },
        nokkeltall: [
          { label: "Anbefalt dimensjon", verdi: `DN ${dStd}`, enhet: "mm" },
          { label: "Beregnet D", verdi: tall(dCalc, 1), enhet: "mm" },
          { label: "Nedbørintensitet", verdi: tall(I_design, 1), enhet: "l/(s·ha)" },
        ],
        merknader: overStorsteDimensjon(dCalc)
          ? [`Advarsel: beregnet diameter (${tall(dCalc, 1)} mm) er større enn største standarddimensjon i tabellen (DN 500). Røret blir underdimensjonert med valgt dimensjon.`]
          : undefined,
        seksjoner: [
          ...(skjema ? [{ type: "bilde" as const, tittel: "Nedbørsfelt og avrenning", dataUrl: skjema.dataUrl, forhold: skjema.forhold, maksHoyde: 75 }] : []),
          {
            type: "tabell",
            tittel: "Nedbørsfelt",
            kolonner: ["Flatetype", "C", "Areal (m²)", "Q (l/s)"],
            hoyrejuster: [1, 2, 3],
            rader: [
              ...surfaceContribs.map((f) => [f.type, tall(f.c, 3), tall(f.areal, 0), tall(f.q, 2)]),
              ["Sum / sammensatt", tall(compositeC, 3), tall(totalAreal, 0), tall(qTotal, 2)],
            ],
            uthev: [surfaceContribs.length],
          },
          {
            type: "tabell",
            tittel: "Beregning",
            kolonner: ["Størrelse", "Uttrykk", "Verdi"],
            hoyrejuster: [2],
            rader: [
              ["Nedbørintensitet i", `I(${gjentaks} år) · kf = ${tall(I_base, 1)} · ${tall(klimafaktor, 2)}`, `${tall(I_design, 1)} l/(s·ha)`],
              ["Sammensatt C", "Σ(C·A) / ΣA", tall(compositeC, 3)],
              ["Avrenning Q", "C · i · A / 10 000", `${tall(qTotal, 2)} l/s`],
              ["Beregnet diameter", "Manning, fullt rør", `${tall(dCalc, 1)} mm`],
              ["Anbefalt dimensjon", "Nærmeste standard ≥ beregnet", `DN ${dStd} mm`],
              ...(tcMin > 0 ? [["Konsentrasjonstid Tc", "Kirpich", `${tall(tcMin, 1)} min`]] : []),
            ],
          },
        ],
        metode: [
          "Rasjonell metode: Q = C · i · A / 10 000 (Q i l/s, i i l/(s·ha), A i m²).",
          "Manning for fullt sirkulært rør: Q = (1/n) · (πD²/4) · (D/4)^(2/3) · √S. Nærmeste standarddimensjon velges.",
        ],
        forutsetninger: [
          "Hele feltet bidrar samtidig (varighet ≥ konsentrasjonstid).",
          `Klimafaktor ${tall(klimafaktor, 2)} på nedbørintensiteten.`,
        ],
        begrensninger: [
          "Metoden er best egnet for små, urbane felt (ca. under 1 km²).",
          "Fordrøyning, flomveier og tilstrømning fra omkringliggende felt er ikke vurdert.",
        ],
        referanser: [
          "Statens vegvesen, håndbok N200/V110 (overvann og drenering).",
          "Byggteknisk forskrift (TEK17) § 15-8.",
        ],
        filnavn: rapportFilnavn(prosjekt, "Overvann"),
      });
    } catch (err) {
      console.error("[ByggNexus] PDF-feil:", err);
    }
  }

  /* Guide */
  const guide = (
    <>
      <GuideSection title="Rasjonell metode">
        <p className="mb-2">
          Den rasjonelle metoden beregner maksimal avrenning fra et nedbørsfelt basert på
          avrenningskoeffisient, nedbørintensitet og areal.
        </p>
        <p className="mb-2">
          Metoden forutsetter at hele feltet bidrar simultant og er best egnet for urbane felt
          under ca. 1 km². Klimafaktoren korrigerer for fremtidig nedbørsøkning.
        </p>
        <p>Standard: <strong className="text-navy">SVV Håndbok V110</strong></p>
      </GuideSection>

      <GuideSection title="Formler">
        <GuideFormula>
          <div className="num text-[0.8125rem] text-navy">Q = C · i · A / 10 000</div>
          <div className="mt-1 text-[0.75rem] text-steel">Q [l/s], C [-], i [l/(s·ha)], A [m²]</div>
        </GuideFormula>
        <GuideFormula>
          <div className="num text-[0.8125rem] text-navy">Manning: Q = (1/n) · A · R^(2/3) · S^(1/2)</div>
          <div className="mt-1 text-[0.75rem] text-steel">Fullt rør: A = πD²/4, R = D/4</div>
        </GuideFormula>
      </GuideSection>

      <GuideSection title="TEK17 — Viktige krav">
        <p>
          Kritiske anlegg (underganger, pumpestasjoner m.m.) skal dimensjoneres for 100-årsregn
          iht. TEK17 §15-8. Klimafaktor anbefales 1.25 for de fleste norske forhold.
        </p>
      </GuideSection>

      <GuideExampleButton onClick={loadExample} label="Last inn Parkeringsplass-case" />
    </>
  );

  /* Header actions */
  const actions = (
    <>
      {user && draftStatus !== "idle" && (
        <span role="status" className={`inline-flex items-center gap-1 text-[0.75rem] ${draftStatus === "saved" ? "text-ok" : "text-steel"}`}>
          <Icon name={draftStatus === "saved" ? "cloud_done" : "cloud_sync"} size={15} />
          {draftStatus === "saving" ? "Lagrer kladd…" : "Kladd lagret"}
        </span>
      )}
      <Button variant="primary" icon="picture_as_pdf" onClick={eksporterPDF}>
        Eksporter PDF
      </Button>
    </>
  );

  /* Result */
  const result = (
    <ResultPanel title="Resultat">
      <div className="flex flex-col gap-5">
        <ResultValue
          label="Total avrenning Q"
          value={tall(qTotal, 2)}
          unit="l/s"
          sub={`C_komp = ${compositeC.toFixed(3)} · I = ${I_design.toFixed(1)} l/(s·ha) · A = ${totalAreal.toLocaleString("no")} m²`}
        />
        <div className="rounded-md bg-mist border border-line px-4 py-3">
          <ResultValue label="Anbefalt standarddimensjon" value={`DN ${dStd}`} unit="mm" size="md" />
        </div>
        {overStorsteDimensjon(dCalc) && (
          <Alert tone="danger" title="Røret blir underdimensjonert">
            Beregnet diameter er {dCalc.toFixed(1)} mm, større enn største standarddimensjon i tabellen (DN 500).
            Velg større rør, øk ledningsfallet eller del opp avrenningen.
          </Alert>
        )}
        <ResultList>
          <ResultRow label="Beregnet D (Manning)" value={dCalc.toFixed(1)} unit="mm" />
          <ResultRow label="Rørtype / ledningsfall" value={`${pipeType} · ${ledningsfall} ‰`} />
          <ResultRow label={`Nedbørintensitet I (${gjentaks} år × kf)`} value={I_design.toFixed(1)} unit="l/(s·ha)" />
          <ResultRow label="Sammensatt C" value={compositeC.toFixed(3)} />
          <ResultRow label="Totalt areal" value={totalAreal.toLocaleString("no")} unit="m²" />
          <ResultRow label="Tc (Kirpich)" value={tcMin > 0 ? `${tcMin.toFixed(1)} min` : "—"} />
        </ResultList>
      </div>
    </ResultPanel>
  );

  return (
    <EngineeringLayout
      title="Overvann"
      standard="SVV V110 / TEK17"
      category="Tekniske Beregninger"
      categoryHref="/kalkulatorer"
      guide={guide}
      result={result}
      actions={actions}
      mobilSammendrag={
        <>
          <span className="text-[0.75rem] text-steel-700 whitespace-nowrap">Q</span>
          <span className="num text-[1.25rem] font-semibold">{tall(qTotal, 2)}</span>
          <span className="num text-[0.75rem] text-steel">l/s · DN {dStd}</span>
        </>
      }
    >
      {/* ── Prosjekt og nedbør ── */}
      <Panel title="Prosjekt og nedbør" icon="rainy">
        <div className="flex flex-col gap-4">
          <Field label="Prosjektnavn">
            <Input
              type="text"
              value={prosjekt}
              onChange={(e) => setProsjekt(e.target.value)}
              placeholder="f.eks. Parkeringsplass Sentrum"
            />
          </Field>
          <FieldGrid cols={2}>
            <Field label="Gjentaksintervall">
              <Select
                value={gjentaks}
                onChange={(e) => setGjentaks(Number(e.target.value))}
              >
                {[2, 5, 10, 20, 50, 100].map((v) => (
                  <option key={v} value={v}>{v} år</option>
                ))}
              </Select>
            </Field>
            <Field
              label="Klimafaktor"
              hint="Anbefalt 1,25 for de fleste norske forhold."
              error={klimafaktor < 1 ? "Klimafaktoren skal være minst 1." : undefined}
            >
              <Input
                type="number"
                step="0.05"
                min={1}
                value={klimafaktor}
                onChange={(e) => setKlimafaktor(parseFloat(e.target.value) || 1)}
                unit="kf"
              />
            </Field>
          </FieldGrid>
          <div className="rounded-lg border border-line bg-mist px-3.5 py-2.5 text-[0.8125rem]">
            <span className="text-steel">Nedbørintensitet: </span>
            <span className="num text-steel">I = {I_base} × {klimafaktor} = </span>
            <span className="num font-semibold text-orange-ink">{I_design.toFixed(1)} l/(s·ha)</span>
          </div>
        </div>
      </Panel>

      {/* ── Nedbørsfelt table ── */}
      <Panel
        title="Nedbørsfelt"
        description="Flater som drenerer til samme punkt. Valg av flatetype setter C-verdien."
        icon="layers"
        bodyClassName="p-0"
        actions={
          <Button variant="secondary" size="sm" icon="add" onClick={addSurface}>
            Legg til flate
          </Button>
        }
      >
        <div className="overflow-x-auto">
          <table className="bn-table w-full min-w-[34rem]">
            <thead>
              <tr>
                <th className="w-[32%]">Flatetype</th>
                <th className="w-[16%]">C [-]</th>
                <th className="w-[22%]">Areal (m²)</th>
                <th className="w-[20%] text-right">Bidrag Q (l/s)</th>
                <th className="w-[10%]"><span className="sr-only">Handlinger</span></th>
              </tr>
            </thead>
            <tbody>
              <AnimatePresence initial={false}>
                {surfaceContribs.map((s) => (
                  <motion.tr
                    key={s.id}
                    initial={{ opacity: 0, y: -4 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.15 }}
                  >
                    <td>
                      <select
                        aria-label="Flatetype"
                        value={s.type}
                        onChange={(e) => updateSurface(s.id, "type", e.target.value)}
                        className={`${TABLE_CONTROL} cursor-pointer`}
                      >
                        {SURFACE_TYPES.map((st) => (
                          <option key={st.label} value={st.label}>{st.label} (C={st.c})</option>
                        ))}
                      </select>
                    </td>
                    <td>
                      <input
                        aria-label="Avrenningskoeffisient C"
                        type="number"
                        step="0.01"
                        min={0}
                        max={1}
                        value={s.c}
                        aria-invalid={s.c < 0 || s.c > 1 ? true : undefined}
                        onChange={(e) => updateSurface(s.id, "c", parseFloat(e.target.value) || 0)}
                        className={`${TABLE_CONTROL} num aria-[invalid=true]:border-danger`}
                      />
                    </td>
                    <td>
                      <input
                        aria-label="Areal i m²"
                        type="number"
                        step={10}
                        min={0}
                        value={s.areal}
                        aria-invalid={s.areal < 0 ? true : undefined}
                        onChange={(e) => updateSurface(s.id, "areal", parseFloat(e.target.value) || 0)}
                        className={`${TABLE_CONTROL} num aria-[invalid=true]:border-danger`}
                      />
                    </td>
                    <td className="num text-right text-navy">{s.q.toFixed(2)}</td>
                    <td className="text-center">
                      <button
                        type="button"
                        onClick={() => removeSurface(s.id)}
                        aria-label={`Fjern flate ${s.type}`}
                        title="Fjern flate"
                        className="inline-grid place-items-center w-10 h-10 rounded-md text-steel hover:text-danger hover:bg-danger-50 transition-colors"
                      >
                        <Icon name="delete" size={18} />
                      </button>
                    </td>
                  </motion.tr>
                ))}
              </AnimatePresence>
            </tbody>
            <tfoot>
              <tr className="bg-mist font-semibold">
                <td className="text-navy">Totalt</td>
                <td className="num text-navy">C = {compositeC.toFixed(3)}</td>
                <td className="num text-navy">{totalAreal.toLocaleString("no")} m²</td>
                <td></td>
                <td></td>
              </tr>
            </tfoot>
          </table>
        </div>
        {ugyldigFlate && (
          <p role="alert" className="flex items-start gap-1 px-4 sm:px-5 py-3 text-[0.75rem] text-danger border-t border-line">
            <Icon name="error" size={14} />
            C skal være mellom 0 og 1, og arealet kan ikke være negativt.
          </p>
        )}
      </Panel>

      {/* ── Manning pipe sizing ── */}
      <Panel title="Rørdimensjonering (Manning)" description="Fullt rør – nærmeste standarddimensjon oppover velges." icon="plumbing">
        <FieldGrid cols={2}>
          <Field
            label="Ledningsfall S"
            error={ledningsfall < 0.1 ? "Ledningsfallet skal være minst 0,1 ‰." : undefined}
          >
            <Input
              type="number"
              step={0.5}
              min={0.1}
              value={ledningsfall}
              onChange={(e) => setLedningsfall(parseFloat(e.target.value) || 1)}
              unit="‰"
            />
          </Field>
          <Field label="Rørtype (Manning n)">
            <Select
              value={pipeType}
              onChange={(e) => setPipeType(e.target.value)}
            >
              {PIPE_TYPES.map((p) => (
                <option key={p.label} value={p.label}>{p.label} (n={p.n})</option>
              ))}
            </Select>
          </Field>
        </FieldGrid>
      </Panel>

      {/* ── Tc Kirpich ── */}
      <Accordion title="Konsentrasjonstid T_c (Kirpich)" open={showTc} onToggle={() => setShowTc((v) => !v)}>
        <p className="text-[0.8125rem] text-steel mt-3 mb-4">
          Kirpich-formelen gir tid [min] fra nedbørens startpunkt til det hydrauliske målepunktet. Brukes til å velge riktig nedbørintensitet i rationell metode.
        </p>
        <FieldGrid cols={2} className="mb-4">
          <Field label="Lengde L — nedbørfeltets lengde">
            <Input type="number" step={10} min={1} value={tcL}
              onChange={(e) => setTcL(parseFloat(e.target.value) || 1)}
              unit="m" />
          </Field>
          <Field label="Høydeforskjell H">
            <Input type="number" step={0.5} min={0.1} value={tcH}
              onChange={(e) => setTcH(parseFloat(e.target.value) || 0.1)}
              unit="m" />
          </Field>
        </FieldGrid>
        <div className="flex flex-wrap items-end gap-6 mb-4">
          <ResultValue label="Helning S = H/L" value={tcS.toFixed(4)} tone="default" size="md" />
          <ResultValue label="T_c (Kirpich)" value={tcMin.toFixed(1)} unit="min" size="md" />
        </div>
        <div className="overflow-x-auto">
          <BlockMath math={`T_c = 0{,}0195 \\cdot L^{0.77} \\cdot S^{-0.385} = 0{,}0195 \\cdot ${tcL}^{0.77} \\cdot ${tcS.toFixed(4)}^{-0.385} = ${tcMin.toFixed(2)}\\,\\text{min}`} />
        </div>
        <p className="text-[0.75rem] text-steel mt-2">
          Kilde: Kirpich (1940) · SVV V110 · Enhet: minutter · S = gjennomsnittshelling [-]
        </p>
      </Accordion>

      {/* ── Nedbørsfelt (skjema) ── */}
      {surfaceContribs.some((f) => f.areal > 0) && (
        <Panel title="Nedbørsfelt og avrenning" icon="water_drop" description="Flatenes areal, avrenningskoeffisient og bidrag til dimensjonerende avrenning.">
          <div className="overflow-x-auto">
            <div className="min-w-[520px]">
              <Nedborsfelt flater={surfaceContribs} qTotal={qTotal} dn={dStd} kompositC={compositeC} />
            </div>
          </div>
        </Panel>
      )}

      {/* ── Vis beregning accordion ── */}
      <Accordion title="Vis beregning" open={showCalc} onToggle={() => setShowCalc((v) => !v)}>
        <div className="overflow-x-auto">
          <SectionLabel className="mt-3 mb-2">Steg 1 — Nedbørintensitet</SectionLabel>
          <BlockMath
            math={`i_{design} = I_{${gjentaks}\\text{-år}} \\times k_f = ${I_base} \\times ${klimafaktor} = ${I_design.toFixed(1)}\\,\\text{l/(s·ha)}`}
          />

          <SectionLabel className="mt-4 mb-2">Steg 2 — Sammensatt avrenningskoeffisient</SectionLabel>
          <BlockMath
            math={`C_{komp} = \\frac{\\sum C_i A_i}{\\sum A_i} = \\frac{${surfaces.map((s) => `${s.c} \\times ${s.areal}`).join(" + ")}}{${totalAreal}} = ${compositeC.toFixed(3)}`}
          />

          <SectionLabel className="mt-4 mb-2">Steg 3 — Total avrenning Q</SectionLabel>
          <BlockMath
            math={`Q = \\frac{C_{komp} \\cdot i \\cdot A}{10\\,000} = \\frac{${compositeC.toFixed(3)} \\times ${I_design.toFixed(1)} \\times ${totalAreal}}{10\\,000} = ${qTotal.toFixed(2)}\\,\\text{l/s}`}
          />

          <SectionLabel className="mt-4 mb-2">Steg 4 — Manning rørdimensjonering</SectionLabel>
          <BlockMath
            math={`Q = \\frac{1}{n} \\cdot \\frac{\\pi D^2}{4} \\cdot \\left(\\frac{D}{4}\\right)^{2/3} \\cdot \\sqrt{S}`}
          />
          <BlockMath
            math={`D_{beregnet} = ${dCalc.toFixed(1)}\\,\\text{mm} \\Rightarrow D_{standard} = \\text{DN }${dStd}\\,\\text{mm}`}
          />
        </div>
      </Accordion>
    </EngineeringLayout>
  );
}
