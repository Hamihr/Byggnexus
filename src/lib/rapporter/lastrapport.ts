/**
 * PDF-innhold for lastkalkulatoren. Bygger RapportConfig fra verdier som allerede er beregnet
 * (useLastgrunnlag / beregnKombinasjoner) — modulen regner ikke selv, slik at PDF og skjerm
 * alltid viser de samme tallene. Selve PDF-en lages av lib/pdfRapport.
 */
import type { RapportConfig, RapportSeksjon } from "../pdfRapport.ts";
import { fmt, type Status } from "../beregninger/snolast.ts";
import {
  LASTFAKTORER, SAMLESTATUS_TEKST, SAMLESTATUS_FORKLARING, KILDE_KONSTRUKSJONSBOKA, KILDE_NS_EN_1990,
  type Kombinasjonsresultat, type Kombinasjon, type Vindvurdering,
} from "../beregninger/lastkombinasjoner.ts";

export const KILDE_471041 = "SINTEF Byggforsk, Byggdetaljer 471.041 Snølast på tak. Dimensjonerende laster (2003), tabell 3 fra NS 3491-3";
export const KILDE_471031_REF = "SINTEF Byggforsk, Byggdetaljer 471.031 Egenlaster for bygningsmaterialer, byggevarer og bygningsdeler";

export interface LastRapportData {
  prosjekt: string;
  mark: {
    grunnlagTekst: string;
    kommune: string | null;
    H: number | null;
    sk0: number | null; Hg: number | null; dsk: number | null; skmaks: number | null;
    n: number | null;
    sk: number | null;
    status: Status;
    meldinger: string[];
  };
  tak: {
    formNavn: string;
    flatt: boolean;
    alfa: number | null;
    snofangere: boolean;
    mu: number | null;
    Ce: number | null;
    Ct: number | null;
    s: number | null;
    skjevRedusert: number | null;
    status: Status;
    meldinger: string[];
  };
  egen: {
    grunnlagTekst: string;
    linjer: { navn: string; verdi: number | null; fortegn?: boolean }[];
    g: number | null;
    flateTekst: string | null;
    gH: number | null;
    status: Status;
    meldinger: string[];
  };
  vind: {
    vurdering: Vindvurdering;
    flateTekst: string;
    trykk: number | null;
    sug: number | null;
    begrunnelse: string;
  };
  pk: { navn: string | null; kfi: number | null };
  /** Lastene i kombinasjonene kommer fra lastgrunnlaget eller er oppgitt direkte */
  lasterKilde: "grunnlag" | "egne";
  /** g og s som er brukt i kombinasjonene */
  gKomb: number | null;
  sKomb: number | null;
}

export type Lastdel = "mark" | "tak" | "egen";

const kN = (v: number | null | undefined, d = 2) => (v === null || v === undefined ? "—" : `${fmt(v, d)} kN/m²`);
const tall = (v: number | null | undefined, d = 2) => (v === null || v === undefined ? "—" : fmt(v, d));
/** Symboler med understrek (s_k) skrives uten understrek i PDF-en. */
const ren = (m: string) => m.replace(/_/g, "");

const VIND_TEKST: Record<Vindvurdering, string> = {
  "ikke-vurdert": "Ikke vurdert",
  "oppgitt": "Oppgitt av bruker",
  "ikke-aktuell": "Vurdert som ikke aktuell",
};

/* ─── Steg 1 og hurtigberegning: karakteristiske laster ───── */

