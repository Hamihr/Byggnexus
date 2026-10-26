/**
 * Egenlaster fra SINTEF Byggforsk, Byggdetaljer 471.031
 * «Egenlaster for bygningsmaterialer, byggevarer og bygningsdeler» (august 2013).
 *
 * Verdiene gjelder ved vanlig fuktinnhold (RF_luft inntil 80 %), jf. pkt. 12.
 * Intervaller (f.eks. 0,4–0,5) er lagret som min/maks. Der tabellen lister
 * enkeltverdier («0,7, 1,0, 1,4 og 1,8») er hver verdi en egen rad.
 */

/** Hvilken flate tabellverdien gjelder for (pkt. 41). */
export type Lastflate = "skrå" | "horisontal" | "uavklart";

export interface Takkonstruksjon {
  id: string;
  tabell: string;
  gruppe: string;
  beskrivelse: string;
  /** Egenlast, kN/m² */
  g: number;
  flate: Lastflate;
}

export interface Tillegg {
  id: string;
  tabell: string;
  beskrivelse: string;
  /** kN/m² (negativ for reduksjon) */
  g: number;
  /** Takkonstruksjoner tillegget gjelder for */
  gjelder: string[];
  /** Tillegg i samme gruppe utelukker hverandre */
  gruppe?: string;
}

/* ─── Pkt. 4 Tak (tabell 42–46) ───────────────────────────── */

const TRE = "Takstoler eller sperrer c/c 0,6 m, ca. 350 mm mineralull og himling";

