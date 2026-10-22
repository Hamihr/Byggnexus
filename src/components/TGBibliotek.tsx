"use client";
import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { BlockMath } from "react-katex";
import { lagRapport, rapportFilnavn } from "@/lib/pdfRapport";
import Grensesammenligning from "@/components/ui/Grensesammenligning";
import {
  CalculatorLayout, Panel, Field, Input, FieldGrid, Button, Icon, Alert, ResultValue, SectionLabel, EmptyState,
} from "@/components/ui";
import {
  type TGNivå, type Bygningsdel,
  TG_LABEL, TG_REF_TEKST, filtrerDeler, antallJa, tgFraAvvik, rapportTekst,
  Ug, Uf, ψg, TEK17_KRAV, STANDARD_MÅL, beregnUw, uldalMålFeil,
  SJEKKPUNKTER, STANDARD_TG_SVAR, samletTG, SAMLET_TEKST,
} from "@/lib/beregninger/tg";

/* ─── TG-fargeskala: fast betydning (TG0 grønn → TG3 rød) ─── */
const TG_KLASSE: Record<TGNivå, { flate: string; ramme: string; tekst: string }> = {
  0: { flate: "bg-ok-50", ramme: "border-ok", tekst: "text-ok" },
  1: { flate: "bg-[#ECFDF5]", ramme: "border-[#059669]", tekst: "text-[#047857]" },
  2: { flate: "bg-warn-50", ramme: "border-[#E59400]", tekst: "text-warn" },
  3: { flate: "bg-danger-50", ramme: "border-danger", tekst: "text-danger" },
};
const TG_NIVÅER: TGNivå[] = [0, 1, 2, 3];

const tall = (v: number, d: number) => v.toFixed(d).replace(".", ",");

/* ─── PDF: vurdering av én bygningsdel ───────────────────── */
async function eksporterDelPDF(del: Bygningsdel, svar: (boolean | null)[], tg: TGNivå, antalJa: number) {
  await lagRapport({
    tittel: "TG-bibliotek",
    undertittel: `Tilstandsvurdering av ${del.navn.toLowerCase()} etter tilstandsgradene i NS 3424.`,
    standard: "NS 3424",
    meta: [{ label: "Bygningsdel", verdi: del.navn }],
    hovedresultat: { label: "Tilstandsgrad", verdi: `TG${tg}`, enhet: TG_LABEL[tg].split("—")[1]?.trim() },
    nokkeltall: [{ label: "Registrerte avvik", verdi: `${antalJa} av ${svar.length}` }],
    seksjoner: [
      {
        type: "tabell",
        tittel: "Vurderingsspørsmål",
        kolonner: ["Nr.", "Spørsmål", "Svar"],
        rader: del.vurderingsspørsmål.map((q, i) => [String(i + 1), q, svar[i] === null ? "—" : svar[i] ? "Ja — avvik" : "Nei"]),
      },
      { type: "tekst", tittel: "Forslag til rapporttekst", avsnitt: [rapportTekst(del, tg, antalJa)] },
      {
        type: "tabell",
        tittel: "Kriterier for bygningsdelen",
        kolonner: ["Tilstandsgrad", "Beskrivelse"],
        rader: del.kriterier.map((k) => [TG_LABEL[k.tg], k.beskrivelse]),
      },
    ],
    metode: ["Tilstandsgraden settes ut fra antall registrerte avvik i vurderingsspørsmålene for bygningsdelen."],
    begrensninger: [
      "Vurderingen er et hjelpemiddel og erstatter ikke en tilstandsanalyse utført av kvalifisert person på stedet.",
    ],
    referanser: ["NS 3424 Tilstandsanalyse av byggverk — Innhold og gjennomføring."],
    filnavn: rapportFilnavn(undefined, `TG_${del.navn}`),
  });
}

const FADE = { initial: { opacity: 0 }, animate: { opacity: 1 }, exit: { opacity: 0 }, transition: { duration: 0.15 } };

