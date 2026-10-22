"use client";
import { useState, useMemo, useEffect, useCallback } from "react";
import { BlockMath } from "react-katex";
import { lagRapport, rapportFilnavn } from "@/lib/pdfRapport";
import Vannfall from "@/components/ui/Vannfall";
import EngineeringLayout, {
  GuideSection,
  GuideFormula,
  GuideExampleButton,
} from "@/components/layout/EngineeringLayout";
import {
  Panel, Field, Input, FieldGrid, Button, Badge,
  ResultPanel, ResultValue, ResultList, ResultRow,
} from "@/components/ui";
import { onAuthStateChanged, type User } from "firebase/auth";
import { auth } from "@/lib/firebase";
import { useFirestoreDraft, type DraftStatus } from "@/hooks/useFirestoreDraft";
import {
  type Inputs, EKSEMPEL, TOM, fmt, fmtKr, beregn, lesInndataPDF, lesInndataSteg,
} from "@/lib/beregninger/lcc";

// ─── Input-felt ───────────────────────────────────────────────────────────────

function InputRad({
  label, enhet, value, onChange, hint, error,
}: {
  label: string; enhet: string; value: string;
  onChange: (v: string) => void; hint?: string; error?: string;
}) {
  return (
    <Field label={<>{label} {hint && <span className="num font-normal text-steel">{hint}</span>}</>} error={error}>
      <Input type="number" inputMode="decimal" unit={enhet} value={value} onChange={(e) => onChange(e.target.value)} />
    </Field>
  );
}

// ─── Beregningssteg (pedagogisk) ─────────────────────────────────────────────

function BeregningSteg({ steg, formel, resultat, notat }: {
  steg: string; formel: string; resultat: string; notat?: string;
}) {
  return (
    <div className="rounded-lg border border-line bg-mist px-4 py-3">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <p className="text-[0.6875rem] font-semibold uppercase tracking-[0.08em] text-steel">{steg}</p>
        <p className="num font-semibold text-[0.875rem] text-navy text-right">{resultat}</p>
      </div>
      <div className="text-[0.8rem] text-navy overflow-x-auto">
        <BlockMath math={formel} />
      </div>
      {notat && <p className="text-[0.75rem] text-steel mt-1">{notat}</p>}
    </div>
  );
}

// ─── Hoved-komponent ─────────────────────────────────────────────────────────

