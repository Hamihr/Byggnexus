"use client";

/**
 * Steg 4: statikk for bjelke. Valg av modell og lasttilfelle, dynamisk skisse,
 * lastoverføring fra steg 3 (kN/m² · lastbredde [mm] / 1000 = N/mm) og resultater med V- og M-diagram.
 * Enheter i steg 4: lengde mm, punktlast/reaksjon/skjærkraft N, linjelast N/mm, moment Nmm.
 * Beregningene ligger i lib/beregninger/statikk.ts.
 */
import type { ReactNode } from "react";
import { Panel, Segmented, Select, Field, FieldGrid, Badge, Button, Icon } from "@/components/ui";
import { MedSymboler, Symbol, Tallfelt } from "@/components/snolast/Lastfelt";
import { fmt, lesTall } from "@/lib/beregninger/snolast";
import { MODELLER, TILFELLER, FELT_TEKST, KILDE_421051, finnTilfelle, statikkForutsetninger, medEnhet, type Modell, type TilfelleId, type Felt, type Statikkresultat } from "@/lib/beregninger/statikk";
import { STATIKK_KOMBINASJON, type Lastgrunnlag, type StatikkKombinasjon } from "./useLastgrunnlag";
import { Detaljer } from "./Kombinasjoner";
import { Punktliste } from "./Paneler";
import BjelkeSkisse from "./BjelkeSkisse";
import SnittDiagram from "./SnittDiagram";

export const PANEL_STATIKK = "panel-statikk";

const FELT_ETIKETT: Record<Felt, { navn: string; symbol: string; enhet: string }> = {
  l: { navn: "Spennvidde", symbol: "ℓ", enhet: "mm" },
  q: { navn: "Last", symbol: "q", enhet: "N/mm" },
  a: { navn: "Avstand", symbol: "a", enhet: "mm" },
  b: { navn: "Avstand", symbol: "b", enhet: "mm" },
  F: { navn: "Punktlast", symbol: "F", enhet: "N" },
  F1: { navn: "Punktlast", symbol: "F_1", enhet: "N" },
  F2: { navn: "Punktlast", symbol: "F_2", enhet: "N" },
};

/** Innspill til skissen fra skjemaet (q er linjelasten som faktisk brukes). */
export function skisseInndata(lg: Lastgrunnlag) {
  const s = lg.statikk;
  return {
    tilfelle: s.tilfelle, l: lesTall(s.l), q: lg.qStatikk,
    a: lesTall(s.a), b: lesTall(s.b), F: lesTall(s.F), F1: lesTall(s.F1), F2: lesTall(s.F2),
  };
}

