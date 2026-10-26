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
  { href: "/sha-plan",      navn: "SHA-plangenerator",               ikon: "gavel",         kategori: "hms",      standard: "Byggherreforskriften",  beskrivelse: "SHA-plan med prosjektinformasjon, risikoforhold, tiltak, fremdrift og PDF.", sokeord: "sikkerhet helse arbeidsmiljø byggherre" },
  { href: "/bowtie",        navn: "Bow tie-analyse",        ikon: "hub",           kategori: "hms",                                         beskrivelse: "Årsaker, barrierer og konsekvenser rundt én topphendelse.", sokeord: "sløyfe barriere topphendelse" },
  { href: "/skaderisiko",   navn: "Risikovurdering",        ikon: "warning",       kategori: "hms",      standard: "NS 5815",               beskrivelse: "5 × 5-risikomatrise med vurdering før og etter tiltak.", sokeord: "skaderisiko risikomatrise 5x5" },
  // Prosjektstyring
  { href: "/wbs",           navn: "WBS-kalkulator", ikon: "device_hub",  kategori: "prosjekt",                                    beskrivelse: "Hierarkisk prosjektstruktur med WBS-koder, timer og budsjett.", sokeord: "work breakdown structure budsjett prosjektplan arbeidsnedbrytning" },
  { href: "/pert-standard", navn: "Trippelanslag",          ikon: "bar_chart",     kategori: "prosjekt", standard: "PERT",                  beskrivelse: "Forventet verdi tₑ = (L + 4T + H) / 6 for hver aktivitet.", sokeord: "pert estimat varighet" },
  { href: "/pert-avansert", navn: "Trippelanslag avansert", ikon: "query_stats", kategori: "prosjekt", standard: "PERT",                  beskrivelse: "Standardavvik, P-verdier og usikkerhetsanalyse for hele prosjektet.", sokeord: "pert monte carlo standardavvik" },
  // Konstruksjon og laster
  { href: "/laster",        navn: "Laster og lastkombinasjoner", ikon: "ac_unit",  kategori: "konstruksjon", underUtvikling: true, standard: "NS-EN 1990", beskrivelse: "Snølast, egenlast og vindlast på tak, lastkombinasjoner (B1/B2) og statikk for bjelke: opplagerreaksjoner, skjærkraft og moment. Trinnvis eller som hurtigberegning.", sokeord: "snø snølast snolast tak last laster egenlast vindlast vind takvinkel saltak pulttak kommune lastkombinasjon lastkombinasjoner lastfaktor dimensjonerende bruddgrense bruksgrense uls sls b1 b2 pålitelighetsklasse kfi eurokode statikk bjelke sperre moment bøyemoment skjærkraft opplagerreaksjon reaksjon spennvidde punktlast utkraget" },
  // Bygningsfysikk og energi
  { href: "/u-verdi",       navn: "U-verdi",                ikon: "layers",        kategori: "energi",   standard: "NS-EN ISO 6946",        beskrivelse: "Varmegjennomgang lag for lag, U = 1 / R_tot, sammenlignet med TEK17-grenseverdier.", sokeord: "varmegjennomgangskoeffisient isolasjon tek17 isolasjon varmeisolasjon vegg yttervegg tak gulv lambda varmemotstand" },
  { href: "/varmetap",      navn: "Varmetap og energibehov", ikon: "thermostat",   kategori: "energi",   standard: "NS 3031",               beskrivelse: "Transmisjon, kuldebroer, infiltrasjon og ventilasjon, effekt- og energibehov.", sokeord: "energi graddagstall tek17 oppvarming varmebehov transmisjon kuldebro" },
  { href: "/lcc",           navn: "LCC-kalkulator", ikon: "savings",      kategori: "energi",   standard: "NS-EN 15459",           beskrivelse: "Nåverdi, annuitet og lønnsomhet for energitiltak.", sokeord: "nåverdi lønnsomhet investering kostnad levetidskostnad okonomi investering" },
  // Tilstand
  { href: "/tg",            navn: "TG-bibliotek",           ikon: "assignment",    kategori: "tilstand", standard: "NS 3424",               beskrivelse: "Tilstandsgrader TG0–TG3 for bygningsdeler, med U-verdivurdering.", sokeord: "tilstandsgrad tilstandsvurdering tilstandsrapport takst tilstandsvurdering" },
  // Vann og oppmåling
  { href: "/overvann",      navn: "Overvann",               ikon: "water_drop",    kategori: "vann",     standard: "Rasjonell metode",      beskrivelse: "Q = C · I · A · kf med sammensatt avrenningskoeffisient og rørdimensjonering etter Manning.", sokeord: "regnvann avrenning rør manning lod nedbor drenering takvann regnskyll" },
  { href: "/koordinat",     navn: "Koordinatkalkulator",     ikon: "my_location",   kategori: "vann",                                        beskrivelse: "Polarmåling, polar/rettvinklet omregning og arealberegning.", sokeord: "landmåling gon polar areal oppmaling stikning" },
];

export function finnKalkulator(href: string): Kalkulator | undefined {
  return KALKULATORER.find((k) => k.href === href);
}

export function kategoriNavn(id: KategoriId): string {
  return KATEGORIER.find((k) => k.id === id)?.navn ?? "";
}

/** Gjør tekst sammenlignbar: små bokstaver, æ/ø/å og aksenter forenklet, skilletegn som mellomrom. */
export function normaliser(tekst: string): string {
  return tekst
    .toLocaleLowerCase("nb")
    .replace(/æ/g, "ae").replace(/ø/g, "o").replace(/å/g, "a")
    .normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

/** Ett søkeord treffer når et ord starter med det, eller (fra 4 tegn) når det står i teksten uten mellomrom («uverdi»). */
function treffer(sokeord: string, ord: string[], kompakt: string): boolean {
  return ord.some((o) => o.startsWith(sokeord)) || (sokeord.length >= 4 && kompakt.includes(sokeord));
}

/**
 * Søk i navn, beskrivelse, standard, kategori og søkeord.
 * Uavhengig av store/små bokstaver, æ/ø/å og bindestrek. Alle søkeordene må treffe.
 * Treff i navnet sorteres først.
 */
export function sokKalkulatorer(sporring: string, liste: Kalkulator[] = KALKULATORER): Kalkulator[] {
  const sok = normaliser(sporring).split(" ").filter(Boolean);
  if (sok.length === 0) return liste;
  const resultat: { k: Kalkulator; poeng: number; i: number }[] = [];
  liste.forEach((k, i) => {
    const navn = normaliser(k.navn);
    const tekst = normaliser(`${k.navn} ${k.beskrivelse} ${k.standard ?? ""} ${kategoriNavn(k.kategori)} ${k.sokeord ?? ""}`);
    const ord = tekst.split(" ");
    const kompakt = ord.join("");
    if (!sok.every((s) => treffer(s, ord, kompakt))) return;
    const navnOrd = navn.split(" ");
    const poeng = sok.filter((s) => treffer(s, navnOrd, navnOrd.join(""))).length;
    resultat.push({ k, poeng, i });
  });
  return resultat.sort((a, b) => b.poeng - a.poeng || a.i - b.i).map((r) => r.k);
}
