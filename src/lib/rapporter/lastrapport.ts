/**
 * PDF-innhold for lastkalkulatoren. Bygger RapportConfig fra verdier som allerede er beregnet
 * (useLastgrunnlag / beregnKombinasjoner) — modulen regner ikke selv, slik at PDF og skjerm
 * alltid viser de samme tallene. Selve PDF-en lages av lib/pdfRapport.
 */
import type { RapportConfig, RapportSeksjon } from "../pdfRapport.ts";
import { fmt, type Status } from "../beregninger/snolast.ts";
import {
  LASTFAKTORER, SAMLESTATUS_TEKST, SAMLESTATUS_FORKLARING, KILDE_KONSTRUKSJONSBOKA, KILDE_NS_EN_1990, KFI_GYLDIGHET,
  type Kombinasjonsresultat, type Kombinasjon, type Kombinasjonstype, type Vindvurdering, type Linjelaster,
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
  /** Husets bredde B, m, og egenvekt av bjelken, kN/m (null = ikke oppgitt) */
  husbredde: number | null;
  egenvektBjelke: number | null;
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

const storst = (liste: Kombinasjon[], type: Kombinasjonstype, retning: "nedover" | "oppløft") =>
  liste.filter((k) => k.type === type && k.retning === retning)
    .reduce<Kombinasjon | undefined>((m, k) => (!m || (retning === "nedover" ? k.sum > m.sum : k.sum < m.sum) ? k : m), undefined);

export function rapportKombinasjoner(d: LastRapportData, r: Kombinasjonsresultat, linje: Linjelaster): RapportConfig {
  const e = r.enhet;
  const verdi = (k?: Kombinasjon) => (k ? `${fmt(k.sum, 2)} ${e}` : "Ikke beregnet");
  const b1 = storst(r.kombinasjoner, "B1", "nedover");
  const b2 = storst(r.kombinasjoner, "B2", "nedover");
  const sikker = r.status === "fullstendig" || r.status === "begrenset";
  const seksjoner: RapportSeksjon[] = [];
  const vindTekst = (v: number | null) => (d.vind.vurdering === "oppgitt" ? kN(v) : VIND_TEKST[d.vind.vurdering]);

  seksjoner.push({
    type: "tabell", tittel: "Laster og lastbredde", kolonner: ["Størrelse", "Verdi", "Grunnlag"], hoyrejuster: [1],
    rader: [
      ["Husets bredde B", d.husbredde !== null ? `${fmt(d.husbredde, 2)} m` : "—", "Oppgitt"],
      ["Lastbredde b = B / 2", linje.lastbredde !== undefined ? `${fmt(linje.lastbredde, 2)} m` : "—", "Konstruksjonsboka s. 33–37"],
      ["Egenlast gh", kN(d.gKomb), d.lasterKilde === "egne" ? "Oppgitt" : "Steg 1, D"],
      ["Egenvekt av bjelken", d.egenvektBjelke !== null ? `${fmt(d.egenvektBjelke, 2)} kN/m` : "Ikke med", "Oppgitt"],
      ["Snølast s", kN(d.sKomb), d.lasterKilde === "egne" ? "Oppgitt" : "Steg 1, C"],
      ["Vindtrykk wh", vindTekst(d.vind.trykk), d.vind.vurdering === "oppgitt" ? d.vind.flateTekst : "—"],
      ["Vindsug wh", vindTekst(d.vind.sug), d.vind.vurdering === "oppgitt" ? d.vind.flateTekst : "—"],
    ],
    fotnote: d.vind.vurdering === "ikke-aktuell" ? `Vind ikke aktuell: ${d.vind.begrunnelse || "—"}` : "«—» = ikke oppgitt. Manglende last er ikke satt til null.",
  });

  if (linje.status === "beregnet") {
    seksjoner.push({
      type: "tabell", tittel: "Linjelast på bjelken", kolonner: ["Størrelse", "Beregning", "Verdi"], hoyrejuster: [2],
      rader: linje.trinn.map((t) => [t.navn, t.uttrykk, `${fmt(t.verdi, 2)} ${t.navn.startsWith("Lastbredde") ? "m" : "kN/m"}`]),
    });
  }

  if (r.kombinasjoner.length) {
    const rader = r.kombinasjoner.map((k) => [k.navn, k.uttrykk, fmt(k.sum, 2), k === r.uls.ned && sikker ? "Dimensjonerende" : ""]);
    const uthev = r.kombinasjoner.map((k, i) => (k === r.uls.ned || k === r.uls.opp ? i : -1)).filter((i) => i >= 0);
    seksjoner.push({ type: "tabell", tittel: "Lastkombinasjoner", kolonner: ["Kombinasjon", "Beregning", `Resultat, ${e}`, ""], hoyrejuster: [2], uthev, rader });
  }

  seksjoner.push({
    type: "tabell", tittel: "Lastfaktorer", kolonner: ["", "G ugunstig / gunstig", "Ledende", "Medvirkende"], hoyrejuster: [1, 2, 3],
    rader: (["B1", "B2", "SLS"] as const).map((id) => {
      const f = LASTFAKTORER[id];
      return [id === "SLS" ? "SLS karakteristisk" : id, `${fmt(f.gSup, 2)} / ${fmt(f.gInf, 1)}`, id === "SLS" ? fmt(f.ledende, 1) : `${fmt(f.ledende, 2)} · KFI`, fmt(f.andre, 2)];
    }),
    fotnote: ren(KFI_GYLDIGHET),
  });

  const merknader = [...new Set(r.kombinasjoner.flatMap((k) => k.merknader))];
  const uavklart = [
    ...r.mangler,
    // Avviket for medvirkende vind står i full lengde blant merknadene
    ...r.grunner.filter((g) => g !== SAMLESTATUS_FORKLARING[r.status] && !g.startsWith("Faktor for vind")),
    ...merknader,
  ];
  if (uavklart.length) seksjoner.push({ type: "liste", tittel: "Mangler og uavklarte forhold", punkter: [...new Set(uavklart)].map(ren) });

  return {
    tittel: "Lastkombinasjoner",
    undertittel: "B1, B2, oppløft og bruksgrense for bjelke som bærer halve husbredden.",
    standard: "NS-EN 1990 NA",
    prosjekt: d.prosjekt,
    meta: [
      { label: "Husbredde B", verdi: d.husbredde !== null ? `${fmt(d.husbredde, 2)} m` : "—" },
      { label: "Lastbredde b = B/2", verdi: linje.lastbredde !== undefined ? `${fmt(linje.lastbredde, 2)} m` : "—" },
      { label: "Status", verdi: SAMLESTATUS_TEKST[r.status] },
    ],
    hovedresultat: { label: sikker ? "Dimensjonerende last (størst av B1/B2)" : "Størst av B1/B2 (foreløpig)", verdi: r.uls.ned ? fmt(r.uls.ned.sum, 2) : "Ikke beregnet", enhet: r.uls.ned ? e : undefined },
    nokkeltall: [
      { label: "B1", verdi: verdi(b1) },
      { label: "B2", verdi: verdi(b2) },
      { label: "Oppløft", verdi: r.uls.opp ? verdi(r.uls.opp) : "Ikke kontrollert" },
      { label: "SLS karakteristisk", verdi: verdi(r.sls.ned) },
    ],
    merknader: [`${SAMLESTATUS_TEKST[r.status]}: ${SAMLESTATUS_FORKLARING[r.status]}`],
    seksjoner,
    metode: [
      "b = B / 2; q = qflate · b; G = gh · b + gbjelke.",
      "B1: 1,35 · G + 1,05 · KFI · Q1 + 1,05 · Qi.  B2: 1,2 · G + 1,5 · KFI · Q1 + 1,05 · Qi.",
      "Oppløft: 1,0 · G − faktor · KFI · W.  SLS karakteristisk: G + Q1 + 0,7 · Qi.",
      "Hver variabel last prøvd som ledende; største B1/B2 er dimensjonerende.",
    ],
    forutsetninger: r.forutsetninger.map(ren),
    begrensninger: [
      "Hyppig og tilnærmet permanent kombinasjon er ikke med (ψ1/ψ2 uavklart).",
      "Faktorene er fra Konstruksjonsboka; gjeldende NS-EN 1990 NA er ikke lest direkte.",
      "Ingen dimensjonering av konstruksjonsdeler. Kontrolleres av ansvarlig prosjekterende.",
    ],
    referanser: [KILDE_NS_EN_1990, KILDE_KONSTRUKSJONSBOKA],
    filnavn: "",
  };
}
