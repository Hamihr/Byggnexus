"use client";

/**
 * Steg 4: statikk for bjelke, i tre blokker:
 *   1 Modell  ·  2 Mål og last  ·  3 Figur og resultat (oppdateres mens brukeren skriver)
 * Figuren samler lastbilde, skjærkraft- og momentdiagram med samme bredde, som i Byggforsk 421.051.
 * Hvert tall vises én gang (i resultattabellen); skisse og diagrammer viser bare navn.
 * Enheter: lengde mm, punktlast/reaksjon/skjærkraft N, linjelast N/mm, moment Nmm (kNm i parentes).
 * Beregningene ligger i lib/beregninger/statikk.ts.
 */
import { useState, type ReactNode } from "react";
import { Panel, Segmented, Select, Field, FieldGrid, Badge, Button, Icon } from "@/components/ui";
import { MedSymboler, Symbol, Tallfelt } from "@/components/snolast/Lastfelt";
import { fmt, lesTall } from "@/lib/beregninger/snolast";
import {
  MODELLER, TILFELLER, FELT_TEKST, statikkForutsetninger, medEnhet, momentTekst,
  type Modell, type Tilfelle, type TilfelleId, type Felt, type Statikkresultat,
} from "@/lib/beregninger/statikk";
import { formel, tallformel } from "@/lib/beregninger/lastkombinasjoner";
import { STATIKK_KOMBINASJON, type Lastgrunnlag, type StatikkKombinasjon } from "./useLastgrunnlag";
import { Detaljer } from "./Kombinasjoner";
import { Punktliste } from "./Paneler";
import BjelkeSkisse from "./BjelkeSkisse";
import SnittDiagram from "./SnittDiagram";
import { LastPiktogram, ModellPiktogram } from "./Piktogram";

export const PANEL_STATIKK = "panel-statikk";

const FELT_ETIKETT: Record<Felt, { navn: string; symbol: string; enhet: string }> = {
  l: { navn: "Spennvidde", symbol: "ℓ", enhet: "mm" },
  l2: { navn: "Spennvidde", symbol: "ℓ_2", enhet: "mm" },
  q: { navn: "Last", symbol: "q", enhet: "N/mm" },
  a: { navn: "Avstand", symbol: "a", enhet: "mm" },
  b: { navn: "Avstand", symbol: "b", enhet: "mm" },
  F: { navn: "Punktlast", symbol: "F", enhet: "N" },
  F1: { navn: "Punktlast", symbol: "F_1", enhet: "N" },
  F2: { navn: "Punktlast", symbol: "F_2", enhet: "N" },
};

/** Korte navn på valgknappene */
const KORT_NAVN: Record<TilfelleId, string> = {
  "21": "Jevn last", "22": "Jevn last på del", "24": "Punktlast på midten", "25": "Punktlast, valgfri plass",
  "26": "To like punktlaster", "27": "To ulike punktlaster",
  "31": "Jevn last", "32": "Punktlast ytterst", "33": "Punktlast, valgfri plass",
  "51": "Jevn last", "52": "Jevn last på utkragningen",
  "71": "Jevn last", "72": "Jevn last i ett felt", "73": "Punktlast, valgfri plass", "74": "Punktlast midt i hvert felt",
  "81": "Jevn last, ulike spenn", "82": "Punktlast midt i hvert felt, ulike spenn",
};

/** Feltnavn og symbol tilpasset modellen (ℓ₁ ved ulike spenn, «per felt» ved like spenn, utkragning a) */
function etikett(t: Tilfelle, f: Felt) {
  const e = FELT_ETIKETT[f];
  if (t.modell === "kontinuerlig" && f === "l") return t.felt.includes("l2") ? { ...e, symbol: "ℓ_1" } : { ...e, navn: "Spennvidde per felt" };
  if (t.modell === "utkragning" && f === "a") return { ...e, navn: "Utkragning" };
  return e;
}