export function StatikkPanel({ lg, visReaksjoner, children }: { lg: Lastgrunnlag; visReaksjoner: boolean; children?: ReactNode }) {
  const s = lg.statikk;
  const t = lg.stTilfelle;
  const sett = lg.oppdaterStatikk;
  const velgModell = (m: Modell) => {
    if (finnTilfelle(s.tilfelle).modell === m) return;
    const forste = TILFELLER.find((x) => x.modell === m && x.last === t.last) ?? TILFELLER.find((x) => x.modell === m)!;
    sett({ tilfelle: forste.id });
  };
  const halvB = lg.husbredde !== null && lg.husbredde > 0 ? lg.husbredde / 2 : null;
  const resultat = lg.statikkRes.status === "beregnet" ? lg.statikkRes.verdi! : null;

  return (
    <Panel id={PANEL_STATIKK} className="scroll-mt-24" title="Bjelke – statisk modell"
      description="Byggforsk 421.051. Lasten virker nedover.">
      <div className="flex flex-col gap-5">
        <div className="flex flex-col sm:flex-row gap-4 sm:items-end">
          <Segmented<"bjelke" | "sperre"> label="Konstruksjonsdel" value={s.konstruksjon} onChange={(v) => sett({ konstruksjon: v })} size="sm"
            options={[{ value: "bjelke", label: "Bjelke" }, { value: "sperre", label: "Sperre" }]} />
          <Segmented<Modell> label="Statisk modell" value={t.modell} onChange={velgModell} size="sm"
            options={MODELLER.map((m) => ({ value: m.id, label: m.navn }))} />
        </div>

        <div role="radiogroup" aria-label="Lasttilfelle" className="grid grid-cols-2 gap-2">
          {TILFELLER.filter((x) => x.modell === t.modell).map((x) => {
            const valgt = x.id === s.tilfelle;
            return (
              <button key={x.id} type="button" role="radio" aria-checked={valgt} onClick={() => sett({ tilfelle: x.id as TilfelleId })}
                className={`text-left rounded-md border bg-paper px-3 py-2 transition-colors ${valgt ? "border-navy bg-navy-100/60 ring-1 ring-navy" : "border-line hover:border-navy hover:bg-mist"}`}>
                <span className="block text-[0.8125rem] font-semibold text-navy">{x.navn}</span>
                <span className="block text-[0.6875rem] text-steel">421.051 {x.figur}</span>
              </button>
            );
          })}
        </div>

        {/* Skissen oppdateres ved hver endring; reaksjoner vises etter «Beregn» */}
        <div className="rounded-md border border-line bg-mist/50 px-2 py-3">
          {/* Smal skjerm: større tekst i skissen */}
          <div className="sm:hidden"><BjelkeSkisse inn={skisseInndata(lg)} opplagere={visReaksjoner && resultat ? resultat.opplagere : null} tekstSkala={1.75} /></div>
          <div className="hidden sm:block"><BjelkeSkisse inn={skisseInndata(lg)} opplagere={visReaksjoner && resultat ? resultat.opplagere : null} /></div>
        </div>

        <FieldGrid cols={3}>
          {t.felt.filter((f) => f !== "q").map((f) => {
            const e = FELT_ETIKETT[f];
            const tekst = FELT_TEKST[s.tilfelle][f];
            return (
              <Tallfelt key={f} navn={e.navn} symbol={e.symbol} enhet={e.enhet} verdi={s[f]}
                onChange={(v) => sett({ [f]: v } as Partial<typeof s>)}
                tip={f === "l" ? (s.konstruksjon === "sperre" ? "Horisontal spennvidde mellom opplagerne. Lastene er per horisontalprojeksjon." : "Avstand mellom opplagerne (utkraget: lengde fra fri ende til innspenning).") : tekst} />
            );
          })}
        </FieldGrid>

        {t.felt.includes("q") && (
          <div className="flex flex-col gap-3 rounded-md border border-line p-3 sm:p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-[0.8125rem] font-semibold text-navy">Jevnt fordelt last <Symbol s="q" /></p>
              <Badge tone={lg.statikkLast.type === "Dimensjonerende" ? "orange" : lg.statikkLast.type === "Karakteristisk" ? "blue" : "neutral"}>{lg.statikkLast.type}</Badge>
            </div>
            <Segmented<"kombinasjon" | "manuell"> label="Lastkilde" value={s.kilde} onChange={(v) => sett({ kilde: v })} size="sm"
              options={[{ value: "kombinasjon", label: "Fra steg 3" }, { value: "manuell", label: "Oppgi last" }]} />

            {s.kilde === "kombinasjon" ? (
              <FieldGrid>
                <Field label="Lastkombinasjon">
                  <Select value={s.kombinasjon} onChange={(e) => sett({ kombinasjon: e.target.value as StatikkKombinasjon })}>
                    {(Object.keys(STATIKK_KOMBINASJON) as StatikkKombinasjon[]).map((k) => {
                      const verdi = k === "qd" ? lg.komb.uls.ned?.sum : k === "SLS" ? lg.komb.sls.ned?.sum : lg.komb.kombinasjoner.filter((x) => x.type === k && x.retning === "nedover").reduce<number | undefined>((m, x) => (m === undefined || x.sum > m ? x.sum : m), undefined);
                      return <option key={k} value={k}>{STATIKK_KOMBINASJON[k].navn.replace(/_/g, "")}{verdi !== undefined ? ` — ${fmt(verdi, 2)} kN/m²` : " — ikke beregnet"}</option>;
                    })}
                  </Select>
                </Field>
                <Lastbredde lg={lg} halvB={halvB} />
              </FieldGrid>
            ) : (
              <FieldGrid>
                <div className="flex flex-col gap-2">
                  <Tallfelt navn="Last" symbol="q" enhet={s.qEnhet} verdi={s.q} onChange={(v) => sett({ q: v })} />
                  <Segmented<"N/mm" | "kN/m²"> label="Enhet for lasten" value={s.qEnhet} onChange={(v) => sett({ qEnhet: v })} size="sm"
                    options={[{ value: "N/mm", label: "Linjelast N/mm" }, { value: "kN/m²", label: "Areallast kN/m²" }]} />
                </div>
                {s.qEnhet === "kN/m²" && <Lastbredde lg={lg} halvB={halvB} />}
              </FieldGrid>
            )}

            {/* Omregning vises eksplisitt: én gang areallast · lastbredde */}
            {lg.qFlate !== null && lg.lastbredde !== null && lg.qStatikk !== null ? (
              <p className="tabular-nums text-[0.8125rem] text-steel-700">
                <Symbol s="q" /> = {fmt(lg.qFlate, 2)} kN/m² × {fmt(lg.lastbredde, 0)} mm / 1000 = <span className="font-bold text-navy">{fmt(lg.qStatikk, 2)} N/mm</span>
              </p>
            ) : lg.qStatikk !== null ? (
              <p className="tabular-nums text-[0.8125rem] text-steel-700"><Symbol s="q" /> = <span className="font-bold text-navy">{fmt(lg.qStatikk, 2)} N/mm</span></p>
            ) : (
              lg.qUtfall.meldinger.length > 0 && <Punktliste punkter={lg.qUtfall.meldinger} />
            )}
            {s.kilde === "kombinasjon" && lg.komb.status === "forelopig" && (
              <p className="flex items-center gap-1.5 text-[0.75rem] text-warn"><Icon name="info" size={13} />Lastene fra steg 3 er foreløpige (vind er ikke vurdert).</p>
            )}
          </div>
        )}

        {children}
      </div>
    </Panel>
  );
}

