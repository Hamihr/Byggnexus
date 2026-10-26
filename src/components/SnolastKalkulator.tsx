"use client";

import { useMemo, useRef, useState, type ReactNode } from "react";
import {
  CalculatorLayout, Panel, Field, FieldGrid, Input, Segmented, Button, Alert,
  ResultPanel, ResultRow, SectionLabel, TABLE_CONTROL,
} from "@/components/ui";
import TakSkisse from "@/components/snolast/TakSkisse";
import { MedSymboler, ParameterFelt, ParameterRad, StatusMerke, Symbol, tallfeil } from "@/components/snolast/Lastfelt";
import {
  MARK_PARAMETRE, TAK_PARAMETRE, TAKFORMER, VARIABLE_LASTTYPER,
  lesTall, beregnGeometri, snolastPaMark, snolastPaTak, summerEgenlast, flatelastForLag,
  validerVariabelLast, lastkombinasjoner, fmt,
  type Takform, type EgenlastLag, type EgenlastMetode, type VariabelLast, type VariabelLasttype, type Status,
} from "@/lib/beregninger/snolast";

/* Skjemaverdier holdes som tekst (komma som desimalskille) og tolkes med lesTall. */
type Tekst<T> = { [K in keyof T]: T[K] extends number | null ? string : T[K] };
type LagSkjema = Tekst<EgenlastLag>;
type VarSkjema = Tekst<VariabelLast>;

const tomtLag = (id: string): LagSkjema => ({ id, beskrivelse: "", metode: "direkte", flatelast: "", tykkelse: "", tyngdetetthet: "" });
const tilLag = (l: LagSkjema): EgenlastLag => ({
  ...l, flatelast: lesTall(l.flatelast), tykkelse: lesTall(l.tykkelse), tyngdetetthet: lesTall(l.tyngdetetthet),
});
const tilVar = (v: VarSkjema): VariabelLast => ({ ...v, verdi: lesTall(v.verdi) });

/* Kolonner for lastradene på PC (på mobil vises hver rad som et kort med etiketter) */
const LAG_RUTER = "sm:grid-cols-[minmax(0,1fr)_9.5rem_6.5rem_6.5rem_6.5rem_2.25rem]";
const VAR_RUTER = "sm:grid-cols-[minmax(0,1fr)_11rem_6.5rem_6.5rem_2.25rem]";

/** Celle i en lastrad. Etiketten vises bare på mobil (på PC står den i kolonnetittelen). */
function Celle({ etikett, bred, children }: { etikett: string; bred?: boolean; children: ReactNode }) {
  return (
    <div role="cell" className={`min-w-0 ${bred ? "col-span-2 sm:col-span-1" : ""}`}>
      <span className="sm:hidden block mb-1 text-[0.75rem] font-medium text-steel-700"><MedSymboler tekst={etikett} /></span>
      {children}
    </div>
  );
}

/** Seksjonstittel med bokstav (A–F), slik at rapport og skjema kan henvise til hverandre. */
function Steg({ bokstav, children }: { bokstav: string; children: ReactNode }) {
  return (
    <span className="flex items-center gap-2.5">
      <span className="num grid place-items-center w-6 h-6 rounded-sm bg-navy text-white text-[0.75rem] font-semibold shrink-0">{bokstav}</span>
      {children}
    </span>
  );
}

