"use client";

import { useCallback, useMemo, useRef, useState, type ReactNode } from "react";
import { useBruker } from "@/lib/bruker";
import { useFirestoreDraft } from "@/hooks/useFirestoreDraft";
import {
  CalculatorLayout, Panel, Field, FieldGrid, Input, Select, Segmented, Button, Alert,
  ResultPanel, ResultValue, ResultRow, SectionLabel, TABLE_CONTROL,
} from "@/components/ui";
import TakSkisse from "@/components/snolast/TakSkisse";
import toast from "react-hot-toast";
import { Faktor, MedSymboler, StatusMerke, Symbol, Tallfelt, tallfeil } from "@/components/snolast/Lastfelt";
import {
  KOMMUNER, TAKFORMER, KILDE_471041,
  lesTall, finnKommune, snolastPaMark, osloIntervall, formfaktor, snolastPaTak, skjevLastSaltak, kontrollerEgneVerdier,
  flatelastForLag, summerEgenlast, tilHorisontal, fmt,
  type Grunnlag, type Takform, type EgenlastLag, type EgenlastMetode, type Status, type Utfall,
} from "@/lib/beregninger/snolast";
import {
  TAKKONSTRUKSJONER, TILLEGG, BYGGEVARER, MATERIALER, KILDE_471031, type Lastflate,
} from "@/lib/beregninger/egenlastTabell";

/* Skjemaverdier holdes som tekst (komma som desimalskille) og tolkes med lesTall. */
type LagSkjema = { id: string; beskrivelse: string; metode: EgenlastMetode; flatelast: string; tykkelse: string; tyngdetetthet: string; kilde: string };
const tomtLag = (id: string): LagSkjema => ({ id, beskrivelse: "", metode: "direkte", flatelast: "", tykkelse: "", tyngdetetthet: "", kilde: "" });
const tilLag = (l: LagSkjema): EgenlastLag => ({
  id: l.id, beskrivelse: l.beskrivelse, metode: l.metode,
  flatelast: lesTall(l.flatelast), tykkelse: lesTall(l.tykkelse), tyngdetetthet: lesTall(l.tyngdetetthet),
});
const tallTekst = (v: number) => v.toLocaleString("nb-NO", { maximumFractionDigits: 3 });
const intervall = (min: number, maks: number) => (min === maks ? tallTekst(min) : `${tallTekst(min)}–${tallTekst(maks)}`);

const LAG_RUTER = "sm:grid-cols-[minmax(0,1fr)_10rem_6.5rem_6.5rem_6.5rem_2.25rem]";
const GRUPPER = [...new Set(TAKKONSTRUKSJONER.map((k) => k.gruppe))];
const FLATE_TEKST: Record<Lastflate, string> = {
  "skrå": "skrå takflate",
  "horisontal": "horisontal takflate",
  "uavklart": "ikke entydig angitt",
};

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
function Steg({ bokstav, children }: { bokstav: string; children: ReactNode }) {
  return (
    <span className="flex items-center gap-2.5">
      <span className="num grid place-items-center w-6 h-6 rounded-sm bg-navy text-white text-[0.75rem] font-semibold shrink-0">{bokstav}</span>
      {children}
    </span>
  );
}

function Meldinger({ utfall }: { utfall: Utfall<unknown> }) {
  if (utfall.meldinger.length === 0) return null;
  return (
    <ul className="list-disc pl-4 text-[0.8125rem] text-steel-700 space-y-0.5">
      {utfall.meldinger.map((m) => <li key={m}><MedSymboler tekst={m} /></li>)}
    </ul>
  );
}