/** Kort oppsummering av lasttilfellene for en modell, til modellkortet */
function lastSammendrag(m: Modell): string {
  const t = TILFELLER.filter((x) => x.modell === m);
  const typer = [t.some((x) => x.last === "jevn") && "jevn last", t.some((x) => x.last === "punkt") && "punktlast"].filter(Boolean).join(" og ");
  return `${t.length} lasttilfeller: ${typer}`;
}

const lastTone = (t: string) => (t === "Dimensjonerende" ? "orange" : t === "Karakteristisk" ? "blue" : "neutral") as "orange" | "blue" | "neutral";

/** Innspill til skissen fra skjemaet (q er linjelasten som faktisk brukes). */
export function skisseInndata(lg: Lastgrunnlag) {
  const s = lg.statikk;
  return {
    tilfelle: s.tilfelle, l: lesTall(s.l), l2: lesTall(s.l2), q: lg.qStatikk,
    a: lesTall(s.a), b: lesTall(s.b), F: lesTall(s.F), F1: lesTall(s.F1), F2: lesTall(s.F2),
  };
}

function Valg({ valgt, onClick, children }: { valgt: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button type="button" role="radio" aria-checked={valgt} onClick={onClick}
      className={`flex items-center gap-2.5 text-left rounded-md border bg-paper px-2.5 py-2 transition-colors min-w-0 ${valgt ? "border-navy bg-navy-100/60 ring-1 ring-navy text-navy" : "border-line text-steel-700 hover:border-navy hover:bg-mist"}`}>
      {children}
    </button>
  );
}

function Nummer({ n, children }: { n: number; children: ReactNode }) {
  return (
    <span className="flex items-center gap-2.5">
      <span className="num grid place-items-center w-6 h-6 rounded-sm bg-navy text-white text-[0.75rem] font-semibold shrink-0">{n}</span>
      {children}
    </span>
  );
}

/* ─── 1 Modell ─────────────────────────────────────────────── */

export function StatikkModell({ lg }: { lg: Lastgrunnlag }) {
  const s = lg.statikk;
  const t = lg.stTilfelle;
  const sett = lg.oppdaterStatikk;
  // a og b betyr ulike ting i figurene, så de tømmes ved bytte av tilfelle (ℓ, q og F beholdes)
  const velgTilfelle = (id: TilfelleId) => { if (id !== s.tilfelle) sett({ tilfelle: id, a: "", b: "" }); };
  const velgModell = (m: Modell) => {
    if (t.modell === m) return;
    const forste = TILFELLER.find((x) => x.modell === m && x.last === t.last) ?? TILFELLER.find((x) => x.modell === m)!;
    velgTilfelle(forste.id);
  };
  return (
    <Panel id={PANEL_STATIKK} className="scroll-mt-24" title={<Nummer n={1}>Modell</Nummer>}
      actions={
        <Segmented<"bjelke" | "sperre"> label="Konstruksjonsdel" value={s.konstruksjon} onChange={(v) => sett({ konstruksjon: v })} size="sm"
          options={[{ value: "bjelke", label: "Bjelke" }, { value: "sperre", label: "Sperre" }]} />
      }>
      <div className="flex flex-col gap-3">
        <div role="radiogroup" aria-label="Statisk modell" className="grid grid-cols-2 gap-2">
          {MODELLER.map((m) => (
            <Valg key={m.id} valgt={t.modell === m.id} onClick={() => velgModell(m.id)}>
              <ModellPiktogram modell={m.id} />
              <span className="flex flex-col min-w-0">
                <span className="text-[0.8125rem] font-semibold leading-tight">{m.navn}</span>
                {/* Forklaringen står i kortet på større skjermer, og under kortene for valgt modell på mobil */}
                <span className="hidden sm:block text-[0.75rem] leading-snug text-steel-700">{m.opplager}</span>
                <span className="hidden sm:block text-[0.6875rem] leading-snug text-steel">{lastSammendrag(m.id)} · 421.051 {m.kapittel}</span>
              </span>
            </Valg>
          ))}
        </div>
        <p className="sm:hidden -mt-1 text-[0.75rem] leading-snug text-steel-700">
          {MODELLER.find((m) => m.id === t.modell)?.opplager} <span className="text-steel">({lastSammendrag(t.modell)}, 421.051 {MODELLER.find((m) => m.id === t.modell)?.kapittel})</span>
        </p>
        <div role="radiogroup" aria-label="Lasttilfelle" className="grid grid-cols-2 sm:grid-cols-3 gap-2">
          {TILFELLER.filter((x) => x.modell === t.modell).map((x) => (
            <Valg key={x.id} valgt={x.id === s.tilfelle} onClick={() => velgTilfelle(x.id)}>
              <LastPiktogram tilfelle={x.id} />
              <span className="text-[0.75rem] font-semibold leading-tight">{KORT_NAVN[x.id]}</span>
            </Valg>
          ))}
        </div>
      </div>
    </Panel>
  );
}