export const TAKKONSTRUKSJONER: Takkonstruksjon[] = [
  // Tabell 42 – tretak: «Egenlaster er angitt for den skrå flaten»
  { id: "42-asfalt",  tabell: "42", gruppe: "Tretak", flate: "skrå", g: 0.7, beskrivelse: `${TRE}. Asfalttakbelegg eller shingel, undertak av plater eller bord av tre` },
  { id: "42-lette",   tabell: "42", gruppe: "Tretak", flate: "skrå", g: 0.5, beskrivelse: `${TRE}. Lette plater (takpanner), undertak av folie, fiberplater e.l.` },
  { id: "42-takstein",tabell: "42", gruppe: "Tretak", flate: "skrå", g: 1.1, beskrivelse: `${TRE}. Takstein, undertak av plater eller bord av tre med asfalttakbelegg` },
  { id: "42-torv",    tabell: "42", gruppe: "Tretak", flate: "skrå", g: 4.0, beskrivelse: `${TRE}. Torv ca. 200 mm, undertak av plater eller bord` },
  // Tabell 43 – ståltak (horisontal takflate, pkt. 41)
  { id: "43-eps", tabell: "43", gruppe: "Ståltak", flate: "horisontal", g: 0.4, beskrivelse: "Korrugerte stålplater, asfalttakbelegg, mekanisk festet folie- eller metallplatetekning. Ca. 350 mm polystyren" },
  { id: "43-mu",  tabell: "43", gruppe: "Ståltak", flate: "horisontal", g: 0.7, beskrivelse: "Korrugerte stålplater, asfalttakbelegg, mekanisk festet folie- eller metallplatetekning. Ca. 350 mm mineralull" },
  // Tabell 44 – betongtak
  { id: "44-massiv-eps", tabell: "44", gruppe: "Betongtak", flate: "horisontal", g: 4.0, beskrivelse: "150 mm massiv betong eller ca. 265 mm hulldekkeelementer, asfalttakbelegg eller mekanisk festet folietekning. Ca. 350 mm polystyren" },
  { id: "44-massiv-mu",  tabell: "44", gruppe: "Betongtak", flate: "horisontal", g: 4.4, beskrivelse: "150 mm massiv betong eller ca. 265 mm hulldekkeelementer, asfalttakbelegg eller mekanisk festet folietekning. Ca. 350 mm mineralull" },
  { id: "44-ribbe-eps",  tabell: "44", gruppe: "Betongtak", flate: "horisontal", g: 3.2, beskrivelse: "Ca. 500 mm massivt tak av ribbeplater e.l., asfalttakbelegg eller mekanisk festet folietekning. Ca. 350 mm polystyren" },
  { id: "44-ribbe-mu",   tabell: "44", gruppe: "Betongtak", flate: "horisontal", g: 3.6, beskrivelse: "Ca. 500 mm massivt tak av ribbeplater e.l., asfalttakbelegg eller mekanisk festet folietekning. Ca. 350 mm mineralull" },
  { id: "44-kuler-eps",  tabell: "44", gruppe: "Betongtak", flate: "horisontal", g: 4.1, beskrivelse: "230 mm betongdekker med innstøpte plastkuler, asfalttakbelegg eller mekanisk festet folietekning. Ca. 350 mm polystyren" },
  { id: "44-kuler-mu",   tabell: "44", gruppe: "Betongtak", flate: "horisontal", g: 4.5, beskrivelse: "230 mm betongdekker med innstøpte plastkuler, asfalttakbelegg eller mekanisk festet folietekning. Ca. 350 mm mineralull" },
  // Tabell 45 – lettbetongtak
  { id: "45-pore-eps",  tabell: "45", gruppe: "Lettbetongtak", flate: "horisontal", g: 1.6, beskrivelse: "250 mm porebetongelementer, asfalttakbelegg eller mekanisk festet folietekning. Ca. 350 mm polystyren" },
  { id: "45-pore-mu",   tabell: "45", gruppe: "Lettbetongtak", flate: "horisontal", g: 2.0, beskrivelse: "250 mm porebetongelementer, asfalttakbelegg eller mekanisk festet folietekning. Ca. 350 mm mineralull" },
  { id: "45-klinker-eps", tabell: "45", gruppe: "Lettbetongtak", flate: "horisontal", g: 2.2, beskrivelse: "250 mm lettklinkerbetong, asfalttakbelegg eller mekanisk festet folietekning. Ca. 350 mm polystyren" },
  { id: "45-klinker-mu",  tabell: "45", gruppe: "Lettbetongtak", flate: "horisontal", g: 2.6, beskrivelse: "250 mm lettklinkerbetong, asfalttakbelegg eller mekanisk festet folietekning. Ca. 350 mm mineralull" },
  // Tabell 46 – massivtretak. 471.031 sier ikke entydig om verdiene gjelder skrå eller horisontal flate.
  { id: "46-asfalt",   tabell: "46", gruppe: "Massivtretak", flate: "uavklart", g: 1.2, beskrivelse: "160 mm massivtreelementer, 250 mm trykkfast mineralull, asfalttakbelegg" },
  { id: "46-takstein", tabell: "46", gruppe: "Massivtretak", flate: "uavklart", g: 1.4, beskrivelse: "160 mm massivtreelementer, 250 mm mineralull og trebjelker c/c 0,6 m, opplektet takstein og undertak av rullprodukt" },
];

const TRETAK = TAKKONSTRUKSJONER.filter((k) => k.tabell === "42").map((k) => k.id);

/* Nedhengte himlinger, tabell 37 (brukes som tillegg til tretak, jf. tabell 42) */
const HIMLING: [string, string, number][] = [
  ["37-steinull", "Nedhengt himling: systemer basert på skinner og steinull", 0.04],
  ["37-alu", "Nedhengt himling: systemer basert på aluminium og ev. lett mineralull", 0.03],
  ["37-gips", "Nedhengt himling: systemer basert på gipsplater, treullsement o.l.", 0.15],
];

export const TILLEGG: Tillegg[] = [
  { id: "42-uten-isolasjon", tabell: "42", g: -0.23, gjelder: TRETAK, beskrivelse: "Reduksjon for tak uten varmeisolasjon og himling (ca.)" },
  ...HIMLING.map(([id, beskrivelse, g]) => ({ id, tabell: "37", g, gjelder: TRETAK, beskrivelse, gruppe: "himling" })),
  { id: "44-250", tabell: "44", g: 2.5, gjelder: ["44-massiv-eps", "44-massiv-mu"], beskrivelse: "Tillegg for 250 mm massiv betong" },
  { id: "46-200", tabell: "46", g: 0.2, gjelder: ["46-asfalt", "46-takstein"], beskrivelse: "Tillegg for 200 mm massivtreelement", gruppe: "massivtre" },
  { id: "46-240", tabell: "46", g: 0.4, gjelder: ["46-asfalt", "46-takstein"], beskrivelse: "Tillegg for 240 mm massivtreelement", gruppe: "massivtre" },
];

