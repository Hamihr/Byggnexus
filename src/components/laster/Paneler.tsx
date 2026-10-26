"use client";

/**
 * Inndatapaneler for lastkalkulatoren. Panelene viser og endrer den felles tilstanden
 * fra useLastgrunnlag — de regner ikke selv, så samme panel kan brukes i trinnvis
 * modus og i hurtigberegning.
 */
import type { ReactNode } from "react";
import {
  Panel, Field, FieldGrid, Input, Select, Segmented, Button, ResultRow, Textarea, TABLE_CONTROL,
} from "@/components/ui";
import TakSkisse from "@/components/snolast/TakSkisse";
import { Faktor, MedSymboler, StatusMerke, Symbol, Tallfelt, tallfeil } from "@/components/snolast/Lastfelt";
import { KOMMUNER, TAKFORMER, flatelastForLag, fmt, type Takform, type EgenlastMetode, type Utfall } from "@/lib/beregninger/snolast";
import { TAKKONSTRUKSJONER, BYGGEVARER, MATERIALER, type Lastflate } from "@/lib/beregninger/egenlastTabell";
import { PALITELIGHETSKLASSER, type Palitelighetsklasse, type Vindvurdering } from "@/lib/beregninger/lastkombinasjoner";
import { tilLag, type Lastgrunnlag, type VindFlate } from "./useLastgrunnlag";

const tallTekst = (v: number) => v.toLocaleString("nb-NO", { maximumFractionDigits: 3 });
const intervall = (min: number, maks: number) => (min === maks ? tallTekst(min) : `${tallTekst(min)}–${tallTekst(maks)}`);

const LAG_RUTER = "sm:grid-cols-[minmax(0,1fr)_10rem_6.5rem_6.5rem_6.5rem_2.25rem]";
const GRUPPER = [...new Set(TAKKONSTRUKSJONER.map((k) => k.gruppe))];
export const FLATE_TEKST: Record<Lastflate, string> = {
  "skrå": "skrå takflate",
  "horisontal": "horisontal takflate",
  "uavklart": "ikke entydig angitt",
};

/** Panel-id-er, slik at oversikten i steg 2 kan lenke tilbake til riktig felt. */
export const PANEL_ID = {
  byggested: "panel-byggested",
  mark: "panel-mark",
  tak: "panel-tak",
  egenlast: "panel-egenlast",
  vind: "panel-vind",
  pk: "panel-pk",
} as const;

/** Celle i en lastrad. Etiketten vises bare på mobil (på PC står den i kolonnetittelen). */
function Celle({ etikett, bred, children }: { etikett: string; bred?: boolean; children: ReactNode }) {
  return (
    <div role="cell" className={`min-w-0 ${bred ? "col-span-2 sm:col-span-1" : ""}`}>
      <span className="sm:hidden block mb-1 text-[0.75rem] font-medium text-steel-700"><MedSymboler tekst={etikett} /></span>
      {children}
    </div>
  );
}

/** Seksjonstittel med bokstav, slik at resultat og skjema kan henvise til hverandre. */
export function Bokstav({ bokstav, children }: { bokstav: string; children: ReactNode }) {
  return (
    <span className="flex items-center gap-2.5">
      <span className="num grid place-items-center w-6 h-6 rounded-sm bg-navy text-white text-[0.75rem] font-semibold shrink-0">{bokstav}</span>
      {children}
    </span>
  );
}

export function Meldinger({ utfall }: { utfall: Utfall<unknown> }) {
  if (utfall.meldinger.length === 0) return null;
  return <Punktliste punkter={utfall.meldinger} />;
}

export function Punktliste({ punkter, className = "" }: { punkter: string[]; className?: string }) {
  if (punkter.length === 0) return null;
  return (
    <ul className={`list-disc pl-4 text-[0.8125rem] text-steel-700 space-y-0.5 ${className}`}>
      {punkter.map((m) => <li key={m}><MedSymboler tekst={m} /></li>)}
    </ul>
  );
}

/* ─── A: Byggested ─────────────────────────────────────────── */

