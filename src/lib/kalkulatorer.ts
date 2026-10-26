/**
 * Én felles oversikt over alle kalkulatorer i ByggNexus.
 * Brukes av toppnavigasjon, søk (Ctrl+K), forside, kalkulatoroversikt,
 * dashboard og «Sist brukt». Legg aldri inn kalkulatorer som ikke finnes.
 */

export type KategoriId = "hms" | "prosjekt" | "konstruksjon" | "energi" | "tilstand" | "vann";

export interface Kategori {
  id: KategoriId;
  navn: string;
  ikon: string;
  beskrivelse: string;
}

export interface Kalkulator {
  href: string;
  navn: string;
  beskrivelse: string;
  ikon: string;
  kategori: KategoriId;
  standard?: string;
  /** Ekstra søkeord (synonymer, forkortelser) */
  sokeord?: string;
  /** Verktøyet er under utvikling — ikke alle beregninger er implementert */
  underUtvikling?: boolean;
}

export const KATEGORIER: Kategori[] = [
  { id: "hms",      navn: "HMS og risiko",            ikon: "health_and_safety", beskrivelse: "Risikoanalyser og HMS-dokumentasjon for byggeplassen." },
  { id: "prosjekt", navn: "Prosjektstyring",          ikon: "account_tree",      beskrivelse: "Struktur, estimater og usikkerhet i prosjekter." },
  { id: "konstruksjon", navn: "Konstruksjon og laster", ikon: "foundation", beskrivelse: "Laster på tak og konstruksjoner." },
  { id: "energi",   navn: "Bygningsfysikk og energi", ikon: "thermostat",        beskrivelse: "U-verdier, varmetap, energibehov og livssykluskostnad." },
  { id: "tilstand", navn: "Tilstand",                 ikon: "assignment",        beskrivelse: "Tilstandsgrader og vurdering av bygningsdeler." },
  { id: "vann",     navn: "Vann og oppmåling",        ikon: "water_drop",        beskrivelse: "Overvannsmengde, rørdimensjonering og koordinatberegning." },
];

