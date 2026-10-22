"use client";
import { useState, useMemo, useEffect, useCallback, useRef, type ReactNode } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { InlineMath, BlockMath } from "react-katex";
import VisBeregning from "../VisBeregning";
import { onAuthStateChanged, type User } from "firebase/auth";
import { auth } from "@/lib/firebase";
import { useFirestoreDraft, type DraftStatus } from "@/hooks/useFirestoreDraft";
import { lagRapport, rapportFilnavn, svgTilPng } from "@/lib/pdfRapport";
import Anslagsspenn from "@/components/pert/Anslagsspenn";
import {
  CalculatorLayout, Panel, Field, Input, FieldGrid, TABLE_CONTROL, Button, Icon,
  ResultPanel, StatGrid, Stat, Alert,
} from "@/components/ui";
import {
  type Rad, DEFAULT_RADER, beregnTeStandard, beregnRader, beregnTotaler, erUlogisk,
  diffVisning, totalDiff, pdfRader, normalKurve, fmt0, fmt2, SVG_W, SVG_H, PAD, INNER_W, INNER_H,
} from "@/lib/beregninger/pert";

// Grafen fanges av html2canvas til PDF: faste hex-verdier for tokenene (var() overlever ikke SVG-serialiseringen).
const NAVY = "#071B33", ORANGE_INK = "#C44A00", BLUE = "#3563F6", LINE = "#DFE6F0", STEEL = "#64748B";

// ── NormalGraf (aggregert, CLT) ────────────────────────────────────────────────
function NormalGraf({ mu, sigma, gradId }: { mu: number; sigma: number; gradId: string }) {
  const k = normalKurve(mu, sigma);
  if (!k) return null;

  const refs = [
    { val: mu,    label: "P50", color: NAVY,       dash: undefined, w: 2 },
    { val: k.p85, label: "P85", color: ORANGE_INK, dash: "4 3",     w: 1.5 },
  ];

  return (
    <svg viewBox={`0 0 ${SVG_W} ${SVG_H}`} style={{ width: "100%", height: "auto" }} aria-hidden="true">
      <defs>
        <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="5%"  stopColor={NAVY} stopOpacity={0.18} />
          <stop offset="95%" stopColor={NAVY} stopOpacity={0.02} />
        </linearGradient>
      </defs>
      <line x1={PAD.l} y1={PAD.t + INNER_H} x2={PAD.l + INNER_W} y2={PAD.t + INNER_H} stroke={LINE} strokeWidth={1} />
      <path d={k.fillPath} fill={`url(#${gradId})`} />
      {k.sigmaFill && <path d={k.sigmaFill} fill={BLUE} fillOpacity={0.14} />}
      <path d={k.linePath} fill="none" stroke={NAVY} strokeWidth={2} />
      {refs.map(({ val, label, color, dash, w }) => {
        const xP = k.xPos(val);
        if (xP < PAD.l || xP > PAD.l + INNER_W) return null;
        return (
          <g key={label}>
            <line x1={xP} y1={PAD.t} x2={xP} y2={PAD.t + INNER_H}
              stroke={color} strokeWidth={w} strokeDasharray={dash} strokeOpacity={0.85} />
            <text x={xP} y={PAD.t - 6} textAnchor="middle" style={{ fontSize: "9px", fontWeight: 700, fill: color }}>
              {label}
            </text>
          </g>
        );
      })}
      {k.xAxisVals.map((val) => (
        <text key={val} x={k.xPos(val)} y={PAD.t + INNER_H + 16} textAnchor="middle" style={{ fontSize: "8px", fill: STEEL }}>
          {fmt0(val)}
        </text>
      ))}
    </svg>
  );
}

// Over = Tₑ høyere enn typisk anslag (gul), under = lavere (grå). Nøytrale farger — avviket er ikke en feil.
const DIFF_KLASSE = { tom: "text-steel", null: "text-steel", over: "text-warn font-semibold", under: "text-steel-700 font-semibold" } as const;

function DiffCell({ diff }: { diff: number | null }) {
  const d = diffVisning(diff);
  return <span className={`num ${DIFF_KLASSE[d.tone]}`}>{d.tekst}</span>;
}

