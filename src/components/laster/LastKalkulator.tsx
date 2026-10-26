"use client";

/**
 * Samlet konstruksjonskalkulator: fra karakteristiske laster på tak til dimensjonerende
 * lastkombinasjoner. To arbeidsmåter med samme data og samme beregninger:
 *  - Trinnvis: steg 1 (karakteristiske laster) → steg 2 (lastgrunnlag) → steg 3 (kombinasjoner)
 *  - Hurtigberegning: én enkelt beregning med «Beregn» og egen PDF
 */
import { useEffect, useRef, useState, type ReactElement, type ReactNode } from "react";
import toast from "react-hot-toast";
import {
  CalculatorLayout, Panel, Segmented, Button, ResultPanel, ResultValue, ResultRow, SectionLabel, Stat, Icon,
} from "@/components/ui";
import TakSkisse from "@/components/snolast/TakSkisse";
import { MedSymboler, StatusMerke, Symbol } from "@/components/snolast/Lastfelt";
import { fmt, KILDE_471041, STATUS_TEKST, type Status } from "@/lib/beregninger/snolast";
import { KILDE_471031 } from "@/lib/beregninger/egenlastTabell";
import { KILDE_KONSTRUKSJONSBOKA, KILDE_NS_EN_1990 } from "@/lib/beregninger/lastkombinasjoner";
import { KILDE_421051, medEnhet } from "@/lib/beregninger/statikk";
import { useLastgrunnlag, type HurtigType, type Steg, type Lastgrunnlag } from "./useLastgrunnlag";
import {
  ByggestedPanel, MarkPanel, TakPanel, EgenlastPanel, VindPanel, B1B2Panel, EgneLasterPanel, Punktliste, PANEL_ID,
} from "./Paneler";
import { KombinasjonsResultat, SamlestatusMerke, Detaljer, storst } from "./Kombinasjoner";
import Stegviser, { type Stegdef } from "./Stegviser";
import { lagRapportdata, lagStatikkdata } from "./rapportdata";
import { StatikkPanel, StatikkResultat, skisseInndata } from "./Statikk";
import BjelkeSkisse from "./BjelkeSkisse";
import SnittDiagram from "./SnittDiagram";

const HURTIG: { id: HurtigType; navn: string; kort?: string; beskrivelse: string; ikon: string }[] = [
  { id: "mark", navn: "Snølast på mark", beskrivelse: "→ s_k", ikon: "location_on" },
  { id: "tak", navn: "Snølast på tak", beskrivelse: "→ s", ikon: "ac_unit" },
  { id: "egenlast", navn: "Egenlast på tak", beskrivelse: "→ g_h", ikon: "layers" },
  { id: "kombinasjoner", navn: "Lastkombinasjoner", kort: "Kombinasjoner", beskrivelse: "→ B1, B2, SLS", ikon: "functions" },
  { id: "statikk", navn: "Bjelke (statikk)", kort: "Bjelke", beskrivelse: "→ R, V, M", ikon: "construction" },
];

const STEG_TITTEL: Record<Steg, string> = {
  1: "Karakteristiske laster",
  2: "Lastgrunnlag",
  3: "Lastkombinasjoner",
  4: "Bjelke",
};

type Mangel = { tekst: string; steg: Steg; panel: string };

/** Tittel for hvert steg; får fokus ved stegbytte (skjermlesere og tastatur). */
function StegTittel({ steg }: { steg: Steg }) {
  return (
    <div className="flex items-baseline gap-2.5">
      <span className="text-[0.6875rem] font-semibold uppercase tracking-[0.08em] text-orange-ink">Steg {steg}/4</span>
      <h2 id={`steg-${steg}-tittel`} tabIndex={-1} className="text-[1.125rem] font-extrabold leading-tight outline-none">{STEG_TITTEL[steg]}</h2>
    </div>
  );
}

/** Lastkort i oppsummeringer: verdi når beregnet, ellers status. */
function Lastkort({ navn, symbol, verdi, status }: { navn: string; symbol: string; verdi: number | null; status: Status }) {
  return verdi !== null
    ? <Stat label={<>{navn} <Symbol s={symbol} /></>} value={fmt(verdi)} unit="kN/m²" tone="primary" />
    : (
      <div className="bg-paper border border-line rounded-md px-4 py-3">
        <p className="text-[0.75rem] font-medium text-steel">{navn} <Symbol s={symbol} /></p>
        <div className="mt-1.5"><StatusMerke status={status} /></div>
      </div>
    );
}