export function ByggestedPanel({ lg }: { lg: Lastgrunnlag }) {
  return (
    <Panel id={PANEL_ID.byggested} className="scroll-mt-24" title={<Bokstav bokstav="A">Byggested</Bokstav>} description="Kommune og høyde over havet gir snølasten på mark.">
      <div className="flex flex-col gap-4">
        <Segmented<"tabell" | "manuell"> label="Grunnlag for snølast på mark" value={lg.kildeMark} onChange={lg.setKildeMark} size="sm"
          options={[{ value: "tabell", label: "Kommune fra tabell 3" }, { value: "manuell", label: "Egne verdier" }]} />
        <FieldGrid>
          <Field label="Prosjektnavn" optional><Input value={lg.prosjekt} onChange={(e) => lg.setProsjekt(e.target.value)} autoComplete="off" /></Field>
          {lg.kildeMark === "tabell" ? (
            <Field label="Kommune" hint="Kommunenavn slik de var før 2020. For nye kommuner: velg den tidligere kommunen byggestedet ligger i.">
              <Input list="last-kommuner" value={lg.kommuneTekst} autoComplete="off" placeholder="Begynn å skrive …"
                onChange={(e) => { lg.setKommuneTekst(e.target.value); lg.setVariant(""); }} />
            </Field>
          ) : <div className="hidden sm:block" />}
          {lg.kildeMark === "tabell" && lg.varianter.length > 0 && (
            <Field label="Område i kommunen" hint="Tabell 3 har egne verdier for deler av kommunen.">
              <Select value={lg.variant} onChange={(e) => lg.setVariant(e.target.value)}>
                <option value="">Kommunen for øvrig</option>
                {lg.varianter.map((r) => <option key={r.variant} value={r.variant!}>{r.variant}</option>)}
              </Select>
            </Field>
          )}
          <Field label={<>Byggestedets høyde over havet <span className="text-steel font-normal">(<Symbol s="H" />)</span></>} error={tallfeil(lg.hoh)}>
            <Input inputMode="decimal" value={lg.hoh} onChange={(e) => lg.setHoh(e.target.value)} unit="m" placeholder="—" autoComplete="off" />
          </Field>
        </FieldGrid>
        <datalist id="last-kommuner">
          {KOMMUNER.map((k) => <option key={k.id} value={k.etikett}>{k.fylke}</option>)}
        </datalist>
      </div>
    </Panel>
  );
}

/* ─── B: Snølast på mark ───────────────────────────────────── */

