/**
 * TG-bibliotek – ren logikk og datatabeller flyttet ordrett ut av TGBibliotek.tsx.
 * Ingen React, ingen `@/`-imports: kjøres direkte av `node --test`.
 */

export type TGNivå = 0 | 1 | 2 | 3;

export interface TGKriterium {
  tg: TGNivå;
  beskrivelse: string;
}

export interface Bygningsdel {
  id: string;
  navn: string;
  ikon: string;
  kategoribeskrivelse: string;
  kriterier: TGKriterium[];
  vurderingsspørsmål: string[];
}

/* ─── TG-etiketter (fra TG_STIL; fargene ligger i komponenten) ─── */
export const TG_LABEL: Record<TGNivå, string> = {
  0: "TG0 — Ingen avvik",
  1: "TG1 — Mindre avvik",
  2: "TG2 — Vesentlige avvik",
  3: "TG3 — Store/alvorlige avvik",
};

/* ─── Bygningsdel-katalog ─── */
export const BYGNINGSDELER: Bygningsdel[] = [
  {
    id: "vinduer",
    navn: "Vinduer",
    ikon: "window",
    kategoribeskrivelse: "Vurdering av vinduer og ytterdører iht. NS 3424 og SINTEF Byggforsk.",
    kriterier: [
      { tg: 0, beskrivelse: "Ingen skader, fullgod funksjon, tett og uten råte. Beslag og hengsler fungerer optimalt." },
      { tg: 1, beskrivelse: "Mindre slitasje på overflate. Tetningslist begynner å eldes. Funksjon ivaretatt." },
      { tg: 2, beskrivelse: "Morkne tetningslister, fukt ved karm, rustne beslag. Redusert termisk og lydmessig funksjon." },
      { tg: 3, beskrivelse: "Råte i karm/ramme, synlig lekkasje, glassforseilingen brutt. Umiddelbar utskifting nødvendig." },
    ],
    vurderingsspørsmål: [
      "Er det synlig råte, sprekker eller deformasjoner i karm eller ramme?",
      "Er det tegn på fuktlekkasje rundt vinduet (innvendig eller utvendig)?",
      "Er tetningslister slitte, morkne eller manglende?",
      "Er beslag, hengsler eller låsemekanismer defekte?",
      "Er glassforseilingen brutt (dugg mellom glasslagene)?",
    ],
  },
  {
    id: "yttervegg",
    navn: "Yttervegger",
    ikon: "foundation",
    kategoribeskrivelse: "Tilstand på fasade, kledning og isolasjon iht. NS 3424.",
    kriterier: [
      { tg: 0, beskrivelse: "Ingen avvik. Kledning hel og tett, maling i god stand, ingen tegn på fukt eller råte." },
      { tg: 1, beskrivelse: "Overflatebehandling nærmer seg vedlikeholdsintervall. Enkeltstående krympe- eller tørkesprekker." },
      { tg: 2, beskrivelse: "Større malingssprekker, fuktskader i kledning, råteflekker i begrenset omfang. Behov for utskifting." },
      { tg: 3, beskrivelse: "Råte i bærende kledning eller stender, kraftige fuktskader eller frost. Konstruktiv svikt." },
    ],
    vurderingsspørsmål: [
      "Er det synlig råte eller misfarging i kledningen?",
      "Er det åpne fuger, sprekker eller hull i fasaden?",
      "Er det tegn på fuktinntrenging (flekker, avskalling, sopp)?",
      "Mangler det beslag eller er beslag deformert?",
      "Er det tegn på fryseskader eller konstruktiv svikt?",
    ],
  },
  {
    id: "tak",
    navn: "Tak / Takkonstruksjon",
    ikon: "roofing",
    kategoribeskrivelse: "Tilstandsvurdering av taktekking og takkonstruksjon iht. NS 3424.",
    kriterier: [
      { tg: 0, beskrivelse: "Taktekking hel, ingen lekkasjer, rennstein og nedløp fungerer optimalt. Innenfor forventet levetid." },
      { tg: 1, beskrivelse: "Eldre taktekking, men uten synlige skader. Nærmer seg teknisk levetid. Anbefalt inspeksjon." },
      { tg: 2, beskrivelse: "Punktvise lekkasjer, skadet tekking, sprekker eller defekter i gesims/rennstein." },
      { tg: 3, beskrivelse: "Store lekkasjer med vannskade, råte i takkonstruksjon. Strakstiltak nødvendig." },
    ],
    vurderingsspørsmål: [
      "Er det tegn på lekkasjer (flekker i himling, fuktige vegger)?",
      "Er taktekkingen skadet, sprukket eller løs?",
      "Er rennstein, nedløp eller gesims defekte?",
      "Er det synlig råte eller svikt i takkonstruksjonen?",
      "Er det mos, alger eller mold på takflaten?",
    ],
  },
  {
    id: "grunnmur",
    navn: "Grunnmur / Fundament",
    ikon: "layers",
    kategoribeskrivelse: "Tilstandsvurdering av grunnmur, fundament og kjeller iht. NS 3424.",
    kriterier: [
      { tg: 0, beskrivelse: "Ingen synlige avvik. Grunnmur tørr og uten sprekker. Dreneringsanlegg fungerer." },
      { tg: 1, beskrivelse: "Svake hårsprekker, noe fukt ved kuldebroer. Ingen konstruktiv risiko." },
      { tg: 2, beskrivelse: "Gjennomgående sprekker, fuktinntrenging i kjeller, korrosjon på armering." },
      { tg: 3, beskrivelse: "Konstruktiv svikt, store sprekker, setningsskader eller undergraving. Umiddelbar stabilisering." },
    ],
    vurderingsspørsmål: [
      "Er det synlige sprekker i grunnmuren (bredde > 2 mm)?",
      "Er det fukt, soppvekst eller saltutslag i kjeller?",
      "Er det tegn på setninger (skjeve dører, gulvsprekker)?",
      "Er dreneringen rundt bygget intakt og funksjonell?",
      "Er det korrosjon på eksponert armering?",
    ],
  },
];

