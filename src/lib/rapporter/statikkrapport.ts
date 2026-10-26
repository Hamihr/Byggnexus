/**
 * PDF-innhold for steg 4 (statikk for bjelke). Bygger RapportConfig fra et ferdig beregnet
 * Statikkresultat og bilder av skisse og diagrammer — modulen regner ikke selv.
 */
import type { RapportConfig, RapportSeksjon } from "../pdfRapport.ts";
import { fmt } from "../beregninger/snolast.ts";
import { KILDE_421051, MODELLER, statikkForutsetninger, medEnhet, momentTekst, type Statikkresultat } from "../beregninger/statikk.ts";
import { KILDE_KONSTRUKSJONSBOKA } from "../beregninger/lastkombinasjoner.ts";

export interface StatikkRapportData {
  prosjekt: string;
  konstruksjon: string;
  modell: string;
  /** «Dimensjonerende», «Karakteristisk» eller «Oppgitt last» */
  lasttype: string;
  lastTekst: string;
  jevnLast: boolean;
  /** Areallast før omregning (kN/m²), lastbredde (mm) og linjelast (N/mm) */
  qFlate: number | null;
  lastbredde: number | null;
  q: number | null;
  forelopig: boolean;
  sperre: boolean;
  /** Mål og punktlaster: [størrelse, verdi med enhet] */
  inndata: string[][];
  /** Lastkombinasjonen fra steg 3 som q er hentet fra (bare når den brukes) */
  kombinasjon?: { navn: string; formel: string; tall: string; sum: number };
}

type Bilde = { dataUrl: string; forhold: number } | null;

/** Fjerner _ og gjør senkede sifre (₀–₉) om til vanlige, som PDF-skriften kan vise */
const ren = (t: string) => t.replace(/_/g, "").replace(/[₀-₉]/g, (c) => String(c.charCodeAt(0) - 0x2080));