export function MarkPanel({ lg }: { lg: Lastgrunnlag }) {
  const { grunnlag, mark, erOslo, kommune, valgtRad, manuell, setManuell } = lg;
  return (
    <Panel id={PANEL_ID.mark} className="scroll-mt-24" title={<Bokstav bokstav="B">Snølast på mark</Bokstav>} description="Grunnlag fra tabell 3 og beregnet karakteristisk snølast på mark."
      actions={<StatusMerke status={mark.status} />}>
      <div className="flex flex-col gap-4">
        {lg.kildeMark === "tabell" ? (
          grunnlag ? (
            <>
              <p className="text-[0.8125rem] text-steel-700">
                {kommune!.kommune}, {kommune!.fylke}{valgtRad?.variant ? ` — ${valgtRad.variant}` : ""}
              </p>
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                <Faktor symbol="s_k,0" navn="Grunnverdi" verdi={grunnlag.sk0} enhet="kN/m²" />
                <Faktor symbol="H_u" navn="Sentralt område" verdi={grunnlag.Hu} enhet="m" />
                <Faktor symbol="H_g" navn="Høydegrense" verdi={grunnlag.Hg} enhet="m" />
                <Faktor symbol="Δs_k" navn="Tillegg per 100 m" verdi={grunnlag.dsk} enhet="kN/m²" />
                <Faktor symbol="s_k,maks" navn="Øvre grense" verdi={grunnlag.skmaks} enhet="kN/m²" />
              </div>
              {erOslo && <p className="text-[0.75rem] text-steel">Oslo har egne verdier per høydeintervall. Intervallet velges ut fra høyden over havet.</p>}
            </>
          ) : (
            <p className="text-[0.8125rem] text-steel">
              {erOslo ? "Oslo har egne verdier per høydeintervall. Skriv inn høyde over havet i A." : "Velg kommune i A for å se verdiene fra tabell 3."}
            </p>
          )
        ) : (
          <FieldGrid cols={4}>
            <Tallfelt navn="Grunnverdi" symbol="s_k,0" enhet="kN/m²" verdi={manuell.sk0} onChange={(v) => setManuell((m) => ({ ...m, sk0: v }))} />
            <Tallfelt navn="Høydegrense" symbol="H_g" enhet="m" verdi={manuell.Hg} onChange={(v) => setManuell((m) => ({ ...m, Hg: v }))} hint="Tom = ingen høydetillegg." />
            <Tallfelt navn="Tillegg per 100 m" symbol="Δs_k" enhet="kN/m²" verdi={manuell.dsk} onChange={(v) => setManuell((m) => ({ ...m, dsk: v }))} />
            <Tallfelt navn="Øvre grense" symbol="s_k,maks" enhet="kN/m²" verdi={manuell.skmaks} onChange={(v) => setManuell((m) => ({ ...m, skmaks: v }))} hint="Tom = ingen øvre grense." />
          </FieldGrid>
        )}

        {mark.status === "beregnet" ? (
          <dl className="rounded-md border border-line px-3">
            {grunnlag?.Hg != null && grunnlag.dsk != null && !erOslo && (
              <>
                <ResultRow label={<><Symbol s="n" /> = ⌈(<Symbol s="H" /> − <Symbol s="H_g" />)/100⌉</>} value={String(mark.verdi!.n)} />
                <ResultRow label={<><Symbol s="s_k,0" /> + <Symbol s="n" /> · <Symbol s="Δs_k" /></>} value={fmt(mark.verdi!.ubegrenset)} unit="kN/m²" />
              </>
            )}
            {mark.verdi!.begrenset && <ResultRow label={<>Begrenset til <Symbol s="s_k,maks" /></>} value={fmt(grunnlag!.skmaks!)} unit="kN/m²" />}
            <ResultRow label={<>Karakteristisk snølast på mark <Symbol s="s_k" /></>} value={fmt(mark.verdi!.sk)} unit="kN/m²" strong />
          </dl>
        ) : null}
        <Meldinger utfall={mark} />
      </div>
    </Panel>
  );
}

/* ─── C: Snølast på tak ────────────────────────────────────── */