function Lastbredde({ lg, halvB }: { lg: Lastgrunnlag; halvB: number | null }) {
  const sperre = lg.statikk.konstruksjon === "sperre";
  return (
    <div className="flex flex-col gap-1.5">
      <Tallfelt navn={sperre ? "Lastbredde (c/c)" : "Lastbredde"} symbol="b_last" enhet="mm" verdi={lg.statikk.lastbredde}
        onChange={(v) => lg.oppdaterStatikk({ lastbredde: v })}
        feil={lg.lastbredde !== null && lg.lastbredde <= 0 ? "Må være større enn 0." : undefined}
        tip={sperre ? "Senteravstand mellom sperrene (Konstruksjonsboka s. 28: c/c 2000 mm)." : "Bredden bjelken bærer last fra. Midtbjelke/mønedrager: halve husbredden (Konstruksjonsboka s. 33–37)."} />
      {halvB !== null && !sperre && (
        <Button size="sm" variant="ghost" className="self-start -ml-2" onClick={() => lg.oppdaterStatikk({ lastbredde: String(Math.round(halvB * 1000)) })}>
          Bruk B/2 = {fmt(halvB * 1000, 0)} mm
        </Button>
      )}
    </div>
  );
}

/* ─── Resultater ───────────────────────────────────────────── */