/* ─── Referansetabell: forklaring per TG ─── */
export const TG_REF_TEKST: Record<TGNivå, string> = {
  0: "Ingen avvik. Bygningsdelen er i god stand uten behov for tiltak.",
  1: "Mindre avvik. Tiltak bør planlegges innen normal vedlikeholdshorisont.",
  2: "Vesentlige avvik. Tiltak bør gjennomføres innen kort tid for å forhindre forverring.",
  3: "Store eller alvorlige avvik. Strakstiltak nødvendig. Kan innebære konstruktiv svikt.",
};

/** Søk i bygningsdel-navn (uten hensyn til store/små bokstaver) */
export function filtrerDeler(søk: string, deler: Bygningsdel[] = BYGNINGSDELER): Bygningsdel[] {
  return deler.filter((d) =>
    d.navn.toLowerCase().includes(søk.toLowerCase())
  );
}

/* ─── Stepper: antall «Ja — Avvik» → TG ─── */
export function antallJa(svar: (boolean | null)[]): number {
  return svar.filter((s) => s === true).length;
}

export function tgFraAvvik(antalJa: number): TGNivå {
  return antalJa === 0 ? 0 : antalJa === 1 ? 1 : antalJa <= 3 ? 2 : 3;
}

/** Forslag til rapport-tekst (samme tekst som før, uten <em>-omslaget) */
export function rapportTekst(del: Bygningsdel, tgResultat: TGNivå, antalJa: number): string {
  const gjeldendeKriterium = del.kriterier.find((k) => k.tg === tgResultat);
  return `${del.navn} vurderes til ${TG_LABEL[tgResultat].split("—")[0].trim()} grunnet ${
    antalJa === 0 ? "ingen observerte avvik" :
    `${antalJa} identifiserte avvik ved inspeksjon`
  }. ${gjeldendeKriterium?.beskrivelse ?? ""} Utarbeidet iht. metodikk i NS 3424.`;
}

/* ─── Uldal 20550 ─── */
// Uldal TG 20550 default-verdier
export const Ug = 0.5;   // W/m²K
export const Uf = 1.1;   // W/m²K
export const ψg = 0.04;  // W/mK

export const TEK17_KRAV = 0.8;
/** Øvre ende av energiskalaen (W/m²K) */
export const SKALA_MAKS = 1.6;

export const STANDARD_MÅL = { bredde: 1.2, høyde: 1.4, karmBredde: 0.1 };

export function beregnUw(bredde: number, høyde: number, karmBredde: number) {
  const Ag = (() => {
    const lys_b = bredde - 2 * karmBredde;
    const lys_h = høyde - 2 * karmBredde;
    return Math.max(0, lys_b * lys_h);
  })();
  const Af = bredde * høyde - Ag;
  const lg = (() => {
    const lys_b = bredde - 2 * karmBredde;
    const lys_h = høyde - 2 * karmBredde;
    return 2 * (lys_b + lys_h);
  })();
  const Aw = bredde * høyde;
  const Uw = (Ug * Ag + Uf * Af + ψg * lg) / Aw;
  const oppfyllerTEK17 = Uw <= TEK17_KRAV;
  const prosentAvKrav = (Uw / TEK17_KRAV) * 100;
  return { Ag, Af, lg, Aw, Uw, oppfyllerTEK17, prosentAvKrav };
}

/** Validering av vindusmål. Uten den ga umulige mål negativ Uw (lg < 0) eller NaN (tomme felt → Aw = 0). */
export function uldalMålFeil(bredde: number, høyde: number, karmBredde: number): string | null {
  if (!Number.isFinite(bredde) || !Number.isFinite(høyde) || bredde <= 0 || høyde <= 0) {
    return "Bredde og høyde må være større enn 0.";
  }
  if (!Number.isFinite(karmBredde) || karmBredde < 0) return "Karmbredden kan ikke være negativ.";
  if (2 * karmBredde >= Math.min(bredde, høyde)) {
    return "Karmbredden er for stor: det blir ikke noe glass igjen. Karmen må være mindre enn halve bredden og høyden.";
  }
  return null;
}

/** Bredde på energiskala-stolpen (%) */
export function skalaProsent(Uw: number): number {
  return Math.min(100, (Uw / SKALA_MAKS) * 100);
}
/** Posisjon for TEK17-markøren på skalaen (%) */
export const TEK17_MARKØR_PROSENT = (TEK17_KRAV / SKALA_MAKS) * 100;

export const SJEKKPUNKTER = [
  { id: "beslag", label: "Beslag og funksjon" },
  { id: "tetthet", label: "Tetthet — lister og fuger" },
  { id: "overflate", label: "Overflate og råteskader" },
];

export const STANDARD_TG_SVAR: Record<string, TGNivå> = { beslag: 0, tetthet: 0, overflate: 0 };

export function samletTG(tgSvar: Record<string, TGNivå>): TGNivå {
  return Math.max(...Object.values(tgSvar)) as TGNivå;
}

export const SAMLET_TEKST: Record<TGNivå, string> = {
  0: "Vinduet er i god stand. Ingen tiltak nødvendig.",
  1: "Vinduet er funksjonelt, men bør planlegges utskiftet innen vedlikeholdshorisont.",
  2: "Vinduet har vesentlige avvik. Tiltak bør gjennomføres innen kort tid.",
  3: "Vinduet har store avvik. Strakstiltak nødvendig — utskifting anbefales umiddelbart.",
};