export const KALKULATORER: Kalkulator[] = [
  // HMS og risiko
  { href: "/ros",           navn: "ROS-analyse",            ikon: "analytics",     kategori: "hms",      standard: "NS 5814:2021",          beskrivelse: "Risiko- og sårbarhetsanalyse med sannsynlighet × konsekvens, tiltak og restrisiko.", sokeord: "risiko sårbarhet risikomatrise" },
  { href: "/sja",           navn: "SJA-generator", ikon: "verified_user", kategori: "hms",    standard: "NS 5814",               beskrivelse: "Trinnvis sikker jobbanalyse med farer, tiltak og ansvar.", sokeord: "sikker jobb analyse hms" },
  { href: "/sha-plan",      navn: "SHA-plangenerator",               ikon: "gavel",         kategori: "hms",      standard: "Byggherreforskriften",  beskrivelse: "Komplett SHA-plan med prosjektinfo, risikoforhold, tiltak og PDF.", sokeord: "sikkerhet helse arbeidsmiljø byggherre" },
  { href: "/bowtie",        navn: "Bow tie-analyse",        ikon: "hub",           kategori: "hms",                                         beskrivelse: "Årsaker, barrierer og konsekvenser rundt én topphendelse.", sokeord: "sløyfe barriere topphendelse" },
  { href: "/skaderisiko",   navn: "Risikovurdering",        ikon: "warning",       kategori: "hms",      standard: "NS 5815",               beskrivelse: "5 × 5-risikomatrise med vurdering før og etter tiltak.", sokeord: "skaderisiko risikomatrise 5x5" },
  // Prosjektstyring
  { href: "/wbs",           navn: "WBS-kalkulator", ikon: "device_hub",  kategori: "prosjekt",                                    beskrivelse: "Hierarkisk prosjektstruktur med WBS-koder, timer og budsjett.", sokeord: "work breakdown structure budsjett" },
  { href: "/pert-standard", navn: "Trippelanslag",          ikon: "bar_chart",     kategori: "prosjekt", standard: "PERT",                  beskrivelse: "Forventet verdi tₑ = (L + 4T + H) / 6 for hver aktivitet.", sokeord: "pert estimat varighet" },
  { href: "/pert-avansert", navn: "Trippelanslag avansert", ikon: "query_stats", kategori: "prosjekt", standard: "PERT",                  beskrivelse: "Standardavvik, P-verdier og usikkerhetsanalyse for hele prosjektet.", sokeord: "pert monte carlo standardavvik" },
  // Konstruksjon og laster
  { href: "/snolast",       navn: "Snølast på tak og mark", ikon: "ac_unit",       kategori: "konstruksjon", underUtvikling: true, beskrivelse: "Beregn snølast på mark og tak, og vurder relevante permanente og variable laster. Beregningene dokumenteres med tydelige forutsetninger og enheter.", sokeord: "snø snølast tak last egenlast nyttelast takvinkel saltak pulttak" },
  // Bygningsfysikk og energi
  { href: "/u-verdi",       navn: "U-verdi",                ikon: "layers",        kategori: "energi",   standard: "NS-EN ISO 6946",        beskrivelse: "Varmegjennomgang lag for lag, U = 1 / R_tot, sammenlignet med TEK17-grenseverdier.", sokeord: "varmegjennomgangskoeffisient isolasjon tek17" },
  { href: "/varmetap",      navn: "Varmetap og energibehov", ikon: "thermostat",   kategori: "energi",   standard: "NS 3031",               beskrivelse: "Transmisjon, kuldebroer, infiltrasjon og ventilasjon, effekt- og energibehov.", sokeord: "energi graddagstall tek17" },
  { href: "/lcc",           navn: "LCC-kalkulator", ikon: "savings",      kategori: "energi",   standard: "NS-EN 15459",           beskrivelse: "Nåverdi, annuitet og lønnsomhet for energitiltak.", sokeord: "nåverdi lønnsomhet investering" },
  // Tilstand
  { href: "/tg",            navn: "TG-bibliotek",           ikon: "assignment",    kategori: "tilstand", standard: "NS 3424",               beskrivelse: "Tilstandsgrader TG0–TG3 for bygningsdeler, med U-verdivurdering.", sokeord: "tilstandsgrad tilstandsvurdering" },
  // Vann og oppmåling
  { href: "/overvann",      navn: "Overvann",               ikon: "water_drop",    kategori: "vann",     standard: "Rasjonell metode",      beskrivelse: "Q = C · I · A · kf med sammensatt avrenningskoeffisient og rørdimensjonering etter Manning.", sokeord: "regnvann avrenning rør manning lod" },
  { href: "/koordinat",     navn: "Koordinatkalkulator",     ikon: "my_location",   kategori: "vann",                                        beskrivelse: "Polarmåling, polar/rettvinklet omregning og arealberegning.", sokeord: "landmåling gon polar areal" },
];

export function finnKalkulator(href: string): Kalkulator | undefined {
  return KALKULATORER.find((k) => k.href === href);
}

export function kategoriNavn(id: KategoriId): string {
  return KATEGORIER.find((k) => k.id === id)?.navn ?? "";
}

/** Søk i navn, beskrivelse, standard, kategori og søkeord (uten hensyn til store/små bokstaver). */
export function sokKalkulatorer(sporring: string, liste: Kalkulator[] = KALKULATORER): Kalkulator[] {
  const q = sporring.trim().toLowerCase();
  if (!q) return liste;
  const ord = q.split(/\s+/);
  return liste.filter((k) => {
    const tekst = `${k.navn} ${k.beskrivelse} ${k.standard ?? ""} ${kategoriNavn(k.kategori)} ${k.sokeord ?? ""}`.toLowerCase();
    return ord.every((o) => tekst.includes(o));
  });
}