export default function SnolastKalkulator() {
  /* A: Prosjekt og byggested */
  const [prosjekt, setProsjekt] = useState("");
  const [kommuneTekst, setKommuneTekst] = useState("");
  const [variant, setVariant] = useState("");
  const [hoh, setHoh] = useState("");
  const [kildeMark, setKildeMark] = useState<"tabell" | "manuell">("tabell");
  const [manuell, setManuell] = useState({ sk0: "", Hg: "", dsk: "", skmaks: "" });

  /* C: Tak */
  const [form, setForm] = useState<Takform>("saltak");
  const [alfaTekst, setAlfaTekst] = useState("");
  const [snofangere, setSnofangere] = useState(false);
  const [ce, setCe] = useState("1,0");
  const [ct, setCt] = useState("1,0");

  /* D: Egenlast */
  const [egenMetode, setEgenMetode] = useState<"konstruksjon" | "lag">("konstruksjon");
  const [konstruksjonId, setKonstruksjonId] = useState("");
  const [tillegg, setTillegg] = useState<string[]>([]);
  const teller = useRef(1);
  const [lag, setLag] = useState<LagSkjema[]>([tomtLag("lag-1")]);
  const [lagFlate, setLagFlate] = useState<"skrå" | "horisontal">("skrå");
  const oppdaterLag = (id: string, endring: Partial<LagSkjema>) => setLag((l) => l.map((x) => (x.id === id ? { ...x, ...endring } : x)));

  /* Automatisk lagring: lokalt i nettleseren, eller på kontoen når brukeren er innlogget */
  const user = useBruker();
  const draftData = useMemo(() => ({
    prosjekt, kommuneTekst, variant, hoh, kildeMark, manuell, form, alfaTekst, snofangere, ce, ct,
    egenMetode, konstruksjonId, tillegg, lag, lagFlate,
  }), [prosjekt, kommuneTekst, variant, hoh, kildeMark, manuell, form, alfaTekst, snofangere, ce, ct, egenMetode, konstruksjonId, tillegg, lag, lagFlate]);
  const handleDraftLoad = useCallback((d: Partial<typeof draftData>) => {
    const tekst = (v: unknown, sett: (x: string) => void) => { if (typeof v === "string") sett(v); };
    tekst(d.prosjekt, setProsjekt); tekst(d.kommuneTekst, setKommuneTekst); tekst(d.variant, setVariant); tekst(d.hoh, setHoh);
    tekst(d.alfaTekst, setAlfaTekst); tekst(d.ce, setCe); tekst(d.ct, setCt); tekst(d.konstruksjonId, setKonstruksjonId);
    if (d.kildeMark === "tabell" || d.kildeMark === "manuell") setKildeMark(d.kildeMark);
    if (d.manuell) setManuell((m) => ({ ...m, ...d.manuell }));
    if (d.form === "flatt" || d.form === "pulttak" || d.form === "saltak") setForm(d.form);
    if (typeof d.snofangere === "boolean") setSnofangere(d.snofangere);
    if (d.egenMetode === "konstruksjon" || d.egenMetode === "lag") setEgenMetode(d.egenMetode);
    if (Array.isArray(d.tillegg)) setTillegg(d.tillegg);
    if (Array.isArray(d.lag) && d.lag.length) {
      setLag(d.lag.map((l) => ({ ...tomtLag(l.id), ...l })));
      teller.current = Math.max(teller.current, ...d.lag.map((l) => Number(String(l.id).split("-")[1]) || 0));
    }
    if (d.lagFlate === "skrå" || d.lagFlate === "horisontal") setLagFlate(d.lagFlate);
  }, []);
  useFirestoreDraft("snolast", user?.uid ?? null, draftData, handleDraftLoad);

  /* ─── Snølast på mark ─── */
  const kommune = finnKommune(kommuneTekst);
  const H = lesTall(hoh);
  const erOslo = kommune?.kommune === "Oslo";
  const varianter = kommune && !erOslo ? kommune.rader.filter((r) => r.variant) : [];
  const osloRad = erOslo ? osloIntervall(kommune.rader, H) : null;
  const valgtRad = kommune
    ? erOslo ? osloRad?.verdi ?? null : kommune.rader.find((r) => (r.variant ?? "") === variant) ?? kommune.rader[0]
    : null;

  const grunnlag: Grunnlag | null = kildeMark === "manuell"
    ? { sk0: lesTall(manuell.sk0), Hu: null, Hg: lesTall(manuell.Hg), dsk: lesTall(manuell.dsk), skmaks: lesTall(manuell.skmaks) }
    : valgtRad;

  // Billig beregning — regnes direkte ved hver endring
  const mark: Utfall<{ sk: number; n: number; ubegrenset: number; begrenset: boolean }> = (() => {
    if (kildeMark === "tabell") {
      if (!kommuneTekst.trim()) return { status: "mangler-inndata", meldinger: ["Skriv inn kommunen."] };
      if (!kommune) return { status: "mangler-inndata", meldinger: ["Fant ikke kommunen i tabell 3. Bruk kommunenavn fra før 2020, eller oppgi verdiene manuelt."] };
      if (osloRad && osloRad.status !== "beregnet") return { status: osloRad.status, meldinger: osloRad.meldinger };
    } else if (grunnlag && kontrollerEgneVerdier(grunnlag).length > 0) {
      return { status: "mangler-inndata", meldinger: kontrollerEgneVerdier(grunnlag) };
    }
    if (!grunnlag) return { status: "mangler-inndata", meldinger: ["Velg kommune."] };
    return snolastPaMark(erOslo ? { ...grunnlag, Hg: null, dsk: null } : grunnlag, H);
  })();
  const sk = mark.status === "beregnet" ? mark.verdi!.sk : null;

  /* ─── Snølast på tak ─── */
  const alfa = form === "flatt" ? 0 : lesTall(alfaTekst);
  const mu = formfaktor(form, form === "flatt" ? null : alfa, snofangere);
  const tak: Utfall<{ s: number }> =
    sk === null ? { status: mark.status === "ugyldig" ? "ugyldig" : mark.status === "avventer-grunnlag" ? "avventer-grunnlag" : "mangler-inndata", meldinger: ["Snølast på mark s_k er ikke beregnet."] }
    : mu.status !== "beregnet" ? { status: mu.status, meldinger: mu.meldinger }
    : snolastPaTak({ mu: mu.verdi!.mu, Ce: lesTall(ce), Ct: lesTall(ct), sk });
  const s = tak.status === "beregnet" ? tak.verdi!.s : null;
  const skjev = s !== null && form === "saltak" ? skjevLastSaltak(s) : null;

  /* ─── Egenlast på tak ─── */
  const konstruksjon = TAKKONSTRUKSJONER.find((k) => k.id === konstruksjonId);
  const aktuelleTillegg = konstruksjon ? TILLEGG.filter((t) => t.gjelder.includes(konstruksjon.id)) : [];
  const valgteTillegg = aktuelleTillegg.filter((t) => tillegg.includes(t.id));
  const lagSum = useMemo(() => summerEgenlast(lag.map(tilLag)), [lag]);

  const egen: Utfall<{ g: number; flate: Lastflate }> = egenMetode === "konstruksjon"
    ? konstruksjon
      ? { status: "beregnet", meldinger: [], verdi: { g: konstruksjon.g + valgteTillegg.reduce((a, t) => a + t.g, 0), flate: konstruksjon.flate } }
      : { status: "mangler-inndata", meldinger: ["Velg takkonstruksjon."] }
    : lagSum.status === "beregnet"
      ? { status: "beregnet", meldinger: [], verdi: { g: lagSum.verdi!, flate: lagFlate } }
      : { status: lagSum.status, meldinger: lagSum.meldinger };

  const egenH: Utfall<number> = egen.status !== "beregnet"
    ? { status: egen.status, meldinger: egen.meldinger }
    : egen.verdi!.flate === "horisontal" ? { status: "beregnet", meldinger: [], verdi: egen.verdi!.g }
    : egen.verdi!.flate === "uavklart"
      ? { status: "avventer-grunnlag", meldinger: ["471.031 angir ikke entydig om massivtretak (tabell 46) gjelder skrå eller horisontal flate. Omregning er ikke gjort."] }
      : tilHorisontal(egen.verdi!.g, alfa);
  const gH = egenH.status === "beregnet" ? egenH.verdi! : null;

  const velgKonstruksjon = (id: string) => { setKonstruksjonId(id); setTillegg([]); };
  const veksleTillegg = (id: string, gruppe?: string) => setTillegg((liste) => {
    if (liste.includes(id)) return liste.filter((x) => x !== id);
    const utenGruppe = gruppe ? liste.filter((x) => TILLEGG.find((t) => t.id === x)?.gruppe !== gruppe) : liste;
    return [...utenGruppe, id];
  });

  const deler: { navn: ReactNode; status: Status; verdi?: string }[] = [
    { navn: <>Snølast på mark <Symbol s="s_k" /></>, status: mark.status, verdi: sk !== null ? `${fmt(sk)} kN/m²` : undefined },
    { navn: <>Formfaktor <Symbol s={form === "flatt" ? "μ" : "μ_1"} /></>, status: mu.status, verdi: mu.verdi ? fmt(mu.verdi.mu) : undefined },
    { navn: <>Snølast på tak <Symbol s="s" /></>, status: tak.status, verdi: s !== null ? `${fmt(s)} kN/m²` : undefined },
    { navn: <>Egenlast på tak <Symbol s="g_h" /></>, status: egenH.status, verdi: gH !== null ? `${fmt(gH)} kN/m²` : undefined },
  ];

  /* Eksempelet i 471.041 pkt. 23: bolighus på Kongsvinger, saltak 42°, under H_g.
     Høyden settes til H_u = 146 m (sentralt område i tabell 3), som ligger under H_g = 250 m. */
  const lastEksempel = () => {
    setKildeMark("tabell"); setKommuneTekst("Kongsvinger"); setVariant(""); setHoh("146");
    setForm("saltak"); setAlfaTekst("42"); setSnofangere(false); setCe("1,0"); setCt("1,0");
    toast.success("Eksempel fra 471.041 lastet inn");
  };

  const [eksporterer, setEksporterer] = useState(false);
  async function eksporterPDF() {
    setEksporterer(true);
    try {
      const [{ renderToStaticMarkup }, { lagRapport, rapportFilnavn, svgTilPng }] = await Promise.all([
        import("react-dom/server"), import("@/lib/pdfRapport"),
      ]);
      let skisse: { dataUrl: string; forhold: number } | null = null;
      try { skisse = await svgTilPng(renderToStaticMarkup(<TakSkisse form={form} alfa={form === "flatt" ? null : alfa} s={s} />)); } catch { /* uten skisse */ }
      const verdi = (v: number | null | undefined, d = 2) => (v === null || v === undefined ? "—" : fmt(v, d));
      const meldinger = [...mark.meldinger, ...(tak.status === "beregnet" ? tak.meldinger : []), ...egenH.meldinger.filter((m) => egenH.status !== "mangler-inndata" || !m.startsWith("Velg"))];
      await lagRapport({
        tittel: "Snølast på tak og mark",
        undertittel: "Karakteristisk snølast på mark og tak, og egenlast på tak.",
        standard: "Byggforsk 471.041 og 471.031",
        prosjekt,
        hovedresultat: { label: "Karakteristisk snølast på tak, s", verdi: verdi(s), enhet: s !== null ? "kN/m²" : undefined },
        nokkeltall: [
          { label: "Snølast på mark, sk", verdi: verdi(sk), enhet: sk !== null ? "kN/m²" : undefined },
          { label: form === "flatt" ? "Formfaktor μ" : "Formfaktor μ1", verdi: mu.verdi ? fmt(mu.verdi.mu) : "—" },
          { label: "Egenlast, horisontal gh", verdi: verdi(gH), enhet: gH !== null ? "kN/m²" : undefined },
        ],
        merknader: [
          "Alle laster er karakteristiske verdier per m² horisontalprojeksjon. Lastfaktorer og lastkombinasjoner er ikke med.",
          ...meldinger.map((m) => m.replace(/_/g, "")),
        ],
        seksjoner: [
          {
            type: "tabell", tittel: "Byggested og snølast på mark", kolonner: ["Størrelse", "Verdi"], hoyrejuster: [1],
            rader: [
              ["Grunnlag", kildeMark === "tabell" ? "Tabell 3 (471.041, fra NS 3491-3)" : "Egne verdier"],
              ...(kildeMark === "tabell" ? [["Kommune", kommune ? `${kommune.kommune}, ${kommune.fylke}${valgtRad?.variant ? ` – ${valgtRad.variant}` : ""}` : "—"]] : []),
              ["Høyde over havet H", H !== null ? `${fmt(H, 0)} m` : "—"],
              ["Grunnverdi sk,0", grunnlag?.sk0 != null ? `${fmt(grunnlag.sk0)} kN/m²` : "—"],
              ["Høydegrense Hg", grunnlag?.Hg != null ? `${fmt(grunnlag.Hg, 0)} m` : "—"],
              ["Tillegg per 100 m Δsk", grunnlag?.dsk != null ? `${fmt(grunnlag.dsk)} kN/m²` : "—"],
              ["Øvre grense sk,maks", grunnlag?.skmaks != null ? `${fmt(grunnlag.skmaks)} kN/m²` : "—"],
              ["n = ⌈(H − Hg)/100⌉", mark.verdi ? String(mark.verdi.n) : "—"],
              ["Snølast på mark sk", sk !== null ? `${fmt(sk)} kN/m²` : "—"],
            ],
          },
          ...(skisse ? [{ type: "bilde" as const, tittel: "Takform og snølast", dataUrl: skisse.dataUrl, forhold: skisse.forhold, maksHoyde: 70 }] : []),
          {
            type: "tabell", tittel: "Snølast på tak", kolonner: ["Størrelse", "Verdi"], hoyrejuster: [1],
            rader: [
              ["Takform", TAKFORMER.find((t) => t.id === form)?.navn ?? ""],
              ...(form !== "flatt" ? [["Takvinkel α", alfa !== null ? `${fmt(alfa, 1)}°` : "—"], ["Snøfangere", snofangere ? "Ja" : "Nei"]] : []),
              [form === "flatt" ? "Formfaktor μ" : "Formfaktor μ1", mu.verdi ? fmt(mu.verdi.mu) : "—"],
              ["Eksponeringsfaktor Ce", lesTall(ce) !== null ? fmt(lesTall(ce)!) : "—"],
              ["Termisk faktor Ct", lesTall(ct) !== null ? fmt(lesTall(ct)!) : "—"],
              ["s = μ · Ce · Ct · sk", s !== null ? `${fmt(s)} kN/m²` : "—"],
              ...(skjev ? [["Skjev last, redusert side (0,5 · μ1)", `${fmt(skjev.redusertSide)} kN/m²`]] : []),
            ],
          },
          {
            type: "tabell", tittel: "Egenlast på tak", kolonner: ["Størrelse", "Verdi"], hoyrejuster: [1],
            rader: [
              ["Grunnlag", egenMetode === "konstruksjon" ? (konstruksjon ? `Tabell ${konstruksjon.tabell}: ${konstruksjon.beskrivelse}` : "—") : `Lag for lag (${lag.length} lag)`],
              ...(egenMetode === "konstruksjon" ? valgteTillegg.map((t) => [t.beskrivelse, `${t.g > 0 ? "+" : "−"}${fmt(Math.abs(t.g))} kN/m²`]) : lag.map((l, i) => {
                const r = flatelastForLag(tilLag(l));
                return [l.beskrivelse || `Lag ${i + 1}`, r.status === "beregnet" ? `${fmt(r.verdi as number, 3)} kN/m²` : "—"];
              })),
              [`Egenlast g${egen.verdi ? `, ${FLATE_TEKST[egen.verdi.flate]}` : ""}`, egen.verdi ? `${fmt(egen.verdi.g)} kN/m²` : "—"],
              ["Egenlast på horisontalprojeksjon gh", gH !== null ? `${fmt(gH)} kN/m²` : "—"],
            ],
          },
        ],
        metode: [
          "sk = sk,0 + n · Δsk ≤ sk,maks, der n = (H − Hg)/100 rundes opp til nærmeste heltall (471.041 pkt. 3).",
          "μ1 = 0,8 for α ≤ 30° og tak med snøfangere, 0,8 · (60 − α)/30 for 30° < α < 60°, 0 for α ≥ 60°. Flatt tak: μ = 0,8 (pkt. 23).",
          "s = μ · Ce · Ct · sk på takets horisontalprojeksjon (pkt. 22).",
          "Egenlast gitt for skrå takflate: gh = g / cos α (471.031 pkt. 41).",
        ],
        forutsetninger: [
          "Ce = 1,0 med mindre annen verdi kan dokumenteres. Ct < 1,0 er i praksis bare aktuelt for glasstak.",
          "Kommunenavn og verdier fra tabell 3 slik den står i 471.041 (kommuneinndeling før 2020).",
          "Egenlaster fra 471.031 gjelder ved vanlig fuktinnhold (RF inntil 80 %).",
        ],
        begrensninger: [
          "471.041 bygger på NS 3491-3 og NS 3490, som er trukket tilbake. Beregningen er ikke kontrollert mot NS-EN 1991-1-3 med nasjonalt tillegg.",
          "Ikke med: lastfaktorer og lastkombinasjoner, snøfonner ved oppbygg/parapet og nivåforskjeller, saltak med ulike takvinkler, sagtak, buede tak, takutstikk og snøfangere.",
          "Resultatene må kontrolleres av ansvarlig prosjekterende.",
        ],
        referanser: [KILDE_471041, KILDE_471031],
        filnavn: rapportFilnavn(prosjekt, "snolast"),
      });
    } catch (err) {
      console.error("[ByggNexus] PDF:", err);
      toast.error("Kunne ikke lage PDF. Prøv igjen.");
    } finally {
      setEksporterer(false);
    }
  }

  const resultat = (
    <ResultPanel title="Resultat">
      <div className="flex flex-col gap-5">
        {s !== null ? (
          <ResultValue label={<>Karakteristisk snølast på tak, <Symbol s="s" /></>} value={fmt(s)} unit="kN/m²"
            sub="Per m² horisontalprojeksjon. Karakteristisk verdi — ingen lastfaktor er brukt." />
        ) : (
          <div>
            <p className="text-[0.75rem] font-medium text-steel-700 mb-1.5">Karakteristisk snølast på tak, <Symbol s="s" /></p>
            <div className="border-l-[3px] border-line-strong pl-3">
              <p className="text-[1.125rem] font-semibold text-navy">Ikke beregnet ennå</p>
              <div className="mt-1"><Meldinger utfall={tak} /></div>
            </div>
          </div>
        )}

        <div>
          <SectionLabel className="mb-1">Oversikt</SectionLabel>
          <ul className="divide-y divide-line">
            {deler.map((d, i) => (
              <li key={i} className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 py-2">
                <span className="text-[0.8125rem] text-navy">{d.navn}</span>
                <span className="flex items-center gap-2">
                  {d.verdi ? <span className="num text-[0.875rem] font-semibold text-navy">{d.verdi}</span> : <StatusMerke status={d.status} />}
                </span>
              </li>
            ))}
          </ul>
        </div>

        <Alert tone="warn" title="Eldre beregningsgrunnlag">
          Beregnet etter Byggforsk 471.041 (NS 3491-3, utgått). Ikke kontrollert mot NS-EN 1991-1-3 med nasjonalt tillegg.
          Dimensjonerende verdier og lastkombinasjoner er ikke med.
        </Alert>
      </div>
    </ResultPanel>
  );

  const veiledning = (
    <div className="flex flex-col gap-3">
      <SectionLabel>Formler</SectionLabel>
      <ul className="list-disc pl-4 space-y-1">
        <li><MedSymboler tekst="s_k = s_k,0 + n · Δs_k ≤ s_k,maks, der n = (H − H_g)/100 rundes opp til nærmeste heltall." /></li>
        <li><MedSymboler tekst="μ_1 = 0,8 for α ≤ 30° og tak med snøfangere, 0,8 · (60 − α)/30 for 30° < α < 60°, 0 for α ≥ 60°. Flatt tak: μ = 0,8." /></li>
        <li><MedSymboler tekst="s = μ_1 · C_e · C_t · s_k (karakteristisk, horisontalprojeksjon)." /></li>
        <li><MedSymboler tekst="Skjev last på saltak: 0,5 · μ_1 på den ene siden, full formfaktor på den andre." /></li>
        <li><MedSymboler tekst="Egenlast gitt for skrå takflate: g_h = g / cos α." /></li>
      </ul>
      <SectionLabel className="mt-2">Kilder</SectionLabel>
      <ul className="list-disc pl-4 space-y-1">
        <li>{KILDE_471041}.</li>
        <li>{KILDE_471031}.</li>
      </ul>
      <SectionLabel className="mt-2">Ikke med i kalkulatoren</SectionLabel>
      <ul className="list-disc pl-4 space-y-1">
        <li>Dimensjonerende snølast (lastfaktorer) og lastkombinasjoner med egenlast og vindlast.</li>
        <li>Saltak med ulik takvinkel på de to sidene, sagtak og buede tak.</li>
        <li>Snøfonner ved oppbygg, gesims/parapet og nivåforskjeller (pkt. 24–25).</li>
        <li>Last på takutstikk og snøfangere (pkt. 27–28).</li>
        <li>Redusert C_t for glasstak (471.051).</li>
      </ul>
      <Alert tone="warn" title="Utgått standardgrunnlag">
        471.041 bygger på NS 3491-3 og NS 3490, som er trukket tilbake. For prosjektering gjelder NS-EN 1990 og NS-EN 1991-1-3 med nasjonale tillegg.
        Resultatene må kontrolleres av ansvarlig prosjekterende.
      </Alert>
    </div>
  );

  return (
    <CalculatorLayout
      actions={
        <>
          <Button variant="secondary" size="sm" icon="science" onClick={lastEksempel}>Eksempel fra 471.041</Button>
          <Button variant="primary" size="sm" icon="picture_as_pdf" onClick={eksporterPDF} disabled={eksporterer || (sk === null && gH === null)}>
            {eksporterer ? "Lager PDF …" : "Eksporter PDF"}
          </Button>
        </>
      }
      result={resultat}
      guide={veiledning}
      guideTitle="Formler og kilder"
      mobilSammendrag={s !== null ? <><Symbol s="s" /> = <span className="num font-semibold">{fmt(s)} kN/m²</span></> : undefined}
    >
      {/* A: Byggested */}
      <Panel title={<Steg bokstav="A">Byggested</Steg>} description="Kommune og høyde over havet gir snølasten på mark.">
        <div className="flex flex-col gap-4">
          <Segmented<"tabell" | "manuell"> label="Grunnlag for snølast på mark" value={kildeMark} onChange={setKildeMark} size="sm"
            options={[{ value: "tabell", label: "Kommune fra tabell 3" }, { value: "manuell", label: "Egne verdier" }]} />
          <FieldGrid>
            <Field label="Prosjektnavn" optional><Input value={prosjekt} onChange={(e) => setProsjekt(e.target.value)} autoComplete="off" /></Field>
            {kildeMark === "tabell" ? (
              <Field label="Kommune" hint="Kommunenavn slik de var før 2020. For nye kommuner: velg den tidligere kommunen byggestedet ligger i.">
                <Input list="snolast-kommuner" value={kommuneTekst} autoComplete="off" placeholder="Begynn å skrive …"
                  onChange={(e) => { setKommuneTekst(e.target.value); setVariant(""); }} />
              </Field>
            ) : <div className="hidden sm:block" />}
            {kildeMark === "tabell" && varianter.length > 0 && (
              <Field label="Område i kommunen" hint="Tabell 3 har egne verdier for deler av kommunen.">
                <Select value={variant} onChange={(e) => setVariant(e.target.value)}>
                  <option value="">Kommunen for øvrig</option>
                  {varianter.map((r) => <option key={r.variant} value={r.variant!}>{r.variant}</option>)}
                </Select>
              </Field>
            )}
            <Field label={<>Byggestedets høyde over havet <span className="text-steel font-normal">(<Symbol s="H" />)</span></>} error={tallfeil(hoh)}>
              <Input inputMode="decimal" value={hoh} onChange={(e) => setHoh(e.target.value)} unit="m" placeholder="—" autoComplete="off" />
            </Field>
          </FieldGrid>
          <datalist id="snolast-kommuner">
            {KOMMUNER.map((k) => <option key={k.id} value={k.etikett}>{k.fylke}</option>)}
          </datalist>
        </div>
      </Panel>

      {/* B: Snølast på mark */}
      <Panel title={<Steg bokstav="B">Snølast på mark</Steg>} description="Grunnlag fra tabell 3 og beregnet karakteristisk snølast på mark."
        actions={<StatusMerke status={mark.status} />}>
        <div className="flex flex-col gap-4">
          {kildeMark === "tabell" ? (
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

      {/* C: Snølast på tak */}
      <Panel title={<Steg bokstav="C">Snølast på tak</Steg>} description="Takform og takvinkel gir formfaktoren. Snølasten gjelder takets horisontalprojeksjon."
        actions={<StatusMerke status={tak.status} />}>
        <div className="flex flex-col gap-4">
          <Segmented<Takform> label="Takform" value={form} onChange={setForm} options={TAKFORMER.map((t) => ({ value: t.id, label: t.navn }))} />
          <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)] items-start">
            <div className="flex flex-col gap-4">
              {form !== "flatt" && (
                <>
                  <Tallfelt navn="Takvinkel" symbol="α" enhet="°" verdi={alfaTekst} onChange={setAlfaTekst} />
                  <label className="flex items-start gap-2 text-[0.8125rem] text-navy cursor-pointer">
                    <input type="checkbox" className="mt-0.5 accent-[var(--color-navy)]" checked={snofangere} onChange={(e) => setSnofangere(e.target.checked)} />
                    <span>Taket har snøfangere <span className="text-steel">(da gjelder μ₁ = 0,8 for alle takvinkler)</span></span>
                  </label>
                </>
              )}
              <div className="grid grid-cols-2 gap-4">
                <Tallfelt navn="Eksponering" symbol="C_e" verdi={ce} onChange={setCe}
                  tip="Settes lik 1,0 med mindre annen verdi kan dokumenteres (471.041 pkt. 22, NS 3491-3 tillegg E)." />
                <Tallfelt navn="Termisk" symbol="C_t" verdi={ct} onChange={setCt}
                  tip="Redusert verdi er i praksis bare aktuelt for glasstak, se Byggdetaljer 471.051." />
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

      {/* D: Egenlast på tak */}
      <Panel title={<Steg bokstav="D">Egenlast på tak</Steg>} description="Karakteristisk egenlast fra 471.031, regnet om til horisontalprojeksjon."
        actions={<StatusMerke status={egenH.status} />}>
        <div className="flex flex-col gap-4">
          <Segmented<"konstruksjon" | "lag"> label="Metode for egenlast" value={egenMetode} onChange={setEgenMetode} size="sm"
            options={[{ value: "konstruksjon", label: "Takkonstruksjon (tabell 42–46)" }, { value: "lag", label: "Lag for lag" }]} />

          {egenMetode === "konstruksjon" ? (
            <div className="flex flex-col gap-3">
              <Field label="Takkonstruksjon">
                <Select value={konstruksjonId} onChange={(e) => velgKonstruksjon(e.target.value)}>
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
                      <input type="checkbox" className="mt-0.5 accent-[var(--color-navy)]" checked={tillegg.includes(t.id)} onChange={() => veksleTillegg(t.id, t.gruppe)} />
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
                    oppdaterLag(l.id, valgt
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
                          onChange={(e) => oppdaterLag(l.id, { beskrivelse: e.target.value })} />
                        {kilde && kilde.min !== kilde.maks && (
                          <p className="mt-1 text-[0.6875rem] text-steel">Tabellen gir {intervall(kilde.min, kilde.maks)} {tetthet ? "kN/m³" : "kN/m²"}. Øvre verdi er satt inn — juster ved behov.</p>
                        )}
                      </Celle>
                      <Celle etikett="Metode" bred>
                        <select className={TABLE_CONTROL} aria-label={`Metode, lag ${i + 1}`} value={l.metode}
                          onChange={(e) => oppdaterLag(l.id, { metode: e.target.value as EgenlastMetode, kilde: "" })}>
                          <option value="direkte">Egenlast kN/m²</option>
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
                <Button size="sm" icon="add" onClick={() => setLag((x) => [...x, tomtLag(`lag-${++teller.current}`)])}>Legg til lag</Button>
                <Segmented<"skrå" | "horisontal"> label="Verdiene gjelder for" value={lagFlate} onChange={setLagFlate} size="sm"
                  options={[{ value: "skrå", label: "Skrå takflate" }, { value: "horisontal", label: "Horisontal flate" }]} />
              </div>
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

      {/* E: Sammendrag — alle inndata og resultater samlet */}
      <Panel title={<Steg bokstav="E">Sammendrag</Steg>} description="Alle inndata og resultater samlet. Alle laster er karakteristiske verdier.">
        <div className="grid gap-6 md:grid-cols-2">
          <div>
            <SectionLabel className="mb-1">Byggested og snølast på mark</SectionLabel>
            <dl>
              <ResultRow label="Prosjekt" value={<span className="font-sans">{prosjekt || "—"}</span>} />
              <ResultRow label="Grunnlag" value={<span className="font-sans">{kildeMark === "tabell" ? "Tabell 3 (471.041)" : "Egne verdier"}</span>} />
              {kildeMark === "tabell" && <ResultRow label="Kommune" value={<span className="font-sans">{kommune ? `${kommune.kommune}, ${kommune.fylke}${valgtRad?.variant ? ` — ${valgtRad.variant}` : ""}` : "—"}</span>} />}
              <ResultRow label={<>Høyde over havet <Symbol s="H" /></>} value={H !== null ? fmt(H, 0) : "—"} unit={H !== null ? "m" : undefined} />
              <ResultRow label={<>Grunnverdi <Symbol s="s_k,0" /></>} value={grunnlag?.sk0 != null ? fmt(grunnlag.sk0) : "—"} unit={grunnlag?.sk0 != null ? "kN/m²" : undefined} />
              <ResultRow label={<>Høydegrense <Symbol s="H_g" /></>} value={grunnlag?.Hg != null ? fmt(grunnlag.Hg, 0) : "—"} unit={grunnlag?.Hg != null ? "m" : undefined} />
              <ResultRow label={<>Tillegg per 100 m <Symbol s="Δs_k" /></>} value={grunnlag?.dsk != null ? fmt(grunnlag.dsk) : "—"} unit={grunnlag?.dsk != null ? "kN/m²" : undefined} />
              <ResultRow label={<>Øvre grense <Symbol s="s_k,maks" /></>} value={grunnlag?.skmaks != null ? fmt(grunnlag.skmaks) : "—"} unit={grunnlag?.skmaks != null ? "kN/m²" : undefined} />
              <ResultRow label={<>Antall 100 m over <Symbol s="H_g" />, <Symbol s="n" /></>} value={mark.verdi ? String(mark.verdi.n) : "—"} />
              <ResultRow label={<>Snølast på mark <Symbol s="s_k" /></>} value={sk !== null ? fmt(sk) : "—"} unit={sk !== null ? "kN/m²" : undefined} strong />
            </dl>
          </div>
          <div className="flex flex-col gap-5">
            <div>
              <SectionLabel className="mb-1">Snølast på tak</SectionLabel>
              <dl>
                <ResultRow label="Takform" value={<span className="font-sans">{TAKFORMER.find((t) => t.id === form)?.navn}</span>} />
                {form !== "flatt" && <ResultRow label={<>Takvinkel <Symbol s="α" /></>} value={alfa !== null ? fmt(alfa, 1) : "—"} unit={alfa !== null ? "°" : undefined} />}
                {form !== "flatt" && <ResultRow label="Snøfangere" value={<span className="font-sans">{snofangere ? "Ja" : "Nei"}</span>} />}
                <ResultRow label={<>Formfaktor <Symbol s={form === "flatt" ? "μ" : "μ_1"} /></>} value={mu.verdi ? fmt(mu.verdi.mu) : "—"} />
                <ResultRow label={<>Eksponeringsfaktor <Symbol s="C_e" /></>} value={lesTall(ce) !== null ? fmt(lesTall(ce)!) : "—"} />
                <ResultRow label={<>Termisk faktor <Symbol s="C_t" /></>} value={lesTall(ct) !== null ? fmt(lesTall(ct)!) : "—"} />
                <ResultRow label={<>Snølast på tak <Symbol s="s" /></>} value={s !== null ? fmt(s) : "—"} unit={s !== null ? "kN/m²" : undefined} strong />
                {skjev && <ResultRow label="Skjev last, redusert side" value={fmt(skjev.redusertSide)} unit="kN/m²" />}
              </dl>
            </div>
            <div>
              <SectionLabel className="mb-1">Egenlast på tak</SectionLabel>
              <dl>
                <ResultRow label="Grunnlag" value={<span className="font-sans text-right">{egenMetode === "konstruksjon" ? (konstruksjon ? `Tabell ${konstruksjon.tabell}` : "—") : `${lag.length} lag`}</span>} />
                {egenMetode === "konstruksjon" && valgteTillegg.map((t) => (
                  <ResultRow key={t.id} label={t.beskrivelse} value={`${t.g > 0 ? "+" : "−"}${fmt(Math.abs(t.g))}`} unit="kN/m²" />
                ))}
                <ResultRow label={<>Egenlast <Symbol s="g" />{egen.verdi ? `, ${FLATE_TEKST[egen.verdi.flate]}` : ""}</>} value={egen.verdi ? fmt(egen.verdi.g) : "—"} unit={egen.verdi ? "kN/m²" : undefined} />
                <ResultRow label={<>Egenlast, horisontalprojeksjon <Symbol s="g_h" /></>} value={gH !== null ? fmt(gH) : "—"} unit={gH !== null ? "kN/m²" : undefined} strong />
              </dl>
            </div>
          </div>
        </div>
        <p className="mt-4 text-[0.75rem] text-steel">
          «—» betyr at verdien mangler eller ikke kan beregnes. Snølast og egenlast er oppgitt per m² horisontalprojeksjon og er ikke kombinert.
        </p>
      </Panel>
    </CalculatorLayout>
  );
}
