export type Vanskelighetsgrad = "Lett" | "Middels" | "Vanskelig";

export interface Oppgave {
  id: string;
  spørsmål: string;
  fasit: string;
  vanskelighetsgrad: Vanskelighetsgrad;
}

export interface OppgaveFag {
  id: string;
  fag: string;
  kilde: string; // artikkelnavn
  oppgaver: Oppgave[];
}

export interface OppgaveKategori {
  id: string;
  tittel: string;
  icon: string;
  farge: string; // CSS-variabel
  fag: OppgaveFag[];
}

export const OPPGAVEBANK: OppgaveKategori[] = [
  // ── ENØK & Bygningsfysikk ─────────────────────────────────────────────────
  {
    id: "enok",
    tittel: "ENØK & Bygningsfysikk",
    icon: "thermostat",
    farge: "var(--color-primary)",
    fag: [
      {
        id: "uverdi",
        fag: "U-verdi og varmegjennomgang",
        kilde: "Varmetap og U-verdi",
        oppgaver: [
          {
            id: "uv1",
            spørsmål: "Hva er U-verdi, og hva er enheten?",
            fasit: "U-verdi = varmegjennomgangskoeffisient; enhet W/(m²·K). Beskriver varmestrøm per m² per grad temperaturforskjell.",
            vanskelighetsgrad: "Lett",
          },
          {
            id: "uv2",
            spørsmål: "En bygningsdel har $R_{tot} = 4{,}5\\ m^2 K/W$. Hva er U-verdien?",
            fasit: "U = 1 / R_tot = 1 / 4,5 = **0,22 W/(m²·K)**.",
            vanskelighetsgrad: "Middels",
          },
          {
            id: "uv3",
            spørsmål: "Hva er forskjellen på $U_g$ og $U_w$, og hvilken brukes i energiberegninger?",
            fasit: "U_g er glassets U-verdi; U_w inkluderer ramme/karm og er alltid brukt i energiberegninger fordi rammen er en dårligere isolator enn glasset (U_w > U_g).",
            vanskelighetsgrad: "Middels",
          },
          {
            id: "uv4",
            spørsmål: "Et vindu oppgir $U_g = 0{,}5\\ W/(m^2 K)$ i brosjyren. Kan du bruke dette i en energiberegning?",
            fasit: "Nei. U_g gjelder bare glasset; rammen er dårligere. Du må bruke U_w for vindusenheten som helhet.",
            vanskelighetsgrad: "Lett",
          },
          {
            id: "uv5",
            spørsmål: "Hvilke to dokumentasjonstyper er gyldige for å dokumentere $U_w$?",
            fasit: "1) Leverandørens U_w-deklarasjon (EN 14351-1), eller 2) Beregnet U_w etter NS-EN ISO 10077.",
            vanskelighetsgrad: "Lett",
          },
        ],
      },
      {
        id: "energibehov",
        fag: "Energibehov og generell formel",
        kilde: "Energibehov – Generell Formel",
        oppgaver: [
          {
            id: "eb1",
            spørsmål: "Skriv opp den generelle energitapsformelen og forklar alle faktorer med enheter.",
            fasit: "E = U_w · A · GD · 24 / 1000 [kWh]. U_w [W/(m²K)], A [m²], GD = graddagstall [K·d], ×24 omregner dager→timer, /1000 omregner Wh→kWh.",
            vanskelighetsgrad: "Lett",
          },
          {
            id: "eb2",
            spørsmål: "Hvorfor er faktoren 24 nødvendig i formelen?",
            fasit: "Graddagstallet GD er i K·d (kelvin-dager), men energibehovet beregnes i kelvin-timer. Siden 1 dag = 24 timer, multipliseres med 24.",
            vanskelighetsgrad: "Middels",
          },
          {
            id: "eb3",
            spørsmål: "Et tak har $U = 0{,}15\\ W/(m^2 K)$ og areal $80\\ m^2$. Beregn årlig energitap i Oslo (GD = 3666).",
            fasit: "E = 0,15 × 80 × 3666 × 24 / 1000 = **1055,8 kWh/år**.",
            vanskelighetsgrad: "Middels",
          },
          {
            id: "eb4",
            spørsmål: "Hva er forskjellen på $H = U_w \\cdot A$ og $H = H_{tot}$?",
            fasit: "H = U_w · A brukes for én enkelt bygningsdel; H_tot er summen av alle bygningsdelenes H-verdier (total varmetransmisjonskoeffisient).",
            vanskelighetsgrad: "Middels",
          },
        ],
      },
      {
        id: "graddagstall",
        fag: "Graddagstall og energiberegning",
        kilde: "Energiberegning og Graddagstall",
        oppgaver: [
          {
            id: "gd1",
            spørsmål: "Hva måler graddagstall (GD), og hva er enheten?",
            fasit: "GD måler samlet temperaturunderskudd over fyringsesongen; enhet K·d (kelvin-dager) eller °C·d.",
            vanskelighetsgrad: "Lett",
          },
          {
            id: "gd2",
            spørsmål: "Et vindu med $U_w = 0{,}8\\ W/(m^2 K)$ monteres i Oslo (GD = 3666). Beregn energitapet per m² per år.",
            fasit: "E = 0,8 × 3666 × 24 / 1000 = **70,4 kWh/(m²·år)**.",
            vanskelighetsgrad: "Middels",
          },
          {
            id: "gd3",
            spørsmål: "Et gammelt vindu ($U_w = 2{,}0$) byttes med nytt ($U_w = 0{,}9$). Hva er årlig energibesparelse per m² i Oslo?",
            fasit: "ΔE = (2,0 − 0,9) × 3666 × 24 / 1000 = **96,8 kWh/(m²·år)**.",
            vanskelighetsgrad: "Middels",
          },
        ],
      },
      {
        id: "kuldebroer",
        fag: "Kuldebroer",
        kilde: "Kuldebroer",
        oppgaver: [
          {
            id: "kb1",
            spørsmål: "Hva er forskjellen på en $\\psi$-verdi og en $\\chi$-verdi, og hva er enhetene?",
            fasit: "ψ-verdi [W/(m·K)] = linjeformet kuldebroeffekt per meter lengde. χ-verdi [W/K] = punktformet kuldebroeffekt (f.eks. bolter).",
            vanskelighetsgrad: "Lett",
          },
          {
            id: "kb2",
            spørsmål: "En balkongplate har $\\psi = 0{,}45\\ W/(m\\cdot K)$ og er 8 m lang. Temperaturforskjell er 30 K. Beregn ekstra varmetap.",
            fasit: "Q = ψ · L · ΔT = 0,45 × 8 × 30 = **108 W** ekstra varmetap.",
            vanskelighetsgrad: "Middels",
          },
          {
            id: "kb3",
            spørsmål: "Hvorfor kan et utvendig hjørne ha negativ $\\psi$-verdi?",
            fasit: "Et utvendig hjørne har mer areal på utsiden enn inne. Den geometriske formen motvirker kuldebroeffekten, slik at ψ kan bli negativ.",
            vanskelighetsgrad: "Vanskelig",
          },
          {
            id: "kb4",
            spørsmål: "Hva er $f_{Rsi}$-kravet, og hva er konsekvensen hvis det ikke er oppfylt?",
            fasit: "f_Rsi ≥ 0,80 (TEK17). Underskridelse medfører risiko for kondens og muggvekst på overflaten.",
            vanskelighetsgrad: "Middels",
          },
        ],
      },
      {
        id: "lcc",
        fag: "LCC og kalkulasjonsrente",
        kilde: "LCC og Kalkulasjonsrente",
        oppgaver: [
          {
            id: "lcc1",
            spørsmål: "Hva er LCC, og hvilke fire kostnadskomponenter inngår typisk?",
            fasit: "LCC = Life Cycle Cost (livsløpskostnad). Komponenter: 1) Investeringskostnad, 2) Driftskostnad, 3) Vedlikeholdskostnad, 4) Sluttverdi/rivingskostnad.",
            vanskelighetsgrad: "Lett",
          },
          {
            id: "lcc2",
            spørsmål: "Et tiltak koster 80 000 kr og gir 5 000 kr/år over 30 år. Er det lønnsomt med $r = 4\\%$? (annuitetsfaktor ≈ 17,3)",
            fasit: "Nåverdi av besparelser = 5 000 × 17,3 = 86 500 kr > 80 000 kr → **Ja, lønnsomt**.",
            vanskelighetsgrad: "Middels",
          },
          {
            id: "lcc3",
            spørsmål: "Hva er relativ energiprisvekst, og hvordan påvirker den kalkulasjonsrenten?",
            fasit: "Relativ energiprisvekst (g) øker nåverdien av fremtidige besparelser. Effektiv rente: r_eff = (1+r)/(1+g) − 1, som senker kalkulasjonsrenten og gjør tiltak mer lønnsomme.",
            vanskelighetsgrad: "Vanskelig",
          },
        ],
      },
      {
        id: "tek17",
        fag: "NS 3031 og TEK17",
        kilde: "NS3031 og TEK17",
        oppgaver: [
          {
            id: "tek1",
            spørsmål: "Hva er forskjellen på energiramme-metoden og tiltaksmodellen i TEK17?",
            fasit: "Energiramme: total levert energi ≤ rammekrav (fleksibelt). Tiltaksmodellen: hvert enkelt bygningstiltak (U-verdier, lufttetthet m.m.) må møte minimumsgrenser.",
            vanskelighetsgrad: "Middels",
          },
          {
            id: "tek2",
            spørsmål: "Hva er maks tillatt U-verdi for yttervegger og vinduer etter TEK17?",
            fasit: "Yttervegg: U ≤ 0,22 W/(m²K). Vinduer/dører: U_w ≤ 0,80 W/(m²K).",
            vanskelighetsgrad: "Lett",
          },
          {
            id: "tek3",
            spørsmål: "Skriv opp formelen for netto oppvarmingsbehov $Q_{H,nd}$ og forklar hvert ledd.",
            fasit: "Q_H,nd = Q_trans + Q_inf + Q_ve − Q_sol − Q_int. Ledd: transmisjonstap, infiltrasjonstap, ventilasjonstap, minus solvarmegevinst og internvarme.",
            vanskelighetsgrad: "Vanskelig",
          },
        ],
      },
      {
        id: "klimaskall",
        fag: "Klimaskall og varmetap",
        kilde: "Varmetap og Klimaskall",
        oppgaver: [
          {
            id: "ks1",
            spørsmål: "List opp de fem komponentene i et byggs klimaskall.",
            fasit: "1) Yttervegg, 2) Tak/loft, 3) Gulv/grunn, 4) Vinduer og dører, 5) Fundamenter.",
            vanskelighetsgrad: "Lett",
          },
          {
            id: "ks2",
            spørsmål: "Et bygg har $H_{tot} = 280\\ W/K$ og $BRA = 400\\ m^2$. Beregn spesifikt varmetapstall $H''$.",
            fasit: "H'' = H_tot / BRA = 280 / 400 = **0,70 W/(m²·K)**.",
            vanskelighetsgrad: "Middels",
          },
          {
            id: "ks3",
            spørsmål: "Hva sier $H''$ om et bygg, og hvorfor er det nyttig?",
            fasit: "H'' er et normert varmetapstall — jo lavere, desto mer energieffektivt bygg. Nyttig for sammenligning uavhengig av bygningsstørrelse.",
            vanskelighetsgrad: "Lett",
          },
        ],
      },
    ],
  },

  // ── Lokal Overvannshåndtering ─────────────────────────────────────────────
  {
    id: "loh",
    tittel: "Lokal Overvannshåndtering",
    icon: "water_drop",
    farge: "#1565c0",
    fag: [
      {
        id: "rasjonell",
        fag: "Den rasjonelle formelen",
        kilde: "Den Rasjonelle Formel",
        oppgaver: [
          {
            id: "rf1",
            spørsmål: "Skriv opp den rasjonelle formelen og forklar alle variablene med enheter.",
            fasit: "Q_dim = C_i · I · A [l/s]. C_i = avrenningskoeffisient (dimensjonsløs), I = regnintensitet [l/(s·ha)], A = nedbørfeltareal [ha].",
            vanskelighetsgrad: "Lett",
          },
          {
            id: "rf2",
            spørsmål: "Et asfaltert p-areal på 2 000 m² ($C_i = 0{,}90$) dimensjoneres for 10-årsregn. $I = 150\\ l/(s\\cdot ha)$, $K_f = 1{,}25$. Beregn $Q_{dim}$.",
            fasit: "A = 2000/10000 = 0,20 ha. Q_dim = 0,90 × 150 × 0,20 × 1,25 = **33,75 l/s**.",
            vanskelighetsgrad: "Middels",
          },
          {
            id: "rf3",
            spørsmål: "Hvorfor er det viktig å inkludere $K_f$ i beregningen?",
            fasit: "K_f = klimafaktor som justerer for fremtidig intensivering av nedbør pga. klimaendringer. Uten K_f undervurderes fremtidig hydraulisk belastning.",
            vanskelighetsgrad: "Middels",
          },
          {
            id: "rf4",
            spørsmål: "To delnedbørfelt bidrar til samme utløpspunkt: A gir 12 l/s og B gir 8 l/s. Hva er total $Q_{dim}$?",
            fasit: "Q_tot = 12 + 8 = **20 l/s**. Feltene adderes ved felles utløpspunkt.",
            vanskelighetsgrad: "Lett",
          },
          {
            id: "rf5",
            spørsmål: "Hva skjer med $Q_{dim}$ om avrenningskoeffisienten endres fra 0,90 (asfalt) til 0,20 (regnbed)?",
            fasit: "Q_dim reduseres med 78 %. Naturbaserte løsninger gir drastisk reduksjon av dimensjonerende avrenning.",
            vanskelighetsgrad: "Middels",
          },
        ],
      },
      {
        id: "fordroyning",
        fag: "Fordrøyning og volumberegning",
        kilde: "Fordrøyning og Volumberegning",
        oppgaver: [
          {
            id: "fv1",
            spørsmål: "Skriv opp formelen for fordrøyningsvolum og forklar hvert ledd.",
            fasit: "V_fordr = (Q_dim − Q_ut) · T_c · 60 [m³ → liter / 1000]. Q_dim og Q_ut i l/s, T_c i min, ×60 omregner min→sek.",
            vanskelighetsgrad: "Lett",
          },
          {
            id: "fv2",
            spørsmål: "En parkeringsplass ($A = 1\\ 000\\ m^2$, $C_i = 0{,}90$) skal fordrøyes. $I = 130$, $K_f = 1{,}25$, $Q_{ut} = 3{,}0\\ l/s$. Beregn nødvendig fordrøyningsvolum ($T_c = 15\\ min$).",
            fasit: "Q_dim = 0,90 × 130 × 0,10 × 1,25 = 14,6 l/s. V = (14,6 − 3,0) × 15 × 60 / 1000 = **10,5 m³**.",
            vanskelighetsgrad: "Vanskelig",
          },
          {
            id: "fv3",
            spørsmål: "Hva er voidandel, og hvorfor er det viktig ved kassettdimensjonering?",
            fasit: "Voidandel φ = andelen av kassettens fysiske volum som kan lagre vann. V_kassett = V_fordr / φ. En kassett med φ = 0,95 og V_fordr = 10 m³ trenger V_kassett = 10/0,95 = 10,5 m³.",
            vanskelighetsgrad: "Middels",
          },
          {
            id: "fv4",
            spørsmål: "Hva skjer med $V_{fordr}$ dersom $Q_{ut}$ økes fra 2 til 5 l/s (alt annet likt)?",
            fasit: "Økt Q_ut reduserer differansen (Q_dim − Q_ut), og dermed reduseres V_fordr. Høyere tillatt utslipp = lavere nødvendig magasinvolum.",
            vanskelighetsgrad: "Middels",
          },
        ],
      },
      {
        id: "ivf",
        fag: "IVF-kurver og NEVINA",
        kilde: "IVF-kurver og NEVINA",
        oppgaver: [
          {
            id: "ivf1",
            spørsmål: "Hva betyr det at et regnvær har 10 års returperiode?",
            fasit: "10 % sannsynlighet for at regnværet inntreffer i løpet av ett gitt år. Statistisk gjennomsnitt: én gang per 10 år.",
            vanskelighetsgrad: "Lett",
          },
          {
            id: "ivf2",
            spørsmål: "Hvorfor brukes konsentrasjonstiden $T_c$ som avlesningsvarighet på IVF-kurven?",
            fasit: "Konsentrasjonstiden bestemmer varigheten av det mest kritiske regnet. Kortere varighet = høyere intensitet men fyller ikke hele feltet; T_c gir det dimensjonerende scenariet.",
            vanskelighetsgrad: "Middels",
          },
          {
            id: "ivf3",
            spørsmål: "Hva er forskjellen på $I$ fra NEVINA og $I_{dim}$ brukt i den rasjonelle formelen?",
            fasit: "I fra NEVINA er historisk regnintensitet. I_dim = I × K_f justerer for fremtidig klima. Bruk alltid I_dim i dimensjoneringsberegninger.",
            vanskelighetsgrad: "Middels",
          },
        ],
      },
      {
        id: "tretrinns",
        fag: "Tre-trinns strategien",
        kilde: "Tre-trinns Strategien (LOH)",
        oppgaver: [
          {
            id: "tt1",
            spørsmål: "Beskriv de tre trinnene — hva dimensjoneres hvert trinn for?",
            fasit: "Trinn 1: Infiltrer hverdagsregn (1–2 år returperiode) lokalt. Trinn 2: Fordrøy 10–20-årsregn. Trinn 3: Led 200-årsflom trygt over overflaten uten skade.",
            vanskelighetsgrad: "Lett",
          },
          {
            id: "tt2",
            spørsmål: "Hva er minimumskravet til infiltrasjonskapasitet for trinn 1?",
            fasit: "≥ 20 mm/time (tommelfingerregel for grøntareal med ukjent kapasitet); enhet mm/time.",
            vanskelighetsgrad: "Lett",
          },
          {
            id: "tt3",
            spørsmål: "En tomt har leire i grunnen — hvilket trinn faller bort, og hva gjør man?",
            fasit: "Trinn 1 (infiltrasjon) er umulig (k ≈ 10⁻⁸ m/s). Kompensasjon: dimensjoner trinn 2 for å ta unna mer vann og sørg for robust trinn 3.",
            vanskelighetsgrad: "Middels",
          },
          {
            id: "tt4",
            spørsmål: "Forklar hvorfor trinnene er kumulative og ikke alternative.",
            fasit: "Trinnene supplerer hverandre. Trinn 1 og 2 er utilstrekkelig ved ekstremregn — trinn 3 er siste barriære. Alle tre er nødvendige for fullstendig LOH-strategi.",
            vanskelighetsgrad: "Middels",
          },
        ],
      },
    ],
  },

  // ── HMS & Risikostyring ───────────────────────────────────────────────────
  {
    id: "hms",
    tittel: "HMS & Risikostyring",
    icon: "health_and_safety",
    farge: "var(--color-tertiary)",
    fag: [
      {
        id: "risikobegrepet",
        fag: "Risikobegrepet og risikomatrisen",
        kilde: "Risikobegrepet og Matrisen",
        oppgaver: [
          {
            id: "rb1",
            spørsmål: "Skriv opp formelen for risiko og forklar variablene.",
            fasit: "R = S × K. S = Sannsynlighet (1–5), K = Konsekvens (1–5). R = risikovurdering (1–25).",
            vanskelighetsgrad: "Lett",
          },
          {
            id: "rb2",
            spørsmål: "En hendelse har $S = 4$ og $K = 3$. Beregn $R$ og avgjør om risikoen er akseptabel.",
            fasit: "R = 4 × 3 = 12 → **Betydelig** (oransje). Tiltak er nødvendig og skal beskrives i HMS-planen.",
            vanskelighetsgrad: "Middels",
          },
          {
            id: "rb3",
            spørsmål: "Hva er Sikkerhetssirkelen, og hva er de fire sektorene?",
            fasit: "Sikkerhetssirkelen illustrerer tiltakshierarkiet: 1) Substitusjon/eliminering, 2) Tekniske tiltak, 3) Organisatoriske tiltak, 4) Personlig verneutstyr (PVE).",
            vanskelighetsgrad: "Lett",
          },
          {
            id: "rb4",
            spørsmål: "Forklar hvorfor man bruker høyeste konsekvens i en risikomatrise, ikke gjennomsnitt.",
            fasit: "Risikostyring handler om å unngå de verste scenariene. Gjennomsnitt ville skjule kritiske utfall — bruk alltid høyeste realistiske konsekvens for å ikke undervurdere risikoen.",
            vanskelighetsgrad: "Vanskelig",
          },
          {
            id: "rb5",
            spørsmål: "Hva skjer med $R$ dersom man innfører et tiltak som halverer $S$?",
            fasit: "R_ny = (S/2) × K = (4/2) × 3 = **6** (Middels). Risikonivået reduseres fra 12 til 6 — fra tiltak-nødvendig til vurder tiltak.",
            vanskelighetsgrad: "Middels",
          },
        ],
      },
      {
        id: "ns5815",
        fag: "Risikovurdering, nivåer og NS 5815",
        kilde: "Risikovurdering, Nivåer og NS 5815",
        oppgaver: [
          {
            id: "ns1",
            spørsmål: "Hva er forskjellen på SHA-plan, ROS og SJA?",
            fasit: "SHA-plan = overordnet sikkerhets-, helse- og arbeidsplan for byggeplassen. ROS = risikovurdering av alle identifiserte farer. SJA = analyse av én spesifikk farlig arbeidsoperasjon.",
            vanskelighetsgrad: "Lett",
          },
          {
            id: "ns2",
            spørsmål: "Hvilke fire trinn inngår i risikohåndteringsprosessen iht. NS 5815?",
            fasit: "1) Identifisere farer, 2) Analysere og vurdere risiko (R = S×K), 3) Beslutte tiltak, 4) Implementere og kontrollere effekten av tiltak.",
            vanskelighetsgrad: "Lett",
          },
          {
            id: "ns3",
            spørsmål: "Hva er STOP-prinsippet, og hvorfor er PVE siste prioritet?",
            fasit: "STOP: Substitusjon → Tekniske tiltak → Organisatoriske tiltak → Personlig verneutstyr. PVE er sist fordi det kun beskytter personen — det eliminerer ikke selve faren.",
            vanskelighetsgrad: "Lett",
          },
          {
            id: "ns4",
            spørsmål: "Når er det krav om å gjennomføre en SJA?",
            fasit: "Ved arbeid med særlig høy risiko, f.eks. arbeid i høyden > 2 m, arbeid med eksplosiver, arbeid i trange rom, og andre operasjoner med kritisk risikovurdering.",
            vanskelighetsgrad: "Middels",
          },
          {
            id: "ns5",
            spørsmål: "Hvem er ansvarlig for å utarbeide SHA-planen?",
            fasit: "Byggherre/totalentreprenør er ansvarlig. SHA-planen utarbeides som regel av koordinator for prosjektering (KP).",
            vanskelighetsgrad: "Lett",
          },
        ],
      },
    ],
  },

  // ── Kostnadsestimering ────────────────────────────────────────────────────
  {
    id: "kost",
    tittel: "Kostnadsestimering",
    icon: "calculate",
    farge: "var(--color-secondary)",
    fag: [
      {
        id: "pert",
        fag: "PERT og trippelanslagsmetoden",
        kilde: "Trippelanslag og Forventningsverdi",
        oppgaver: [
          {
            id: "pt1",
            spørsmål: "Skriv opp PERT-formelen og forklar alle variablene.",
            fasit: "E = (L + 4T + H) / 6. L = lavt anslag (P10), T = typisk/mest sannsynlig anslag, H = høyt anslag (P90), E = statistisk forventningsverdi.",
            vanskelighetsgrad: "Lett",
          },
          {
            id: "pt2",
            spørsmål: "Hva betyr P10 og P90?",
            fasit: "P10: 10 % sannsynlighet for at kostnaden er lavere (lavt anslag). P90: 90 % sannsynlighet for at kostnaden er lavere (høyt anslag/konservativt estimat).",
            vanskelighetsgrad: "Lett",
          },
          {
            id: "pt3",
            spørsmål: "Hvorfor er $E$ alltid høyere enn $T$ i et høyreskjevt prosjekt?",
            fasit: "Beta-fordelingen er høyreskjev fordi kostnader kan løpe ubegrenset oppover men ikke under null. Modus (T) ligger nærmere L, men høyrehalen trekker E oppover mot H.",
            vanskelighetsgrad: "Vanskelig",
          },
          {
            id: "pt4",
            spørsmål: "Beregn $E$ for $L = 50\\,000$, $T = 80\\,000$, $H = 140\\,000$ kr.",
            fasit: "E = (50 000 + 4 × 80 000 + 140 000) / 6 = (50 000 + 320 000 + 140 000) / 6 = 510 000 / 6 = **85 000 kr**.",
            vanskelighetsgrad: "Middels",
          },
        ],
      },
      {
        id: "risikoavsetning",
        fag: "Risikoavsetning og budsjett",
        kilde: "Risikoavsetning og Budsjett",
        oppgaver: [
          {
            id: "ra1",
            spørsmål: "Skriv opp formelen for risikoavsetning og forklar hva den representerer.",
            fasit: "Risikoavsetning = E − T = [(L + 4T + H) / 6] − T. Representerer den statistisk nødvendige bufferen over typisk anslag pga. høyreskjev fordeling.",
            vanskelighetsgrad: "Lett",
          },
          {
            id: "ra2",
            spørsmål: "Hvorfor er risikoavsetning en matematisk nødvendighet og ikke en 'sikkerhetsmargin'?",
            fasit: "Fordi forventningsverdien E alltid overstiger T i en høyreskjev fordeling. Å budsjettere T gir i snitt systematisk overskridelse — E er det statistisk korrekte budsjettet.",
            vanskelighetsgrad: "Vanskelig",
          },
          {
            id: "ra3",
            spørsmål: "Hva er forskjellen på risikoavsetning på post-nivå og prosjektnivå?",
            fasit: "Post-nivå: risikoavsetning per delpost, beregnet individuelt (konsertativt). Prosjektnivå: summen av alle E-verdier gir diversifikasjonseffekt — ikke alle poster overskrides samtidig, så total risikoavsetning er lavere.",
            vanskelighetsgrad: "Vanskelig",
          },
        ],
      },
      {
        id: "wbs",
        fag: "WBS og dynamisk Excel",
        kilde: "WBS og Dynamisk Excel",
        oppgaver: [
          {
            id: "wbs1",
            spørsmål: "Forklar hva WBS er og hvorfor det brukes i kalkyler.",
            fasit: "WBS = Work Breakdown Structure. Brukes for å bryte ned prosjektet hierarkisk slik at alle arbeidspakker kan kostnadsestimeres, tildeles ressurser og spores separat.",
            vanskelighetsgrad: "Lett",
          },
          {
            id: "wbs2",
            spørsmål: "Hva er forskjellen på en hovedpost og en underpost i WBS?",
            fasit: "Hovedpost: overordnet kostnadskategori (f.eks. 'Grunnarbeid'). Underpost: spesifikk aktivitet under hovedposten (f.eks. 'Sprengning' eller 'Masseflytting').",
            vanskelighetsgrad: "Lett",
          },
          {
            id: "wbs3",
            spørsmål: "Hvilke tre Excel-funksjoner nevnes for dynamisk WBS-håndtering, og hva gjør de?",
            fasit: "SUMIF: summerer celler basert på kriterier. OFFSET: refererer til dynamiske celleområder. INDIRECT: lager cellereferanser fra tekststrenger, nyttig for dropdown-styrte modeller.",
            vanskelighetsgrad: "Middels",
          },
        ],
      },
    ],
  },
];
