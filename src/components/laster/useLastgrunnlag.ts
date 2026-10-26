"use client";

/**
 * Felles tilstand for lastkalkulatoren: byggested, snølast, egenlast, vind og pålitelighetsklasse.
 * Alle visninger (trinnvis, hurtigberegning, PDF) leser fra samme tilstand og samme beregninger,
 * slik at verdiene oppdateres automatisk nedover i kjeden og aldri regnes ut to steder.
 */
import { useCallback, useMemo, useRef, useState } from "react";
import { useBruker } from "@/lib/bruker";
import { useFirestoreDraft } from "@/hooks/useFirestoreDraft";
import {
  lesTall, finnKommune, snolastPaMark, osloIntervall, formfaktor, snolastPaTak, skjevLastSaltak, kontrollerEgneVerdier,
  summerEgenlast, tilHorisontal,
  type Grunnlag, type Takform, type EgenlastLag, type EgenlastMetode, type Utfall, type MarkResultat, type Formfaktor,
} from "@/lib/beregninger/snolast";
import { TAKKONSTRUKSJONER, TILLEGG, type Lastflate } from "@/lib/beregninger/egenlastTabell";
import { beregnStatikk, utenSpennvidde, finnTilfelle, tilLinjelastNmm, TILFELLER, type TilfelleId, type Statikkresultat } from "@/lib/beregninger/statikk";
import {
  beregnKombinasjoner, vindTilHorisontal, linjelastHalvBredde, storstAvType, KALKULATOR_PK,
  type Vindvurdering, type Kombinasjonsresultat,
} from "@/lib/beregninger/lastkombinasjoner";

/* Skjemaverdier holdes som tekst (komma som desimalskille) og tolkes med lesTall. */
export type LagSkjema = { id: string; beskrivelse: string; metode: EgenlastMetode; flatelast: string; tykkelse: string; tyngdetetthet: string; kilde: string };
export const tomtLag = (id: string): LagSkjema => ({ id, beskrivelse: "", metode: "direkte", flatelast: "", tykkelse: "", tyngdetetthet: "", kilde: "" });
export const tilLag = (l: LagSkjema): EgenlastLag => ({
  id: l.id, beskrivelse: l.beskrivelse, metode: l.metode,
  flatelast: lesTall(l.flatelast), tykkelse: lesTall(l.tykkelse), tyngdetetthet: lesTall(l.tyngdetetthet),
});

export type Modus = "trinnvis" | "hurtig";
export type Steg = 1 | 2 | 3 | 4;
export type HurtigType = "mark" | "tak" | "egenlast" | "kombinasjoner" | "statikk";

/** Lastkombinasjon som brukes i statikkberegningen (steg 4) */
export type StatikkKombinasjon = "qd" | "B1" | "B2" | "SLS";

export interface StatikkSkjema {
  konstruksjon: "bjelke" | "sperre";
  tilfelle: TilfelleId;
  l: string;
  /** Spennvidde ℓ₂ i mm (kontinuerlig bjelke med ulike spenn) */
  l2: string;
  /** Jevnt fordelt last: fra lastkombinasjon i steg 3, eller oppgitt */
  kilde: "kombinasjon" | "manuell";
  kombinasjon: StatikkKombinasjon;
  /** Manuell jevn last og enheten den er oppgitt i */
  q: string;
  qEnhet: "N/mm" | "kN/m²";
  /** Lastbredde (tributær bredde) i mm for omregning kN/m² → N/mm */
  lastbredde: string;
  /** Lengder i mm og krefter i N fra versjon 2 (versjon 1 brukte m og kN) */
  versjon?: number;
  a: string;
  b: string;
  F: string;
  F1: string;
  F2: string;
}

export const STATIKK_KOMBINASJON: Record<StatikkKombinasjon, { navn: string; type: "Dimensjonerende" | "Karakteristisk" }> = {
  qd: { navn: "q_d (største av B1 og B2)", type: "Dimensjonerende" },
  B1: { navn: "B1", type: "Dimensjonerende" },
  B2: { navn: "B2", type: "Dimensjonerende" },
  SLS: { navn: "Bruksgrense (karakteristisk)", type: "Karakteristisk" },
};