export function TakPanel({ lg }: { lg: Lastgrunnlag }) {
  const { form, alfa, mu, s, skjev, tak } = lg;
  return (
    <Panel id={PANEL_ID.tak} className="scroll-mt-24" title={<Bokstav bokstav="C">Snølast på tak</Bokstav>} description="Takform og takvinkel gir formfaktoren. Snølasten gjelder takets horisontalprojeksjon."
      actions={<StatusMerke status={tak.status} />}>
      <div className="flex flex-col gap-4">
        <Segmented<Takform> label="Takform" value={form} onChange={lg.setForm} options={TAKFORMER.map((t) => ({ value: t.id, label: t.navn }))} />
        <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)] items-start">
          <div className="flex flex-col gap-4">
            {form !== "flatt" && (
              <>
                <Tallfelt navn="Takvinkel" symbol="α" enhet="°" verdi={lg.alfaTekst} onChange={lg.setAlfaTekst} />
                <label className="flex items-start gap-2 text-[0.8125rem] text-navy cursor-pointer">
                  <input type="checkbox" className="mt-0.5 accent-[var(--color-navy)]" checked={lg.snofangere} onChange={(e) => lg.setSnofangere(e.target.checked)} />
                  <span>Taket har snøfangere <span className="text-steel">(da gjelder μ₁ = 0,8 for alle takvinkler)</span></span>
                </label>
              </>
            )}
            <div className="grid grid-cols-2 gap-4">
              <Tallfelt navn="Eksponering" symbol="C_e" verdi={lg.ce} onChange={lg.setCe}
                tip="Oftest 1,0 (NS-EN 1991-1-3 pkt. 5.2(7), gjengitt i Konstruksjonsboka s. 27). Annen verdi må kunne dokumenteres." />
              <Tallfelt navn="Termisk" symbol="C_t" verdi={lg.ct} onChange={lg.setCt}
                tip="Oftest 1,0 (NS-EN 1991-1-3 pkt. 5.2(8)). Redusert verdi er i praksis bare aktuelt for glasstak, se Byggdetaljer 471.051." />
            </div>
          </div>
          <div className="rounded-md border border-line bg-mist/60 p-3">
            <TakSkisse form={form} alfa={form === "flatt" ? null : alfa} s={s} />
          </div>
        </div>

        <dl className="rounded-md border border-line px-3">
          <ResultRow label={<>Formfaktor <Symbol s={form === "flatt" ? "μ" : "μ_1"} /></>} value={mu.verdi ? fmt(mu.verdi.mu) : "—"} />
          {s !== null && (
            <>
              <ResultRow label={<><Symbol s="s" /> = <Symbol s="μ" /> · <Symbol s="C_e" /> · <Symbol s="C_t" /> · <Symbol s="s_k" /></>} value={fmt(s)} unit="kN/m²" strong />
              {skjev && <ResultRow label={<>Skjev last, redusert side: 0,5 · <Symbol s="μ_1" /> · <Symbol s="C_e" /> · <Symbol s="C_t" /> · <Symbol s="s_k" /></>} value={fmt(skjev.redusertSide)} unit="kN/m²" />}
            </>
          )}
        </dl>
        {mu.verdi && <p className="text-[0.75rem] text-steel">{mu.verdi.regel}</p>}
        <Meldinger utfall={tak} />
        {form === "saltak" && s !== null && (
          <p className="text-[0.75rem] text-steel">Saltak skal også kontrolleres for skjev last fra måking og vind: 0,5 · μ₁ på den ene siden og full formfaktor på den andre (471.041 pkt. 23).</p>
        )}
      </div>
    </Panel>
  );
}

/* ─── D: Egenlast på tak ───────────────────────────────────── */

