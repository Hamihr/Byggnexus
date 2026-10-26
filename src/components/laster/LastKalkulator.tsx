"use client";

/**
 * Samlet konstruksjonskalkulator: fra karakteristiske laster på tak til dimensjonerende
 * lastkombinasjoner. To arbeidsmåter med samme data og samme beregninger:
 *  - Trinnvis: steg 1 (karakteristiske laster) → steg 2 (lastgrunnlag og kontroll) → steg 3 (kombinasjoner)
 *  - Hurtigberegning: én enkelt beregning med «Beregn» og egen PDF
 */
import { useEffect, useRef, useState, type ReactNode } from "react";
import toast from "react-hot-toast";
import {
  CalculatorLayout, Panel, Segmented, Button, Alert, ResultPanel, ResultValue, ResultRow, SectionLabel, Stat, Icon,
} from "@/components/ui";
import TakSkisse from "@/components/snolast/TakSkisse";
import { MedSymboler, StatusMerke, Symbol } from "@/components/snolast/Lastfelt";
import { fmt, KILDE_471041, STATUS_TEKST, type Status } from "@/lib/beregninger/snolast";
import { KILDE_471031 } from "@/lib/beregninger/egenlastTabell";
import { KILDE_KONSTRUKSJONSBOKA, KILDE_NS_EN_1990, SAMLESTATUS_TEKST } from "@/lib/beregninger/lastkombinasjoner";
import { useLastgrunnlag, type HurtigType, type Steg, type Lastgrunnlag } from "./useLastgrunnlag";
import {
  ByggestedPanel, MarkPanel, TakPanel, EgenlastPanel, VindPanel, PkPanel, EgneLasterPanel, Punktliste, PANEL_ID,
} from "./Paneler";
import { BegreperPanel, FaktorPanel, KombinasjonsPanel, LeddPanel, StatusPanel, SamlestatusMerke } from "./Kombinasjoner";
import Stegviser, { type Stegdef } from "./Stegviser";
import { lagRapportdata } from "./rapportdata";

const HURTIG: { id: HurtigType; navn: string; kort?: string; beskrivelse: string; ikon: string }[] = [
  { id: "mark", navn: "Snølast på mark", beskrivelse: "Kommune og høyde over havet → s_k", ikon: "location_on" },
  { id: "tak", navn: "Snølast på tak", beskrivelse: "Takform, takvinkel og s_k → s", ikon: "ac_unit" },
  { id: "egenlast", navn: "Egenlast på tak", beskrivelse: "Takkonstruksjon eller lag → g_h", ikon: "layers" },
  { id: "kombinasjoner", navn: "Lastkombinasjoner", kort: "Kombinasjoner", beskrivelse: "Dimensjonerende laster i ULS og SLS", ikon: "functions" },
];

const STEG_TITTEL: Record<Steg, string> = {
  1: "Karakteristiske laster",
  2: "Samlet lastgrunnlag og kontroll",
  3: "Dimensjonerende laster og lastkombinasjoner",
};

type Mangel = { tekst: string; steg: Steg; panel: string };