export const TOM_STATIKK: StatikkSkjema = {
  konstruksjon: "bjelke", tilfelle: "21", l: "", l2: "", kilde: "kombinasjon", kombinasjon: "qd",
  q: "", qEnhet: "N/mm", lastbredde: "", a: "", b: "", F: "", F1: "", F2: "", versjon: 2,
};

/** Kladd fra versjon 1 (m og kN) regnes om til mm og N. kN/m = N/mm, så linjelasten er uendret. */
function oppgraderStatikk(st: StatikkSkjema): StatikkSkjema {
  if (st.versjon === 2) return st;
  const ganger1000 = (v: string) => { const n = lesTall(v); return n === null ? v : String(Math.round(n * 1000 * 1000) / 1000).replace(".", ","); };
  return {
    ...st, versjon: 2, qEnhet: st.qEnhet === "kN/m²" ? "kN/m²" : "N/mm",
    l: ganger1000(st.l), a: ganger1000(st.a), b: ganger1000(st.b), lastbredde: ganger1000(st.lastbredde),
    F: ganger1000(st.F), F1: ganger1000(st.F1), F2: ganger1000(st.F2),
  };
}
export type VindFlate = "normal" | "horisontal";

export interface VindSkjema {
  vurdering: Vindvurdering;
  trykk: string;
  flate: VindFlate;
  begrunnelse: string;
}

const TOM_VIND: VindSkjema = { vurdering: "ikke-vurdert", trykk: "", flate: "normal", begrunnelse: "" };

/** Utfall som overtar status og meldinger fra et tidligere ledd i kjeden. */
const videre = <T,>(u: Utfall<unknown>, melding?: string): Utfall<T> => ({
  status: u.status === "beregnet" ? "mangler-inndata" : u.status,
  meldinger: melding ? [melding] : u.meldinger,
});

