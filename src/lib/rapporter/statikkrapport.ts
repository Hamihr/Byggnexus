/**
 * PDF-innhold for steg 4 (statikk for bjelke). Bygger RapportConfig fra et ferdig beregnet
 * Statikkresultat og bilder av skisse og diagrammer — modulen regner ikke selv.
 */
import type { RapportConfig, RapportSeksjon } from "../pdfRapport.ts";
import { fmt } from "../beregninger/snolast.ts";
import { KILDE_421051, MODELLER, statikkForutsetninger, type Statikkresultat } from "../beregninger/statikk.ts";
import { KILDE_KONSTRUKSJONSBOKA } from "../beregninger/lastkombinasjoner.ts";

export interface StatikkRapportData {
  prosjekt: string;
  konstruksjon: string;
  modell: string;
  /** «Dimensjonerende», «Karakteristisk» eller «Oppgitt last» */
  lasttype: string;
  lastTekst: string;
  jevnLast: boolean;
  /** Areallast før omregning (kN/m²), lastbredde (m) og linjelast (kN/m) */
  qFlate: number | null;
  lastbredde: number | null;
  q: number | null;
  forelopig: boolean;
  sperre: boolean;
  /** Mål og punktlaster: [størrelse, verdi med enhet] */
  inndata: string[][];
}

type Bilde = { dataUrl: string; forhold: number } | null;

const ren = (t: string) => t.replace(/_/g, "").replace(/₁/g, "1").replace(/₂/g, "2");

export function rapportStatikk(d: StatikkRapportData, r: Statikkresultat, bilder: { skisse: Bilde; vDiagram: Bilde; mDiagram: Bilde }): RapportConfig {
  const utkraget = r.tilfelle.modell === "utkraget";
  const seksjoner: RapportSeksjon[] = [];

  if (bilder.skisse) seksjoner.push({ type: "bilde", tittel: "Statisk modell", dataUrl: bilder.skisse.dataUrl, forhold: bilder.skisse.forhold, maksHoyde: 62 });

  const lastRader: string[][] = [];
  if (d.jevnLast) {
    if (d.qFlate !== null && d.lastbredde !== null && d.q !== null) {
      lastRader.push(["Areallast", `${fmt(d.qFlate, 2)} kN/m²`]);
      lastRader.push(["Lastbredde", `${fmt(d.lastbredde, 2)} m`]);
      lastRader.push(["q = areallast × lastbredde", `${fmt(d.qFlate, 2)} × ${fmt(d.lastbredde, 2)} = ${fmt(d.q, 2)} kN/m`]);
    } else if (d.q !== null) {
      lastRader.push(["Jevnt fordelt last q", `${fmt(d.q, 2)} kN/m`]);
    }
  }
  seksjoner.push({
    type: "tabell", tittel: "Geometri og last", kolonner: ["Størrelse", "Verdi"], hoyrejuster: [1],
    rader: [...d.inndata.map((r) => [ren(r[0]), r[1]]), ...lastRader],
    fotnote: `Last: ${ren(d.lastTekst)}`,
  });

  seksjoner.push({
    type: "tabell", tittel: "Opplagerreaksjoner og snittkrefter", kolonner: ["Størrelse", "Verdi", "Plassering"], hoyrejuster: [1], uthev: [r.opplagere.length + (utkraget ? 2 : 1)],
    rader: [
      ...r.opplagere.map((o) => [`Opplagerreaksjon ${ren(o.navn)}`, `${fmt(o.R, 2)} kN`, `x = ${fmt(o.x, 2)} m`]),
      ...r.opplagere.filter((o) => o.M !== undefined).map((o) => ["Innspenningsmoment", `${fmt(o.M!, 2)} kNm`, `x = ${fmt(o.x, 2)} m`]),
      ["Maks skjærkraft |V|", `${fmt(Math.abs(r.Vmaks.verdi), 2)} kN`, `x = ${fmt(r.Vmaks.x, 2)} m`],
      ["Maks moment M", `${fmt(r.Mmaks.verdi, 2)} kNm`, `x = ${fmt(r.Mmaks.x, 2)} m`],
    ],
    fotnote: `x fra venstre ende${utkraget ? " (fri ende)" : ""}. Positivt moment gir strekk i underkant. Likevekt: sum last ${fmt(r.sumLast, 2)} kN = sum reaksjoner ${fmt(r.opplagere.reduce((s, o) => s + o.R, 0), 2)} kN.`,
  });

  if (bilder.vDiagram) seksjoner.push({ type: "bilde", tittel: "Skjærkraftdiagram V [kN]", dataUrl: bilder.vDiagram.dataUrl, forhold: bilder.vDiagram.forhold, maksHoyde: 40 });
  if (bilder.mDiagram) seksjoner.push({ type: "bilde", tittel: "Momentdiagram M [kNm] (positivt nedover)", dataUrl: bilder.mDiagram.dataUrl, forhold: bilder.mDiagram.forhold, maksHoyde: 40 });

  seksjoner.push({
    type: "tabell", tittel: `Beregning (421.051 ${r.tilfelle.figur})`, kolonner: ["Størrelse", "Formel", "Innsatt", "Resultat"], hoyrejuster: [3],
    rader: r.formler.map((f) => [ren(f.navn), ren(f.formel), f.innsatt, `${fmt(f.verdi, 2)} ${f.enhet}`]),
  });

  return {
    tittel: `Statikk – ${d.konstruksjon.toLowerCase()}`,
    undertittel: `${MODELLER.find((m) => m.id === r.tilfelle.modell)?.navn ?? d.modell}, ${r.tilfelle.navn.toLowerCase()}. Opplagerreaksjoner, skjærkraft og bøyemoment.`,
    standard: "Byggforsk 421.051",
    prosjekt: d.prosjekt,
    meta: [
      { label: "Statisk modell", verdi: `${d.modell} (421.051 ${r.tilfelle.figur})` },
      { label: "Spennvidde ℓ", verdi: `${fmt(r.l, 2)} m` },
      { label: "Last", verdi: d.lasttype },
    ],
    hovedresultat: { label: "Maks moment M", verdi: fmt(r.Mmaks.verdi, 2), enhet: "kNm" },
    nokkeltall: [
      ...r.opplagere.map((o) => ({ label: ren(o.navn), verdi: fmt(o.R, 2), enhet: "kN" })),
      { label: "Maks |V|", verdi: fmt(Math.abs(r.Vmaks.verdi), 2), enhet: "kN" },
    ],
    merknader: [
      ...(d.forelopig ? ["Lastene fra steg 3 er foreløpige (vind er ikke vurdert)."] : []),
      ...r.merknader.map(ren),
      "Statiske snittkrefter — ikke kapasitetskontroll. Bjelken er ikke dimensjonert eller godkjent.",
    ],
    seksjoner,
    forutsetninger: statikkForutsetninger(d.sperre),
    begrensninger: [
      "Bare tilfellene i 421.051 fig. 21–27 og 31–33 er lagt inn. Last oppover, flere enn to punktlaster og kombinert jevn last og punktlast er ikke med.",
      "Kontrolleres av ansvarlig prosjekterende.",
    ],
    referanser: [KILDE_421051, ...(d.jevnLast && d.lasttype !== "Oppgitt last" ? [KILDE_KONSTRUKSJONSBOKA] : [])],
    filnavn: "",
  };
}