export function rapportLastgrunnlag(
  d: LastRapportData,
  deler: Lastdel[],
  skisse?: { dataUrl: string; forhold: number } | null,
): RapportConfig {
  const med = (del: Lastdel) => deler.includes(del);
  const seksjoner: RapportSeksjon[] = [];
  if (med("mark") || med("tak")) {
    const rader: string[][] = [
      ["Grunnlag", d.mark.grunnlagTekst],
      ...(d.mark.kommune !== null ? [["Kommune", d.mark.kommune]] : []),
      ["Høyde over havet H", d.mark.H !== null ? `${fmt(d.mark.H, 0)} m` : "—"],
      ["Grunnverdi sk,0", kN(d.mark.sk0)],
      ["Høydegrense Hg", d.mark.Hg !== null ? `${fmt(d.mark.Hg, 0)} m` : "—"],
      ["Tillegg per 100 m Δsk", kN(d.mark.dsk)],
      ["Øvre grense sk,maks", kN(d.mark.skmaks)],
      ["n = ⌈(H − Hg)/100⌉", d.mark.n !== null ? String(d.mark.n) : "—"],
      ["Snølast på mark sk", kN(d.mark.sk)],
    ];
    seksjoner.push({ type: "tabell", tittel: "Byggested og snølast på mark", kolonner: ["Størrelse", "Verdi"], hoyrejuster: [1], uthev: [rader.length - 1], rader });
  }
  if (med("tak")) {
    if (skisse) seksjoner.push({ type: "bilde", tittel: "Takform og snølast", dataUrl: skisse.dataUrl, forhold: skisse.forhold, maksHoyde: 70 });
    const rader: string[][] = [
      ["Takform", d.tak.formNavn],
      ...(!d.tak.flatt ? [["Takvinkel α", d.tak.alfa !== null ? `${fmt(d.tak.alfa, 1)}°` : "—"], ["Snøfangere", d.tak.snofangere ? "Ja" : "Nei"]] : []),
      [d.tak.flatt ? "Formfaktor μ" : "Formfaktor μ1", tall(d.tak.mu)],
      ["Eksponeringsfaktor Ce", tall(d.tak.Ce)],
      ["Termisk faktor Ct", tall(d.tak.Ct)],
      ["s = μ · Ce · Ct · sk", kN(d.tak.s)],
      ...(d.tak.skjevRedusert !== null ? [["Skjev last, redusert side (0,5 · μ1)", kN(d.tak.skjevRedusert)]] : []),
    ];
    seksjoner.push({ type: "tabell", tittel: "Snølast på tak", kolonner: ["Størrelse", "Verdi"], hoyrejuster: [1], uthev: [rader.findIndex((r) => r[0].startsWith("s ="))], rader });
  }
  if (med("egen")) {
    const rader: string[][] = [
      ["Grunnlag", d.egen.grunnlagTekst],
      ...d.egen.linjer.map((l) => [l.navn, l.verdi === null ? "—" : `${l.fortegn ? (l.verdi > 0 ? "+" : "−") : ""}${fmt(l.fortegn ? Math.abs(l.verdi) : l.verdi, l.fortegn ? 2 : 3)} kN/m²`]),
      [`Egenlast g${d.egen.flateTekst ? `, ${d.egen.flateTekst}` : ""}`, kN(d.egen.g)],
      ["Egenlast på horisontalprojeksjon gh", kN(d.egen.gH)],
    ];
    seksjoner.push({ type: "tabell", tittel: "Egenlast på tak", kolonner: ["Størrelse", "Verdi"], hoyrejuster: [1], uthev: [rader.length - 1], rader });
  }

  const meldinger = [
    ...(med("mark") || med("tak") ? d.mark.meldinger : []),
    ...(med("tak") && d.tak.status === "beregnet" ? d.tak.meldinger : []),
    ...(med("egen") ? d.egen.meldinger : []),
  ];

  const hoved = med("tak")
    ? { label: "Karakteristisk snølast på tak, s", verdi: tall(d.tak.s), enhet: d.tak.s !== null ? "kN/m²" : undefined }
    : med("mark")
      ? { label: "Karakteristisk snølast på mark, sk", verdi: tall(d.mark.sk), enhet: d.mark.sk !== null ? "kN/m²" : undefined }
      : { label: "Egenlast på horisontalprojeksjon, gh", verdi: tall(d.egen.gH), enhet: d.egen.gH !== null ? "kN/m²" : undefined };

  const nokkeltall = [
    ...(med("tak") ? [{ label: "Snølast på mark, sk", verdi: tall(d.mark.sk), enhet: d.mark.sk !== null ? "kN/m²" : undefined }] : []),
    ...(med("tak") ? [{ label: d.tak.flatt ? "Formfaktor μ" : "Formfaktor μ1", verdi: tall(d.tak.mu) }] : []),
    ...(med("egen") && med("tak") ? [{ label: "Egenlast, horisontal gh", verdi: tall(d.egen.gH), enhet: d.egen.gH !== null ? "kN/m²" : undefined }] : []),
  ];

  const tittel = deler.length === 3 ? "Karakteristiske laster på tak"
    : med("tak") ? "Snølast på tak" : med("mark") ? "Snølast på mark" : "Egenlast på tak";

  return {
    tittel,
    undertittel: deler.length === 3 ? "Steg 1: Snølast på mark og tak, og egenlast på tak (karakteristiske verdier)." : "Hurtigberegning (karakteristisk verdi).",
    standard: "NS-EN 1991-1-3 / Byggforsk 471.041 og 471.031",
    prosjekt: d.prosjekt,
    hovedresultat: hoved,
    nokkeltall: nokkeltall.length ? nokkeltall : undefined,
    merknader: [
      "Alle laster er karakteristiske verdier per m² horisontalprojeksjon. Lastfaktorer og lastkombinasjoner er ikke med i denne rapporten.",
      ...meldinger.map(ren),
    ],
    seksjoner,
    metode: [
      ...(med("mark") || med("tak") ? ["sk = sk,0 + n · Δsk ≤ sk,maks, der n = (H − Hg)/100 rundes opp til nærmeste heltall (471.041 pkt. 3)."] : []),
      ...(med("tak") ? [
        "μ1 = 0,8 for α ≤ 30° og tak med snøfangere, 0,8 · (60 − α)/30 for 30° < α < 60°, 0 for α ≥ 60°. Flatt tak: μ = 0,8 (NS-EN 1991-1-3 tabell 5.2, 471.041 pkt. 23).",
        "s = μ · Ce · Ct · sk på takets horisontalprojeksjon.",
      ] : []),
      ...(med("egen") ? ["Egenlast gitt for skrå takflate: gh = g / cos α (471.031 pkt. 41)."] : []),
    ],
    forutsetninger: [
      ...(med("tak") ? ["Ce og Ct er oftest 1,0. Ct < 1,0 er i praksis bare aktuelt for glasstak."] : []),
      ...(med("mark") || med("tak") ? ["Kommunenavn og verdier fra tabell 3 slik den står i 471.041 (kommuneinndeling før 2020)."] : []),
      ...(med("egen") ? ["Egenlaster fra 471.031 gjelder ved vanlig fuktinnhold (RF inntil 80 %)."] : []),
    ],
    begrensninger: [
      ...(med("mark") || med("tak") ? ["Tabell 3 i 471.041 bygger på NS 3491-3 (trukket tilbake). Verdiene er stikkprøvekontrollert mot NS-EN 1991-1-3 tabell NA.4.1(901) slik den er gjengitt i Konstruksjonsboka (Oslo 0–150 m: 3,5 kN/m²; Stavanger: 1,5 kN/m²), ikke kontrollert rad for rad."] : []),
      ...(med("tak") ? ["Ikke med: snøfonner ved oppbygg/parapet og nivåforskjeller, saltak med ulike takvinkler, sagtak, buede tak, takutstikk og snøfangere."] : []),
      "Resultatene må kontrolleres av ansvarlig prosjekterende.",
    ],
    referanser: [
      ...(med("mark") || med("tak") ? [KILDE_471041, KILDE_KONSTRUKSJONSBOKA] : []),
      ...(med("egen") ? [KILDE_471031_REF] : []),
    ],
    filnavn: "",
  };
}