export function StatikkResultat({ lg }: { lg: Lastgrunnlag }) {
  const res = lg.statikkRes;
  if (res.status !== "beregnet") {
    return (
      <div id="statikk-resultat" className="scroll-mt-24 bg-paper border border-line rounded-lg px-4 sm:px-6 py-4">
        <p className="text-[1rem] font-semibold text-steel-700">Ikke beregnet</p>
        <Punktliste punkter={res.meldinger} className="mt-1" />
      </div>
    );
  }
  const r = res.verdi!;
  const E = r.enheter;
  const utkraget = r.tilfelle.modell === "utkraget";
  const mTekst = utkraget ? "strekk i overkant" : "strekk i underkant";

  return (
    <div id="statikk-resultat" className="scroll-mt-24 flex flex-col gap-4">
      <section className="relative bg-paper border border-line rounded-lg overflow-hidden">
        <span className="absolute inset-x-0 top-0 h-[3px] bg-orange" aria-hidden />
        <header className="flex flex-wrap items-center gap-x-3 gap-y-1.5 px-4 sm:px-6 pt-5 pb-1">
          <h2 className="text-[1.0625rem] font-extrabold">Snittkrefter</h2>
          <Badge tone={lg.statikkLast.type === "Dimensjonerende" ? "orange" : lg.statikkLast.type === "Karakteristisk" ? "blue" : "neutral"}>{lg.statikkLast.type}</Badge>
          <span className="text-[0.75rem] text-steel">{MODELLER.find((m) => m.id === r.tilfelle.modell)?.navn}, {r.tilfelle.navn.toLowerCase()}</span>
        </header>
        <div className="px-4 sm:px-6 pb-5 pt-3 flex flex-col gap-4" aria-live="polite">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            {r.opplagere.map((o) => (
              <Verdi key={o.navn} navn={<>Opplagerreaksjon {o.navn}</>} verdi={o.R} enhet={E.kraft} />
            ))}
            {r.opplagere.filter((o) => o.M !== undefined).map((o) => (
              <Verdi key={`${o.navn}-M`} navn="Innspenningsmoment" verdi={o.M!} enhet={E.moment} />
            ))}
            <Verdi navn={<>Maks skjærkraft <Symbol s="V_maks" /></>} verdi={Math.abs(r.Vmaks.verdi)} enhet={E.kraft} sub={`ved x = ${medEnhet(r.Vmaks.x, E.lengde)}`} />
            <Verdi navn={<>Maks moment <Symbol s="M_maks" /></>} verdi={r.Mmaks.verdi} enhet={E.moment} sub={`ved x = ${medEnhet(r.Mmaks.x, E.lengde)} · ${mTekst}`} uthev />
          </div>
          <div className="flex flex-col gap-1">
            <p className="text-[0.75rem] font-semibold text-navy">Skjærkraftdiagram</p>
            <Diagrammer r={r} type="V" />
            <p className="text-[0.75rem] font-semibold text-navy mt-2">Momentdiagram</p>
            <Diagrammer r={r} type="M" />
            <p className="text-[0.6875rem] text-steel">x måles fra venstre ende{utkraget ? " (fri ende)" : ""}. Positivt moment gir strekk i underkant og er tegnet nedover, som i 421.051.</p>
          </div>
          <p className="text-[0.75rem] text-steel">Statiske snittkrefter — ikke kapasitetskontroll. Bjelken er ikke dimensjonert.</p>
        </div>
      </section>

      <Detaljer tittel="Vis beregning">
        <div className="flex flex-col gap-4 text-[0.8125rem]">
          <div>
            <p className="text-[0.75rem] font-semibold text-navy mb-1">Last</p>
            <ul className="flex flex-col gap-0.5 tabular-nums text-steel-700">
              <li><MedSymboler tekst={lg.statikkLast.tekst} /></li>
              {r.tilfelle.felt.includes("q") && lg.qFlate !== null && lg.lastbredde !== null && lg.qStatikk !== null && (
                <li>q = {fmt(lg.qFlate, 2)} kN/m² × {fmt(lg.lastbredde, 0)} mm / 1000 = {fmt(lg.qStatikk, 2)} N/mm (1 kN/m² = 0,001 N/mm²)</li>
              )}
              <li>Sum last = {medEnhet(r.sumLast, E.kraft)} · sum reaksjoner = {medEnhet(r.opplagere.reduce((s, o) => s + o.R, 0), E.kraft)}</li>
            </ul>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[30rem]">
              <thead>
                <tr className="border-b border-line text-left text-[0.75rem] text-steel-700">
                  <th className="py-1.5 pr-3 font-medium">Størrelse</th>
                  <th className="py-1.5 pr-3 font-medium">Formel</th>
                  <th className="py-1.5 pr-3 font-medium">Innsatt</th>
                  <th className="py-1.5 font-medium text-right">Resultat</th>
                </tr>
              </thead>
              <tbody>
                {r.formler.map((f) => (
                  <tr key={f.navn} className="border-b border-line last:border-b-0 align-top">
                    <td className="py-1.5 pr-3 text-navy"><MedSymboler tekst={f.navn} /></td>
                    <td className="py-1.5 pr-3 tabular-nums">{f.formel}</td>
                    <td className="py-1.5 pr-3 tabular-nums text-steel-700">{f.innsatt}</td>
                    <td className="py-1.5 tabular-nums text-right whitespace-nowrap font-semibold text-navy">{medEnhet(f.verdi, f.enhet)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {r.merknader.length > 0 && <Punktliste punkter={r.merknader} />}
          <div>
            <p className="text-[0.75rem] font-semibold text-navy mb-1">Forutsetninger</p>
            <Punktliste punkter={statikkForutsetninger(lg.statikk.konstruksjon === "sperre")} />
          </div>
          <p className="text-[0.75rem] text-steel">Kilde: {r.kilde}.</p>
        </div>
      </Detaljer>
    </div>
  );
}

function Diagrammer({ r, type }: { r: Statikkresultat; type: "V" | "M" }) {
  const maks = type === "V" ? r.Vmaks : r.Mmaks;
  return (
    <>
      <div className="sm:hidden"><SnittDiagram punkter={r.punkter} l={r.l} type={type} maks={maks} tekstSkala={1.75} /></div>
      <div className="hidden sm:block"><SnittDiagram punkter={r.punkter} l={r.l} type={type} maks={maks} /></div>
    </>
  );
}

function Verdi({ navn, verdi, enhet, sub, uthev }: { navn: ReactNode; verdi: number; enhet: string; sub?: string; uthev?: boolean }) {
  return (
    <div className={`rounded-md border px-3 py-2.5 min-w-0 ${uthev ? "border-orange/60 bg-orange-50/50" : "border-line"}`}>
      <p className="text-[0.75rem] text-steel-700">{navn}</p>
      <p className="mt-0.5 flex items-baseline gap-1">
        <span className="num text-[1.375rem] font-semibold leading-tight text-navy">{medEnhet(verdi, enhet).replace(` ${enhet}`, "")}</span>
        <span className="num text-[0.75rem] text-steel">{enhet}</span>
      </p>
      {sub && <p className="text-[0.6875rem] text-steel">{sub}</p>}
    </div>
  );
}

export { KILDE_421051 };