/** Tittel for hvert steg; får fokus ved stegbytte (skjermlesere og tastatur). */
function StegTittel({ steg, children }: { steg: Steg; children?: ReactNode }) {
  return (
    <div className="flex flex-col gap-1">
      <p className="text-[0.6875rem] font-semibold uppercase tracking-[0.08em] text-orange-ink">Steg {steg} av 3</p>
      <h2 id={`steg-${steg}-tittel`} tabIndex={-1} className="text-[1.25rem] font-extrabold leading-tight outline-none">{STEG_TITTEL[steg]}</h2>
      {children && <p className="text-[0.8125rem] text-steel max-w-2xl">{children}</p>}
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
  const vindAvklart = lg.vind.vurdering === "oppgitt" ? (lg.wTrykk !== null || lg.wSug !== null) : lg.vind.vurdering === "ikke-aktuell" ? lg.vind.begrunnelse.trim() !== "" : false;

  const mangler: Mangel[] = [
    ...(lg.mark.status !== "beregnet" ? lg.mark.meldinger.map((m) => ({ tekst: `Snølast på mark: ${m}`, steg: 1 as Steg, panel: lg.kildeMark === "tabell" ? PANEL_ID.byggested : PANEL_ID.mark })) : []),
    ...(lg.mark.status === "beregnet" && lg.tak.status !== "beregnet" ? lg.tak.meldinger.map((m) => ({ tekst: `Snølast på tak: ${m}`, steg: 1 as Steg, panel: PANEL_ID.tak })) : []),
    ...(lg.egenH.status !== "beregnet" ? lg.egenH.meldinger.map((m) => ({ tekst: `Egenlast: ${m}`, steg: 1 as Steg, panel: PANEL_ID.egenlast })) : []),
    ...(lg.vind.vurdering === "ikke-vurdert" ? [{ tekst: "Vindlast er ikke vurdert. Oppgi vindlast, eller begrunn at den ikke er aktuell.", steg: 2 as Steg, panel: PANEL_ID.vind }] : []),
    ...(lg.vind.vurdering === "ikke-aktuell" && !lg.vind.begrunnelse.trim() ? [{ tekst: "Begrunnelse for at vindlast ikke er aktuell mangler.", steg: 2 as Steg, panel: PANEL_ID.vind }] : []),
    ...(lg.vind.vurdering === "oppgitt" && lg.wTrykk === null && lg.wSug === null ? [{ tekst: "Vindlast er valgt, men ingen gyldig verdi er oppgitt.", steg: 2 as Steg, panel: PANEL_ID.vind }] : []),
    ...(lg.vind.vurdering === "oppgitt" ? [lg.vindTrykk, lg.vindSug].filter((u) => u.status === "ugyldig" || (u.status === "mangler-inndata" && u.meldinger.length > 0)).flatMap((u) => u.meldinger).map((m) => ({ tekst: `Vindlast: ${m}`, steg: 2 as Steg, panel: PANEL_ID.vind })) : []),
  ];

  const stegListe: Stegdef[] = [
    { nr: 1, tittel: STEG_TITTEL[1], kort: "Laster", tilstand: steg1Ok ? "ok" : steg1Startet ? "advarsel" : "tom" },
    { nr: 2, tittel: "Lastgrunnlag og kontroll", kort: "Kontroll", tilstand: steg1Ok && vindAvklart ? "ok" : steg1Startet || lg.vind.vurdering !== "ikke-vurdert" ? "advarsel" : "tom" },
    { nr: 3, tittel: "Lastkombinasjoner", kort: "Kombinasjoner", tilstand: komb.status === "fullstendig" || komb.status === "begrenset" ? "ok" : steg3Beregnet || lg.pk ? "advarsel" : "tom" },
  ];

  /* ─── PDF ─── */
  const [eksporterer, setEksporterer] = useState(false);
  async function eksporter(hva: "steg1" | "steg3" | HurtigType) {
    setEksporterer(true);
    try {
      const [{ renderToStaticMarkup }, { lagRapport, rapportFilnavn, svgTilPng }, { rapportLastgrunnlag, rapportKombinasjoner }] = await Promise.all([
        import("react-dom/server"), import("@/lib/pdfRapport"), import("@/lib/rapporter/lastrapport"),
      ]);
      const d = lagRapportdata(lg);
      if (hva === "steg3" || hva === "kombinasjoner") {
        await lagRapport({ ...rapportKombinasjoner(d, komb), filnavn: rapportFilnavn(lg.prosjekt, "lastkombinasjoner") });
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

  const lastEksempel = () => {
    lg.lastEksempel();
    setSteg3Beregnet(false);
    setHurtigBeregnet(null);
    toast.success("Eksempel fra Konstruksjonsboka lastet inn (Røa, 29°, PK1)");
  };

  /* ─── Hurtigberegning: resultat for valgt type ─── */
  const hurtigResultat = (() => {
    switch (hurtigType) {
      case "mark": return { navn: "Karakteristisk snølast på mark", symbol: "s_k", verdi: lg.sk, status: lg.mark.status, meldinger: lg.mark.meldinger };
      case "tak": return { navn: "Karakteristisk snølast på tak", symbol: "s", verdi: lg.s, status: lg.tak.status, meldinger: lg.tak.meldinger };
      case "egenlast": return { navn: "Egenlast på horisontalprojeksjon", symbol: "g_h", verdi: lg.gH, status: lg.egenH.status, meldinger: lg.egenH.meldinger };
      default: return { navn: "Dimensjonerende last, bruddgrense", symbol: "q_d", verdi: komb.uls.ned?.sum ?? null, status: komb.uls.status, meldinger: komb.uls.meldinger };
    }
  })();

  const beregnHurtig = () => {
    setHurtigBeregnet(hurtigType);
    if (hurtigResultat.verdi === null) toast.error("Beregningen mangler inndata. Se meldingene.");
    requestAnimationFrame(() => document.getElementById(hurtigType === "kombinasjoner" ? "kombinasjoner-resultat" : "resultat")?.scrollIntoView({ behavior: "smooth", block: "start" }));
  };
  const beregnSteg3 = () => {
    setSteg3Beregnet(true);
    requestAnimationFrame(() => document.getElementById("kombinasjoner-resultat")?.scrollIntoView({ behavior: "smooth", block: "start" }));
  };

  /* ─── Høyre kolonne ─── */
  const resultat = modus === "hurtig"
    ? <HurtigResultat lg={lg} vis={visHurtig} r={hurtigResultat} />
    : <TrinnResultat lg={lg} />;

  const mobilSammendrag = modus === "hurtig"
    ? (visHurtig && hurtigResultat.verdi !== null ? <><Symbol s={hurtigResultat.symbol} /> = <span className="num font-semibold">{fmt(hurtigResultat.verdi)} kN/m²</span></> : undefined)
    : komb.uls.ned && steg === 3
      ? <><Symbol s="q_d" /> = <span className="num font-semibold">{fmt(komb.uls.ned.sum)} kN/m²</span></>
      : lg.s !== null ? <><Symbol s="s" /> = <span className="num font-semibold">{fmt(lg.s)} kN/m²</span></> : undefined;

  const pdfHode = modus === "hurtig"
    ? { tekst: "PDF", hva: hurtigType as "steg1" | "steg3" | HurtigType, av: !visHurtig }
    : steg === 3 ? { tekst: "PDF steg 3", hva: "steg3" as const, av: komb.status === "ikke-beregnet" }
    : { tekst: "PDF steg 1", hva: "steg1" as const, av: lg.sk === null && lg.gH === null };

  return (
    <CalculatorLayout
      actions={
        <>
          <Button variant="secondary" size="sm" icon="science" onClick={lastEksempel}>Eksempel fra Konstruksjonsboka</Button>
          <Button variant="primary" size="sm" icon="picture_as_pdf" onClick={() => eksporter(pdfHode.hva)} disabled={eksporterer || pdfHode.av}>
            {eksporterer ? "Lager PDF …" : pdfHode.tekst}
          </Button>
        </>
      }
      result={resultat}
      guide={<Veiledning />}
      guideTitle="Formler og kilder"
      mobilSammendrag={mobilSammendrag}
    >
      <div id="last-arbeidsflate" className="scroll-mt-24 flex flex-col gap-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <Segmented<"trinnvis" | "hurtig"> label="Arbeidsmåte" value={modus} onChange={lg.setModus}
            options={[{ value: "trinnvis", label: "Trinnvis beregning", icon: "fact_check" }, { value: "hurtig", label: "Hurtigberegning", icon: "bolt" }]} />
          <p className="text-[0.75rem] text-steel sm:text-right sm:max-w-[18rem]">
            {modus === "trinnvis" ? "Tre steg fra laster til lastkombinasjoner. Dataene deles mellom stegene." : "Én beregning om gangen. Bruker de samme dataene som trinnvis beregning."}
          </p>
        </div>
        {modus === "trinnvis" && <Stegviser steg={stegListe} aktiv={steg} velg={(s) => gaTil(s)} />}
      </div>

      {modus === "hurtig" ? (
        <>
          <Panel title="Velg beregning" description="Fyll inn verdiene og trykk «Beregn».">
            <div role="radiogroup" aria-label="Beregning" className="grid grid-cols-2 lg:grid-cols-4 gap-2">
              {HURTIG.map((h) => {
                const valgt = h.id === hurtigType;
                return (
                  <button key={h.id} type="button" role="radio" aria-checked={valgt} onClick={() => lg.setHurtigType(h.id)}
                    className={`text-left rounded-md border px-3 py-2.5 transition-colors ${valgt ? "border-navy bg-navy-100/60 ring-1 ring-navy" : "border-line hover:border-navy hover:bg-mist"}`}>
                    <span className="flex items-center gap-2 text-[0.8125rem] font-semibold text-navy"><Icon name={h.ikon} size={16} className="shrink-0" />{h.kort ? <><span className="sm:hidden">{h.kort}</span><span className="hidden sm:inline">{h.navn}</span></> : h.navn}</span>
                    <span className="mt-0.5 block text-[0.75rem] text-steel leading-snug"><MedSymboler tekst={h.beskrivelse} /></span>
                  </button>
                );
              })}
            </div>
          </Panel>

          {(hurtigType === "mark" || hurtigType === "tak") && <><ByggestedPanel lg={lg} /><MarkPanel lg={lg} /></>}
          {hurtigType === "tak" && <TakPanel lg={lg} />}
          {hurtigType === "egenlast" && <EgenlastPanel lg={lg} visVinkel />}
          {hurtigType === "kombinasjoner" && (
            <>
              <EgneLasterPanel lg={lg} />
              <VindPanel lg={lg} bokstav="W" />
              <PkPanel lg={lg} />
            </>
          )}

          <div className="flex flex-wrap items-center gap-2">
            <Button variant="primary" icon="calculate" onClick={beregnHurtig}>Beregn</Button>
            {visHurtig && (
              <Button variant="secondary" icon="picture_as_pdf" onClick={() => eksporter(hurtigType)} disabled={eksporterer}>PDF for denne beregningen</Button>
            )}
            {visHurtig && <span className="text-[0.75rem] text-steel">Resultatet oppdateres når du endrer verdiene.</span>}
          </div>

          {hurtigType === "kombinasjoner" && visHurtig && <KombinasjonsResultat lg={lg} />}
        </>
      ) : (
        <>
          {steg === 1 && (
            <>
              <StegTittel steg={1}>Snølast på mark og tak og egenlast på tak, som karakteristiske verdier per m² horisontalprojeksjon.</StegTittel>
              <ByggestedPanel lg={lg} />
              <MarkPanel lg={lg} />
              <TakPanel lg={lg} />
              <EgenlastPanel lg={lg} />
              <Panel title="Oppsummering steg 1" description="Karakteristiske laster som går videre til lastgrunnlaget."
                actions={<Button size="sm" icon="picture_as_pdf" onClick={() => eksporter("steg1")} disabled={eksporterer || (lg.sk === null && lg.gH === null)}>PDF steg 1</Button>}>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <Lastkort navn="Snølast på mark" symbol="s_k" verdi={lg.sk} status={lg.mark.status} />
                  <Lastkort navn="Snølast på tak" symbol="s" verdi={lg.s} status={lg.tak.status} />
                  <Lastkort navn="Egenlast på tak" symbol="g_h" verdi={lg.gH} status={lg.egenH.status} />
                </div>
              </Panel>
            </>
          )}

          {steg === 2 && (
            <>
              <StegTittel steg={2}>Kontroller at alle laster er med, rett opp mangler, og ta stilling til vindlasten.</StegTittel>
              <Lastoversikt lg={lg} gaTil={gaTil} />
              <VindPanel lg={lg} />
              <Panel title="Kontroll av lastgrunnlaget" description="Mangler og ugyldige data, og laster som ikke er med.">
                <div className="flex flex-col gap-4">
                  {mangler.length === 0 ? (
                    <Alert tone="ok" title="Lastgrunnlaget er komplett">Alle laster i kalkulatoren er beregnet eller vurdert.</Alert>
                  ) : (
                    <div>
                      <SectionLabel className="mb-1.5">Mangler og ugyldige data ({mangler.length})</SectionLabel>
                      <ul className="flex flex-col divide-y divide-line rounded-md border border-line">
                        {mangler.map((m) => (
                          <li key={m.tekst} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2">
                            <span className="text-[0.8125rem] text-navy"><MedSymboler tekst={m.tekst} /></span>
                            <Button size="sm" variant="ghost" iconRight="arrow_forward" onClick={() => gaTil(m.steg, m.panel)}>Gå til</Button>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                  <div>
                    <SectionLabel className="mb-1.5">Ikke med i lastgrunnlaget</SectionLabel>
                    <Punktliste punkter={[
                      "Nyttelast på tak og andre variable laster enn snø og vind.",
                      "Skjev snølast på saltak — kontrolleres som eget lasttilfelle (verdien vises i steg 1, C).",
                      "Snøfonner ved oppbygg, parapet og nivåforskjeller, takutstikk og snøfangere.",
                      "Egenlast av bærende bjelker/sperrer som ikke er med i takkonstruksjonen.",
                    ]} />
                  </div>
                </div>
              </Panel>
            </>
          )}

          {steg === 3 && (
            <>
              <StegTittel steg={3}>Lastene fra steg 1 og 2 kombineres med lastfaktorer for bruddgrense og bruksgrense.</StegTittel>
              <BegreperPanel />
              <PkPanel lg={lg}>
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <Button variant="primary" icon="calculate" onClick={beregnSteg3}>Beregn</Button>
                  {steg3Beregnet && <span className="text-[0.75rem] text-steel">Resultatet oppdateres når du endrer verdiene.</span>}
                </div>
              </PkPanel>
              {steg3Beregnet && <KombinasjonsResultat lg={lg} />}
            </>
          )}

          {/* Navigasjon mellom stegene */}
          <nav aria-label="Neste og forrige steg" className="flex items-center justify-between gap-2 border-t border-line pt-4">
            {steg > 1
              ? <Button variant="secondary" icon="arrow_back" onClick={() => gaTil((steg - 1) as Steg)}>Tilbake</Button>
              : <span />}
            {steg < 3
              ? <Button variant="navy" iconRight="arrow_forward" onClick={() => gaTil((steg + 1) as Steg)}>Neste: {steg === 1 ? "Kontroll" : "Kombinasjoner"}</Button>
              : <Button variant="primary" icon="picture_as_pdf" onClick={() => eksporter("steg3")} disabled={eksporterer || komb.status === "ikke-beregnet"}>PDF steg 3</Button>}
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
  const rader: { navn: ReactNode; type: string; verdi: number | null; status: ReactNode; kilde: string; steg: Steg; panel: string }[] = [
    { navn: <>Snølast på mark <Symbol s="s_k" /></>, type: "Grunnlag for s", verdi: lg.sk, status: <StatusMerke status={lg.mark.status} />, kilde: "Steg 1, B", steg: 1, panel: PANEL_ID.mark },
    { navn: <>Egenlast på tak <Symbol s="g_h" /></>, type: "Permanent", verdi: lg.gH, status: <StatusMerke status={lg.egenH.status} />, kilde: "Steg 1, D", steg: 1, panel: PANEL_ID.egenlast },
    { navn: <>Snølast på tak <Symbol s="s" /></>, type: "Variabel", verdi: lg.s, status: <StatusMerke status={lg.tak.status} />, kilde: "Steg 1, C", steg: 1, panel: PANEL_ID.tak },
    { navn: <>Vindtrykk <Symbol s="w_h,trykk" /></>, type: "Variabel", verdi: lg.vind.vurdering === "oppgitt" ? lg.wTrykk : null, status: <VindMerke {...vindStatus(lg.wTrykk)} />, kilde: "Steg 2, E", steg: 2, panel: PANEL_ID.vind },
    { navn: <>Vindsug <Symbol s="w_h,sug" /></>, type: "Variabel (oppløft)", verdi: lg.vind.vurdering === "oppgitt" ? lg.wSug : null, status: <VindMerke {...vindStatus(lg.wSug)} />, kilde: "Steg 2, E", steg: 2, panel: PANEL_ID.vind },
  ];
  return (
    <Panel title="Samlet lastgrunnlag" description="Karakteristiske laster per m² horisontalprojeksjon. Endringer i steg 1 vises her automatisk.">
      <table className="w-full text-[0.8125rem]">
        <caption className="sr-only">Samlet lastgrunnlag</caption>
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
              <td className="md:py-2.5 md:pr-3 text-navy">{r.navn}<span className="block text-[0.75rem] text-steel md:hidden">{r.type} · {r.kilde}</span></td>
              <td className="hidden md:table-cell py-2.5 pr-3 text-steel-700">{r.type}</td>
              <td className="md:py-2.5 md:pr-3 num text-right whitespace-nowrap">{r.verdi !== null ? <>{fmt(r.verdi)} <span className="text-[0.75rem] text-steel">kN/m²</span></> : "—"}</td>
              <td className="md:py-2.5 md:pr-3">{r.status}</td>
              <td className="md:py-2.5 text-right">
                <Button size="sm" variant="ghost" icon="tune" onClick={() => gaTil(r.steg, r.panel)} aria-label={`Rediger (${r.kilde})`}>Rediger</Button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="mt-3 text-[0.75rem] text-steel">«—» betyr at verdien mangler. En last som mangler, regnes ikke som null.</p>
    </Panel>
  );
}

function VindMerke({ tekst, tone }: { tekst: string; tone: "ok" | "warn" | "neutral" }) {
  const ikon = tone === "ok" ? "check_circle" : tone === "warn" ? "hourglass_empty" : "info";
  return <span className={`inline-flex items-center gap-1 h-6 px-2 rounded-sm text-[0.6875rem] font-semibold whitespace-nowrap ${tone === "ok" ? "bg-ok-50 text-ok" : tone === "warn" ? "bg-warn-50 text-warn" : "bg-mist text-steel-700 border border-line"}`}><Icon name={ikon} size={13} />{tekst}</span>;
}

/* ─── Steg 3 / hurtig: kombinasjonstabeller ────────────────── */

function KombinasjonsResultat({ lg }: { lg: Lastgrunnlag }) {
  const r = lg.komb;
  const uls = r.kombinasjoner.filter((k) => k.type !== "SLS");
  const sls = r.kombinasjoner.filter((k) => k.type === "SLS");
  const dim = r.uls.ned ?? r.sls.ned;
  return (
    <div id="kombinasjoner-resultat" className="scroll-mt-24 flex flex-col gap-6">
      <FaktorPanel kfi={r.kfi} />
      <KombinasjonsPanel
        tittel="Bruddgrensetilstand (ULS)"
        beskrivelse="B1 og B2 med hver variabel last som ledende. Største last nedover og største oppløft er dimensjonerende."
        liste={uls}
        dimensjonerende={[r.uls.ned, r.uls.opp]}
        ikkeBeregnet={r.uls.status !== "beregnet" ? r.uls.meldinger : undefined}
      />
      <KombinasjonsPanel
        tittel="Bruksgrensetilstand (SLS), karakteristisk"
        beskrivelse="Brukes først og fremst til kontroll av nedbøyning."
        liste={sls}
        dimensjonerende={[r.sls.ned]}
        ikkeBeregnet={r.sls.status !== "beregnet" ? r.sls.meldinger : undefined}
      />
      {dim && <LeddPanel k={dim} />}
      <StatusPanel r={r} />
    </div>
  );
}

/* ─── Resultatpaneler ──────────────────────────────────────── */

function TrinnResultat({ lg }: { lg: Lastgrunnlag }) {
  const r = lg.komb;
  return (
    <ResultPanel title="Resultat" actions={<SamlestatusMerke status={r.status} />}>
      <div className="flex flex-col gap-5">
        {r.uls.ned ? (
          <ResultValue label={<>Dimensjonerende last, bruddgrense <Symbol s="q_d" /></>} value={fmt(r.uls.ned.sum)} unit="kN/m²"
            sub={<>{r.uls.ned.navn}. {SAMLESTATUS_TEKST[r.status]} — se steg 3.</>} />
        ) : lg.s !== null ? (
          <ResultValue label={<>Karakteristisk snølast på tak, <Symbol s="s" /></>} value={fmt(lg.s)} unit="kN/m²"
            sub="Karakteristisk verdi. Lastkombinasjoner beregnes i steg 3." />
        ) : (
          <div>
            <p className="text-[0.75rem] font-medium text-steel-700 mb-1.5">Lastgrunnlag</p>
            <div className="border-l-[3px] border-line-strong pl-3">
              <p className="text-[1.125rem] font-semibold text-navy">Ikke beregnet ennå</p>
              <p className="mt-1 text-[0.8125rem] text-steel">Start med byggested og takform i steg 1.</p>
            </div>
          </div>
        )}

        <div>
          <SectionLabel className="mb-1">Karakteristiske laster</SectionLabel>
          <dl>
            <Linje navn={<>Snølast på mark <Symbol s="s_k" /></>} verdi={lg.sk} status={lg.mark.status} />
            <Linje navn={<>Snølast på tak <Symbol s="s" /></>} verdi={lg.s} status={lg.tak.status} />
            <Linje navn={<>Egenlast <Symbol s="g_h" /></>} verdi={lg.gH} status={lg.egenH.status} />
            <ResultRow label="Vindlast" value={<span className="font-sans">{lg.vind.vurdering === "ikke-vurdert" ? "Ikke vurdert" : lg.vind.vurdering === "ikke-aktuell" ? "Ikke aktuell" : [lg.wTrykk !== null ? `+${fmt(lg.wTrykk)}` : null, lg.wSug !== null ? `−${fmt(lg.wSug)}` : null].filter(Boolean).join(" / ") || "Ikke oppgitt"}</span>} unit={lg.vind.vurdering === "oppgitt" && (lg.wTrykk !== null || lg.wSug !== null) ? "kN/m²" : undefined} />
          </dl>
        </div>

        {r.status !== "ikke-beregnet" && (
          <div>
            <SectionLabel className="mb-1">Dimensjonerende</SectionLabel>
            <dl>
              <ResultRow label="Bruddgrense, nedover" value={r.uls.ned ? fmt(r.uls.ned.sum) : <span className="font-sans text-steel">{STATUS_TEKST[r.uls.status]}</span>} unit={r.uls.ned ? "kN/m²" : undefined} strong />
              {r.uls.opp && <ResultRow label="Bruddgrense, oppløft" value={fmt(r.uls.opp.sum)} unit="kN/m²" />}
              <ResultRow label="Bruksgrense, karakteristisk" value={r.sls.ned ? fmt(r.sls.ned.sum) : "—"} unit={r.sls.ned ? "kN/m²" : undefined} />
            </dl>
          </div>
        )}

        {r.status === "forelopig" && (
          <Alert tone="warn" title="Foreløpig">Vind eller pålitelighetsklasse er ikke avklart. Tallene er ikke grunnlag for dimensjonering.</Alert>
        )}
        <p className="text-[0.75rem] text-steel">Per m² horisontalprojeksjon. Kontrolleres av ansvarlig prosjekterende.</p>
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

function HurtigResultat({ lg, vis, r }: { lg: Lastgrunnlag; vis: boolean; r: { navn: string; symbol: string; verdi: number | null; status: Status; meldinger: string[] } }) {
  if (!vis) return <ResultPanel title="Resultat" empty="Fyll inn verdiene og trykk «Beregn»." />;
  const komb = lg.hurtigType === "kombinasjoner" ? lg.komb : null;
  return (
    <ResultPanel title="Resultat" actions={komb ? <SamlestatusMerke status={komb.status} /> : <StatusMerke status={r.status} />}>
      <div className="flex flex-col gap-4">
        {r.verdi !== null ? (
          <ResultValue label={<>{r.navn}, <Symbol s={r.symbol} /></>} value={fmt(r.verdi)} unit="kN/m²"
            sub={komb ? komb.uls.ned?.navn : "Karakteristisk verdi per m² horisontalprojeksjon."} />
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
            {komb.uls.opp && <ResultRow label="Bruddgrense, oppløft" value={fmt(komb.uls.opp.sum)} unit="kN/m²" />}
            <ResultRow label="Bruksgrense, karakteristisk" value={komb.sls.ned ? fmt(komb.sls.ned.sum) : "—"} unit={komb.sls.ned ? "kN/m²" : undefined} />
          </dl>
        )}
        {komb && komb.status === "forelopig" && <Alert tone="warn" title="Foreløpig">{komb.grunner[0]}</Alert>}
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
      <SectionLabel>Formler</SectionLabel>
      <ul className="list-disc pl-4 space-y-1">
        <li><MedSymboler tekst="s_k = s_k,0 + n · Δs_k ≤ s_k,maks, der n = (H − H_g)/100 rundes opp." /></li>
        <li><MedSymboler tekst="s = μ_1 · C_e · C_t · s_k (NS-EN 1991-1-3). μ_1 = 0,8 for α ≤ 30°, 0,8 · (60 − α)/30 for 30° < α < 60°, 0 for α ≥ 60°." /></li>
        <li><MedSymboler tekst="Egenlast på skrå takflate: g_h = g / cos α. Vind normalt på takflaten: w_h = w / cos² α." /></li>
        <li><MedSymboler tekst="B1: 1,35 · G + 1,05 · K_FI · Q_1 + 1,05 · Q_i" /></li>
        <li><MedSymboler tekst="B2: 1,2 · G + 1,5 · K_FI · Q_1 + 1,05 · Q_i" /></li>
        <li><MedSymboler tekst="Oppløft: 1,0 · G − 1,5 · K_FI · W" /></li>
        <li><MedSymboler tekst="Bruksgrense, karakteristisk: G + Q_1 + 0,7 · Q_i" /></li>
      </ul>
      <SectionLabel className="mt-2">Kilder</SectionLabel>
      <ul className="list-disc pl-4 space-y-1">
        <li>{KILDE_NS_EN_1990}.</li>
        <li>{KILDE_KONSTRUKSJONSBOKA}.</li>
        <li>{KILDE_471041}.</li>
        <li>{KILDE_471031}.</li>
      </ul>
      <SectionLabel className="mt-2">Ikke verifisert</SectionLabel>
      <ul className="list-disc pl-4 space-y-1">
        <li><MedSymboler tekst="K_FI for pålitelighetsklasse 3 og 4 — ikke lagt inn." /></li>
        <li><MedSymboler tekst="ψ_1 og ψ_2 (ofte forekommende og tilnærmet permanent kombinasjon) — ikke lagt inn." /></li>
        <li><MedSymboler tekst="Vind som medvirkende last: boka bruker 1,05; sekundærkilder oppgir ψ_0 = 0,6 (gir 0,9). Kalkulatoren bruker bokas verdi." /></li>
        <li>Tabell 3 (471.041) er bare stikkprøvekontrollert mot NA.4.1(901).</li>
        <li>Gjeldende utgave av NS-EN 1990 NA er ikke kontrollert direkte.</li>
      </ul>
      <Alert tone="warn" title="Ikke prosjektering">
        Kalkulatoren viser laster og lastkombinasjoner for læring og kontroll. Dimensjonering av sperrer, bjelker, søyler og forbindelser er ikke med. Resultatene må kontrolleres av ansvarlig prosjekterende.
      </Alert>
    </div>
  );
}