export default function SnolastKalkulator() {
  /* A: Prosjekt og sted */
  const [prosjekt, setProsjekt] = useState("");
  const [sted, setSted] = useState("");
  const [kommune, setKommune] = useState("");
  const [koordinater, setKoordinater] = useState("");
  const [hoh, setHoh] = useState("");

  /* B: Snølast på mark (tabellverdier lest manuelt) */
  const [mark, setMark] = useState<Record<string, string>>({ sk0: "", Hu: "", Hg: "", dsk: "", skmaks: "" });

  /* C: Takgeometri */
  const [form, setForm] = useState<Takform>("saltak");
  const [bredde, setBredde] = useState("");
  const [lengde, setLengde] = useState("");
  const [hoyde, setHoyde] = useState("");

  /* E: Egenlast og F: variable laster */
  const teller = useRef(1);
  const nyId = (p: string) => `${p}-${++teller.current}`;
  const [lag, setLag] = useState<LagSkjema[]>([tomtLag("lag-1")]);
  const [variable, setVariable] = useState<VarSkjema[]>([]);

  const oppdaterLag = (id: string, endring: Partial<LagSkjema>) => setLag((l) => l.map((x) => (x.id === id ? { ...x, ...endring } : x)));
  const oppdaterVar = (id: string, endring: Partial<VarSkjema>) => setVariable((l) => l.map((x) => (x.id === id ? { ...x, ...endring } : x)));

  /* Beregninger — all logikk ligger i lib/beregninger/snolast.ts */
  const markInn = useMemo(() => ({
    hoh: lesTall(hoh), sk0: lesTall(mark.sk0), Hu: lesTall(mark.Hu), Hg: lesTall(mark.Hg), dsk: lesTall(mark.dsk), skmaks: lesTall(mark.skmaks),
  }), [hoh, mark]);
  const markUtfall = useMemo(() => snolastPaMark(markInn), [markInn]);
  const geometri = useMemo(
    () => beregnGeometri({ form, bredde: lesTall(bredde), lengde: lesTall(lengde), hoyde: lesTall(hoyde) }),
    [form, bredde, lengde, hoyde],
  );
  const takUtfall = useMemo(() => snolastPaTak(markUtfall, geometri), [markUtfall, geometri]);
  const egenlast = useMemo(() => summerEgenlast(lag.map(tilLag)), [lag]);
  const kombinasjon = lastkombinasjoner();
  const variableGyldige = variable.map(tilVar).filter((v) => validerVariabelLast(v).status === "beregnet");

  const g = geometri.status === "beregnet" ? geometri.verdi! : null;
  const markFeil = markUtfall.status === "ugyldig" ? markUtfall.meldinger : [];

  const deler: { navn: ReactNode; status: Status; verdi?: ReactNode }[] = [
    { navn: <>Snølast på mark <Symbol s="s_k" /></>, status: markUtfall.status },
    { navn: <>Takvinkel <Symbol s="α" /></>, status: geometri.status, verdi: g ? `${fmt(g.vinkel, 1)}°` : undefined },
    { navn: <>Snølast på tak <Symbol s="s" /></>, status: takUtfall.status },
    { navn: <>Egenlast <Symbol s="g_k" /></>, status: egenlast.status, verdi: egenlast.verdi ? `${fmt(egenlast.verdi.gk.verdi)} kN/m²` : undefined },
    { navn: "Lastkombinasjoner", status: kombinasjon.status },
  ];

  const resultat = (
    <ResultPanel title="Resultat og status">
      <div className="flex flex-col gap-5">
        <div>
          <p className="text-[0.75rem] font-medium text-steel-700 mb-1.5">Karakteristisk snølast på tak, <Symbol s="s" /></p>
          <div className="border-l-[3px] border-line-strong pl-3">
            <p className="text-[1.125rem] font-semibold text-navy">Ikke beregnet</p>
            <p className="mt-1 text-[0.75rem] text-steel leading-snug">
              Beregningsregelen avventer faglig grunnlag. Det vises ikke noe tall før metoden er gjennomgått og verifisert.
            </p>
          </div>
        </div>

        <div>
          <SectionLabel className="mb-1">Status per del</SectionLabel>
          <ul className="divide-y divide-line">
            {deler.map((d, i) => (
              <li key={i} className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 py-2">
                <span className="text-[0.8125rem] text-navy">{d.navn}</span>
                <span className="flex items-center gap-2">
                  {d.verdi && <span className="num text-[0.875rem] font-semibold text-navy">{d.verdi}</span>}
                  <StatusMerke status={d.status} />
                </span>
              </li>
            ))}
          </ul>
        </div>

        {g && (
          <div>
            <SectionLabel className="mb-1">Mellomresultater — geometri</SectionLabel>
            <dl>
              <ResultRow label="Takfall-lengde (langs taket)" value={fmt(g.skraLengdePerFall)} unit="m" />
              <ResultRow label="Takflate, projisert horisontalt" value={fmt(g.projisertAreal, 1)} unit="m²" />
              <ResultRow label="Takflate, langs takfallene" value={fmt(g.takflateAreal, 1)} unit="m²" />
            </dl>
          </div>
        )}

        {variableGyldige.length > 0 && (
          <div>
            <SectionLabel className="mb-1">Variable laster (karakteristiske, ikke kombinert)</SectionLabel>
            <dl>
              {variableGyldige.map((v) => (
                <ResultRow key={v.id} label={v.beskrivelse || VARIABLE_LASTTYPER.find((t) => t.id === v.type)?.navn} value={fmt(v.verdi as number)} unit={v.enhet} />
              ))}
            </dl>
          </div>
        )}

        <Alert tone="info" title="Under utvikling">
          Kalkulatoren bygges trinnvis. Bare geometri og summering av egne lastverdier er beregnet. Snølast, formfaktorer og lastkombinasjoner kommer når fagstoffet er gjennomgått.
        </Alert>
      </div>
    </ResultPanel>
  );

  const veiledning = (
    <div className="flex flex-col gap-3">
      <p><strong className="text-navy">Beregnet:</strong> formelen er implementert og testet, og inndata er gyldige.</p>
      <p><strong className="text-navy">Avventer faglig grunnlag:</strong> regler eller verdier er ikke gjennomgått ennå. Det vises aldri et tall.</p>
      <p><strong className="text-navy">Mangler inndata:</strong> fyll inn feltene som er nevnt i delen.</p>
      <SectionLabel className="mt-2">Implementerte formler</SectionLabel>
      <ul className="list-disc pl-4 space-y-1">
        <li>Takvinkel: pulttak tan α = h / b, saltak tan α = h / (b/2).</li>
        <li>Takfall-lengde: √(horisontal lengde² + h²).</li>
        <li>Egenlast fra tetthet: g = γ · t (t i meter).</li>
      </ul>
      <SectionLabel className="mt-2">Forutsetninger</SectionLabel>
      <ul className="list-disc pl-4 space-y-1">
        <li>Egenlast oppgis per m² takflate (langs takfallet). Den regnes ikke om til horisontal projeksjon.</li>
        <li>Alle laster er karakteristiske. Ingen lastfaktorer er brukt.</li>
        <li>Laster med ulike enheter (kN/m², kN/m, kN) summeres ikke.</li>
        <li>Resultatene erstatter ikke kontroll av ansvarlig prosjekterende.</li>
      </ul>
    </div>
  );

  return (
    <CalculatorLayout result={resultat} guide={veiledning} guideTitle="Status og forutsetninger">
      {/* A: Prosjekt og sted */}
      <Panel title={<Steg bokstav="A">Prosjekt og sted</Steg>} description="Opplysninger om prosjektet og byggestedet.">
        <FieldGrid>
          <Field label="Prosjektnavn" optional><Input value={prosjekt} onChange={(e) => setProsjekt(e.target.value)} autoComplete="off" /></Field>
          <Field label="Adresse eller sted" optional><Input value={sted} onChange={(e) => setSted(e.target.value)} autoComplete="off" /></Field>
          <Field label="Kommune" hint="Brukes for å finne riktig rad i tabellen. Ingen automatisk oppslag ennå.">
            <Input value={kommune} onChange={(e) => setKommune(e.target.value)} autoComplete="off" />
          </Field>
          <Field label="Byggestedets høyde over havet" tip="Høyden for takflaten eller byggestedet. Hvordan høyden brukes i snølastberegningen avventer metodebeskrivelsen." error={tallfeil(hoh)}>
            <Input inputMode="decimal" value={hoh} onChange={(e) => setHoh(e.target.value)} unit="m" placeholder="—" autoComplete="off" />
          </Field>
          <Field label="Koordinater" optional hint="For eksempel UTM-sone, nord og øst. Brukes ikke i beregningen ennå." className="sm:col-span-2">
            <Input value={koordinater} onChange={(e) => setKoordinater(e.target.value)} autoComplete="off" />
          </Field>
        </FieldGrid>
      </Panel>

      {/* B: Snølast på mark */}
      <Panel
        title={<Steg bokstav="B">Snølast på mark</Steg>}
        description="Grunnlagsverdier for kommunen, lest manuelt fra tabell 3."
        actions={<StatusMerke status={markUtfall.status} />}
      >
        <div className="flex flex-col gap-4">
          <Alert tone="warn" title="Avventer faglig grunnlag">
            Regelen for å beregne snølast på mark <Symbol s="s_k" /> fra tabellverdiene er ikke gjennomgått ennå.
            Tabellen er merket «Fra NS 3491-3», og gyldigheten mot gjeldende NS-EN 1991-1-3 med nasjonalt tillegg må kontrolleres.
          </Alert>
          <FieldGrid cols={3}>
            {MARK_PARAMETRE.map((p) => (
              <ParameterFelt key={p.id} p={p} verdi={mark[p.id]} onChange={(v) => setMark((m) => ({ ...m, [p.id]: v }))}
                hint={p.id === "skmaks" ? "La stå tomt når tabellen viser «–»." : undefined} />
            ))}
          </FieldGrid>
          {markFeil.length > 0 && <Alert tone="danger" title="Ugyldige verdier"><ul className="list-disc pl-4">{markFeil.map((f) => <li key={f}><MedSymboler tekst={f} /></li>)}</ul></Alert>}
        </div>
      </Panel>

      {/* C: Takgeometri */}
      <Panel title={<Steg bokstav="C">Takgeometri</Steg>} description="Takform og mål. Takvinkel og takflater beregnes." actions={<StatusMerke status={geometri.status} />}>
        <div className="flex flex-col gap-4">
          <Segmented<Takform> label="Takform" value={form} onChange={setForm} options={TAKFORMER.map((t) => ({ value: t.id, label: t.navn }))} />
          <p className="text-[0.8125rem] text-steel -mt-1">{TAKFORMER.find((t) => t.id === form)?.beskrivelse}</p>
          <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)] items-start">
            <div className="flex flex-col gap-4">
              <Field label={<>Bredde <Symbol s="b" /></>} hint="Horisontalt, på tvers av mønet." error={tallfeil(bredde)}>
                <Input inputMode="decimal" value={bredde} onChange={(e) => setBredde(e.target.value)} unit="m" placeholder="—" autoComplete="off" />
              </Field>
              <Field label={<>Lengde <Symbol s="L" /></>} hint="Langs mønet." error={tallfeil(lengde)}>
                <Input inputMode="decimal" value={lengde} onChange={(e) => setLengde(e.target.value)} unit="m" placeholder="—" autoComplete="off" />
              </Field>
              {form !== "flatt" && (
                <Field label={<>Høyde <Symbol s="h" /></>} hint={form === "saltak" ? "Fra takfot til møne." : "Høydeforskjell mellom lav og høy takfot."} error={tallfeil(hoyde)}>
                  <Input inputMode="decimal" value={hoyde} onChange={(e) => setHoyde(e.target.value)} unit="m" placeholder="—" autoComplete="off" />
                </Field>
              )}
            </div>
            <div className="rounded-md border border-line bg-mist/60 p-3">
              <TakSkisse form={form} geometri={g} />
            </div>
          </div>
          {geometri.status !== "beregnet" && geometri.meldinger.length > 0 && (
            <p className="text-[0.8125rem] text-steel"><MedSymboler tekst={geometri.meldinger.join(" ")} /></p>
          )}
          {g && (
            <dl className="grid sm:grid-cols-2 gap-x-6">
              <ResultRow label={<>Takvinkel <Symbol s="α" /></>} value={fmt(g.vinkel, 1)} unit="°" strong />
              <ResultRow label="Takfall-lengde" value={fmt(g.skraLengdePerFall)} unit="m" />
              <ResultRow label="Projisert takflate" value={fmt(g.projisertAreal, 1)} unit="m²" />
              <ResultRow label="Takflate langs takfall" value={fmt(g.takflateAreal, 1)} unit="m²" />
            </dl>
          )}
        </div>
      </Panel>

      {/* D: Snølast på tak */}
      <Panel title={<Steg bokstav="D">Snølast på tak</Steg>} description="Fra snølast på mark til snølast på tak." actions={<StatusMerke status={takUtfall.status} />}>
        <div className="flex flex-col gap-4">
          <div>
            <SectionLabel className="mb-1">Faktorer</SectionLabel>
            {TAK_PARAMETRE.map((p) => <ParameterRad key={p.id} p={p} status="avventer-grunnlag" />)}
          </div>
          <div>
            <SectionLabel className="mb-1">Inngangsverdier</SectionLabel>
            <dl>
              <ResultRow label={<>Snølast på mark <Symbol s="s_k" /></>} value={<StatusMerke status={markUtfall.status} />} />
              <ResultRow label={<>Takvinkel <Symbol s="α" /></>} value={g ? fmt(g.vinkel, 1) : <StatusMerke status={geometri.status} />} unit={g ? "°" : undefined} />
            </dl>
          </div>
          <ul className="list-disc pl-4 text-[0.8125rem] text-steel space-y-0.5">
            {takUtfall.meldinger.map((m) => <li key={m}><MedSymboler tekst={m} /></li>)}
          </ul>
        </div>
      </Panel>

      {/* E: Egenlast */}
      <Panel
        title={<Steg bokstav="E">Egenlast</Steg>}
        description="Permanente laster lag for lag, i kN/m² takflate. Verdiene oppgis av deg — det finnes ingen innebygde materialverdier."
        actions={<StatusMerke status={egenlast.status} />}
      >
        <div className="flex flex-col gap-3">
          <div role="table" aria-label="Egenlast per lag" className="flex flex-col gap-3 sm:gap-0">
            <div role="row" className={`hidden sm:grid ${LAG_RUTER} gap-2 pb-2 border-b border-line text-[0.75rem] font-medium text-steel-700`}>
              <span role="columnheader">Lag / komponent</span>
              <span role="columnheader">Metode</span>
              <span role="columnheader">Tykkelse <Symbol s="t" />, mm</span>
              <span role="columnheader"><Symbol s="γ" />, kN/m³</span>
              <span role="columnheader" className="text-right"><Symbol s="g_k" />, kN/m²</span>
              <span role="columnheader"><span className="sr-only">Fjern</span></span>
            </div>
            {lag.map((l, i) => {
              const r = flatelastForLag(tilLag(l));
              const tetthet = l.metode === "tetthet";
              return (
                <div key={l.id} role="row" className={`grid grid-cols-2 ${LAG_RUTER} gap-2 items-start rounded-md border border-line p-3 sm:rounded-none sm:border-0 sm:border-b sm:px-0 sm:py-2`}>
                  <Celle etikett="Lag / komponent" bred>
                    <input className={TABLE_CONTROL} aria-label={`Beskrivelse, lag ${i + 1}`} value={l.beskrivelse} placeholder="For eksempel taktekking"
                      onChange={(e) => oppdaterLag(l.id, { beskrivelse: e.target.value })} />
                  </Celle>
                  <Celle etikett="Metode" bred>
                    <select className={TABLE_CONTROL} aria-label={`Metode, lag ${i + 1}`} value={l.metode}
                      onChange={(e) => oppdaterLag(l.id, { metode: e.target.value as EgenlastMetode })}>
                      <option value="direkte">Direkte verdi</option>
                      <option value="tetthet">Tykkelse × γ</option>
                    </select>
                  </Celle>
                  {tetthet ? (
                    <>
                      <Celle etikett="Tykkelse, mm">
                        <input className={`${TABLE_CONTROL} num`} inputMode="decimal" aria-label={`Tykkelse, lag ${i + 1}`}
                          value={l.tykkelse} aria-invalid={!!tallfeil(l.tykkelse)} onChange={(e) => oppdaterLag(l.id, { tykkelse: e.target.value })} />
                      </Celle>
                      <Celle etikett="γ, kN/m³">
                        <input className={`${TABLE_CONTROL} num`} inputMode="decimal" aria-label={`Tyngdetetthet, lag ${i + 1}`}
                          value={l.tyngdetetthet} aria-invalid={!!tallfeil(l.tyngdetetthet)} onChange={(e) => oppdaterLag(l.id, { tyngdetetthet: e.target.value })} />
                      </Celle>
                      <Celle etikett="g_k, kN/m²">
                        <p className="num h-8 flex items-center sm:justify-end font-semibold text-navy">{r.status === "beregnet" ? fmt(r.verdi as number, 3) : "—"}</p>
                      </Celle>
                    </>
                  ) : (
                    <>
                      <span role="cell" className="hidden sm:block" />
                      <span role="cell" className="hidden sm:block" />
                      <Celle etikett="g_k, kN/m²">
                        <input className={`${TABLE_CONTROL} num`} inputMode="decimal" aria-label={`Flatelast, lag ${i + 1}`}
                          value={l.flatelast} aria-invalid={!!tallfeil(l.flatelast)} onChange={(e) => oppdaterLag(l.id, { flatelast: e.target.value })} />
                      </Celle>
                    </>
                  )}
                  <span role="cell" className="flex items-end justify-end self-end sm:self-start">
                    <Button variant="ghost" size="sm" icon="delete" aria-label={`Fjern lag ${i + 1}`} disabled={lag.length === 1}
                      onClick={() => setLag((x) => x.filter((y) => y.id !== l.id))} />
                  </span>
                </div>
              );
            })}
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <Button size="sm" icon="add" onClick={() => setLag((x) => [...x, tomtLag(nyId("lag"))])}>Legg til lag</Button>
            <p className="text-[0.875rem] text-navy">
              Sum karakteristisk egenlast <Symbol s="g_k" />:{" "}
              {egenlast.verdi ? <strong className="num">{fmt(egenlast.verdi.gk.verdi)} kN/m²</strong> : <span className="text-steel">vises når alle lag er fylt ut</span>}
            </p>
          </div>
          {egenlast.status === "ugyldig" && <Alert tone="danger" title="Ugyldige verdier"><ul className="list-disc pl-4">{egenlast.meldinger.map((m) => <li key={m}><MedSymboler tekst={m} /></li>)}</ul></Alert>}
        </div>
      </Panel>

      {/* F: Variable laster */}
      <Panel
        title={<Steg bokstav="F">Variable laster</Steg>}
        description="Karakteristiske verdier med egen enhet. Lastene summeres ikke."
        actions={<StatusMerke status={kombinasjon.status} />}
      >
        <div className="flex flex-col gap-3">
          {variable.length === 0 ? (
            <p className="text-[0.8125rem] text-steel">Ingen variable laster er lagt inn.</p>
          ) : (
            <div role="table" aria-label="Variable laster" className="flex flex-col gap-3 sm:gap-0">
              <div role="row" className={`hidden sm:grid ${VAR_RUTER} gap-2 pb-2 border-b border-line text-[0.75rem] font-medium text-steel-700`}>
                <span role="columnheader">Beskrivelse</span>
                <span role="columnheader">Type</span>
                <span role="columnheader">Verdi</span>
                <span role="columnheader">Enhet</span>
                <span role="columnheader"><span className="sr-only">Fjern</span></span>
              </div>
              {variable.map((v, i) => (
                <div key={v.id} role="row" className={`grid grid-cols-2 ${VAR_RUTER} gap-2 items-start rounded-md border border-line p-3 sm:rounded-none sm:border-0 sm:border-b sm:px-0 sm:py-2`}>
                  <Celle etikett="Beskrivelse" bred>
                    <input className={TABLE_CONTROL} aria-label={`Beskrivelse, variabel last ${i + 1}`} value={v.beskrivelse}
                      onChange={(e) => oppdaterVar(v.id, { beskrivelse: e.target.value })} />
                  </Celle>
                  <Celle etikett="Type" bred>
                    <select className={TABLE_CONTROL} aria-label={`Type, variabel last ${i + 1}`} value={v.type}
                      onChange={(e) => oppdaterVar(v.id, { type: e.target.value as VariabelLasttype })}>
                      {VARIABLE_LASTTYPER.map((t) => <option key={t.id} value={t.id}>{t.navn}</option>)}
                    </select>
                  </Celle>
                  <Celle etikett="Verdi">
                    <input className={`${TABLE_CONTROL} num`} inputMode="decimal" aria-label={`Verdi, variabel last ${i + 1}`} value={v.verdi}
                      aria-invalid={!!tallfeil(v.verdi)} onChange={(e) => oppdaterVar(v.id, { verdi: e.target.value })} />
                  </Celle>
                  <Celle etikett="Enhet">
                    <select className={TABLE_CONTROL} aria-label={`Enhet, variabel last ${i + 1}`} value={v.enhet}
                      onChange={(e) => oppdaterVar(v.id, { enhet: e.target.value as VariabelLast["enhet"] })}>
                      <option value="kN/m²">kN/m²</option>
                      <option value="kN/m">kN/m</option>
                      <option value="kN">kN</option>
                    </select>
                  </Celle>
                  <span role="cell" className="col-span-2 sm:col-span-1 flex justify-end">
                    <Button variant="ghost" size="sm" icon="delete" aria-label={`Fjern variabel last ${i + 1}`}
                      onClick={() => setVariable((x) => x.filter((y) => y.id !== v.id))} />
                  </span>
                </div>
              ))}
            </div>
          )}
          <div>
            <Button size="sm" icon="add" onClick={() => setVariable((x) => [...x, { id: nyId("var"), beskrivelse: "", type: "nyttelast", verdi: "", enhet: "kN/m²" }])}>
              Legg til variabel last
            </Button>
          </div>
          <p className="text-[0.8125rem] text-steel">{kombinasjon.meldinger[0]}</p>
        </div>
      </Panel>
    </CalculatorLayout>
  );
}