export function useLastgrunnlag() {
  /* Arbeidsmåte */
  const [modus, setModus] = useState<Modus>("trinnvis");
  const [steg, setSteg] = useState<Steg>(1);
  const [hurtigType, setHurtigType] = useState<HurtigType>("tak");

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

  /* Steg 2–3: vind, K_FI og husbredde */
  const [vind, setVind] = useState<VindSkjema>(TOM_VIND);
  const [husbreddeTekst, setHusbreddeTekst] = useState("");
  /** false = uten K_FI (full faktor på ledende last), true = K_FI = 0,9 (pålitelighetsklasse 1) */
  const [brukKfi, setBrukKfi] = useState(false);

  /* Hurtigberegning av kombinasjoner med egne verdier */
  const [kombKilde, setKombKilde] = useState<"grunnlag" | "egne">("egne");
  const [gEgen, setGEgen] = useState("");
  const [sEgen, setSEgen] = useState("");

  /* Steg 4: statikk for bjelke */
  const [statikk, setStatikk] = useState<StatikkSkjema>(TOM_STATIKK);
  const oppdaterStatikk = useCallback((endring: Partial<StatikkSkjema>) => setStatikk((s) => ({ ...s, ...endring })), []);

  const oppdaterLag = useCallback((id: string, endring: Partial<LagSkjema>) => setLag((l) => l.map((x) => (x.id === id ? { ...x, ...endring } : x))), []);
  const leggTilLag = useCallback(() => setLag((x) => [...x, tomtLag(`lag-${++teller.current}`)]), []);
  const fjernLag = useCallback((id: string) => setLag((x) => (x.length > 1 ? x.filter((y) => y.id !== id) : x)), []);
  const oppdaterVind = useCallback((endring: Partial<VindSkjema>) => setVind((v) => ({ ...v, ...endring })), []);

  /* Automatisk lagring: lokalt i nettleseren, eller på kontoen når brukeren er innlogget.
     Nøkkelen «snolast» beholdes slik at kladder fra den tidligere snølastkalkulatoren følger med. */
  const user = useBruker();
  const draftData = useMemo(() => ({
    modus, steg, hurtigType,
    prosjekt, kommuneTekst, variant, hoh, kildeMark, manuell, form, alfaTekst, snofangere, ce, ct,
    egenMetode, konstruksjonId, tillegg, lag, lagFlate, vind, husbreddeTekst, brukKfi, kombKilde, gEgen, sEgen, statikk,
  }), [statikk, modus, steg, hurtigType, prosjekt, kommuneTekst, variant, hoh, kildeMark, manuell, form, alfaTekst, snofangere, ce, ct, egenMetode, konstruksjonId, tillegg, lag, lagFlate, vind, husbreddeTekst, brukKfi, kombKilde, gEgen, sEgen]);
  const handleDraftLoad = useCallback((d: Partial<typeof draftData>) => {
    const tekst = (v: unknown, sett: (x: string) => void) => { if (typeof v === "string") sett(v); };
    tekst(d.prosjekt, setProsjekt); tekst(d.kommuneTekst, setKommuneTekst); tekst(d.variant, setVariant); tekst(d.hoh, setHoh);
    tekst(d.alfaTekst, setAlfaTekst); tekst(d.ce, setCe); tekst(d.ct, setCt); tekst(d.konstruksjonId, setKonstruksjonId);
    tekst(d.gEgen, setGEgen); tekst(d.sEgen, setSEgen); tekst(d.husbreddeTekst, setHusbreddeTekst);
    if (typeof d.brukKfi === "boolean") setBrukKfi(d.brukKfi);
    if (d.modus === "trinnvis" || d.modus === "hurtig") setModus(d.modus);
    if (d.steg === 1 || d.steg === 2 || d.steg === 3 || d.steg === 4) setSteg(d.steg);
    if (d.hurtigType === "mark" || d.hurtigType === "tak" || d.hurtigType === "egenlast" || d.hurtigType === "kombinasjoner" || d.hurtigType === "statikk") setHurtigType(d.hurtigType);
    if (d.statikk && typeof d.statikk === "object") {
      const st = oppgraderStatikk({ ...TOM_STATIKK, versjon: undefined, ...d.statikk });
      if (!TILFELLER.some((t) => t.id === st.tilfelle)) st.tilfelle = "21";
      setStatikk(st);
    }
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
    if (d.vind && typeof d.vind === "object") setVind({ ...TOM_VIND, ...d.vind });
    if (d.kombKilde === "grunnlag" || d.kombKilde === "egne") setKombKilde(d.kombKilde);
  }, []);
  const lagring = useFirestoreDraft("snolast", user?.uid ?? null, draftData, handleDraftLoad);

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

  const mark: Utfall<MarkResultat> = (() => {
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
  const mu: Utfall<Formfaktor> = formfaktor(form, form === "flatt" ? null : alfa, snofangere);
  const tak: Utfall<{ s: number }> =
    sk === null ? videre(mark, "Snølast på mark s_k er ikke beregnet.")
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

  const velgKonstruksjon = useCallback((id: string) => { setKonstruksjonId(id); setTillegg([]); }, []);
  const veksleTillegg = useCallback((id: string, gruppe?: string) => setTillegg((liste) => {
    if (liste.includes(id)) return liste.filter((x) => x !== id);
    const utenGruppe = gruppe ? liste.filter((x) => TILLEGG.find((t) => t.id === x)?.gruppe !== gruppe) : liste;
    return [...utenGruppe, id];
  }), []);

  /* ─── Vindlast ─── */
  const vindTall = (tekst: string): Utfall<number> => {
    const v = lesTall(tekst);
    if (tekst.trim() === "") return { status: "mangler-inndata", meldinger: [] };
    if (v === null) return { status: "ugyldig", meldinger: ["Skriv et tall."] };
    if (v < 0) return { status: "ugyldig", meldinger: ["Oppgi størrelsen som positivt tall. Retningen er gitt av feltet."] };
    if (vind.flate === "horisontal") return { status: "beregnet", verdi: v, meldinger: [] };
    return vindTilHorisontal(v, alfa);
  };
  const vindTrykk = vindTall(vind.trykk);
  const wTrykk = vind.vurdering === "oppgitt" && vindTrykk.status === "beregnet" ? vindTrykk.verdi! : null;
  const vindFeil = vind.vurdering === "oppgitt"
    ? [vindTrykk].filter((u) => u.status === "ugyldig" || (u.status === "mangler-inndata" && u.meldinger.length)).flatMap((u) => u.meldinger)
    : [];

  /* ─── Lastkombinasjoner ─── */
  const brukEgne = modus === "hurtig" && hurtigType === "kombinasjoner" && kombKilde === "egne";
  const gKomb = brukEgne ? lesTall(gEgen) : gH;
  const sKomb = brukEgne ? lesTall(sEgen) : s;
  const komb: Kombinasjonsresultat = beregnKombinasjoner({
    g: gKomb, s: sKomb, pk: KALKULATOR_PK, utenKfi: !brukKfi,
    vind: { vurdering: vind.vurdering, trykk: wTrykk, sug: null, begrunnelse: vind.begrunnelse },
  });
  /* Linjelast på bjelke som bærer halve husbredden: q_d · B/2 (Konstruksjonsboka s. 33–37) */
  const husbredde = lesTall(husbreddeTekst);
  const qdLinje = komb.uls.ned ? linjelastHalvBredde(komb.uls.ned.sum, husbredde) : null;
  if (vindFeil.length) komb.mangler.push(...vindFeil.map((m) => `Vindlast: ${m}`));

  /* ─── Steg 4: statikk for bjelke (Byggforsk 421.051) ─── */
  const stTilfelle = finnTilfelle(statikk.tilfelle);
  const kombValgt = statikk.kombinasjon === "qd" ? komb.uls.ned
    : statikk.kombinasjon === "SLS" ? komb.sls.ned
    : storstAvType(komb.kombinasjoner, statikk.kombinasjon);
  const lastbredde = lesTall(statikk.lastbredde);
  const qManuell = lesTall(statikk.q);
  /** Areallast (kN/m²) før omregning, når lasten er oppgitt per m² */
  let qFlate: number | null = null;
  let qUtfall: Utfall<number>;
  if (statikk.kilde === "kombinasjon") {
    qFlate = kombValgt?.sum ?? null;
    qUtfall = qFlate === null
      ? { status: "mangler-inndata", meldinger: [`${STATIKK_KOMBINASJON[statikk.kombinasjon].navn} er ikke beregnet. Fullfør steg 1–3.`] }
      : tilLinjelastNmm(qFlate, lastbredde);
  } else if (statikk.qEnhet === "kN/m²") {
    qFlate = qManuell;
    qUtfall = tilLinjelastNmm(qManuell, lastbredde);
  } else {
    qUtfall = qManuell === null ? { status: "mangler-inndata", meldinger: ["Last q mangler."] }
      : qManuell < 0 ? { status: "ugyldig", meldinger: ["Last q kan ikke være negativ."] }
      : { status: "beregnet", verdi: qManuell, meldinger: [] };
  }
  const qStatikk = qUtfall.status === "beregnet" ? qUtfall.verdi! : null;
  const statikkInn = {
    tilfelle: statikk.tilfelle, l: lesTall(statikk.l), l2: lesTall(statikk.l2), q: qStatikk,
    a: lesTall(statikk.a), b: lesTall(statikk.b), F: lesTall(statikk.F), F1: lesTall(statikk.F1), F2: lesTall(statikk.F2),
    enheter: "N-mm" as const,
  };
  const statikkRes: Utfall<Statikkresultat> = beregnStatikk(statikkInn);
  /** Svar som ikke trenger spennvidden (f.eks. R = F/2), vist mens ℓ mangler */
  const statikkDel = statikkRes.status === "mangler-inndata" && statikkInn.l === null ? utenSpennvidde(statikkInn) : [];
  if (statikkRes.status !== "beregnet" && stTilfelle.felt.includes("q") && qUtfall.status !== "beregnet") {
    statikkRes.meldinger = [...qUtfall.meldinger, ...statikkRes.meldinger.filter((m) => !m.startsWith("Last q"))];
  }
  /** Hva lastene i statikkberegningen representerer */
  const statikkLast = stTilfelle.last === "punkt" || statikk.kilde === "manuell"
    ? { type: "Oppgitt last" as const, tekst: "Lasten er oppgitt av brukeren. Angi selv om den er karakteristisk eller dimensjonerende." }
    : {
      type: STATIKK_KOMBINASJON[statikk.kombinasjon].type,
      tekst: `${STATIKK_KOMBINASJON[statikk.kombinasjon].navn}${statikk.kombinasjon !== "SLS" ? (brukKfi ? ", med K_FI = 0,9" : ", uten K_FI") : ""} fra steg 3`,
    };

  /* ─── Eksempel ─── */
  /** Konstruksjonsboka s. 30, lasttilfelle 1: Røa i Oslo, 105 m o.h., saltak 29°, egenlast 1,0 kN/m², PK1. */
  /** Tømmer alle felt og går tilbake til steg 1 (arbeidsmåte og valgt hurtigberegning beholdes). */
  const nullstill = useCallback(() => {
    setSteg(1);
    setProsjekt(""); setKommuneTekst(""); setVariant(""); setHoh("");
    setKildeMark("tabell"); setManuell({ sk0: "", Hg: "", dsk: "", skmaks: "" });
    setForm("saltak"); setAlfaTekst(""); setSnofangere(false); setCe("1,0"); setCt("1,0");
    setEgenMetode("konstruksjon"); setKonstruksjonId(""); setTillegg([]);
    teller.current = 1; setLag([tomtLag("lag-1")]); setLagFlate("skrå");
    setVind(TOM_VIND); setHusbreddeTekst(""); setBrukKfi(false);
    setKombKilde("egne"); setGEgen(""); setSEgen("");
    setStatikk(TOM_STATIKK);
  }, []);

  const lastEksempel = useCallback(() => {
    setKildeMark("tabell"); setKommuneTekst("Oslo"); setVariant(""); setHoh("105");
    setForm("saltak"); setAlfaTekst("29"); setSnofangere(false); setCe("1,0"); setCt("1,0");
    setEgenMetode("lag"); setLagFlate("skrå");
    setLag([{ ...tomtLag("lag-1"), beskrivelse: "Taket, samlet egenlast", flatelast: "1,0" }]);
    setVind(TOM_VIND);
    /* Samme hus: pålitelighetsklasse 1 (K_FI = 0,9), innvendig bredde 7,2 m (s. 30 og 33) */
    setHusbreddeTekst("7,2"); setBrukKfi(true);
    /* Steg 4: limtredrageren i samme hus (s. 33–35): fritt opplagt, ℓ = 6000 mm, lastbredde B/2 = 3600 mm */
    setStatikk({ ...TOM_STATIKK, tilfelle: "21", l: "6000", kilde: "kombinasjon", kombinasjon: "qd", lastbredde: "3600" });
    setKombKilde("grunnlag");
  }, []);

  return {
    /* tilstand */
    modus, setModus, steg, setSteg, hurtigType, setHurtigType,
    prosjekt, setProsjekt, kommuneTekst, setKommuneTekst, variant, setVariant, hoh, setHoh,
    kildeMark, setKildeMark, manuell, setManuell,
    form, setForm, alfaTekst, setAlfaTekst, snofangere, setSnofangere, ce, setCe, ct, setCt,
    egenMetode, setEgenMetode, konstruksjonId, velgKonstruksjon, tillegg, veksleTillegg,
    lag, oppdaterLag, leggTilLag, fjernLag, lagFlate, setLagFlate,
    vind, oppdaterVind, husbreddeTekst, setHusbreddeTekst, brukKfi, setBrukKfi, kombKilde, setKombKilde, gEgen, setGEgen, sEgen, setSEgen,
    lagring, lastEksempel, nullstill,
    /* beregnet */
    kommune, H, erOslo, varianter, valgtRad, grunnlag, mark, sk,
    alfa, mu, tak, s, skjev,
    konstruksjon, aktuelleTillegg, valgteTillegg, egen, egenH, gH,
    vindTrykk, wTrykk,
    brukEgne, gKomb, sKomb, husbredde, qdLinje, komb,
    statikk, oppdaterStatikk, stTilfelle, kombValgt, lastbredde, qFlate, qUtfall, qStatikk, statikkRes, statikkDel, statikkLast,
  };
}

export type Lastgrunnlag = ReturnType<typeof useLastgrunnlag>;