export default function LastKalkulator() {
  const lg = useLastgrunnlag();
  const { modus, steg, hurtigType, komb } = lg;

  /* «Beregn» viser resultatet; deretter oppdateres det automatisk ved endringer */
  const [hurtigBeregnet, setHurtigBeregnet] = useState<HurtigType | null>(null);
  const [steg3Beregnet, setSteg3Beregnet] = useState(false);
  const [statikkBeregnet, setStatikkBeregnet] = useState(false);
  const visHurtig = hurtigBeregnet === hurtigType;

  /* Stegbytte: rull til toppen av steget (eller til et bestemt panel) og flytt fokus */
  const rullMal = useRef<string | null>(null);
  const forsteVisning = useRef(true);
  useEffect(() => {
    if (forsteVisning.current) { forsteVisning.current = false; return; }
    const mal = rullMal.current;
    rullMal.current = null;
    const redusert = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const el = document.getElementById(mal ?? "last-arbeidsflate");
    el?.scrollIntoView({ behavior: redusert ? "auto" : "smooth", block: "start" });
    if (!mal && modus === "trinnvis") document.getElementById(`steg-${steg}-tittel`)?.focus({ preventScroll: true });
  }, [steg, modus]);

  const gaTil = (nytt: Steg, panel?: string) => {
    rullMal.current = panel ?? null;
    if (nytt === steg && panel) document.getElementById(panel)?.scrollIntoView({ behavior: "smooth", block: "start" });
    lg.setSteg(nytt);
  };

  /* ─── Tilstand per steg ─── */
  const steg1Ok = lg.sk !== null && lg.s !== null && lg.gH !== null;
  const steg1Startet = lg.kommuneTekst.trim() !== "" || lg.hoh.trim() !== "" || lg.alfaTekst.trim() !== "" || lg.konstruksjonId !== "" || lg.lag.some((l) => l.flatelast || l.tykkelse);
  const vindAvklart = lg.vind.vurdering === "oppgitt" ? lg.wTrykk !== null : lg.vind.vurdering === "ikke-aktuell" ? lg.vind.begrunnelse.trim() !== "" : false;

  const mangler: Mangel[] = [
    ...(lg.mark.status !== "beregnet" ? lg.mark.meldinger.map((m) => ({ tekst: `Snølast på mark: ${m}`, steg: 1 as Steg, panel: lg.kildeMark === "tabell" ? PANEL_ID.byggested : PANEL_ID.mark })) : []),
    ...(lg.mark.status === "beregnet" && lg.tak.status !== "beregnet" ? lg.tak.meldinger.map((m) => ({ tekst: `Snølast på tak: ${m}`, steg: 1 as Steg, panel: PANEL_ID.tak })) : []),
    ...(lg.egenH.status !== "beregnet" ? lg.egenH.meldinger.map((m) => ({ tekst: `Egenlast: ${m}`, steg: 1 as Steg, panel: PANEL_ID.egenlast })) : []),
    ...(lg.vind.vurdering === "ikke-vurdert" ? [{ tekst: "Vindlast er ikke vurdert.", steg: 2 as Steg, panel: PANEL_ID.vind }] : []),
    ...(lg.vind.vurdering === "ikke-aktuell" && !lg.vind.begrunnelse.trim() ? [{ tekst: "Begrunnelse for at vind ikke er aktuell mangler.", steg: 2 as Steg, panel: PANEL_ID.vind }] : []),
    ...(lg.vind.vurdering === "oppgitt" && lg.wTrykk === null ? [{ tekst: "Vindtrykk er ikke oppgitt.", steg: 2 as Steg, panel: PANEL_ID.vind }] : []),
    ...(lg.vind.vurdering === "oppgitt" ? [lg.vindTrykk].filter((u) => u.status === "ugyldig" || (u.status === "mangler-inndata" && u.meldinger.length > 0)).flatMap((u) => u.meldinger).map((m) => ({ tekst: `Vindlast: ${m}`, steg: 2 as Steg, panel: PANEL_ID.vind })) : []),
  ];

  const stegListe: Stegdef[] = [
    { nr: 1, tittel: STEG_TITTEL[1], kort: "Laster", tilstand: steg1Ok ? "ok" : steg1Startet ? "advarsel" : "tom" },
    { nr: 2, tittel: STEG_TITTEL[2], kort: "Grunnlag", tilstand: steg1Ok && vindAvklart ? "ok" : steg1Startet || lg.vind.vurdering !== "ikke-vurdert" ? "advarsel" : "tom" },
    { nr: 3, tittel: STEG_TITTEL[3], kort: "Kombinasjoner", tilstand: komb.status === "fullstendig" || komb.status === "begrenset" ? "ok" : steg3Beregnet || lg.husbredde !== null ? "advarsel" : "tom" },
    { nr: 4, tittel: STEG_TITTEL[4], kort: "Bjelke", tilstand: statikkBeregnet && lg.statikkRes.status === "beregnet" ? "ok" : statikkBeregnet || lg.statikk.l.trim() !== "" ? "advarsel" : "tom" },
  ];

  /* ─── PDF ─── */
  const [eksporterer, setEksporterer] = useState(false);
  async function eksporter(hva: "steg1" | "steg3" | "steg4" | HurtigType) {
    setEksporterer(true);
    try {
      const [{ renderToStaticMarkup }, { lagRapport, rapportFilnavn, svgTilPng }, { rapportLastgrunnlag, rapportKombinasjoner }] = await Promise.all([
        import("react-dom/server"), import("@/lib/pdfRapport"), import("@/lib/rapporter/lastrapport"),
      ]);
      const d = lagRapportdata(lg);
      if (hva === "steg4" || hva === "statikk") {
        if (lg.statikkRes.status !== "beregnet") return;
        const { rapportStatikk } = await import("@/lib/rapporter/statikkrapport");
        const r = lg.statikkRes.verdi!;
        const bilde = async (el: ReactElement) => { try { return await svgTilPng(renderToStaticMarkup(el)); } catch { return null; } };
        const [skisse, vDiagram, mDiagram] = await Promise.all([
          bilde(<BjelkeSkisse inn={skisseInndata(lg)} opplagere={r.opplagere} />),
          bilde(<SnittDiagram punkter={r.punkter} l={r.l} type="V" maks={r.Vmaks} />),
          bilde(<SnittDiagram punkter={r.punkter} l={r.l} type="M" maks={r.Mmaks} />),
        ]);
        await lagRapport({ ...rapportStatikk(lagStatikkdata(lg), r, { skisse, vDiagram, mDiagram }), filnavn: rapportFilnavn(lg.prosjekt, "statikk-bjelke") });
        return;
      }
      if (hva === "steg3" || hva === "kombinasjoner") {
        await lagRapport({ ...rapportKombinasjoner(d, komb, lg.qdLinje), filnavn: rapportFilnavn(lg.prosjekt, "lastkombinasjoner") });
        return;
      }
      const deler = hva === "steg1" ? (["mark", "tak", "egen"] as const) : hva === "mark" ? (["mark"] as const) : hva === "tak" ? (["mark", "tak"] as const) : (["egen"] as const);
      let skisse: { dataUrl: string; forhold: number } | null = null;
      if (deler.includes("tak" as never)) {
        try { skisse = await svgTilPng(renderToStaticMarkup(<TakSkisse form={lg.form} alfa={lg.form === "flatt" ? null : lg.alfa} s={lg.s} />)); } catch { /* uten skisse */ }
      }
      const navn = hva === "steg1" ? "karakteristiske-laster" : hva === "mark" ? "snolast-mark" : hva === "tak" ? "snolast-tak" : "egenlast-tak";
      await lagRapport({ ...rapportLastgrunnlag(d, [...deler], skisse), filnavn: rapportFilnavn(lg.prosjekt, navn) });
    } catch (err) {
      console.error("[ByggNexus] PDF:", err);
      toast.error("Kunne ikke lage PDF. Prøv igjen.");
    } finally {
      setEksporterer(false);
    }
  }

  const nullstill = () => {
    if (!window.confirm("Fjerne alle verdier og starte på nytt?")) return;
    lg.nullstill();
    setSteg3Beregnet(false);
    setStatikkBeregnet(false);
    setHurtigBeregnet(null);
    toast.success("Alle felt er tømt");
  };

  const lastEksempel = () => {
    lg.lastEksempel();
    setSteg3Beregnet(false);
    setStatikkBeregnet(false);
    setHurtigBeregnet(null);
    toast.success("Eksempel lastet inn: Røa, 29°, husbredde 7,2 m");
  };

  /* ─── Hurtigberegning: resultat for valgt type ─── */
  const hurtigResultat = (() => {
    switch (hurtigType) {
      case "mark": return { navn: "Snølast på mark", symbol: "s_k", verdi: lg.sk, enhet: "kN/m²", status: lg.mark.status, meldinger: lg.mark.meldinger };
      case "tak": return { navn: "Snølast på tak", symbol: "s", verdi: lg.s, enhet: "kN/m²", status: lg.tak.status, meldinger: lg.tak.meldinger };
      case "egenlast": return { navn: "Egenlast, horisontalprojeksjon", symbol: "g_h", verdi: lg.gH, enhet: "kN/m²", status: lg.egenH.status, meldinger: lg.egenH.meldinger };
      case "statikk": return { navn: "Maks moment", symbol: "M_maks", verdi: lg.statikkRes.verdi?.Mmaks.verdi ?? null, enhet: "Nmm", status: lg.statikkRes.status, meldinger: lg.statikkRes.meldinger };
      default: return { navn: komb.status === "forelopig" ? "Størst av B1/B2 (foreløpig)" : "Dimensjonerende last", symbol: "q_d", verdi: komb.uls.ned?.sum ?? null, enhet: komb.enhet, status: komb.uls.status, meldinger: komb.uls.meldinger };
    }
  })();

  const beregnHurtig = () => {
    setHurtigBeregnet(hurtigType);
    if (hurtigResultat.verdi === null) toast.error("Inndata mangler. Se meldingene.");
    requestAnimationFrame(() => document.getElementById(hurtigType === "kombinasjoner" ? "kombinasjoner-resultat" : hurtigType === "statikk" ? "statikk-resultat" : "resultat")?.scrollIntoView({ behavior: "smooth", block: "start" }));
  };
  const beregnStatikk = () => {
    setStatikkBeregnet(true);
    if (lg.statikkRes.status !== "beregnet") toast.error("Inndata mangler. Se meldingene.");
    requestAnimationFrame(() => document.getElementById("statikk-resultat")?.scrollIntoView({ behavior: "smooth", block: "start" }));
  };
  const beregnSteg3 = () => {
    setSteg3Beregnet(true);
    if (komb.status === "ikke-beregnet") toast.error("Inndata mangler. Se meldingene.");
    requestAnimationFrame(() => document.getElementById("kombinasjoner-resultat")?.scrollIntoView({ behavior: "smooth", block: "start" }));
  };

  /* ─── Høyre kolonne ─── */
  const resultat = modus === "hurtig"
    ? <HurtigResultat lg={lg} vis={visHurtig} r={hurtigResultat} />
    : <TrinnResultat lg={lg} visStatikk={statikkBeregnet} />;

  const mobilSammendrag = modus === "hurtig"
    ? (visHurtig && hurtigResultat.verdi !== null ? <><Symbol s={hurtigResultat.symbol} /> = <span className="num font-semibold">{fmt(hurtigResultat.verdi)} {hurtigResultat.enhet}</span></> : undefined)
    : steg === 4 && statikkBeregnet && lg.statikkRes.verdi
      ? <><Symbol s="M_maks" /> = <span className="num font-semibold">{medEnhet(lg.statikkRes.verdi.Mmaks.verdi, "Nmm")}</span></>
    : komb.uls.ned && steg === 3
      ? <><Symbol s="q_d" /> = <span className="num font-semibold">{fmt(komb.uls.ned.sum)} {komb.enhet}</span></>
      : lg.s !== null ? <><Symbol s="s" /> = <span className="num font-semibold">{fmt(lg.s)} kN/m²</span></> : undefined;

  const pdfHode = modus === "hurtig"
    ? { hva: hurtigType as "steg1" | "steg3" | "steg4" | HurtigType, av: !visHurtig || (hurtigType === "statikk" && lg.statikkRes.status !== "beregnet") }
    : steg === 4 ? { hva: "steg4" as const, av: !statikkBeregnet || lg.statikkRes.status !== "beregnet" }
    : steg === 3 ? { hva: "steg3" as const, av: komb.status === "ikke-beregnet" }
    : { hva: "steg1" as const, av: lg.sk === null && lg.gH === null };

  return (
    <CalculatorLayout
      actions={
        <>
          <Button variant="ghost" size="sm" icon="restart_alt" onClick={nullstill}>Nullstill</Button>
          <Button variant="secondary" size="sm" icon="science" onClick={lastEksempel}>Eksempel</Button>
          <Button variant="primary" size="sm" icon="picture_as_pdf" onClick={() => eksporter(pdfHode.hva)} disabled={eksporterer || pdfHode.av}>
            {eksporterer ? "Lager PDF …" : "Last ned PDF"}
          </Button>
        </>
      }
      result={resultat}
      guide={<Veiledning />}
      guideTitle="Formler og kilder"
      mobilSammendrag={mobilSammendrag}
    >
      <div id="last-arbeidsflate" className="scroll-mt-24 flex flex-col gap-4">
        <Segmented<"trinnvis" | "hurtig"> label="Arbeidsmåte" value={modus} onChange={lg.setModus} className="self-start"
          options={[{ value: "trinnvis", label: "Trinnvis", icon: "fact_check" }, { value: "hurtig", label: "Hurtigberegning", icon: "bolt" }]} />
        {modus === "trinnvis" && <Stegviser steg={stegListe} aktiv={steg} velg={(s) => gaTil(s)} />}
      </div>

      {modus === "hurtig" ? (
        <>
          <div role="radiogroup" aria-label="Beregning" className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-5 gap-2">
            {HURTIG.map((h) => {
              const valgt = h.id === hurtigType;
              return (
                <button key={h.id} type="button" role="radio" aria-checked={valgt} onClick={() => lg.setHurtigType(h.id)}
                  className={`text-left rounded-md border bg-paper px-3 py-2.5 transition-colors ${valgt ? "border-navy bg-navy-100/60 ring-1 ring-navy" : "border-line hover:border-navy hover:bg-mist"}`}>
                  <span className="flex items-center gap-2 text-[0.8125rem] font-semibold text-navy"><Icon name={h.ikon} size={16} className="shrink-0" />{h.kort ? <><span className="sm:hidden">{h.kort}</span><span className="hidden sm:inline">{h.navn}</span></> : h.navn}</span>
                  <span className="mt-0.5 block text-[0.75rem] text-steel leading-snug"><MedSymboler tekst={h.beskrivelse} /></span>
                </button>
              );
            })}
          </div>

          {(hurtigType === "mark" || hurtigType === "tak") && <><ByggestedPanel lg={lg} /><MarkPanel lg={lg} /></>}
          {hurtigType === "tak" && <TakPanel lg={lg} />}
          {hurtigType === "egenlast" && <EgenlastPanel lg={lg} visVinkel />}
          {hurtigType === "statikk" && <StatikkPanel lg={lg} visReaksjoner={visHurtig} />}
          {hurtigType === "kombinasjoner" && (
            <>
              <EgneLasterPanel lg={lg} />
              <VindPanel lg={lg} bokstav="W" />
              <B1B2Panel lg={lg} />
            </>
          )}

          <div className="flex flex-wrap items-center gap-2">
            <Button variant="primary" icon="calculate" onClick={beregnHurtig}>Beregn</Button>
            {visHurtig && (
              <Button variant="secondary" icon="picture_as_pdf" onClick={() => eksporter(hurtigType)} disabled={eksporterer}>Last ned PDF</Button>
            )}
          </div>

          {hurtigType === "kombinasjoner" && visHurtig && <KombinasjonsResultat r={komb} qdLinje={lg.qdLinje} />}
          {hurtigType === "statikk" && visHurtig && <StatikkResultat lg={lg} />}
        </>
      ) : (
        <>
          {steg === 1 && (
            <>
              <StegTittel steg={1} />
              <ByggestedPanel lg={lg} />
              <MarkPanel lg={lg} />
              <TakPanel lg={lg} />
              <EgenlastPanel lg={lg} />
              <Panel title="Oppsummering" actions={<Button size="sm" icon="picture_as_pdf" onClick={() => eksporter("steg1")} disabled={eksporterer || (lg.sk === null && lg.gH === null)}>Last ned PDF</Button>}>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <Lastkort navn="Snølast på mark" symbol="s_k" verdi={lg.sk} status={lg.mark.status} />
                  <Lastkort navn="Snølast på tak" symbol="s" verdi={lg.s} status={lg.tak.status} />
                  <Lastkort navn="Egenlast" symbol="g_h" verdi={lg.gH} status={lg.egenH.status} />
                </div>
              </Panel>
            </>
          )}

          {steg === 2 && (
            <>
              <StegTittel steg={2} />
              <Lastoversikt lg={lg} gaTil={gaTil} />
              <VindPanel lg={lg} />
              {mangler.length > 0 && (
                <Panel title={`Mangler (${mangler.length})`}>
                  <ul className="flex flex-col divide-y divide-line -my-1">
                    {mangler.map((m) => (
                      <li key={m.tekst} className="flex flex-wrap items-center justify-between gap-2 py-1.5">
                        <span className="text-[0.8125rem] text-navy"><MedSymboler tekst={m.tekst} /></span>
                        <Button size="sm" variant="ghost" iconRight="arrow_forward" onClick={() => gaTil(m.steg, m.panel)}>Gå til</Button>
                      </li>
                    ))}
                  </ul>
                </Panel>
              )}
              <Detaljer tittel="Ikke med i lastgrunnlaget">
                <Punktliste punkter={[
                  "Nyttelast på tak.",
                  "Skjev snølast (vises i steg 1, C), snøfonner, takutstikk og snøfangere.",
                ]} />
              </Detaljer>
            </>
          )}

          {steg === 3 && (
            <>
              <StegTittel steg={3} />
              <B1B2Panel lg={lg}>
                <div className="flex flex-wrap items-center gap-2">
                  <Button variant="primary" icon="calculate" onClick={beregnSteg3}>Beregn</Button>
                </div>
              </B1B2Panel>
              {steg3Beregnet && <KombinasjonsResultat r={komb} qdLinje={lg.qdLinje} />}
            </>
          )}

          {steg === 4 && (
            <>
              <StegTittel steg={4} />
              <StatikkPanel lg={lg} visReaksjoner={statikkBeregnet}>
                <div className="flex flex-wrap items-center gap-2">
                  <Button variant="primary" icon="calculate" onClick={beregnStatikk}>Beregn</Button>
                </div>
              </StatikkPanel>
              {statikkBeregnet && <StatikkResultat lg={lg} />}
            </>
          )}

          {/* Navigasjon mellom stegene */}
          <nav aria-label="Neste og forrige steg" className="flex items-center justify-between gap-2 border-t border-line pt-4">
            {steg > 1
              ? <Button variant="secondary" icon="arrow_back" onClick={() => gaTil((steg - 1) as Steg)}>Tilbake</Button>
              : <span />}
            {steg < 4
              ? <Button variant="navy" iconRight="arrow_forward" onClick={() => gaTil((steg + 1) as Steg)}>Neste</Button>
              : <Button variant="primary" icon="picture_as_pdf" onClick={() => eksporter("steg4")} disabled={eksporterer || !statikkBeregnet || lg.statikkRes.status !== "beregnet"}>Last ned PDF</Button>}
          </nav>
        </>
      )}
    </CalculatorLayout>
  );
}