/* ─── TG-referansetabell ─────────────────────────────────── */
function RefTabell() {
  return (
    <ul className="flex flex-col gap-2">
      {TG_NIVÅER.map((tg) => {
        const s = TG_KLASSE[tg];
        return (
          <li key={tg} className={`flex items-start gap-3 rounded-lg px-3 py-2.5 ${s.flate}`}>
            <span className={`grid place-items-center min-w-9 h-9 rounded-md border-2 bg-paper num text-[0.8125rem] font-bold ${s.ramme} ${s.tekst}`}>
              TG{tg}
            </span>
            <div>
              <p className={`font-semibold text-[0.8125rem] ${s.tekst}`}>{TG_LABEL[tg]}</p>
              <p className="text-[0.75rem] text-steel-700">{TG_REF_TEKST[tg]}</p>
            </div>
          </li>
        );
      })}
    </ul>
  );
}

/* ─── TG-stepper per bygningsdel ─────────────────────────── */
function TGStepper({ del }: { del: Bygningsdel }) {
  const [svar, setSvar] = useState<(boolean | null)[]>(del.vurderingsspørsmål.map(() => null));
  const [steg, setSteg] = useState(0);
  const [ferdig, setFerdig] = useState(false);

  const svarPå = (val: boolean) => {
    const nyeSvar = [...svar];
    nyeSvar[steg] = val;
    setSvar(nyeSvar);
    if (steg < del.vurderingsspørsmål.length - 1) {
      setSteg(steg + 1);
    } else {
      setFerdig(true);
    }
  };

  const antalJa = antallJa(svar);
  const tgResultat = tgFraAvvik(antalJa);
  const stilResultat = TG_KLASSE[tgResultat];
  const gjeldendeKriterium = del.kriterier.find((k) => k.tg === tgResultat);

  const nullstill = () => {
    setSvar(del.vurderingsspørsmål.map(() => null));
    setSteg(0);
    setFerdig(false);
  };

  if (ferdig) {
    return (
      <motion.div {...FADE} aria-live="polite" className={`rounded-xl border-2 p-5 sm:p-6 ${stilResultat.ramme} ${stilResultat.flate}`}>
        <div className="flex items-center gap-4 mb-4">
          <span className={`grid place-items-center w-14 h-14 rounded-lg border-2 bg-paper num text-[1.25rem] font-bold ${stilResultat.ramme} ${stilResultat.tekst}`}>
            TG{tgResultat}
          </span>
          <div>
            <p className={`font-display font-extrabold text-[1.1rem] ${stilResultat.tekst}`}>{TG_LABEL[tgResultat]}</p>
            <p className="text-[0.75rem] text-steel-700">
              Basert på <span className="num">{antalJa}</span> av <span className="num">{svar.length}</span> identifiserte avvik
            </p>
          </div>
        </div>
        <p className="text-sm text-navy mb-5 leading-relaxed">{gjeldendeKriterium?.beskrivelse}</p>
        <div className="rounded-lg bg-paper border border-line px-4 py-3.5 mb-4 text-[0.8125rem] text-navy">
          <strong>Forslag til rapport-tekst:</strong><br />
          <em>{rapportTekst(del, tgResultat, antalJa)}</em>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="primary" icon="picture_as_pdf" onClick={() => eksporterDelPDF(del, svar, tgResultat, antalJa).catch((e) => console.error("[ByggNexus] PDF-feil:", e))}>
            Eksporter PDF
          </Button>
          <Button variant="secondary" icon="restart_alt" onClick={nullstill}>
            Start ny vurdering
          </Button>
        </div>
      </motion.div>
    );
  }

  const antall = del.vurderingsspørsmål.length;
  return (
    <div className="rounded-xl border border-line bg-paper p-5 sm:p-6">
      {/* Fremdrift */}
      <div className="mb-5">
        <div className="flex justify-between mb-1.5 text-[0.75rem]">
          <span className="font-semibold text-steel">Spørsmål <span className="num">{steg + 1}</span> av <span className="num">{antall}</span></span>
          <span className="text-steel"><span className="num">{antalJa}</span> avvik registrert</span>
        </div>
        <div
          className="h-1 rounded-full bg-line"
          role="progressbar"
          aria-label="Fremdrift i vurderingen"
          aria-valuemin={0}
          aria-valuemax={antall}
          aria-valuenow={steg}
        >
          <div
            className="h-full rounded-full bg-navy transition-[width] duration-300"
            style={{ width: `${((steg) / antall) * 100}%` }}
          />
        </div>
      </div>

      {/* Spørsmål */}
      <AnimatePresence mode="wait" initial={false}>
        <motion.p key={steg} {...FADE} className="font-display text-base font-semibold text-navy mb-6 leading-normal min-h-12">
          {del.vurderingsspørsmål[steg]}
        </motion.p>
      </AnimatePresence>

      {/* Svar-knapper */}
      <div className="grid grid-cols-2 gap-3">
        <button
          type="button"
          onClick={() => svarPå(true)}
          className="h-12 rounded-md border border-line-strong bg-paper text-navy font-semibold text-[0.9375rem] transition-colors hover:border-navy hover:bg-mist active:scale-[0.99]"
        >
          Ja — avvik
        </button>
        <button
          type="button"
          onClick={() => svarPå(false)}
          className="h-12 rounded-md border border-line-strong bg-paper text-navy font-semibold text-[0.9375rem] transition-colors hover:border-navy hover:bg-mist active:scale-[0.99]"
        >
          Nei — ikke avvik
        </button>
      </div>

      {steg > 0 && (
        <Button variant="ghost" icon="arrow_back" onClick={() => setSteg(steg - 1)} className="mt-3">
          Forrige spørsmål
        </Button>
      )}
    </div>
  );
}