// ── Felles kalkulator for begge varianter ──────────────────────────────────────
export interface PERTOppsett {
  draftKey: string;
  /** Teller for nye rad-id-er (egen per variant, som før) */
  ids: { next: number };
  beregnTe: (L: number, T: number, H: number) => number;
  /** Kolonneoverskrifter (brukes også i PDF) */
  kolonner: string[];
  /** Korte navn på L/T/H-kolonnene (aria-label og feilmelding) */
  korte: [string, string, string];
  formel: string;
  /** Samme formel som ren tekst (PDF) */
  formelTekst: string;
  pdfTitle: string;
  pdfStandard: string;
  pdfFilnavn: string;
  gradId: string;
  /** De tre første forklaringsstegene (steg 4 er felles) */
  steg: ReactNode[];
  fotnote: string;
}

export function PERTKalkulator({ oppsett: o, guide, eksempel }: { oppsett: PERTOppsett; guide: ReactNode; eksempel?: Rad[] }) {
  const [rader, setRader] = useState<Rad[]>(eksempel ?? DEFAULT_RADER);
  // Et innlastet eksempel skal ikke overskrives av en lagret kladd som lastes inn etterpå
  const visEksempel = useRef(!!eksempel);
  const [prosjektnavn, setProsjektnavn] = useState("");
  const [ansvarlig, setAnsvarlig] = useState("");
  const grafRef = useRef<HTMLDivElement>(null);

  const [user, setUser] = useState<User | null>(null);
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, setUser);
    return () => unsub();
  }, []);

  const draftData = useMemo(() => ({ rader, prosjektnavn, ansvarlig }), [rader, prosjektnavn, ansvarlig]);
  const handleDraftLoad = useCallback((draft: Partial<typeof draftData>) => {
    if (visEksempel.current) return;
    if (Array.isArray(draft.rader) && draft.rader.length > 0) setRader(draft.rader);
    if (typeof draft.prosjektnavn === "string") setProsjektnavn(draft.prosjektnavn);
    if (typeof draft.ansvarlig === "string") setAnsvarlig(draft.ansvarlig);
  }, []);
  const draftStatus: DraftStatus = useFirestoreDraft(o.draftKey, user?.uid ?? null, draftData, handleDraftLoad);

  // ── Beregninger ───────────────────────────────────────────────────────────────
  const { beregnTe } = o;
  const beregnet = useMemo(() => beregnRader(rader, beregnTe), [rader, beregnTe]);
  const totaler = useMemo(() => beregnTotaler(beregnet), [beregnet]);
  const visResultat = totaler.harData && totaler.sumTe > 0;
  const ulogiskeRader = beregnet.flatMap((r, i) => (erUlogisk(r) ? [i + 1] : []));

  // ── Rad-operasjoner ───────────────────────────────────────────────────────────
  function oppdater(id: string, felt: keyof Rad, val: string) {
    setRader((prev) => prev.map((r) => (r.id === id ? { ...r, [felt]: val } : r)));
  }
  function leggTilRad() {
    setRader((prev) => [...prev, { id: `r${o.ids.next++}`, tiltak: "", L: "", T: "", H: "" }]);
  }
  function fjernRad(id: string) {
    setRader((prev) => prev.filter((r) => r.id !== id));
  }

  // ── PDF-eksport ───────────────────────────────────────────────────────────────
  async function eksporterPDF() {
    try {
      const bilder: { tittel: string; dataUrl: string; forhold: number; fotnote?: string }[] = [];
      try {
        const { renderToStaticMarkup } = await import("react-dom/server");
        if (visResultat) {
          const spenn = await svgTilPng(renderToStaticMarkup(<Anslagsspenn rader={beregnet} korte={o.korte} />));
          bilder.push({ tittel: "Anslag per aktivitet", ...spenn, fotnote: `Linje: ${o.korte[0]}–${o.korte[2]}. Strek: ${o.korte[1]}. Markør: beregnet Tₑ.` });
        }
        const graf = grafRef.current?.querySelector("svg");
        if (graf) bilder.push({ tittel: "Normalfordeling rundt P50", ...(await svgTilPng(graf)), fotnote: "Sentralgrenseteoremet. Skravert felt viser ±1σ." });
      } catch { /* figurene er valgfrie */ }

      await lagRapport({
        tittel: o.pdfTitle,
        undertittel: "Forventet varighet eller kostnad med usikkerhet, basert på trippelanslag per aktivitet.",
        standard: o.pdfStandard,
        prosjekt: prosjektnavn,
        ansvarlig,
        hovedresultat: totaler.harData ? { label: "P50 – forventet total (ΣTₑ)", verdi: fmt0(totaler.sumTe) } : undefined,
        nokkeltall: totaler.harData ? [
          { label: "P85 – budsjettgrense", verdi: fmt0(totaler.p85) },
          { label: "Standardavvik σ_tot", verdi: fmt2(totaler.sigmaTot) },
          { label: "Risikoavsetning", verdi: fmt2(totaler.risikoAvs) },
        ] : undefined,
        merknader: ulogiskeRader.length > 0
          ? [`Rad ${ulogiskeRader.join(", ")} oppfyller ikke ${o.korte[0]} ≤ ${o.korte[1]} ≤ ${o.korte[2]} og er ikke regnet med.`]
          : undefined,
        seksjoner: [
          {
            type: "tabell",
            tittel: "Aktiviteter",
            kolonner: [...o.kolonner.map((k) => k.charAt(0) + k.slice(1).toLowerCase()), "Tₑ", "Tₑ − T"],
            hoyrejuster: [1, 2, 3, 4, 5],
            rader: [...pdfRader(beregnet), ["Totalt", "", "", "", fmt2(totaler.sumTe), ""]],
            uthev: [pdfRader(beregnet).length],
          },
          ...bilder.map((b) => ({ type: "bilde" as const, tittel: b.tittel, dataUrl: b.dataUrl, forhold: b.forhold, maksHoyde: 80, fotnote: b.fotnote })),
        ],
        metode: [
          `Forventet verdi per aktivitet: ${o.formelTekst}.`,
          "σ per aktivitet = (høyt − lavt) / 6. σ_tot = √(Σσ²) (uavhengige aktiviteter).",
          "P85 = ΣTₑ + 1,04 · σ_tot.",
        ],
        forutsetninger: [
          "Aktivitetene antas uavhengige, og summen antas tilnærmet normalfordelt (sentralgrenseteoremet).",
          "Enheten (dager, timer, kroner) er den samme som i anslagene.",
        ],
        begrensninger: [
          "Korrelasjon mellom aktiviteter og avhengigheter i fremdriftsplanen er ikke medregnet.",
        ],
        filnavn: rapportFilnavn(prosjektnavn, o.pdfTitle.replace(/₁/g, "1").replace(/₉/g, "9")),
      });
    } catch (err) {
      console.error("[ByggNexus] PDF-feil:", err);
    }
  }

  const result = visResultat ? (
    <StatGrid>
      <Stat label="P50 – Forventet total" value={fmt0(totaler.sumTe)} tone="primary" icon="functions" />
      <Stat label="Standardavvik σ tot" value={fmt2(totaler.sigmaTot)} icon="ssid_chart" />
      <Stat label="P85 – Budsjettgrense" value={fmt0(totaler.p85)} icon="flag" />
      <Stat label="Risikoavsetning" value={fmt2(totaler.risikoAvs)} icon="shield" />
    </StatGrid>
  ) : (
    <ResultPanel title="Nøkkeltall" empty="Fyll inn alle tre anslagene for minst én aktivitet for å se P50, P85 og risikoavsetning." />
  );

  const draftMerke = user && draftStatus !== "idle" && (
    <span role="status" className={`flex items-center gap-1 text-[0.75rem] ${draftStatus === "saved" ? "text-ok" : "text-steel"}`}>
      <Icon name={draftStatus === "saved" ? "cloud_done" : "cloud_sync"} size={15} />
      {draftStatus === "saving" ? "Lagrer…" : "Lagret"}
    </span>
  );

  return (
    <CalculatorLayout
      wide
      guide={guide}
      result={result}
      actions={<Button variant="primary" icon="picture_as_pdf" onClick={eksporterPDF}>Eksporter PDF</Button>}
    >
      <div className="flex flex-col gap-6">
        {/* ── Metadata ── */}
        <Panel title="Prosjekt" icon="badge">
          <FieldGrid>
            <Field label="Prosjektnavn" optional>
              <Input type="text" value={prosjektnavn} onChange={(e) => setProsjektnavn(e.target.value)} placeholder="Navn på prosjekt…" />
            </Field>
            <Field label="Ansvarlig" optional>
              <Input type="text" value={ansvarlig} onChange={(e) => setAnsvarlig(e.target.value)} placeholder="Navn på ansvarlig…" />
            </Field>
          </FieldGrid>
        </Panel>

        {/* ── Tabell ── */}
        <Panel
          title="Aktiviteter"
          icon="table_rows"
          description={<span className="text-navy"><InlineMath math={o.formel} /></span>}
          actions={draftMerke}
          bodyClassName=""
        >
          <div className="overflow-x-auto">
            <table className="bn-table min-w-[700px]">
              <thead>
                <tr>
                  {o.kolonner.map((t, i) => (
                    <th key={t} scope="col" style={i === 0 ? undefined : { textAlign: "right" }}>{t}</th>
                  ))}
                  <th scope="col" style={{ textAlign: "right" }}><InlineMath math="T_e" /></th>
                  <th scope="col" style={{ textAlign: "right" }}><InlineMath math="T_e - T" /></th>
                  <th scope="col" className="w-12"><span className="sr-only">Handlinger</span></th>
                </tr>
              </thead>
              <tbody>
                <AnimatePresence initial={false}>
                  {beregnet.map((r, idx) => (
                    <motion.tr
                      key={r.id}
                      initial={{ opacity: 0, y: -4 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0 }}
                      transition={{ duration: 0.15 }}
                    >
                      <td className="min-w-[12rem]">
                        <input
                          type="text"
                          value={r.tiltak}
                          onChange={(e) => oppdater(r.id, "tiltak", e.target.value)}
                          placeholder="Aktivitetsnavn…"
                          aria-label={`Tiltak / element, rad ${idx + 1}`}
                          className={TABLE_CONTROL}
                        />
                      </td>
                      {(["L", "T", "H"] as const).map((felt, fi) => (
                        <td key={felt}>
                          <input
                            type="number"
                            value={r[felt]}
                            onChange={(e) => oppdater(r.id, felt, e.target.value)}
                            min="0"
                            placeholder="—"
                            aria-label={`${o.korte[fi]}, rad ${idx + 1}`}
                            aria-invalid={erUlogisk(r) || undefined}
                            className={`${TABLE_CONTROL} num text-right aria-[invalid=true]:border-danger`}
                          />
                        </td>
                      ))}
                      <td className="text-right whitespace-nowrap">
                        {erUlogisk(r) ? (
                          <span className="text-[0.75rem] font-medium text-danger">⚠ L≤T≤H</span>
                        ) : (
                          <span className={`num font-semibold ${r.Te !== null ? "text-navy" : "text-steel"}`}>{fmt2(r.Te)}</span>
                        )}
                      </td>
                      <td className="text-right whitespace-nowrap"><DiffCell diff={r.diff} /></td>
                      <td className="text-center">
                        {rader.length > 1 && (
                          <button
                            type="button"
                            onClick={() => fjernRad(r.id)}
                            title="Fjern rad"
                            aria-label={`Fjern rad ${idx + 1}`}
                            className="grid place-items-center w-10 h-10 rounded-md text-steel hover:text-danger hover:bg-danger-50 transition-colors"
                          >
                            <Icon name="delete_outline" size={18} />
                          </button>
                        )}
                      </td>
                    </motion.tr>
                  ))}
                </AnimatePresence>
              </tbody>
              {totaler.harData && (
                <tfoot>
                  <tr className="bg-navy-100">
                    <td className="font-bold text-[0.75rem] uppercase tracking-wide">Totalt</td>
                    <td colSpan={3} />
                    <td className="text-right num font-bold text-[0.9375rem]">{fmt2(totaler.sumTe)}</td>
                    <td className="text-right"><DiffCell diff={totalDiff(totaler.sumTe, totaler.sumT)} /></td>
                    <td />
                  </tr>
                </tfoot>
              )}
            </table>
          </div>
          <div className="flex flex-col gap-3 px-4 sm:px-5 py-3 border-t border-line">
            {ulogiskeRader.length > 0 && (
              <Alert tone="danger" title="Ugyldig rekkefølge på anslagene">
                Rad {ulogiskeRader.join(", ")}: verdiene må oppfylle {o.korte[0]} ≤ {o.korte[1]} ≤ {o.korte[2]}. Raden regnes ikke med i Tₑ.
              </Alert>
            )}
            <div>
              <Button variant="secondary" icon="add_circle_outline" onClick={leggTilRad}>Legg til tiltak</Button>
            </div>
          </div>
        </Panel>

        {/* ── Spenn per aktivitet ── */}
        {visResultat && (
          <Panel title="Anslag per aktivitet" icon="bar_chart" description={`Spennet ${o.korte[0]}–${o.korte[2]}, typisk anslag ${o.korte[1]} og beregnet Tₑ for hver aktivitet.`}>
            <div className="overflow-x-auto">
              <div className="min-w-[520px] max-w-[48rem]">
                <Anslagsspenn rader={beregnet} korte={o.korte} />
              </div>
            </div>
          </Panel>
        )}

        {/* ── Graf ── */}
        {visResultat && (
          <Panel title="Normalfordeling rundt P50" description="Sentralgrenseteoremet. Skravert felt viser ±1σ." icon="area_chart">
            <div ref={grafRef} className="bg-paper">
              <NormalGraf mu={totaler.sumTe} sigma={totaler.sigmaTot} gradId={o.gradId} />
            </div>
          </Panel>
        )}

        {/* ── VisBeregning ── */}
        <VisBeregning label="Vis beregningsforklaring" steps={[
          ...o.steg,
          <div key="4">
            <p className="font-semibold text-navy">P85 – Budsjettgrense</p>
            <div className="my-2">
              <BlockMath math="P_{85} = \Sigma T_e + 1{,}04 \cdot \sigma_{tot}" />
            </div>
            {visResultat && (
              <p className="text-steel">
                <InlineMath math={`P_{85} = ${fmt0(totaler.sumTe)} + 1{,}04 \\times ${fmt2(totaler.sigmaTot)} = ${fmt0(totaler.p85)}`} />
              </p>
            )}
          </div>,
        ]} />

        <p className="text-[0.75rem] text-steel border-t border-line pt-2">{o.fotnote}</p>
      </div>
    </CalculatorLayout>
  );
}