/* ─── Steg 2: samlet lastoversikt ──────────────────────────── */

function Lastoversikt({ lg, gaTil }: { lg: Lastgrunnlag; gaTil: (s: Steg, panel?: string) => void }) {
  const vindStatus = (verdi: number | null): { tekst: string; tone: "ok" | "warn" | "neutral" } =>
    lg.vind.vurdering === "ikke-vurdert" ? { tekst: "Ikke vurdert", tone: "warn" }
    : lg.vind.vurdering === "ikke-aktuell" ? { tekst: "Ikke aktuell", tone: "neutral" }
    : verdi !== null ? { tekst: "Oppgitt", tone: "ok" } : { tekst: "Ikke oppgitt", tone: "warn" };
  const rader: { navn: ReactNode; type: string; verdi: number | null; status: ReactNode; steg: Steg; panel: string }[] = [
    { navn: <>Egenlast <Symbol s="g_h" /></>, type: "Permanent", verdi: lg.gH, status: <StatusMerke status={lg.egenH.status} />, steg: 1, panel: PANEL_ID.egenlast },
    { navn: <>Snølast <Symbol s="s" /></>, type: "Variabel", verdi: lg.s, status: <StatusMerke status={lg.tak.status} />, steg: 1, panel: PANEL_ID.tak },
    { navn: <>Vindlast <Symbol s="w" /></>, type: "Variabel", verdi: lg.vind.vurdering === "oppgitt" ? lg.wTrykk : null, status: <VindMerke {...vindStatus(lg.wTrykk)} />, steg: 2, panel: PANEL_ID.vind },
  ];
  return (
    <Panel title="Laster" description="Karakteristiske verdier per m² horisontalprojeksjon.">
      <table className="w-full text-[0.8125rem]">
        <caption className="sr-only">Laster</caption>
        <thead className="hidden md:table-header-group">
          <tr className="border-b border-line text-left text-[0.75rem] text-steel-700">
            <th className="py-2 pr-3 font-medium">Last</th>
            <th className="py-2 pr-3 font-medium">Type</th>
            <th className="py-2 pr-3 font-medium text-right">Verdi</th>
            <th className="py-2 pr-3 font-medium">Status</th>
            <th className="py-2 font-medium"><span className="sr-only">Rediger</span></th>
          </tr>
        </thead>
        <tbody>
          {rader.map((r, i) => (
            <tr key={i} className="border-b border-line last:border-b-0 grid grid-cols-[minmax(0,1fr)_auto] gap-x-3 gap-y-1 py-2.5 md:table-row md:py-0">
              <td className="md:py-2.5 md:pr-3 text-navy">{r.navn}<span className="block text-[0.75rem] text-steel md:hidden">{r.type}</span></td>
              <td className="hidden md:table-cell py-2.5 pr-3 text-steel-700">{r.type}</td>
              <td className="md:py-2.5 md:pr-3 num text-right whitespace-nowrap">{r.verdi !== null ? <>{fmt(r.verdi)} <span className="text-[0.75rem] text-steel">kN/m²</span></> : "—"}</td>
              <td className="md:py-2.5 md:pr-3">{r.status}</td>
              <td className="md:py-2.5 text-right">
                <Button size="sm" variant="ghost" icon="tune" onClick={() => gaTil(r.steg, r.panel)}>Rediger</Button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </Panel>
  );
}

function VindMerke({ tekst, tone }: { tekst: string; tone: "ok" | "warn" | "neutral" }) {
  const ikon = tone === "ok" ? "check_circle" : tone === "warn" ? "hourglass_empty" : "info";
  return <span className={`inline-flex items-center gap-1 h-6 px-2 rounded-sm text-[0.6875rem] font-semibold whitespace-nowrap ${tone === "ok" ? "bg-ok-50 text-ok" : tone === "warn" ? "bg-warn-50 text-warn" : "bg-mist text-steel-700 border border-line"}`}><Icon name={ikon} size={13} />{tekst}</span>;
}

/* ─── Resultatpaneler ──────────────────────────────────────── */

function TrinnResultat({ lg, visStatikk }: { lg: Lastgrunnlag; visStatikk: boolean }) {
  const r = lg.komb;
  const e = r.enhet;
  const st = lg.statikkRes.verdi;
  if (lg.steg === 4) {
    return (
      <ResultPanel title="Resultat – bjelke" empty="Fyll inn og trykk «Beregn».">
        {visStatikk && st ? (
          <div className="flex flex-col gap-4">
            <ResultValue label={<>Maks moment <Symbol s="M_maks" /></>} value={fmt(st.Mmaks.verdi, 0)} unit="Nmm" sub={`ved x = ${medEnhet(st.Mmaks.x, "mm")} · ${lg.statikkLast.type.toLowerCase()}`} />
            <dl>
              {st.opplagere.map((o) => <ResultRow key={o.navn} label={o.navn} value={fmt(o.R, 0)} unit="N" />)}
              <ResultRow label={<>Maks skjærkraft <Symbol s="V_maks" /></>} value={fmt(Math.abs(st.Vmaks.verdi), 0)} unit="N" />
              {lg.qStatikk !== null && st.tilfelle.felt.includes("q") && <ResultRow label={<>Linjelast <Symbol s="q" /></>} value={fmt(lg.qStatikk)} unit="N/mm" />}
            </dl>
            <p className="text-[0.75rem] text-steel">Ikke kapasitetskontroll.</p>
          </div>
        ) : undefined}
      </ResultPanel>
    );
  }
  return (
    <ResultPanel title="Resultat" actions={<SamlestatusMerke status={r.status} />}>
      <div className="flex flex-col gap-5">
        {r.uls.ned ? (
          <ResultValue label={r.status === "forelopig" ? "Størst av B1/B2 (foreløpig)" : <>Dimensjonerende last <Symbol s="q_d" /></>} value={fmt(r.uls.ned.sum)} unit={e} sub={r.uls.ned.navn} />
        ) : lg.s !== null ? (
          <ResultValue label={<>Snølast på tak <Symbol s="s" /></>} value={fmt(lg.s)} unit="kN/m²" sub="Karakteristisk." />
        ) : (
          <div className="border-l-[3px] border-line-strong pl-3">
            <p className="text-[1.125rem] font-semibold text-navy">Ikke beregnet</p>
            <p className="mt-1 text-[0.8125rem] text-steel">Start i steg 1.</p>
          </div>
        )}

        <div>
          <SectionLabel className="mb-1">Karakteristisk, per m²</SectionLabel>
          <dl>
            <Linje navn={<>Snølast på mark <Symbol s="s_k" /></>} verdi={lg.sk} status={lg.mark.status} />
            <Linje navn={<>Snølast på tak <Symbol s="s" /></>} verdi={lg.s} status={lg.tak.status} />
            <Linje navn={<>Egenlast <Symbol s="g_h" /></>} verdi={lg.gH} status={lg.egenH.status} />
            <ResultRow label="Vind" value={<span className="font-sans">{lg.vind.vurdering === "ikke-vurdert" ? "Ikke vurdert" : lg.vind.vurdering === "ikke-aktuell" ? "Ikke aktuell" : lg.wTrykk !== null ? fmt(lg.wTrykk) : "Ikke oppgitt"}</span>} unit={lg.vind.vurdering === "oppgitt" && lg.wTrykk !== null ? "kN/m²" : undefined} />
          </dl>
        </div>

        {r.status !== "ikke-beregnet" && (
          <div>
            <SectionLabel className="mb-1">B1 og B2 {lg.brukKfi ? "(med K_FI)" : "(uten K_FI)"}</SectionLabel>
            <dl>
              {(["B1", "B2"] as const).map((t) => {
                const k = storst(r.kombinasjoner, t);
                return <ResultRow key={t} label={t} value={k ? fmt(k.sum) : <span className="font-sans text-steel">{STATUS_TEKST[r.uls.status]}</span>} unit={k ? e : undefined} strong={k === r.uls.ned} />;
              })}
              {lg.qdLinje?.status === "beregnet" && <ResultRow label={<><Symbol s="q_d" /> × B/2</>} value={fmt(lg.qdLinje.verdi!.q)} unit="kN/m" />}
              <ResultRow label="SLS, karakteristisk" value={r.sls.ned ? fmt(r.sls.ned.sum) : "—"} unit={r.sls.ned ? e : undefined} />
            </dl>
          </div>
        )}
      </div>
    </ResultPanel>
  );
}

function Linje({ navn, verdi, status }: { navn: ReactNode; verdi: number | null; status: Status }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 py-2 border-b border-line last:border-b-0">
      <dt className="text-[0.8125rem] text-steel-700">{navn}</dt>
      <dd>{verdi !== null ? <span className="num text-[0.875rem] font-semibold text-navy">{fmt(verdi)} <span className="text-[0.75rem] font-normal text-steel">kN/m²</span></span> : <StatusMerke status={status} />}</dd>
    </div>
  );
}

function HurtigResultat({ lg, vis, r }: { lg: Lastgrunnlag; vis: boolean; r: { navn: string; symbol: string; verdi: number | null; enhet: string; status: Status; meldinger: string[] } }) {
  if (!vis) return <ResultPanel title="Resultat" empty="Fyll inn og trykk «Beregn»." />;
  const komb = lg.hurtigType === "kombinasjoner" ? lg.komb : null;
  const st = lg.hurtigType === "statikk" ? lg.statikkRes.verdi : undefined;
  if (st) {
    return (
      <ResultPanel title="Resultat – bjelke">
        <div className="flex flex-col gap-4">
          <ResultValue label={<>Maks moment <Symbol s="M_maks" /></>} value={fmt(st.Mmaks.verdi, 0)} unit="Nmm" sub={`ved x = ${medEnhet(st.Mmaks.x, "mm")}`} />
          <dl>
            {st.opplagere.map((o) => <ResultRow key={o.navn} label={o.navn} value={fmt(o.R, 0)} unit="N" />)}
            <ResultRow label={<>Maks skjærkraft <Symbol s="V_maks" /></>} value={fmt(Math.abs(st.Vmaks.verdi), 0)} unit="N" />
          </dl>
        </div>
      </ResultPanel>
    );
  }
  return (
    <ResultPanel title="Resultat" actions={komb ? <SamlestatusMerke status={komb.status} /> : <StatusMerke status={r.status} />}>
      <div className="flex flex-col gap-4">
        {r.verdi !== null ? (
          <ResultValue label={<>{r.navn} <Symbol s={r.symbol} /></>} value={fmt(r.verdi)} unit={r.enhet}
            sub={komb ? komb.uls.ned?.navn : "Karakteristisk, per m² horisontalprojeksjon."} />
        ) : (
          <div>
            <p className="text-[0.75rem] font-medium text-steel-700 mb-1.5">{r.navn}</p>
            <div className="border-l-[3px] border-line-strong pl-3">
              <p className="text-[1.125rem] font-semibold text-navy">Ikke beregnet</p>
              <div className="mt-1"><Punktliste punkter={r.meldinger.length ? r.meldinger : komb?.mangler ?? []} /></div>
            </div>
          </div>
        )}
        {komb && komb.status !== "ikke-beregnet" && (
          <dl>
            {lg.qdLinje?.status === "beregnet" && <ResultRow label={<><Symbol s="q_d" /> × B/2</>} value={fmt(lg.qdLinje.verdi!.q)} unit="kN/m" />}
            <ResultRow label="SLS, karakteristisk" value={komb.sls.ned ? fmt(komb.sls.ned.sum) : "—"} unit={komb.sls.ned ? komb.enhet : undefined} />
          </dl>
        )}
        {lg.hurtigType === "tak" && lg.skjev && <ResultRow label="Skjev last, redusert side" value={fmt(lg.skjev.redusertSide)} unit="kN/m²" />}
        {lg.hurtigType !== "kombinasjoner" && r.verdi !== null && r.meldinger.length > 0 && <Punktliste punkter={r.meldinger} />}
      </div>
    </ResultPanel>
  );
}

/* ─── Veiledning ───────────────────────────────────────────── */

function Veiledning() {
  return (
    <div className="flex flex-col gap-3">
      <ul className="list-disc pl-4 space-y-1">
        <li><MedSymboler tekst="s = μ_1 · C_e · C_t · s_k" /></li>
        <li><MedSymboler tekst="g_h = g / cos α · w_h = w / cos² α" /></li>
        <li><MedSymboler tekst="B1 = g × 1,35 + s × 1,05" /></li>
        <li><MedSymboler tekst="B2 = g × 1,2 + s × 1,5" /></li>
        <li><MedSymboler tekst="Med K_FI: ledende last × 0,9 (pålitelighetsklasse 1)" /></li>
        <li><MedSymboler tekst="q_d = største av B1 og B2" /></li>
        <li><MedSymboler tekst="Linjelast: q_d × B/2" /></li>
        <li><MedSymboler tekst="SLS = g + s (+ 0,7 · w)" /></li>
        <li><MedSymboler tekst="Bjelke: q = areallast × lastbredde; R, V og M etter Byggforsk 421.051" /></li>
      </ul>
      <Detaljer tittel="Kilder og uavklarte forhold">
        <div className="flex flex-col gap-2 text-[0.75rem]">
          <ul className="list-disc pl-4 space-y-1">
            <li>{KILDE_NS_EN_1990}.</li>
            <li>{KILDE_KONSTRUKSJONSBOKA}.</li>
            <li>{KILDE_471041}.</li>
            <li>{KILDE_471031}.</li>
            <li>{KILDE_421051}.</li>
          </ul>
          <p className="font-semibold text-navy">Uavklart</p>
          <ul className="list-disc pl-4 space-y-1">
            <li><MedSymboler tekst="Vind som medvirkende: 1,05 (boka) eller 0,9 (ψ_0 = 0,6)." /></li>
            <li><MedSymboler tekst="ψ_1/ψ_2: hyppig og tilnærmet permanent kombinasjon ikke med." /></li>
            <li><MedSymboler tekst="K_FI for pålitelighetsklasse 3 og 4." /></li>
            <li>Gjeldende NS-EN 1990 NA er ikke lest direkte.</li>
          </ul>
        </div>
      </Detaljer>
      <p className="text-[0.75rem] text-steel">Kontrolleres av ansvarlig prosjekterende.</p>
    </div>
  );
}