/* ─── Pkt. 3 Byggevarer og komponenter for tak (tabell 32–37), kN/m² ─── */

export interface Tabellverdi {
  id: string;
  tabell: string;
  navn: string;
  min: number;
  maks: number;
}

const tv = (tabell: string, navn: string, min: number, maks = min): Tabellverdi => ({ id: `${tabell}-${navn}`, tabell, navn, min, maks });

export const BYGGEVARER: Tabellverdi[] = [
  tv("32", "Asfalttakbelegg, ett lag (3,7–4,4 mm)", 0.05),
  tv("32", "Asfalttakbelegg, to lag", 0.09),
  tv("32", "Asfalttakbelegg, tre lag", 0.12),
  tv("32", "Asfaltshingel (3,0–4,0 mm)", 0.05),
  tv("32", "Asfaltshingel med asfaltunderlagsbelegg", 0.11),
  tv("32", "Takfolie av plast/gummi, ett lag (1,2–2,4 mm)", 0.02, 0.03),
  tv("33", "Betongtakstein", 0.4, 0.5),
  tv("33", "Skifer", 0.5),
  tv("33", "Bruddskifer", 1.5, 2.0),
  tv("34", "Undertak: trefiberplater, porøse, 18 mm", 0.05),
  tv("34", "Undertak: trefiberplater, harde, 3 mm", 0.02, 0.03),
  tv("34", "Undertak: kartongplater, 2 mm", 0.02),
  tv("34", "Undertak: filt/laminert plast/rullprodukter", 0.003),
  tv("35", "Korrugerte stålplater og takpanner til taktekning (0,4–1,0 mm)", 0.04, 0.13),
  tv("35", "Rustfrie plane stålplater til taktekning (0,5 mm)", 0.04),
  tv("35", "Plane kobberplater til taktekning (0,7 mm)", 0.06),
  tv("35", "Korrugerte aluminiumsplater til kledning og tekning (0,4–0,9 mm)", 0.02, 0.03),
  tv("35", "Korrugerte stålplater som bærende profiler (0,6–1,5 mm)", 0.08, 0.2),
  tv("36", "Glass: rute med enkeltglass, 4 mm", 0.1),
  tv("36", "Glass: sikkerhetsglass, laminert, 2 lag, 4–6 mm", 0.3),
  tv("36", "Glass: lyd-/støyglass, 3 lag, 4–8 mm", 0.4),
  tv("36", "Glass: energiglass, 3 lag, 4 mm", 0.3),
  tv("37", "Nedhengt himling: skinner og steinull", 0.04),
  tv("37", "Nedhengt himling: aluminium og ev. lett mineralull", 0.03),
  tv("37", "Nedhengt himling: gipsplater, treullsement o.l.", 0.15),
];

/* ─── Pkt. 2 Tyngdetetthet (tabell 21–29), kN/m³ ──────────── */