export function EgenlastPanel({ lg, visVinkel = false }: { lg: Lastgrunnlag; visVinkel?: boolean }) {
  const { egenMetode, konstruksjon, aktuelleTillegg, tillegg, lag, egen, egenH, gH } = lg;
  return (
    <Panel id={PANEL_ID.egenlast} className="scroll-mt-24" title={<Bokstav bokstav="D">Egenlast på tak</Bokstav>} description="Karakteristisk egenlast fra 471.031, regnet om til horisontalprojeksjon."
      actions={<StatusMerke status={egenH.status} />}>
      <div className="flex flex-col gap-4">
        <Segmented<"konstruksjon" | "lag"> label="Metode for egenlast" value={egenMetode} onChange={lg.setEgenMetode} size="sm"
          options={[{ value: "konstruksjon", label: "Takkonstruksjon (tabell 42–46)" }, { value: "lag", label: "Lag for lag" }]} />

        {egenMetode === "konstruksjon" ? (
          <div className="flex flex-col gap-3">
            <Field label="Takkonstruksjon">
              <Select value={lg.konstruksjonId} onChange={(e) => lg.velgKonstruksjon(e.target.value)}>
                <option value="">Velg …</option>
                {GRUPPER.map((g) => (
                  <optgroup key={g} label={`${g} (tabell ${TAKKONSTRUKSJONER.find((k) => k.gruppe === g)!.tabell})`}>
                    {TAKKONSTRUKSJONER.filter((k) => k.gruppe === g).map((k) => (
                      <option key={k.id} value={k.id}>{fmt(k.g, 1)} kN/m² — {k.beskrivelse}</option>
                    ))}
                  </optgroup>
                ))}
              </Select>
            </Field>
            {konstruksjon && (
              <p className="text-[0.8125rem] text-steel-700">
                {konstruksjon.beskrivelse}. <strong className="text-navy num">{fmt(konstruksjon.g, 2)} kN/m²</strong>, gjelder {FLATE_TEKST[konstruksjon.flate]} (tabell {konstruksjon.tabell}).
              </p>
            )}
            {aktuelleTillegg.length > 0 && (
              <fieldset className="flex flex-col gap-1.5">
                <legend className="text-[0.8125rem] font-medium text-navy mb-1">Tillegg og reduksjoner</legend>
                {aktuelleTillegg.map((t) => (
                  <label key={t.id} className="flex items-start gap-2 text-[0.8125rem] text-navy cursor-pointer">
                    <input type="checkbox" className="mt-0.5 accent-[var(--color-navy)]" checked={tillegg.includes(t.id)} onChange={() => lg.veksleTillegg(t.id, t.gruppe)} />
                    <span>{t.beskrivelse} <span className="num text-steel">({t.g > 0 ? "+" : "−"}{fmt(Math.abs(t.g), 2)} kN/m², tabell {t.tabell})</span></span>
                  </label>
                ))}
              </fieldset>
            )}
          </div>
        ) : (
          <div className="flex flex-col gap-3">
            <div role="table" aria-label="Egenlast per lag" className="flex flex-col gap-3 sm:gap-0">
              <div role="row" className={`hidden sm:grid ${LAG_RUTER} gap-2 pb-2 border-b border-line text-[0.75rem] font-medium text-steel-700`}>
                <span role="columnheader">Lag / komponent fra 471.031</span>
                <span role="columnheader">Metode</span>
                <span role="columnheader">Tykkelse, mm</span>
                <span role="columnheader"><Symbol s="γ" />, kN/m³</span>
                <span role="columnheader" className="text-right"><Symbol s="g" />, kN/m²</span>
                <span role="columnheader"><span className="sr-only">Fjern</span></span>
              </div>
              {lag.map((l, i) => {
                const r = flatelastForLag(tilLag(l));
                const tetthet = l.metode === "tetthet";
                const liste = tetthet ? MATERIALER : BYGGEVARER;
                const kilde = liste.find((x) => x.id === l.kilde);
                const velgKilde = (id: string) => {
                  const valgt = liste.find((x) => x.id === id);
                  lg.oppdaterLag(l.id, valgt
                    ? { kilde: id, beskrivelse: valgt.navn, ...(tetthet ? { tyngdetetthet: tallTekst(valgt.maks) } : { flatelast: tallTekst(valgt.maks) }) }
                    : { kilde: "" });
                };
                return (
                  <div key={l.id} role="row" className={`grid grid-cols-2 ${LAG_RUTER} gap-2 items-start rounded-md border border-line p-3 sm:rounded-none sm:border-0 sm:border-b sm:px-0 sm:py-2`}>
                    <Celle etikett="Lag / komponent fra 471.031" bred>
                      <select className={TABLE_CONTROL} aria-label={`Velg fra 471.031, lag ${i + 1}`} value={l.kilde} onChange={(e) => velgKilde(e.target.value)}>
                        <option value="">Egen verdi …</option>
                        {[...new Set(liste.map((x) => x.tabell))].map((tab) => (
                          <optgroup key={tab} label={`Tabell ${tab}`}>
                            {liste.filter((x) => x.tabell === tab).map((x) => <option key={x.id} value={x.id}>{x.navn} ({intervall(x.min, x.maks)})</option>)}
                          </optgroup>
                        ))}
                      </select>
                      <input className={`${TABLE_CONTROL} mt-1.5`} aria-label={`Beskrivelse, lag ${i + 1}`} value={l.beskrivelse} placeholder="Beskrivelse"
                        onChange={(e) => lg.oppdaterLag(l.id, { beskrivelse: e.target.value })} />
                      {kilde && kilde.min !== kilde.maks && (
                        <p className="mt-1 text-[0.6875rem] text-steel">Tabellen gir {intervall(kilde.min, kilde.maks)} {tetthet ? "kN/m³" : "kN/m²"}. Øvre verdi er satt inn — juster ved behov.</p>
                      )}
                    </Celle>
                    <Celle etikett="Metode" bred>
                      <select className={TABLE_CONTROL} aria-label={`Metode, lag ${i + 1}`} value={l.metode}
                        onChange={(e) => lg.oppdaterLag(l.id, { metode: e.target.value as EgenlastMetode, kilde: "" })}>
                        <option value="direkte">Egenlast kN/m²</option>
                        <option value="tetthet">Tykkelse × γ</option>
                      </select>
                    </Celle>
                    {tetthet ? (
                      <>
                        <Celle etikett="Tykkelse, mm">
                          <input className={`${TABLE_CONTROL} num`} inputMode="decimal" aria-label={`Tykkelse, lag ${i + 1}`}
                            value={l.tykkelse} aria-invalid={!!tallfeil(l.tykkelse)} onChange={(e) => lg.oppdaterLag(l.id, { tykkelse: e.target.value })} />
                        </Celle>
                        <Celle etikett="γ, kN/m³">
                          <input className={`${TABLE_CONTROL} num`} inputMode="decimal" aria-label={`Tyngdetetthet, lag ${i + 1}`}
                            value={l.tyngdetetthet} aria-invalid={!!tallfeil(l.tyngdetetthet)} onChange={(e) => lg.oppdaterLag(l.id, { tyngdetetthet: e.target.value })} />
                        </Celle>
                        <Celle etikett="g, kN/m²">
                          <p className="num h-8 flex items-center sm:justify-end font-semibold text-navy">{r.status === "beregnet" ? fmt(r.verdi as number, 3) : "—"}</p>
                        </Celle>
                      </>
                    ) : (
                      <>
                        <span role="cell" className="hidden sm:block" />
                        <span role="cell" className="hidden sm:block" />
                        <Celle etikett="g, kN/m²">
                          <input className={`${TABLE_CONTROL} num`} inputMode="decimal" aria-label={`Egenlast, lag ${i + 1}`}
                            value={l.flatelast} aria-invalid={!!tallfeil(l.flatelast)} onChange={(e) => lg.oppdaterLag(l.id, { flatelast: e.target.value })} />
                        </Celle>
                      </>
                    )}
                    <span role="cell" className="flex items-end justify-end self-end sm:self-start">
                      <Button variant="ghost" size="sm" icon="delete" aria-label={`Fjern lag ${i + 1}`} disabled={lag.length === 1}
                        onClick={() => lg.fjernLag(l.id)} />
                    </span>
                  </div>
                );
              })}
            </div>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <Button size="sm" icon="add" onClick={lg.leggTilLag}>Legg til lag</Button>
              <Segmented<"skrå" | "horisontal"> label="Verdiene gjelder for" value={lg.lagFlate} onChange={lg.setLagFlate} size="sm"
                options={[{ value: "skrå", label: "Skrå takflate" }, { value: "horisontal", label: "Horisontal flate" }]} />
            </div>
          </div>
        )}

        {visVinkel && egen.verdi?.flate === "skrå" && lg.form !== "flatt" && (
          <div className="max-w-[14rem]">
            <Tallfelt navn="Takvinkel" symbol="α" enhet="°" verdi={lg.alfaTekst} onChange={lg.setAlfaTekst}
              hint="Brukes til omregning til horisontalprojeksjon. Samme verdi som i snølastdelen." />
          </div>
        )}

        <dl className="rounded-md border border-line px-3">
          <ResultRow label={<>Egenlast <Symbol s="g" />, {egen.verdi ? FLATE_TEKST[egen.verdi.flate] : "oppgitt flate"}</>} value={egen.verdi ? fmt(egen.verdi.g) : "—"} unit={egen.verdi ? "kN/m²" : undefined} />
          {egen.verdi?.flate === "skrå" && (
            <ResultRow label={<><Symbol s="g_h" /> = <Symbol s="g" /> / cos <Symbol s="α" /></>} value={gH !== null ? fmt(gH) : "—"} unit={gH !== null ? "kN/m²" : undefined} />
          )}
          <ResultRow label={<>Egenlast på horisontalprojeksjon <Symbol s="g_h" /></>} value={gH !== null ? fmt(gH) : "—"} unit={gH !== null ? "kN/m²" : undefined} strong />
        </dl>
        {egenH.status !== "beregnet" && <Meldinger utfall={egenH} />}
        <p className="text-[0.75rem] text-steel">Verdiene gjelder ved vanlig fuktinnhold (RF inntil 80 %). For et bestemt fabrikat bør produsentens verdier brukes (471.031 pkt. 12).</p>
      </div>
    </Panel>
  );
}