export default function LCCKalkulator() {
  const [inp, setInp] = useState<Inputs>(TOM);
  const [prosjektnavn, setProsjektnavn] = useState("");
  const [ansvarlig, setAnsvarlig] = useState("");

  function set(key: keyof Inputs) {
    return (v: string) => setInp((prev) => ({ ...prev, [key]: v }));
  }

  const res = useMemo(() => beregn(inp), [inp]);

  // Feltmeldinger for de samme reglene som beregn() bruker (kun når feltet er fylt ut)
  const feil = (v: string, ugyldig: (x: number) => boolean, melding: string) =>
    v.trim() !== "" && !isNaN(parseFloat(v)) && ugyldig(parseFloat(v)) ? melding : undefined;
  const feilI = feil(inp.investering, (x) => x <= 0, "Må være større enn 0.");
  const feilB = feil(inp.besparelse, (x) => x < 0, "Kan ikke være negativ.");
  const feilR = feil(inp.rente, (x) => x < 0, "Kan ikke være negativ.");
  const feilN = feil(inp.periode, (x) => x <= 0, "Må være større enn 0 år.");
  // Tom energiprisvekst ga tidligere «NaN» i resultatet; nå vises en melding når resten er fylt ut
  const feilP = isNaN(parseFloat(inp.energiprisvekst)) &&
    [inp.investering, inp.besparelse, inp.rente, inp.periode].every((v) => v.trim() !== "")
    ? "Fyll inn energiprisvekst (bruk 0 hvis ingen)." : undefined;

  const [user, setUser] = useState<User | null>(null);
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, setUser);
    return () => unsub();
  }, []);

  const draftData = useMemo(() => ({ ...inp, prosjektnavn, ansvarlig }), [inp, prosjektnavn, ansvarlig]);
  const handleDraftLoad = useCallback((draft: Partial<Inputs & { prosjektnavn: string; ansvarlig: string }>) => {
    setInp((prev) => ({
      ...prev,
      ...(draft.investering !== undefined ? { investering: draft.investering } : {}),
      ...(draft.besparelse !== undefined ? { besparelse: draft.besparelse } : {}),
      ...(draft.rente !== undefined ? { rente: draft.rente } : {}),
      ...(draft.energiprisvekst !== undefined ? { energiprisvekst: draft.energiprisvekst } : {}),
      ...(draft.periode !== undefined ? { periode: draft.periode } : {}),
      ...(draft.vedlikehold !== undefined ? { vedlikehold: draft.vedlikehold } : {}),
      ...(draft.restverdi !== undefined ? { restverdi: draft.restverdi } : {}),
    }));
    if (typeof draft.prosjektnavn === "string") setProsjektnavn(draft.prosjektnavn);
    if (typeof draft.ansvarlig === "string") setAnsvarlig(draft.ansvarlig);
  }, []);
  const draftStatus: DraftStatus = useFirestoreDraft("lcc", user?.uid ?? null, draftData, handleDraftLoad);

  // ── PDF-eksport ─────────────────────────────────────────────────────────────
  function eksporterPDF() {
    if (!res) return;
    const { I, B, r, p, n, V, RV } = lesInndataPDF(inp);

    lagRapport({
      tittel: "LCC-kalkulator",
      undertittel: "Lønnsomhetsvurdering av et energitiltak med nåverdimetoden.",
      standard: "Nåverdimetoden · NS-EN 15459",
      prosjekt: prosjektnavn,
      ansvarlig,
      hovedresultat: { label: "Netto nåverdi (NNV)", verdi: fmt(res.NNV, 0), enhet: "kr" },
      nokkeltall: [
        { label: "NV besparelser", verdi: fmt(res.NV_B, 0), enhet: "kr" },
        { label: "Effektiv rente", verdi: fmt(res.rEff * 100, 2), enhet: "%" },
        ...(res.tilbakebetalingstid !== null ? [{ label: "Tilbakebetaling (nominell)", verdi: fmt(res.tilbakebetalingstid, 1), enhet: "år" }] : []),
      ],
      merknader: [
        res.NNV >= 0
          ? "NNV ≥ 0: tiltaket er lønnsomt med de angitte forutsetningene."
          : "NNV < 0: tiltaket er ikke lønnsomt med de angitte forutsetningene.",
      ],
      seksjoner: [
        {
          type: "tabell",
          tittel: "Inndata",
          kolonner: ["Parameter", "Verdi"],
          hoyrejuster: [1],
          rader: [
            ["Investeringskostnad (I)", fmtKr(I)],
            ["Årlig besparelse (B)", fmtKr(B) + "/år"],
            ["Kalkulasjonsrente (r)", fmt(r, 2) + " %"],
            ["Energiprisvekst (p)", fmt(p, 2) + " %"],
            ["Analyseperiode (n)", fmt(n, 0) + " år"],
            ["Vedlikehold per år (V)", fmtKr(V) + "/år"],
            ["Restverdi (RV)", fmtKr(RV)],
          ],
        },
        {
          type: "tabell",
          tittel: "Nåverdiregnskap",
          kolonner: ["Størrelse", "Uttrykk", "Verdi"],
          hoyrejuster: [2],
          rader: [
            ["Effektiv rente r_eff", `r − p = ${fmt(r, 2)} % − ${fmt(p, 2)} %`, fmt(res.rEff * 100, 2) + " %"],
            ["Annuitetsfaktor AF", "((1 + r_eff)ⁿ − 1) / (r_eff · (1 + r_eff)ⁿ)", fmt(res.AF, 3)],
            ["NV besparelser NV_B", `B · AF = ${fmtKr(B)} · ${fmt(res.AF, 3)}`, fmtKr(res.NV_B)],
            ["Investering I", "", "− " + fmtKr(I)],
            ...(V > 0 ? [["NV vedlikehold NV_V", `V · AF = ${fmtKr(V)} · ${fmt(res.AF, 3)}`, "− " + fmtKr(res.NV_V)]] : []),
            ...(RV > 0 ? [["NV restverdi NV_RV", "RV / (1 + r_eff)ⁿ", fmtKr(res.NV_RV)]] : []),
            ["Netto nåverdi NNV", `NV_B − I${V > 0 ? " − NV_V" : ""}${RV > 0 ? " + NV_RV" : ""}`, fmtKr(res.NNV)],
          ],
          uthev: [4 + (V > 0 ? 1 : 0) + (RV > 0 ? 1 : 0)],
        },
      ],
      metode: [
        "Effektiv kalkulasjonsrente r_eff = r − p (energiprisvekst trekkes fra kalkulasjonsrenten).",
        "Jevne årlige beløp neddiskonteres med annuitetsfaktoren AF; restverdien neddiskonteres med (1 + r_eff)ⁿ.",
        "Lønnsomhetskriterium: NNV = NV_B − I − NV_V + NV_RV ≥ 0.",
      ],
      forutsetninger: [
        "Besparelse og vedlikehold antas like store hvert år i hele analyseperioden (i dagens kroneverdi).",
        "Nominell tilbakebetalingstid er I / B uten diskontering.",
      ],
      begrensninger: [
        "Skatt, finansiering, reinvesteringer og variasjon i energipris fra år til år er ikke medregnet.",
      ],
      referanser: [
        "NS-EN 15459-1 Bygningers energiytelse — Økonomisk evalueringsmetode for energisystemer i bygninger.",
        "Finansdepartementet: Rundskriv R-109 om prinsipper og krav ved samfunnsøkonomiske analyser (kalkulasjonsrente).",
      ],
      filnavn: rapportFilnavn(prosjektnavn, "LCC"),
    }).catch((err) => console.error("[ByggNexus] PDF-feil:", err));
  }

  const guide = (
    <>
      <GuideSection title="LCC — Livssykluskostnad">
        LCC viser om et tiltak er lønnsomt over hele levetiden, ikke bare i dag.
        Nøkkelen er å sammenligne <strong>nåverdien</strong> av fremtidige besparelser
        med investeringen.
      </GuideSection>

      <GuideSection title="Nåverdi-formel">
        <GuideFormula>
          <BlockMath math={String.raw`NV = B \cdot \frac{(1+r_{eff})^n - 1}{r_{eff} \cdot (1+r_{eff})^n}`} />
        </GuideFormula>
        <p className="text-[0.75rem] text-steel leading-relaxed">
          B = besparelse/år · r<sub>eff</sub> = effektiv rente · n = år
        </p>
      </GuideSection>

      <GuideSection title="Effektiv kalkulasjonsrente">
        <GuideFormula>
          <BlockMath math={String.raw`r_{eff} = r - p`} />
        </GuideFormula>
        Med energiprisvekst p = 2 % og r = 6 % gir r<sub>eff</sub> = 4 %.
        Høyere energiprisvekst = tiltaket ser mer lønnsomt ut.
      </GuideSection>

      <GuideSection title="Lønnsomhetskriterium">
        <GuideFormula>
          <BlockMath math={String.raw`NNV = NV_B - I - NV_V + NV_{RV} > 0`} />
        </GuideFormula>
        Positivt NNV → lønnsomt. Jo høyere NNV, desto bedre.
      </GuideSection>

      <GuideSection title="Typiske kalkulasjonsrenter">
        <table className="w-full text-[0.75rem] border-collapse">
          <tbody>
            {[
              ["Offentlige bygg (staten)", "4 %"],
              ["Private prosjekter", "6–10 %"],
              ["ENØK-analyser", "r − p (eff.)"],
            ].map(([k, v]) => (
              <tr key={k} className="border-b border-line last:border-b-0">
                <td className="py-1 text-steel-700">{k}</td>
                <td className="py-1 text-right num font-semibold text-navy">{v}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </GuideSection>

      <GuideExampleButton onClick={() => setInp(EKSEMPEL)} label="Last inn eksempel (vindu 80 000 kr)" />
    </>
  );

  const lonnsom = res !== null && res.NNV >= 0;

  const result = (
    <ResultPanel title="Resultat" empty="Fyll inn investeringskostnad, besparelse, rente, energiprisvekst og periode for å starte beregningen.">
      {res && (
        <>
          <ResultValue
            label="Netto nåverdi (NNV)"
            value={fmtKr(res.NNV)}
            tone="default"
          />
          <div className="mt-3">
            <Badge tone={lonnsom ? "ok" : "danger"} icon={lonnsom ? "check_circle" : "cancel"}>
              {lonnsom ? "Lønnsomt" : "Ikke lønnsomt"}
            </Badge>
            <p className="mt-1.5 text-[0.8125rem] text-steel-700">
              {lonnsom
                ? "Tiltaket er lønnsomt — besparelsene overstiger investeringen."
                : "Tiltaket er ikke lønnsomt med disse forutsetningene."}
            </p>
          </div>
          <div className="mt-5">
            <Vannfall
              tittel="Nåverdiregnskap"
              steg={[
                { navn: "NV besparelser", verdi: res.NV_B, visning: fmtKr(res.NV_B) },
                { navn: "Investering", verdi: -(parseFloat(inp.investering) || 0), visning: "− " + fmtKr(parseFloat(inp.investering) || 0) },
                ...(res.NV_V > 0 ? [{ navn: "NV vedlikehold", verdi: -res.NV_V, visning: "− " + fmtKr(res.NV_V) }] : []),
                ...(res.NV_RV > 0 ? [{ navn: "NV restverdi", verdi: res.NV_RV, visning: fmtKr(res.NV_RV) }] : []),
              ]}
              resultat={{ navn: "NNV", verdi: res.NNV, visning: fmtKr(res.NNV) }}
            />
          </div>
          <ResultList className="mt-4">
            <ResultRow label="Effektiv rente" value={fmt(res.rEff * 100, 2) + " %"} />
            <ResultRow label="Annuitetsfaktor" value={fmt(res.AF, 3)} />
            <ResultRow label="NV besparelser" value={fmtKr(res.NV_B)} />
            <ResultRow label="NV vedlikehold" value={fmtKr(res.NV_V)} />
            <ResultRow label="NV restverdi" value={fmtKr(res.NV_RV)} />
            {res.tilbakebetalingstid !== null && (
              <ResultRow label="Tilbakebetaling (nom.)" value={fmt(res.tilbakebetalingstid, 1) + " år"} />
            )}
          </ResultList>
        </>
      )}
    </ResultPanel>
  );

  const actions = (
    <Button variant="primary" icon="picture_as_pdf" onClick={eksporterPDF} disabled={!res}>
      Eksporter PDF
    </Button>
  );

  return (
    <EngineeringLayout
      title="LCC-kalkulator"
      subtitle="Lønnsomhetsvurdering av energitiltak med nåverdimetoden"
      standard="NS-EN 15459 · Finansdepartementet"
      category="ENØK & Bygningsfysikk"
      categoryHref="/kalkulatorer"
      guide={guide}
      result={result}
      actions={actions}
      mobilSammendrag={res ? (
        <>
          <span className="text-[0.75rem] text-steel-700 whitespace-nowrap">NNV</span>
          <span className="num text-[1.125rem] font-semibold">{fmtKr(res.NNV)}</span>
        </>
      ) : undefined}
    >
      {/* ── Prosjekt ── */}
      <Panel
        title="Prosjekt"
        icon="folder"
        actions={user && draftStatus !== "idle" ? (
          <Badge tone={draftStatus === "saved" ? "ok" : "neutral"} icon={draftStatus === "saved" ? "cloud_done" : "cloud_sync"}>
            {draftStatus === "saving" ? "Lagrer kladd…" : "Kladd lagret"}
          </Badge>
        ) : undefined}
      >
        <FieldGrid>
          <Field label="Prosjektnavn" optional>
            <Input type="text" value={prosjektnavn} onChange={(e) => setProsjektnavn(e.target.value)} placeholder="Navn på prosjekt…" />
          </Field>
          <Field label="Ansvarlig" optional>
            <Input type="text" value={ansvarlig} onChange={(e) => setAnsvarlig(e.target.value)} placeholder="Navn på ansvarlig…" />
          </Field>
        </FieldGrid>
      </Panel>

      {/* ── Inndata ── */}
      <Panel title="Kostnader og besparelser" icon="payments">
        <FieldGrid>
          <InputRad label="Investeringskostnad" enhet="kr" value={inp.investering} onChange={set("investering")} hint="(I)" error={feilI} />
          <InputRad label="Årlig besparelse" enhet="kr/år" value={inp.besparelse} onChange={set("besparelse")} hint="(B)" error={feilB} />
          <InputRad label="Vedlikehold per år" enhet="kr/år" value={inp.vedlikehold} onChange={set("vedlikehold")} hint="(V)" />
          <InputRad label="Restverdi ved levetidsslutt" enhet="kr" value={inp.restverdi} onChange={set("restverdi")} hint="(RV)" />
        </FieldGrid>
      </Panel>

      <Panel title="Økonomiske forutsetninger" icon="percent">
        <FieldGrid cols={3}>
          <InputRad label="Kalkulasjonsrente" enhet="%" value={inp.rente} onChange={set("rente")} hint="(r)" error={feilR} />
          <InputRad label="Energiprisvekst" enhet="%" value={inp.energiprisvekst} onChange={set("energiprisvekst")} hint="(p)" error={feilP} />
          <InputRad label="Analyseperiode" enhet="år" value={inp.periode} onChange={set("periode")} hint="(n)" error={feilN} />
        </FieldGrid>
      </Panel>

      {/* ── Pedagogisk beregningsgang ── */}
      {res && (
        <Panel title="Beregningsgang — steg for steg" icon="functions" bodyClassName="p-4 sm:p-5 flex flex-col gap-2.5">
          {(() => {
            const { I, B, r, p, n, V, RV } = lesInndataSteg(inp);
            const rEff = res.rEff;
            const AF   = res.AF;

            return (
              <>
                <BeregningSteg
                  steg="Steg 1 — Effektiv kalkulasjonsrente"
                  formel={String.raw`r_{eff} = r - p = ${r}\% - ${p}\% = ${fmt(rEff * 100, 2)}\%`}
                  resultat={fmt(rEff * 100, 2) + " %"}
                  notat="Energiprisvekst reduserer effektiv rente og gjør fremtidige besparelser mer verdt."
                />
                <BeregningSteg
                  steg="Steg 2 — Annuitetsfaktor"
                  formel={String.raw`AF = \frac{(1+${fmt(rEff, 4)})^{${n}} - 1}{${fmt(rEff, 4)} \cdot (1+${fmt(rEff, 4)})^{${n}}} = ${fmt(AF, 3)}`}
                  resultat={fmt(AF, 3)}
                  notat="Konverterer jevne fremtidige kontantstrømmer til nåverdi."
                />
                <BeregningSteg
                  steg="Steg 3 — Nåverdi av besparelser"
                  formel={String.raw`NV_B = B \cdot AF = ${fmt(B)} \cdot ${fmt(AF, 3)} = ${fmt(res.NV_B, 0)} \text{ kr}`}
                  resultat={fmtKr(res.NV_B)}
                />
                {V > 0 && (
                  <BeregningSteg
                    steg="Steg 4 — Nåverdi av vedlikeholdskostnader"
                    formel={String.raw`NV_V = V \cdot AF = ${fmt(V)} \cdot ${fmt(AF, 3)} = ${fmt(res.NV_V, 0)} \text{ kr}`}
                    resultat={fmtKr(res.NV_V)}
                  />
                )}
                {RV > 0 && (
                  <BeregningSteg
                    steg={V > 0 ? "Steg 5 — Nåverdi av restverdi" : "Steg 4 — Nåverdi av restverdi"}
                    formel={String.raw`NV_{RV} = \frac{RV}{(1+r_{eff})^n} = \frac{${fmt(RV)}}{(1+${fmt(rEff, 4)})^{${n}}} = ${fmt(res.NV_RV, 0)} \text{ kr}`}
                    resultat={fmtKr(res.NV_RV)}
                  />
                )}
                <BeregningSteg
                  steg="Siste steg — Netto nåverdi"
                  formel={String.raw`NNV = NV_B - I${V > 0 ? ` - NV_V` : ""}${RV > 0 ? ` + NV_{RV}` : ""} = ${fmt(res.NV_B, 0)} - ${fmt(I, 0)}${V > 0 ? ` - ${fmt(res.NV_V, 0)}` : ""}${RV > 0 ? ` + ${fmt(res.NV_RV, 0)}` : ""} = ${fmt(res.NNV, 0)} \text{ kr}`}
                  resultat={fmtKr(res.NNV)}
                  notat={res.NNV >= 0 ? "NNV > 0 → Tiltaket er lønnsomt." : "NNV < 0 → Tiltaket er ikke lønnsomt med disse forutsetningene."}
                />
              </>
            );
          })()}
        </Panel>
      )}
    </EngineeringLayout>
  );
}