export const MATERIALER: Tabellverdi[] = [
  tv("21", "Uarmert betong", 24),
  tv("21", "Armert betong", 25),
  tv("22", "Lettklinkerbetong, standard type (600 kg/m³)", 6.0),
  tv("22", "Lettklinkerbetong, standard type (770 kg/m³)", 7.7),
  tv("22", "Lettklinkerbetong, finblokker (770 kg/m³)", 7.7),
  tv("22", "Lettklinkerbetong, lydblokker (1 300 kg/m³)", 13.0),
  tv("22", "Lettklinkerbetong, byggplank (900 kg/m³)", 9.0),
  tv("22", "Løs lettklinker, 0–32 mm", 3.2),
  tv("22", "Løs lettklinker, 2–4 mm", 3.4),
  tv("22", "Løs lettklinker, 4–10 mm", 2.8),
  tv("22", "Løs lettklinker, 10–20 mm (med isolasjon 300 kg/m³)", 3.0),
  tv("22", "Porebetong, standard blokktyper (400 kg/m³)", 4.0),
  tv("22", "Porebetong, standard blokktyper (500 kg/m³)", 5.0),
  tv("22", "Porebetong, standard blokktyper (600 kg/m³)", 6.0),
  tv("22", "Porebetongelementer, vegg (400–600 kg/m³)", 4.0, 6.0),
  tv("22", "Porebetongelementer, tak (575 kg/m³)", 5.8),
  tv("23", "Massiv teglstein", 21.5),
  tv("23", "Hullteglstein", 17.0),
  tv("23", "Lett-tegl (≤ 1000 kg/m³)", 10.0),
  tv("23", "Betongmurstein", 21.5),
  tv("23", "Betonghullblokk", 14.0),
  tv("23", "Betonghullblokk med innlagt isolasjon", 9.0, 11.0),
  tv("24", "Skifer", 28),
  tv("24", "Granitt", 27, 30),
  tv("24", "Marmor", 27),
  tv("24", "Kalkstein", 20, 29),
  tv("25", "Stål", 77, 78.5),
  tv("25", "Kobber", 87, 89),
  tv("25", "Bly", 112, 114),
  tv("25", "Sink", 71, 72),
  tv("25", "Messing", 83, 85),
  tv("26", "Steinull, standard, lett bygningskvalitet", 0.3),
  tv("26", "Steinull, trinnlydplate", 1.6),
  tv("26", "Steinull, tunge plater (0,7)", 0.7),
  tv("26", "Steinull, tunge plater (1,0)", 1.0),
  tv("26", "Steinull, tunge plater (1,4)", 1.4),
  tv("26", "Steinull, tunge plater (1,8)", 1.8),
  tv("26", "Steinull, løsull, innblåst", 0.4, 1.0),
  tv("26", "Glassull, standard, lett bygningskvalitet", 0.2),
  tv("26", "Glassull, trinnlydplate", 1.2),
  tv("26", "Glassull, løsull, innblåst", 0.2, 0.6),
  tv("26", "EPS, standard, lett bygningskvalitet (0,2)", 0.2),
  tv("26", "EPS, standard, lett bygningskvalitet (0,3)", 0.3),
  tv("26", "EPS, standard, lett bygningskvalitet (0,5)", 0.5),
  tv("26", "XPS, standard, lett bygningskvalitet", 0.3),
  tv("26", "Polyuretanskum (PUR), standard, lett bygningskvalitet", 0.3, 0.5),
  tv("26", "Treullsement", 1.5, 5.0),
  tv("26", "Skumglass, løst, fylt", 2.5),
  tv("26", "Sagflis, løst, fylt", 2.5),
  tv("26", "Cellulosefiber, løst, innblåst", 0.3, 0.6),
  tv("27", "Vanlig bygningsglass", 25.0),
  tv("28", "Gran/furu, fasthetsklasse til og med C30", 5.0),
  tv("28", "Limtre", 4.7),
  tv("28", "Bjørk, eik", 6.5),
  tv("28", "Sibirsk lerk", 6.4),
  tv("28", "Sponplater", 7.0, 8.0),
  tv("28", "Trefiberplater, harde", 10.0),
  tv("28", "Trefiberplater, halvharde", 8.0),
  tv("28", "Trefiberplater, porøse", 4.0),
  tv("28", "Kryssfiner av bjørk", 7.0),
  tv("28", "Møbelplate", 4.5),
  tv("29", "Gips, i platematerialer", 9.0),
  tv("29", "Kalksementmørtel", 18, 20),
  tv("29", "Sementmørtel", 19, 23),
  tv("29", "Gipsmørtel", 12, 18),
  tv("29", "Sand, tørr", 15, 16),
  tv("29", "Jord, våt tilstand", 20),
  tv("29", "Støpeasfalt og asfaltbetong", 24, 25),
  tv("29", "Glassfiberarmert polyester", 21),
  tv("29", "Akrylplast", 12),
  tv("29", "Torv, våt", 10, 14),
];

export const KILDE_471031 = "SINTEF Byggforsk, Byggdetaljer 471.031 Egenlaster for bygningsmaterialer, byggevarer og bygningsdeler (2013)";