// ── Standard PERT ─────────────────────────────────────────────────────────────
const STANDARD: PERTOppsett = {
  draftKey: "pert-standard",
  ids: { next: 100 },
  beregnTe: beregnTeStandard,
  kolonner: ["TILTAK / ELEMENT", "L (OPTIMISTISK)", "T (TYPISK)", "H (PESSIMISTISK)"],
  korte: ["L", "T", "H"],
  formel: "T_e = \\frac{L + 4T + H}{6}",
  formelTekst: "Tₑ = (L + 4T + H) / 6",
  pdfTitle: "Trippelanslag Standard PERT",
  pdfStandard: "NS-EN ISO 21500:2021 · NS 5815",
  pdfFilnavn: "ByggNexus_PERT_Standard_",
  gradId: "normGradStd",
  fotnote: "NS-EN ISO 21500:2021 · NS 5815 · PERT/Beta-metoden · L = P10, H = P90",
  steg: [
    <div key="1">
      <p className="font-semibold text-navy">Kolonnene L, T og H</p>
      <ul className="list-disc pl-5 mt-2">
        <li><strong>L</strong> — Lavt / optimistisk anslag (P10)</li>
        <li><strong>T</strong> — Typisk / modus: mest sannsynlig verdi</li>
        <li><strong>H</strong> — Høyt / pessimistisk anslag (P90)</li>
      </ul>
      <p className="text-[0.75rem] text-steel mt-2">
        Metode: <strong>Standard PERT</strong> — Beta-fordeling
      </p>
    </div>,
    <div key="2">
      <p className="font-semibold text-navy">Formel for <InlineMath math="T_e" /> (Standard PERT)</p>
      <div className="my-2">
        <BlockMath math="T_e = \frac{L + 4T + H}{6}" />
      </div>
      <p className="text-steel">Beta-fordeling. L = P10, H = P90. Modus vektes ×4.</p>
    </div>,
    <div key="3">
      <p className="font-semibold text-navy">Total varians og standardavvik</p>
      <div className="my-2">
        <BlockMath math="\sigma_i = \frac{H_i - L_i}{6}, \quad \sigma_{tot} = \sqrt{\sum_i \sigma_i^2}" />
      </div>
      <p className="text-steel">Summering av uavhengige varianser (sentralgrenseteoremet).</p>
    </div>,
  ],
};

export default function StandardPERTKalkulator({ guide, eksempel }: { guide: ReactNode; eksempel?: Rad[] }) {
  return <PERTKalkulator oppsett={STANDARD} guide={guide} eksempel={eksempel} />;
}