export function rapportStatikk(d: StatikkRapportData, r: Statikkresultat, bilder: { skisse: Bilde; vDiagram: Bilde; mDiagram: Bilde }): RapportConfig {
  const utkraget = r.tilfelle.modell === "utkraget";
  const E = r.enheter;
  /** Moment i Nmm med kNm i parentes */
  const mom = (v: number) => (E.moment === "Nmm" ? momentTekst(v) : medEnhet(v, E.moment));
  // Mmaks som tallverdi, slik 421.051 oppgir den (utkraget: strekk i overkant, fortegnet vises i diagrammet)
  const Mabs = Math.abs(r.Mmaks.verdi);
  // Samme inndeling som tabellen på skjermen: felt- og støttemoment hver for seg når begge finnes
  const ved = (x: number) => `x = ${medEnhet(x, E.lengde)}`;
  const momentRader: string[][] = r.Mfelt && r.Mstotte
    ? [
      ["Feltmoment M (strekk i underkant)", mom(r.Mfelt.verdi), ved(r.Mfelt.x)],
      ["Støttemoment M (strekk i overkant)", mom(Math.abs(r.Mstotte.verdi)), ved(r.Mstotte.x)],
    ]
    : r.Mstotte
      ? [[`Maks moment M (${utkraget ? "ved innspenningen" : "over opplager"}, strekk i overkant)`, mom(Math.abs(r.Mstotte.verdi)), ved(r.Mstotte.x)]]
      : [["Maks moment M", mom(r.Mfelt?.verdi ?? 0), ved(r.Mfelt?.x ?? r.Mmaks.x)]];
  const lengder = r.geometri.maal.map((m) => `${ren(m.navn)} = ${medEnhet(m.x1 - m.x0, E.lengde)}`).join(", ");
  const seksjoner: RapportSeksjon[] = [];

  if (bilder.skisse) seksjoner.push({ type: "bilde", tittel: "Statisk modell", dataUrl: bilder.skisse.dataUrl, forhold: bilder.skisse.forhold, maksHoyde: 62 });

  const lastRader: string[][] = [];
  if (d.jevnLast) {
    if (d.kombinasjon) lastRader.push([`${ren(d.kombinasjon.navn)}: ${d.kombinasjon.formel}`, `${d.kombinasjon.tall} = ${fmt(d.kombinasjon.sum, 2)} kN/m²`]);
    if (d.qFlate !== null && d.lastbredde !== null && d.q !== null) {
      lastRader.push(["Areallast", `${fmt(d.qFlate, 2)} kN/m²`]);
      lastRader.push(["Lastbredde", medEnhet(d.lastbredde, "mm")]);
      lastRader.push(["q = areallast × lastbredde / 1000", `${fmt(d.qFlate, 2)} × ${fmt(d.lastbredde, 0)} / 1000 = ${fmt(d.q, 2)} N/mm`]);
    } else if (d.q !== null) {
      lastRader.push(["Jevnt fordelt last q", `${fmt(d.q, 2)} N/mm`]);
    }
  }
  seksjoner.push({
    type: "tabell", tittel: "Geometri og last", kolonner: ["Størrelse", "Verdi"], hoyrejuster: [1],
    rader: [...d.inndata.map((r) => [ren(r[0]), r[1]]), ...lastRader],
    fotnote: `Last: ${ren(d.lastTekst)}`,
  });

  seksjoner.push({
    type: "tabell", tittel: "Opplagerreaksjoner og snittkrefter", kolonner: ["Størrelse", "Verdi", "Plassering"], hoyrejuster: [1], uthev: momentRader.map((_, i) => r.opplagere.length + 1 + i),
    rader: [
      ...r.opplagere.map((o) => [`Opplagerreaksjon ${ren(o.navn)}${o.R < 0 ? " (virker nedover)" : ""}`, medEnhet(o.R, E.kraft), `x = ${medEnhet(o.x, E.lengde)}`]),
      ["Maks skjærkraft |V|", medEnhet(Math.abs(r.Vmaks.verdi), E.kraft), `x = ${medEnhet(r.Vmaks.x, E.lengde)}`],
      ...momentRader,
    ],
    fotnote: `x fra venstre ende${utkraget ? " (fri ende)" : ""}. Positivt moment gir strekk i underkant. Likevekt: sum last ${medEnhet(r.sumLast, E.kraft)} = sum reaksjoner ${medEnhet(r.opplagere.reduce((s, o) => s + o.R, 0), E.kraft)}.`,
  });

  if (bilder.vDiagram) seksjoner.push({ type: "bilde", tittel: `Skjærkraftdiagram V [${E.kraft}]`, dataUrl: bilder.vDiagram.dataUrl, forhold: bilder.vDiagram.forhold, maksHoyde: 40 });
  if (bilder.mDiagram) seksjoner.push({ type: "bilde", tittel: `Momentdiagram M [${E.moment}] (positivt nedover)`, dataUrl: bilder.mDiagram.dataUrl, forhold: bilder.mDiagram.forhold, maksHoyde: 40 });

  seksjoner.push({
    type: "tabell", tittel: `Beregning (421.051 ${r.tilfelle.figur})`, kolonner: ["Størrelse", "Formel", "Innsatt", "Resultat"], hoyrejuster: [3],
    rader: r.formler.map((f) => [ren(f.navn), ren(f.formel), f.innsatt, f.enhet === E.moment ? mom(f.verdi) : medEnhet(f.verdi, f.enhet)]),
  });

  return {
    tittel: `Statikk – ${d.konstruksjon.toLowerCase()}`,
    undertittel: `${MODELLER.find((m) => m.id === r.tilfelle.modell)?.navn ?? d.modell}, ${r.tilfelle.navn.toLowerCase()}. Opplagerreaksjoner, skjærkraft og bøyemoment.`,
    standard: "Byggforsk 421.051",
    prosjekt: d.prosjekt,
    meta: [
      { label: "Statisk modell", verdi: `${d.modell} (421.051 ${r.tilfelle.figur})` },
      { label: r.geometri.maal.length > 1 ? "Lengder" : "Spennvidde ℓ", verdi: lengder },
      { label: "Last", verdi: d.lasttype },
    ],
    // kNm i parentes står i etiketten, slik at den lange Nmm-verdien ikke kolliderer med nøkkeltallene
    hovedresultat: { label: E.moment === "Nmm" ? `Maks moment M (= ${fmt(Mabs / 1e6, 2)} kNm)` : "Maks moment M", verdi: medEnhet(Mabs, E.moment).replace(` ${E.moment}`, ""), enhet: E.moment },
    nokkeltall: [
      ...r.opplagere.map((o) => ({ label: ren(o.navn), verdi: medEnhet(o.R, E.kraft).replace(` ${E.kraft}`, ""), enhet: E.kraft })),
      { label: "Maks |V|", verdi: medEnhet(Math.abs(r.Vmaks.verdi), E.kraft).replace(` ${E.kraft}`, ""), enhet: E.kraft },
    ],
    merknader: [
      ...(d.forelopig ? ["Lastene fra steg 3 er foreløpige (vind er ikke vurdert)."] : []),
      ...r.merknader.map(ren),
      "Statiske snittkrefter — ikke kapasitetskontroll. Bjelken er ikke dimensjonert eller godkjent.",
    ],
    seksjoner,
    forutsetninger: statikkForutsetninger(d.sperre, r.tilfelle.modell),
    begrensninger: [
      "Bare tilfellene i 421.051 fig. 21, 22, 24–27, 31–33, 51–52, 71–74 og 81–82 er lagt inn (ikke fig. 23 skrått fordelt last, kap. 4 og 6 innspente bjelker). Last oppover, flere enn to punktlaster og kombinert jevn last og punktlast er ikke med.",
      "Kontrolleres av ansvarlig prosjekterende.",
    ],
    referanser: [KILDE_421051, ...(d.jevnLast && d.lasttype !== "Oppgitt last" ? [KILDE_KONSTRUKSJONSBOKA] : [])],
    filnavn: "",
  };
}