/* ─── Vindlast ─────────────────────────────────────────────── */

export function VindPanel({ lg, bokstav = "E" }: { lg: Lastgrunnlag; bokstav?: string }) {
  const { vind, vindTrykk, vindSug, wTrykk, wSug, alfa, form } = lg;
  const omregnet = vind.flate === "normal";
  const feltfeil = (u: Utfall<number>, tekst: string) => (tekst.trim() !== "" && u.status !== "beregnet" ? u.meldinger.join(" ") || undefined : undefined);
  return (
    <Panel id={PANEL_ID.vind} className="scroll-mt-24" title={<Bokstav bokstav={bokstav}>Vindlast på tak</Bokstav>}
      description="Vindlast regnes ikke ut i kalkulatoren. Oppgi karakteristisk vindlast fra NS-EN 1991-1-4, eller begrunn at den ikke er aktuell.">
      <div className="flex flex-col gap-4">
        <Segmented<Vindvurdering> label="Vurdering av vindlast" value={vind.vurdering} onChange={(v) => lg.oppdaterVind({ vurdering: v })} size="sm"
          options={[
            { value: "ikke-vurdert", label: "Ikke vurdert" },
            { value: "oppgitt", label: "Oppgi vindlast" },
            { value: "ikke-aktuell", label: "Ikke aktuell" },
          ]} />

        {vind.vurdering === "ikke-vurdert" && (
          <p className="text-[0.8125rem] text-steel-700">
            Vindlasten settes <strong className="text-navy">ikke</strong> til null. Så lenge vind ikke er vurdert, blir lastkombinasjonene merket som foreløpige.
          </p>
        )}

        {vind.vurdering === "oppgitt" && (
          <>
            <Segmented<VindFlate> label="Verdiene gjelder" value={vind.flate} onChange={(v) => lg.oppdaterVind({ flate: v })} size="sm"
              options={[{ value: "normal", label: "Normalt på takflaten" }, { value: "horisontal", label: "Horisontalprojeksjon" }]} />
            <FieldGrid>
              <Tallfelt navn="Vindtrykk, nedadrettet" symbol="w_trykk" enhet="kN/m²" verdi={vind.trykk} onChange={(v) => lg.oppdaterVind({ trykk: v })}
                feil={feltfeil(vindTrykk, vind.trykk)} hint="Positiv størrelse. Tomt felt = ikke oppgitt (ikke null)." />
              <Tallfelt navn="Vindsug, oppadrettet" symbol="w_sug" enhet="kN/m²" verdi={vind.sug} onChange={(v) => lg.oppdaterVind({ sug: v })}
                feil={feltfeil(vindSug, vind.sug)} hint="Positiv størrelse. Brukes til kontroll av oppløft." />
            </FieldGrid>
            {omregnet && form !== "flatt" && alfa === null && (
              <div className="max-w-[14rem]">
                <Tallfelt navn="Takvinkel" symbol="α" enhet="°" verdi={lg.alfaTekst} onChange={lg.setAlfaTekst} hint="Trengs for omregningen." />
              </div>
            )}
            <dl className="rounded-md border border-line px-3">
              {omregnet && <ResultRow label={<>Omregning: <Symbol s="w_h" /> = <Symbol s="w" /> / cos² <Symbol s="α" /></>} value={alfa !== null ? `α = ${fmt(alfa, 1)}°` : "—"} />}
              <ResultRow label={<>Vindtrykk på horisontalprojeksjon <Symbol s="w_h,trykk" /></>} value={wTrykk !== null ? fmt(wTrykk) : "—"} unit={wTrykk !== null ? "kN/m²" : undefined} strong />
              <ResultRow label={<>Vindsug på horisontalprojeksjon <Symbol s="w_h,sug" /></>} value={wSug !== null ? fmt(wSug) : "—"} unit={wSug !== null ? "kN/m²" : undefined} strong />
            </dl>
            {omregnet && (
              <p className="text-[0.75rem] text-steel">
                Omregningen gir samme lastkomponent normalt på en skrå takbjelke som en loddrett last på horisontalprojeksjonen (brukt i Konstruksjonsboka s. 28). Den gjelder bøyning normalt på bjelken, ikke aksialkrefter.
              </p>
            )}
          </>
        )}

        {vind.vurdering === "ikke-aktuell" && (
          <Field label="Begrunnelse" hint="Påkrevd. Lastkombinasjonene blir merket som begrensede." error={vind.begrunnelse.trim() === "" ? "Skriv en kort begrunnelse." : undefined}>
            <Textarea rows={2} value={vind.begrunnelse} onChange={(e) => lg.oppdaterVind({ begrunnelse: e.target.value })} placeholder="F.eks. innvendig tak som ikke er utsatt for vind." />
          </Field>
        )}
      </div>
    </Panel>
  );
}

