import { TAKFORMER, flatelastForLag, lesTall } from "@/lib/beregninger/snolast";
import type { LastRapportData } from "@/lib/rapporter/lastrapport";
import type { StatikkRapportData } from "@/lib/rapporter/statikkrapport";
import { MODELLER, FELT_TEKST, feltnavn, medEnhet } from "@/lib/beregninger/statikk";
import { formel, tallformel } from "@/lib/beregninger/lastkombinasjoner";
import { tilLag, type Lastgrunnlag } from "./useLastgrunnlag";
import { FLATE_TEKST } from "./Paneler";

/** Samler verdiene som vises på skjermen i et nøytralt dataobjekt for PDF-rapporten. */
export function lagRapportdata(lg: Lastgrunnlag): LastRapportData {
  return {
    prosjekt: lg.prosjekt,
    mark: {
      grunnlagTekst: lg.kildeMark === "tabell" ? "Tabell 3 (471.041, fra NS 3491-3)" : "Egne verdier",
      kommune: lg.kildeMark === "tabell" ? (lg.kommune ? `${lg.kommune.kommune}, ${lg.kommune.fylke}${lg.valgtRad?.variant ? ` – ${lg.valgtRad.variant}` : ""}` : "—") : null,
      H: lg.H,
      sk0: lg.grunnlag?.sk0 ?? null, Hg: lg.grunnlag?.Hg ?? null, dsk: lg.grunnlag?.dsk ?? null, skmaks: lg.grunnlag?.skmaks ?? null,
      n: lg.mark.verdi ? lg.mark.verdi.n : null,
      sk: lg.sk,
      status: lg.mark.status,
      meldinger: lg.mark.meldinger,
    },
    tak: {
      formNavn: TAKFORMER.find((t) => t.id === lg.form)?.navn ?? "",
      flatt: lg.form === "flatt",
      alfa: lg.alfa,
      snofangere: lg.snofangere,
      mu: lg.mu.verdi ? lg.mu.verdi.mu : null,
      Ce: lesTall(lg.ce),
      Ct: lesTall(lg.ct),
      s: lg.s,
      skjevRedusert: lg.skjev ? lg.skjev.redusertSide : null,
      status: lg.tak.status,
      meldinger: lg.tak.meldinger,
    },
    egen: {
      grunnlagTekst: lg.egenMetode === "konstruksjon"
        ? (lg.konstruksjon ? `Tabell ${lg.konstruksjon.tabell}: ${lg.konstruksjon.beskrivelse}` : "—")
        : `Lag for lag (${lg.lag.length} lag)`,
      linjer: lg.egenMetode === "konstruksjon"
        ? lg.valgteTillegg.map((t) => ({ navn: t.beskrivelse, verdi: t.g, fortegn: true }))
        : lg.lag.map((l, i) => {
          const r = flatelastForLag(tilLag(l));
          return { navn: l.beskrivelse || `Lag ${i + 1}`, verdi: r.status === "beregnet" ? (r.verdi as number) : null };
        }),
      g: lg.egen.verdi ? lg.egen.verdi.g : null,
      flateTekst: lg.egen.verdi ? FLATE_TEKST[lg.egen.verdi.flate] : null,
      gH: lg.gH,
      status: lg.egenH.status,
      meldinger: lg.egenH.status === "mangler-inndata" ? lg.egenH.meldinger.filter((m) => !m.startsWith("Velg")) : lg.egenH.meldinger,
    },
    vind: {
      vurdering: lg.vind.vurdering,
      flateTekst: lg.vind.flate === "normal" ? `normalt på takflaten, omregnet med w / cos² α${lg.alfa !== null ? ` (α = ${lg.alfa.toLocaleString("nb-NO")}°)` : ""}` : "horisontalprojeksjon",
      trykk: lg.wTrykk,
      begrunnelse: lg.vind.begrunnelse,
    },
    husbredde: lg.husbredde,
    brukKfi: lg.brukKfi,
    lasterKilde: lg.brukEgne ? "egne" : "grunnlag",
    gKomb: lg.gKomb,
    sKomb: lg.sKomb,
  };
}

/** Data for PDF-rapporten i steg 4 (statikk). */
export function lagStatikkdata(lg: Lastgrunnlag): StatikkRapportData {
  const s = lg.statikk;
  const t = lg.stTilfelle;
  return {
    prosjekt: lg.prosjekt,
    konstruksjon: s.konstruksjon === "sperre" ? "Sperre" : "Bjelke",
    modell: MODELLER.find((m) => m.id === t.modell)?.navn ?? "",
    lasttype: lg.statikkLast.type,
    lastTekst: lg.statikkLast.tekst,
    jevnLast: t.felt.includes("q"),
    qFlate: lg.qFlate,
    lastbredde: lg.lastbredde,
    q: lg.qStatikk,
    forelopig: s.kilde === "kombinasjon" && t.felt.includes("q") && lg.komb.status === "forelopig",
    sperre: s.konstruksjon === "sperre",
    kombinasjon: s.kilde === "kombinasjon" && t.felt.includes("q") && lg.kombValgt
      ? { navn: lg.kombValgt.navn, formel: formel(lg.kombValgt), tall: tallformel(lg.kombValgt), sum: lg.kombValgt.sum }
      : undefined,
    /* Mål og punktlaster slik de er oppgitt */
    inndata: t.felt.filter((f) => f !== "q").map((f) => {
      const v = lesTall(s[f]);
      const enhet = f.startsWith("F") ? "N" : "mm";
      const tekst = FELT_TEKST[t.id][f];
      return [feltnavn(t, f) + (tekst ? ` (${tekst.charAt(0).toLowerCase()}${tekst.slice(1)})` : ""), v !== null ? medEnhet(v, enhet) : "—"];
    }),
  };
}