/* ─── Steg 3 og hurtigberegning: lastkombinasjoner ─────────── */

const ROLLE: Record<string, string> = {
  "permanent, ugunstig": "Permanent, ugunstig",
  "permanent, gunstig": "Permanent, gunstig",
  "ledende variabel": "Ledende variabel",
  "medvirkende variabel": "Medvirkende variabel",
};

function kombinasjonsrader(liste: Kombinasjon[], dim: (Kombinasjon | undefined)[]): { rader: string[][]; uthev: number[] } {
  const rader = liste.map((k) => [k.navn, `${k.uttrykk}`, fmt(k.sum, 2), dim.includes(k) ? "Dimensjonerende" : ""]);
  const uthev = liste.map((k, i) => (dim.includes(k) ? i : -1)).filter((i) => i >= 0);
  return { rader, uthev };
}

export function rapportKombinasjoner(d: LastRapportData, r: Kombinasjonsresultat): RapportConfig {
  const uls = r.kombinasjoner.filter((k) => k.type !== "SLS");
  const sls = r.kombinasjoner.filter((k) => k.type === "SLS");
  const seksjoner: RapportSeksjon[] = [];

  seksjoner.push({
    type: "tabell", tittel: "Karakteristiske laster", kolonner: ["Last", "Type", "Verdi", "Grunnlag"], hoyrejuster: [2],
    rader: [
      ["Egenlast gh", "Permanent", kN(d.gKomb), d.lasterKilde === "egne" ? "Oppgitt av bruker" : "Steg 1, D (471.031)"],
      ["Snølast på tak s", "Variabel", kN(d.sKomb), d.lasterKilde === "egne" ? "Oppgitt av bruker" : "Steg 1, C (NS-EN 1991-1-3 / 471.041)"],
      ["Vindtrykk wh (nedover)", "Variabel", d.vind.vurdering === "oppgitt" ? kN(d.vind.trykk) : "—", VIND_TEKST[d.vind.vurdering] + (d.vind.vurdering === "oppgitt" ? `, ${d.vind.flateTekst}` : "")],
      ["Vindsug wh (oppover)", "Variabel", d.vind.vurdering === "oppgitt" ? kN(d.vind.sug) : "—", VIND_TEKST[d.vind.vurdering] + (d.vind.vurdering === "oppgitt" ? `, ${d.vind.flateTekst}` : "")],
    ],
    fotnote: d.vind.vurdering === "ikke-aktuell" ? `Begrunnelse for at vind ikke er aktuell: ${d.vind.begrunnelse || "—"}` : "«—» betyr ikke oppgitt. En last som ikke er oppgitt, er ikke satt til null.",
  });

  seksjoner.push({
    type: "tabell", tittel: "Lastfaktorer", kolonner: ["Kombinasjon", "Permanent", "Ledende variabel", "Andre variable"], hoyrejuster: [1, 2, 3],
    rader: (["B1", "B2", "SLS"] as const).map((id) => {
      const f = LASTFAKTORER[id];
      return [f.navn, `${fmt(f.gSup, 2)} / ${fmt(f.gInf, 1)}`, id === "SLS" ? fmt(f.ledende, 1) : `${fmt(f.ledende, 2)} · KFI`, fmt(f.andre, 2)];
    }),
    fotnote: `Pålitelighetsklasse: ${d.pk.navn ?? "ikke valgt"}${d.pk.kfi !== null ? `, KFI = ${fmt(d.pk.kfi, 1)}` : ""}. Permanent: ugunstig / gunstig. Kilde: Konstruksjonsboka s. 23–24 (NS-EN 1990 NA).`,
  });

  if (r.uls.status === "beregnet") {
    const { rader, uthev } = kombinasjonsrader(uls, [r.uls.ned, r.uls.opp]);
    seksjoner.push({ type: "tabell", tittel: "Bruddgrensetilstand (ULS)", kolonner: ["Kombinasjon", "Uttrykk", "Resultat, kN/m²", ""], hoyrejuster: [2], uthev, rader });
  } else {
    seksjoner.push({ type: "liste", tittel: "Bruddgrensetilstand (ULS) — ikke beregnet", punkter: r.uls.meldinger.map(ren) });
  }
  if (r.sls.status === "beregnet") {
    const { rader, uthev } = kombinasjonsrader(sls, [r.sls.ned]);
    seksjoner.push({ type: "tabell", tittel: "Bruksgrensetilstand (SLS), karakteristisk kombinasjon", kolonner: ["Kombinasjon", "Uttrykk", "Resultat, kN/m²", ""], hoyrejuster: [2], uthev, rader });
  }

  const dim = r.uls.ned ?? r.sls.ned;
  if (dim) {
    seksjoner.push({
      type: "tabell", tittel: `Ledd i dimensjonerende kombinasjon: ${dim.navn}`, kolonner: ["Last", "Rolle", "Karakteristisk, kN/m²", "Faktor", "Bidrag, kN/m²"], hoyrejuster: [2, 3, 4],
      rader: dim.ledd.map((l) => [l.navn, ROLLE[l.rolle], fmt(l.karakteristisk, 2), l.faktorTekst, fmt(l.bidrag, 2)]),
    });
  }

  const merknadsliste = [...new Set(r.kombinasjoner.flatMap((k) => k.merknader))];
  if (r.mangler.length) seksjoner.push({ type: "liste", tittel: "Mangler og ugyldige inndata", punkter: r.mangler.map(ren) });
  seksjoner.push({ type: "liste", tittel: "Ikke med i beregningen", punkter: r.ikkeMed.map(ren) });

  return {
    tittel: "Dimensjonerende laster og lastkombinasjoner",
    undertittel: "Steg 3: Bruddgrense (B1/B2) og bruksgrense (karakteristisk) for tak med egenlast, snølast og vindlast.",
    standard: "NS-EN 1990 NA",
    prosjekt: d.prosjekt,
    meta: [{ label: "Status", verdi: SAMLESTATUS_TEKST[r.status] }],
    hovedresultat: { label: "Dimensjonerende last, bruddgrense (nedover)", verdi: r.uls.ned ? fmt(r.uls.ned.sum, 2) : "Ikke beregnet", enhet: r.uls.ned ? "kN/m²" : undefined },
    nokkeltall: [
      { label: "Bruksgrense, karakteristisk", verdi: r.sls.ned ? fmt(r.sls.ned.sum, 2) : "—", enhet: r.sls.ned ? "kN/m²" : undefined },
      { label: "Oppløft, bruddgrense", verdi: r.uls.opp ? fmt(r.uls.opp.sum, 2) : "Ikke kontrollert", enhet: r.uls.opp ? "kN/m²" : undefined },
      { label: "Status", verdi: SAMLESTATUS_TEKST[r.status] },
    ],
    merknader: [
      `${SAMLESTATUS_TEKST[r.status]}: ${SAMLESTATUS_FORKLARING[r.status]}`,
      ...r.grunner.filter((g) => g !== SAMLESTATUS_FORKLARING[r.status]).map(ren),
      ...merknadsliste.map(ren),
    ],
    seksjoner,
    metode: [
      "B1 (6.10a): 1,35 · G + 1,05 · KFI · Q ledende + 1,05 · Q andre.",
      "B2 (6.10b): 1,2 · G + 1,5 · KFI · Q ledende + 1,05 · Q andre.",
      "Oppløft: 1,0 · G − faktor · KFI · W (vindsug ledende). Snølast tas ikke med når den virker gunstig.",
      "Bruksgrense, karakteristisk (kategori A–D): 1,0 · G + 1,0 · Q ledende + 0,7 · Q andre.",
      "Hver variabel last prøves som ledende. Største last nedover og største oppløft er dimensjonerende.",
      ...(d.vind.vurdering === "oppgitt" && d.vind.flateTekst.startsWith("normalt") ? ["Vind normalt på takflaten: wh = w / cos² α (Konstruksjonsboka s. 28)."] : []),
    ],
    forutsetninger: r.forutsetninger.map(ren),
    begrensninger: [
      "KFI er bare oppgitt for pålitelighetsklasse 1 (0,9) og brukt som 1,0 for klasse 2 i kildegrunnlaget. Klasse 3 og 4 er ikke lagt inn.",
      "Faktorene er hentet fra Konstruksjonsboka, som gjengir NS-EN 1990 NA. Gjeldende utgave av standarden er ikke kontrollert direkte.",
      "Ingen dimensjonering av konstruksjonsdeler. Resultatene må kontrolleres av ansvarlig prosjekterende.",
    ],
    referanser: [KILDE_NS_EN_1990, KILDE_KONSTRUKSJONSBOKA],
    filnavn: "",
  };
}