/* ─── Pålitelighetsklasse ──────────────────────────────────── */

export function PkPanel({ lg, children }: { lg: Lastgrunnlag; children?: ReactNode }) {
  const valgt = PALITELIGHETSKLASSER.find((p) => p.id === lg.pk);
  return (
    <Panel id={PANEL_ID.pk} className="scroll-mt-24" title="Pålitelighetsklasse" description={<>Gir reduksjonsfaktoren <Symbol s="K_FI" /> for den ledende variable lasten i bruddgrensetilstanden.</>}>
      <div className="flex flex-col gap-3">
        <Field label="Pålitelighetsklasse">
          <Select value={lg.pk} onChange={(e) => lg.setPk(e.target.value as Palitelighetsklasse | "")}>
            <option value="">Velg …</option>
            {PALITELIGHETSKLASSER.map((p) => (
              <option key={p.id} value={p.id}>{p.navn}{p.kfi !== null ? ` — KFI = ${fmt(p.kfi, 1)}` : " — KFI ikke i kildegrunnlaget"}</option>
            ))}
          </Select>
        </Field>
        {valgt && (
          <p className="text-[0.8125rem] text-steel-700">
            <MedSymboler tekst={valgt.beskrivelse} /> <span className="text-steel">Kilde: {valgt.kilde}.</span>
          </p>
        )}
        {children}
      </div>
    </Panel>
  );
}