/* ─── 2 Mål og last ────────────────────────────────────────── */

export function StatikkMaal({ lg }: { lg: Lastgrunnlag }) {
  const s = lg.statikk;
  const t = lg.stTilfelle;
  const sett = lg.oppdaterStatikk;
  const [apenValg, setApenValg] = useState<boolean | null>(null);
  // Lastvalgene er åpne til lasten er gyldig, deretter samlet i én linje med «Endre»
  const apen = apenValg ?? lg.qStatikk === null;
  const halvB = lg.husbredde !== null && lg.husbredde > 0 ? lg.husbredde / 2 : null;

  return (
    <Panel title={<Nummer n={2}>Mål og last</Nummer>}>
      <div className="flex flex-col gap-4">
        <FieldGrid cols={3}>
          {t.felt.filter((f) => f !== "q").map((f) => {
            const e = etikett(t, f);
            return (
              <Tallfelt key={f} navn={e.navn} symbol={e.symbol} enhet={e.enhet} verdi={s[f]}
                onChange={(v) => sett({ [f]: v } as Partial<typeof s>)}
                tip={f === "l" && s.konstruksjon === "sperre" ? "Horisontal spennvidde. Lastene er per horisontalprojeksjon."
                  : FELT_TEKST[s.tilfelle][f] ?? (f === "l" ? (t.modell === "utkraget" ? "Lengde fra fri ende til innspenning." : "Avstand mellom opplagerne.") : undefined)} />
            );
          })}
        </FieldGrid>

        {t.felt.includes("q") && (
          <div className="rounded-md border border-line">
            <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1.5 px-3 py-2.5">
              <div className="min-w-0">
                <p className="text-[0.9375rem] text-navy">
                  <Symbol s="q" /> = {lg.qStatikk !== null ? <span className="font-bold tabular-nums">{fmt(lg.qStatikk, 2)} N/mm</span> : <span className="text-steel">—</span>}
                </p>
                <p className="text-[0.75rem] text-steel tabular-nums">
                  {lg.qFlate !== null && lg.lastbredde !== null && lg.qStatikk !== null
                    ? <><MedSymboler tekst={s.kilde === "kombinasjon" ? STATIKK_KOMBINASJON[s.kombinasjon].navn : "Areallast"} /> {fmt(lg.qFlate, 2)} kN/m² × {fmt(lg.lastbredde, 0)} mm / 1000</>
                    : s.kilde === "manuell" ? "Oppgitt linjelast" : "Fra steg 3"}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <Badge tone={lastTone(lg.statikkLast.type)}>{lg.statikkLast.type}</Badge>
                <Button size="sm" variant="ghost" icon={apen ? "expand_less" : "tune"} onClick={() => setApenValg(!apen)} aria-expanded={apen}>
                  {apen ? "Lukk" : "Endre"}
                </Button>
              </div>
            </div>

            {apen && (
              <div className="flex flex-col gap-3 border-t border-line px-3 py-3">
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
                {lg.qStatikk === null && lg.qUtfall.meldinger.length > 0 && <Punktliste punkter={lg.qUtfall.meldinger} />}
              </div>
            )}
            {s.kilde === "kombinasjon" && lg.kombValgt && (
              // Hvilke laster fra steg 1–3 som inngår, og med hvilke faktorer
              <div className="border-t border-line px-3 py-2 text-[0.75rem] text-steel-700 tabular-nums">
                <p><span className="font-semibold text-navy">{lg.kombValgt.navn}:</span> <MedSymboler tekst={formel(lg.kombValgt)} /></p>
                <p>= {tallformel(lg.kombValgt)} = <span className="font-semibold text-navy">{fmt(lg.kombValgt.sum, 2)} kN/m²</span></p>
                <p className="text-steel">Inngår: {lg.kombValgt.ledd.map((l) => `${l.navn.toLowerCase()} ${fmt(l.karakteristisk, 2)} kN/m²`).join(", ")}. Lasten virker nedover.</p>
              </div>
            )}
            {s.kilde === "kombinasjon" && lg.komb.status === "forelopig" && (
              <p className="flex items-center gap-1.5 border-t border-line px-3 py-2 text-[0.75rem] text-warn"><Icon name="info" size={13} />Lastene fra steg 3 er foreløpige (vind er ikke vurdert).</p>
            )}
          </div>
        )}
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

/* ─── 3 Figur og resultat ──────────────────────────────────── */

function Etikett({ children }: { children: ReactNode }) {
  return <p className="mt-1 text-[0.6875rem] font-semibold uppercase tracking-[0.06em] text-steel">{children}</p>;
}

/** Lastbilde, skjærkraft- og momentdiagram under hverandre, med samme bredde (som 421.051). */
export function StatikkFigur({ lg, tekstSkala = 1 }: { lg: Lastgrunnlag; tekstSkala?: number }) {
  const r = lg.statikkRes.status === "beregnet" ? lg.statikkRes.verdi! : null;
  return (
    <div className="flex flex-col">
      <BjelkeSkisse inn={skisseInndata(lg)} opplagere={r?.opplagere ?? null} tekstSkala={tekstSkala} visVerdier={false} />
      {r ? (
        <>
          <Etikett>Skjærkraft V</Etikett>
          <SnittDiagram punkter={r.punkter} l={r.l} type="V" maks={r.Vmaks} tekstSkala={tekstSkala} visVerdier={false} stotter={r.geometri.opplagere.map((o) => o.x)} />
          <Etikett>Moment M (positivt nedover)</Etikett>
          <SnittDiagram punkter={r.punkter} l={r.l} type="M" maks={r.Mmaks} tekstSkala={tekstSkala} visVerdier={false} merker={momentMerker(r)} stotter={r.geometri.opplagere.map((o) => o.x)} />
        </>
      ) : (
        lg.statikkDel.length === 0 && <div className="px-1 pt-1"><Punktliste punkter={lg.statikkRes.meldinger} /></div>
      )}
    </div>
  );
}

/** Merker i momentdiagrammet: felt- og støttemoment når begge finnes, ellers bare maks. */
export function momentMerker(r: Statikkresultat) {
  return r.Mfelt && r.Mstotte
    ? [{ ...r.Mfelt, navn: "M felt" }, { ...r.Mstotte, navn: "M støtte" }]
    : undefined;
}

type Rad = { navn: ReactNode; verdi: string; ved?: string; uthev?: boolean };

/**
 * Resultattabell: hvert tall én gang, som tallverdier slik 421.051 oppgir dem.
 * Utkraget: Mmaks er momentet ved innspenningen (strekk i overkant); fortegnet vises bare i diagrammet.
 */
export function StatikkTabell({ r }: { r: Statikkresultat }) {
  const utkraget = r.tilfelle.modell === "utkraget";
  const forklar = (t: string) => <span className="font-normal text-steel"> ({t})</span>;
  const styrende = (m: { verdi: number } | null) => !!m && Math.abs(m.verdi - r.Mmaks.verdi) < 1e-9 * Math.max(1, Math.abs(r.Mmaks.verdi));
  const momentRader: Rad[] = [];
  if (r.Mfelt && r.Mstotte) {
    // Moment med begge fortegn (utkragning, kontinuerlig bjelke): vis felt- og støttemoment hver for seg
    momentRader.push(
      { navn: <>Feltmoment <Symbol s="M_felt" />{forklar("strekk i underkant")}</>, verdi: momentTekst(r.Mfelt.verdi), ved: medEnhet(r.Mfelt.x, "mm"), uthev: styrende(r.Mfelt) },
      { navn: <>Støttemoment <Symbol s="M_støtte" />{forklar("strekk i overkant")}</>, verdi: momentTekst(Math.abs(r.Mstotte.verdi)), ved: medEnhet(r.Mstotte.x, "mm"), uthev: styrende(r.Mstotte) },
    );
  } else if (r.Mstotte) {
    momentRader.push({ navn: <>Maks moment <Symbol s="M_maks" />{forklar(utkraget ? "ved innspenningen, strekk i overkant" : "over opplager, strekk i overkant")}</>, verdi: momentTekst(Math.abs(r.Mstotte.verdi)), ved: utkraget ? undefined : medEnhet(r.Mstotte.x, "mm"), uthev: true });
  } else {
    momentRader.push({ navn: <>Maks moment <Symbol s="M_maks" /></>, verdi: momentTekst(r.Mfelt?.verdi ?? 0), ved: r.Mfelt ? medEnhet(r.Mfelt.x, "mm") : undefined, uthev: true });
  }
  const rader: Rad[] = [
    ...r.opplagere.map((o) => ({ navn: <>Opplagerreaksjon {o.navn}{o.R < 0 && forklar("virker nedover")}</>, verdi: medEnhet(o.R, "N") })),
    { navn: <>Maks skjærkraft <Symbol s="V_maks" /></>, verdi: medEnhet(Math.abs(r.Vmaks.verdi), "N"), ved: medEnhet(r.Vmaks.x, "mm") },
    ...momentRader,
  ];
  return <Rader rader={rader} />;
}

/** Svar som ikke trenger spennvidden (f.eks. R = F/2), mens ℓ mangler. */
function DelTabell({ lg }: { lg: Lastgrunnlag }) {
  const rader: Rad[] = lg.statikkDel.map((f) => ({
    navn: <><MedSymboler tekst={f.navn.replace("Mmaks", "M_maks")} /> = {f.formel}</>,
    verdi: f.enhet === "Nmm" ? momentTekst(f.verdi) : medEnhet(f.verdi, f.enhet),
    uthev: true,
  }));
  return (
    <>
      <Rader rader={rader} />
      <p className="pt-1 text-[0.8125rem] text-steel">Fyll inn spennvidden ℓ for {lg.stTilfelle.id === "26" ? "diagrammene" : "moment og diagrammer"}.</p>
    </>
  );
}

function Rader({ rader }: { rader: Rad[] }) {
  return (
    <dl className="divide-y divide-line">
      {rader.map((rad, i) => (
        <div key={i} className={`flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5 py-2 ${rad.uthev ? "font-semibold" : ""}`}>
          <dt className="text-[0.8125rem] text-navy">{rad.navn}{rad.ved && <span className="font-normal text-steel"> · x = {rad.ved}</span>}</dt>
          <dd className="text-[0.9375rem] tabular-nums text-navy text-right">{rad.verdi}</dd>
        </div>
      ))}
    </dl>
  );
}

/** Figur + tabell i ett kort (høyre kolonne på PC). */
export function StatikkResultatKort({ lg }: { lg: Lastgrunnlag }) {
  const r = lg.statikkRes.status === "beregnet" ? lg.statikkRes.verdi! : null;
  return (
    <section aria-label="Figur og resultat" className="relative bg-paper border border-line rounded-lg overflow-hidden">
      <span className="absolute inset-x-0 top-0 h-[3px] bg-orange" aria-hidden />
      <header className="flex flex-wrap items-center gap-2 px-4 pt-4">
        <h2 className="text-[0.9375rem] font-bold"><Nummer n={3}>Figur og resultat</Nummer></h2>
        {r && <Badge tone={lastTone(lg.statikkLast.type)}>{lg.statikkLast.type}</Badge>}
      </header>
      <div className="px-3 pt-2 pb-1"><StatikkFigur lg={lg} tekstSkala={1.45} /></div>
      {r && <div className="px-4 pb-3"><StatikkTabell r={r} /></div>}
      {!r && lg.statikkDel.length > 0 && <div className="px-4 pb-3"><DelTabell lg={lg} /></div>}
    </section>
  );
}

/** Mobil: figuren (mellom modell og mål) og tabellen (etter mål) hver for seg. */
export function StatikkFigurKort({ lg }: { lg: Lastgrunnlag }) {
  return (
    <section aria-label="Figur" className="bg-paper border border-line rounded-lg px-3 py-3">
      <p className="mb-1 text-[0.8125rem] font-bold text-navy">Figur</p>
      <StatikkFigur lg={lg} tekstSkala={1.75} />
    </section>
  );
}

export function StatikkTabellKort({ lg }: { lg: Lastgrunnlag }) {
  const beregnet = lg.statikkRes.status === "beregnet";
  if (!beregnet && lg.statikkDel.length === 0) return null;
  return (
    <section id="statikk-resultat" aria-label="Resultat" className="relative bg-paper border border-line rounded-lg overflow-hidden scroll-mt-24">
      <span className="absolute inset-x-0 top-0 h-[3px] bg-orange" aria-hidden />
      <header className="flex items-center gap-2 px-4 pt-4">
        <h2 className="text-[0.9375rem] font-bold">Resultat</h2>
        <Badge tone={lastTone(lg.statikkLast.type)}>{lg.statikkLast.type}</Badge>
      </header>
      <div className="px-4 pb-3">{beregnet ? <StatikkTabell r={lg.statikkRes.verdi!} /> : <DelTabell lg={lg} />}</div>
    </section>
  );
}

/* ─── Vis beregning ────────────────────────────────────────── */

export function StatikkBeregning({ lg }: { lg: Lastgrunnlag }) {
  if (lg.statikkRes.status !== "beregnet") return null;
  const r = lg.statikkRes.verdi!;
  return (
    <Detaljer tittel="Vis beregning">
      <div className="flex flex-col gap-4 text-[0.8125rem]">
        <ul className="flex flex-col gap-0.5 tabular-nums text-steel-700">
          <li><span className="font-semibold text-navy">Modell:</span> {MODELLER.find((m) => m.id === r.tilfelle.modell)?.navn}, {r.tilfelle.navn.toLowerCase()} (421.051 {r.tilfelle.figur})</li>
          <li><span className="font-semibold text-navy">Last:</span> <MedSymboler tekst={lg.statikkLast.tekst} /></li>
          {r.tilfelle.felt.includes("q") && lg.qFlate !== null && lg.lastbredde !== null && lg.qStatikk !== null && (
            <li>q = {fmt(lg.qFlate, 2)} kN/m² × {fmt(lg.lastbredde, 0)} mm / 1000 = {fmt(lg.qStatikk, 2)} N/mm (1 kN/m² = 0,001 N/mm²)</li>
          )}
          <li>Likevekt: sum last {medEnhet(r.sumLast, "N")} = sum reaksjoner {medEnhet(r.opplagere.reduce((s, o) => s + o.R, 0), "N")}</li>
        </ul>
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
                  <td className="py-1.5 tabular-nums text-right whitespace-nowrap font-semibold text-navy">{f.enhet === "Nmm" ? momentTekst(f.verdi) : medEnhet(f.verdi, f.enhet)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {r.merknader.length > 0 && <Punktliste punkter={r.merknader} />}
        <div>
          <p className="text-[0.75rem] font-semibold text-navy mb-1">Forutsetninger</p>
          <Punktliste punkter={[
            ...statikkForutsetninger(lg.statikk.konstruksjon === "sperre", r.tilfelle.modell),
            "x måles fra venstre ende (utkraget: fri ende). V positiv opp; positivt M gir strekk i underkant og er tegnet nedover. Negativ reaksjon virker nedover.",
          ]} />
        </div>
        <p className="text-[0.75rem] text-steel">Kilde: {r.kilde}. Ikke kapasitetskontroll.</p>
      </div>
    </Detaljer>
  );
}