/* ─── Uldal 20550 kalkulator ─────────────────────────────── */
function Uldal20550() {
  const [bredde, setBredde] = useState(STANDARD_MÅL.bredde);
  const [høyde, setHøyde] = useState(STANDARD_MÅL.høyde);
  const [karmBredde, setKarmBredde] = useState(STANDARD_MÅL.karmBredde);
  const [visBeregning, setVisBeregning] = useState(false);
  const [tgSvar, setTgSvar] = useState<Record<string, TGNivå>>(STANDARD_TG_SVAR);

  const { Ag, Af, lg, Aw, Uw, oppfyllerTEK17 } = beregnUw(bredde, høyde, karmBredde);
  const målFeil = uldalMålFeil(bredde, høyde, karmBredde);

  const samlet = samletTG(tgSvar);
  const samletStil = TG_KLASSE[samlet];

  async function eksporterUldalPDF() {
    await lagRapport({
      tittel: "TG-bibliotek · Uldal-vindu",
      undertittel: "U-verdi for vindu (NS-EN ISO 10077-1) med produktdata fra SINTEF TG 20550, og tilstandsvurdering etter NS 3424.",
      standard: "NS-EN ISO 10077-1 · NS 3424",
      meta: [{ label: "Mål (B × H, karm)", verdi: `${tall(bredde, 2)} × ${tall(høyde, 2)} m, karm ${tall(karmBredde, 2)} m` }],
      hovedresultat: { label: "Beregnet Uw", verdi: tall(Uw, 3), enhet: "W/m²K" },
      nokkeltall: [
        { label: "Samlet tilstandsgrad", verdi: `TG${samlet}` },
        { label: "Glassareal Ag", verdi: tall(Ag, 3), enhet: "m²" },
        { label: "Karmareal Af", verdi: tall(Af, 3), enhet: "m²" },
      ],
      merknader: [
        `Sammenligning med TEK17 § 14-2 tiltaksmodell for vinduer (≤ ${tall(TEK17_KRAV, 2)} W/m²K): ${oppfyllerTEK17 ? "innenfor" : "over"} grenseverdien. Veiledende.`,
        `Samlet vurdering: ${TG_LABEL[samlet]}. ${SAMLET_TEKST[samlet]}`,
      ],
      seksjoner: [
        {
          type: "tabell",
          tittel: "Beregning av Uw",
          kolonner: ["Størrelse", "Uttrykk", "Verdi"],
          hoyrejuster: [2],
          rader: [
            ["Ug / Uf / ψg", "Produktdata", `${tall(Ug, 2)} / ${tall(Uf, 2)} W/m²K, ${tall(ψg, 2)} W/mK`],
            ["Ag", "(B − 2bk)(H − 2bk)", `${tall(Ag, 4)} m²`],
            ["Af", "Aw − Ag", `${tall(Af, 4)} m²`],
            ["lg", "2(Bg + Hg)", `${tall(lg, 3)} m`],
            ["Uw", "(Ug·Ag + Uf·Af + ψg·lg) / Aw", `${tall(Uw, 3)} W/m²K`],
          ],
          uthev: [4],
        },
        {
          type: "tabell",
          tittel: "Tilstandsvurdering",
          kolonner: ["Sjekkpunkt", "Tilstandsgrad"],
          rader: [...SJEKKPUNKTER.map((sp) => [sp.label, TG_LABEL[tgSvar[sp.id]]]), ["Samlet", TG_LABEL[samlet]]],
          uthev: [SJEKKPUNKTER.length],
        },
      ],
      forutsetninger: ["Produktdata for 3-lags isolerglass, trefiberkarm og varmkant (SINTEF TG 20550)."],
      referanser: [
        "NS-EN ISO 10077-1 Bygningers termiske egenskaper — Vinduer, dører og skodder — Beregning av varmegjennomgangskoeffisient.",
        "NS 3424 Tilstandsanalyse av byggverk.",
        "SINTEF Teknisk godkjenning TG 20550.",
      ],
      filnavn: rapportFilnavn(undefined, "TG_Uldal-vindu"),
    });
  }

  return (
    <div className="flex flex-col gap-6">
      {/* U-verdi kalkulator */}
      <Panel
        title={<>U<sub>w</sub>-kalkulator</>}
        icon="window"
        description="3-lags isolerglass · Standard produktdata iht. SINTEF TG 20550"
      >
        {/* Produktdata */}
        <dl className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-5 rounded-lg bg-mist border border-line p-3.5">
          {[
            { label: "Ug (glass)", val: `${Ug} W/m²K`, tip: "3-lags isolerglass" },
            { label: "Uf (karm)", val: `${Uf} W/m²K`, tip: "Trefiberkarm" },
            { label: "ψg (kant)", val: `${ψg} W/mK`, tip: "Varmkant spacer" },
          ].map((d) => (
            <div key={d.label} className="text-center">
              <dt className="text-[0.6875rem] font-semibold uppercase tracking-[0.05em] text-steel">{d.label}</dt>
              <dd className="num font-semibold text-base text-navy">{d.val}</dd>
              <dd className="text-[0.6875rem] text-steel">{d.tip}</dd>
            </div>
          ))}
        </dl>

        {/* Mål-input */}
        <FieldGrid cols={3} className="mb-5">
          {[
            { lbl: "Bredde", val: bredde, setter: setBredde },
            { lbl: "Høyde", val: høyde, setter: setHøyde },
            { lbl: "Karmbredde", val: karmBredde, setter: setKarmBredde },
          ].map((f) => (
            <Field key={f.lbl} label={f.lbl}>
              <Input
                type="number" step="0.01" min="0.1" value={f.val} unit="m" inputMode="decimal"
                onChange={(e) => f.setter(Number(e.target.value))}
              />
            </Field>
          ))}
        </FieldGrid>

        {målFeil ? (
          <Alert tone="danger" title="Ugyldige mål">{målFeil}</Alert>
        ) : (<>
        {/* Resultat */}
        <div aria-live="polite" className="grid gap-5 sm:grid-cols-2 items-start rounded-lg border border-line px-5 py-4 mb-4">
          <ResultValue label={<>Beregnet U<sub>w</sub></>} value={tall(Uw, 3)} unit="W/m²K" tone="default" />
          <Grensesammenligning
            tittel="TEK17 · vindu"
            verdi={Uw}
            grenser={[{ navn: "§ 14-2 tiltaksmodell", verdi: TEK17_KRAV, innenfor: oppfyllerTEK17 }]}
            merknad="Veiledende sammenligning for vinduet alene."
          />
        </div>

        {/* Vis beregning */}
        <Button
          variant="secondary"
          size="sm"
          icon={visBeregning ? "expand_less" : "expand_more"}
          onClick={() => setVisBeregning(!visBeregning)}
          aria-expanded={visBeregning}
          aria-controls="uldal-beregning"
        >
          Vis beregning
        </Button>

        <AnimatePresence initial={false}>
          {visBeregning && (
            <motion.div {...FADE} id="uldal-beregning" className="vis-beregning-innhold mt-4 rounded-lg border border-line bg-mist p-4 sm:p-5 overflow-x-auto text-navy">
              <SectionLabel className="mb-3.5">Faglig dokumentasjon og utregning — iht. NS-EN ISO 10077-1</SectionLabel>

              <p className="text-[0.8125rem] text-steel-700 mb-2"><strong>Steg 1:</strong> Glassflatens areal</p>
              <BlockMath math={`A_g = (B - 2 \\cdot b_k)(H - 2 \\cdot b_k) = (${bredde} - ${2*karmBredde}) \\times (${høyde} - ${2*karmBredde}) = ${Ag.toFixed(4)}\\,m^2`} />

              <p className="text-[0.8125rem] text-steel-700 mb-2"><strong>Steg 2:</strong> Karmflatens areal</p>
              <BlockMath math={`A_f = A_w - A_g = ${Aw.toFixed(4)} - ${Ag.toFixed(4)} = ${Af.toFixed(4)}\\,m^2`} />

              <p className="text-[0.8125rem] text-steel-700 mb-2"><strong>Steg 3:</strong> Glassomkretsens lengde</p>
              <BlockMath math={`l_g = 2(B_g + H_g) = 2(${(bredde - 2*karmBredde).toFixed(3)} + ${(høyde - 2*karmBredde).toFixed(3)}) = ${lg.toFixed(3)}\\,m`} />

              <p className="text-[0.8125rem] text-steel-700 mb-2"><strong>Steg 4:</strong> Total U-verdi for vinduet</p>
              <BlockMath math={`U_w = \\frac{U_g A_g + U_f A_f + \\psi_g l_g}{A_w} = \\frac{${Ug} \\cdot ${Ag.toFixed(3)} + ${Uf} \\cdot ${Af.toFixed(3)} + ${ψg} \\cdot ${lg.toFixed(3)}}{${Aw.toFixed(4)}} = ${Uw.toFixed(3)}\\,W/m^2K`} />

              <p className="text-[0.75rem] text-steel mt-2">
                Beregnet iht. NS-EN ISO 10077-1 · Produktdata fra SINTEF TG 20550 (Uldal Vinduer)
              </p>
            </motion.div>
          )}
        </AnimatePresence>
        </>)}
      </Panel>

      {!målFeil && (
        <div className="flex justify-end -mt-2">
          <Button variant="primary" icon="picture_as_pdf" onClick={() => eksporterUldalPDF().catch((e) => console.error("[ByggNexus] PDF-feil:", e))}>
            Eksporter PDF (vindu og TG)
          </Button>
        </div>
      )}

      {/* TG-vurdering av Uldal-vinduet */}
      <Panel title="Tilstandsvurdering (NS 3424)" icon="fact_check" description="Vurder hvert sjekkpunkt og velg tilstandsgrad">
        <div className="flex flex-col gap-3.5">
          {SJEKKPUNKTER.map((sjekk) => (
            <div key={sjekk.id} className="flex flex-wrap items-center justify-between gap-3">
              <span id={`sjekk-${sjekk.id}`} className="text-sm font-medium text-navy">{sjekk.label}</span>
              <div role="group" aria-labelledby={`sjekk-${sjekk.id}`} className="flex gap-2">
                {TG_NIVÅER.map((tg) => {
                  const s = TG_KLASSE[tg];
                  const aktiv = tgSvar[sjekk.id] === tg;
                  return (
                    <button
                      key={tg}
                      type="button"
                      aria-pressed={aktiv}
                      onClick={() => setTgSvar((prev) => ({ ...prev, [sjekk.id]: tg }))}
                      className={`w-12 h-10 rounded-md border-2 num text-[0.75rem] font-bold transition-colors ${
                        aktiv ? `${s.ramme} ${s.flate} ${s.tekst}` : "border-line bg-paper text-steel hover:border-line-strong hover:text-navy"
                      }`}
                    >
                      TG{tg}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>

        {/* Samlet konklusjon */}
        <div aria-live="polite" className={`mt-5 rounded-lg border-2 px-5 py-4 ${samletStil.ramme} ${samletStil.flate}`}>
          <p className={`font-bold mb-1 ${samletStil.tekst}`}>Samlet vurdering: {TG_LABEL[samlet]}</p>
          <p className="text-[0.8125rem] text-steel-700">{SAMLET_TEKST[samlet]}</p>
          <p className="text-[0.75rem] text-steel mt-2">Utarbeidet iht. NS 3424 · SINTEF TG 20550 (Uldal Vinduer)</p>
        </div>
      </Panel>
    </div>
  );
}

/* ─── Hoved-komponent ────────────────────────────────────── */
export default function TGBibliotek() {
  const [valgtDel, setValgtDel] = useState<Bygningsdel | null>(null);
  const [søk, setSøk] = useState("");
  const [visUldal, setVisUldal] = useState(false);

  const filtrerteDeler = filtrerDeler(søk);

  return (
    <CalculatorLayout guide={<RefTabell />} guideTitle="NS 3424 — Tilstandsgraddefinisjoner">
      {/* Uldal 20550 */}
      <div>
        <button
          type="button"
          onClick={() => setVisUldal(!visUldal)}
          aria-expanded={visUldal}
          aria-controls="uldal-20550"
          className={`w-full flex items-center justify-between gap-4 rounded-xl border px-5 py-4 text-left shadow-card transition-colors ${
            visUldal ? "bg-navy border-navy text-white" : "bg-paper border-line hover:border-navy text-navy"
          }`}
        >
          <span className="flex items-center gap-4">
            <span className={`grid place-items-center w-10 h-10 rounded-md ${visUldal ? "bg-orange text-navy" : "bg-navy-100 text-navy"}`}>
              <Icon name="window" size={22} />
            </span>
            <span>
              <span className="block font-display font-extrabold text-[0.9375rem]">Uldal Vinduer — TG 20550</span>
              <span className={`block text-[0.75rem] ${visUldal ? "text-white/75" : "text-steel"}`}>
                U-verdi for vindu · TG-vurdering · sammenligning med TEK17
              </span>
            </span>
          </span>
          <Icon name="expand_more" size={22} className={`transition-transform duration-200 ${visUldal ? "rotate-180" : ""}`} />
        </button>

        <AnimatePresence initial={false}>
          {visUldal && (
            <motion.div {...FADE} id="uldal-20550" className="mt-6">
              <Uldal20550 />
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Katalog + stepper */}
      <Panel title="Bygningsdeler" icon="home_work" description="Velg en bygningsdel for kriterier og interaktiv vurdering">
        <Field label="Søk etter bygningsdel" className="mb-4">
          <Input type="search" value={søk} onChange={(e) => setSøk(e.target.value)} placeholder="Søk etter bygningsdel..." />
        </Field>

        {filtrerteDeler.length === 0 ? (
          <EmptyState title="Ingen treff">Ingen bygningsdeler samsvarer med «{søk}».</EmptyState>
        ) : (
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            {filtrerteDeler.map((del) => {
              const aktiv = valgtDel?.id === del.id;
              return (
                <button
                  key={del.id}
                  type="button"
                  aria-pressed={aktiv}
                  onClick={() => setValgtDel(aktiv ? null : del)}
                  className={`text-left rounded-lg border-2 p-4 transition-colors ${
                    aktiv ? "border-navy bg-navy-100" : "border-line bg-paper hover:border-line-strong"
                  }`}
                >
                  <Icon name={del.ikon} size={24} className={`block mb-2 ${aktiv ? "text-orange-ink" : "text-steel"}`} />
                  <span className="block font-semibold text-sm text-navy">{del.navn}</span>
                </button>
              );
            })}
          </div>
        )}
      </Panel>

      {/* TG-stepper for valgt del */}
      <AnimatePresence mode="wait" initial={false}>
        {valgtDel && (
          <motion.div key={valgtDel.id} {...FADE}>
            <Panel title={`${valgtDel.navn} — Tilstandsvurdering`} icon={valgtDel.ikon} description={valgtDel.kategoribeskrivelse}>
              {/* Kriterier-oversikt */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 mb-5">
                {valgtDel.kriterier.map((k) => {
                  const s = TG_KLASSE[k.tg];
                  return (
                    <div key={k.tg} className={`rounded-lg border-[1.5px] p-3 ${s.flate} ${s.ramme}`}>
                      <p className={`font-bold text-[0.75rem] mb-1 ${s.tekst}`}>{TG_LABEL[k.tg]}</p>
                      <p className="text-[0.75rem] text-steel-700 leading-snug">{k.beskrivelse}</p>
                    </div>
                  );
                })}
              </div>

              <h3 className="text-[0.9rem] font-extrabold mb-3.5">Interaktiv vurdering</h3>
              <TGStepper key={valgtDel.id} del={valgtDel} />
            </Panel>
          </motion.div>
        )}
      </AnimatePresence>
    </CalculatorLayout>
  );
}