/* ─── Egne verdier for hurtigberegning av kombinasjoner ───── */

export function EgneLasterPanel({ lg }: { lg: Lastgrunnlag }) {
  return (
    <Panel title="Karakteristiske laster" description="Lastene som skal kombineres, per m² horisontalprojeksjon.">
      <div className="flex flex-col gap-4">
        <Segmented<"grunnlag" | "egne"> label="Lastgrunnlag" value={lg.kombKilde} onChange={lg.setKombKilde} size="sm"
          options={[{ value: "egne", label: "Oppgi verdier" }, { value: "grunnlag", label: "Fra trinnvis lastgrunnlag" }]} />
        {lg.kombKilde === "egne" ? (
          <FieldGrid>
            <Tallfelt navn="Egenlast" symbol="g_h" enhet="kN/m²" verdi={lg.gEgen} onChange={lg.setGEgen} hint="Permanent last på horisontalprojeksjon." />
            <Tallfelt navn="Snølast på tak" symbol="s" enhet="kN/m²" verdi={lg.sEgen} onChange={lg.setSEgen} hint="Karakteristisk snølast på tak." />
          </FieldGrid>
        ) : (
          <dl className="rounded-md border border-line px-3">
            <ResultRow label={<>Egenlast <Symbol s="g_h" /> (steg 1, D)</>} value={lg.gH !== null ? fmt(lg.gH) : "—"} unit={lg.gH !== null ? "kN/m²" : undefined} />
            <ResultRow label={<>Snølast på tak <Symbol s="s" /> (steg 1, C)</>} value={lg.s !== null ? fmt(lg.s) : "—"} unit={lg.s !== null ? "kN/m²" : undefined} />
          </dl>
        )}
      </div>
    </Panel>
  );
}
