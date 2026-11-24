# Fase 1 – Kalkulatorplattform (2026-10-22)

- [x] Kartlegg struktur: Emner (/kategori, content/, /hms, /laer-ros, /laer-bowtie), Oppgavebank, kalkulatorer
- [x] Avklar teorisider med bruker → fjern alle tre
- [x] Slett sider, komponenter, data og markdown-innhold
- [x] Fjern referanser: Sidebar, AppShell, layout, CommandPalette, LandingPage, HomeDashboard, ROSAnalyse, LCCKalkulator, sitemap
- [x] Rydd ubrukt CSS (.prose-bygg, callout, calculator-block) og npm-avhengigheter (gray-matter, remark*, rehype*, unified)
- [x] 308-redirects for fjernede URL-er → /kalkulatorer
- [x] Test: build, tsc, lenkesjekk, konsollfeil på alle sider, PERT-beregning, mobil

## Review
- `npm run build` OK, 24 ruter. Alle 23 interne lenker gir 200. Gamle URL-er → 308 til /kalkulatorer.
- 0 konsollfeil på 18 kalkulatorsider + forside + dashboard. PERT: a=4, m=6, b=14 → tₑ = 7,00 ✔.
- ESLint: 31 gjenstående funn er eksisterende (setState i effect, <img>); ingen nye. (Ryddet 2026-10-22, se «Opprydding» nederst.)
- Ikke committet/deployet.

# Fase 1b – Fjern 4 kalkulatorer (2026-10-22)
- [x] Slett /eta, /evm, /cpm, /kalkyle-risiko + egne komponenter (ETASide, HendelsesTre, EventTree, MonteCarlo, EVMDashboard, EVMKalkulator, EVMTrendGraf, SKurveGraf, CPMKalkulator, KalkyleRisiko)
- [x] Fjern «Send til CPM» i WBS, menyoppføringer, hub-kort, forsidekort, sitemap; 18 → 14 i tekster
- [x] 308-redirects for de fire rutene
- [x] Test: build OK, 20 ruter 200, 0 døde lenker, ingen appfeil i konsoll, WBS fungerer

# Fase 2 – UI/UX-redesign «Blueprint Studio × ByggNexus» (2026-10-22)

## Beslutninger (intervju)
- Toppnav overalt, sidebar fjernes. /hub → 308 → /kalkulatorer.
- Forside «kalkulatorer først»: hero (med risikomatrise) + søk + kategorier + kort; behold personlig bakgrunn. Fjern statistikk-tall og CTA-banner.
- Full ombygging av kalkulator-UI. Logikk trekkes ut UENDRET til `src/lib/beregninger/*` + `node --test`-tester FØR UI endres.
- Lys sidetopp (brødsmule, tittel, standard-merke, handlinger). Inndata venstre, resultat høyre, veiledning under resultat. Tabellverktøy (ROS/SJA/SHA/WBS/Risikovurdering) full bredde.
- 5 kategorier: HMS og risiko · Prosjektstyring · Bygningsfysikk og energi · Tilstand · Vann og oppmåling.
- PDF: marineblå/oransje (innhold uendret). Fonter via next/font. Kun lys modus.
- Prioritet: ROS, SJA, SHA-plan. Commit lokalt i steg, push til master samlet til slutt.

## Designsystem
- Tokens: navy #071B33, oransje #FF6500 (flater/aksenter), oransje-tekst #C44A00 (AA på hvitt), teknisk blå #3563F6, hvit, lys grå #F3F6FA, stålgrå #64748B, kant #DFE6F0.
- Primærknapp: oransje flate + marineblå tekst (kontrast ~6.6:1; hvit på #FF6500 er bare 2.9:1).
- Fonter: Manrope (overskrifter), Inter (UI), IBM Plex Mono (tall/enheter, tabular-nums).
- Primitiver i `src/components/ui/`: Button, Card/Panel, Field+Input/Select (enhet), ResultPanel/ResultValue/ResultRow, Badge, Alert, Segmented/Tabs, PageHeader, CalculatorLayout.
- Én kalkulatorliste `src/lib/kalkulatorer.ts` (erstatter 4 dupliserte lister).

## Steg
- [x] A1 Tokens, fonter, global CSS, motion-presets (reduced motion via MotionConfig finnes)
- [x] A2 UI-primitiver + CalculatorLayout (EngineeringLayout-API beholdes kompatibelt)
- [x] A3 Kalkulatorregister + TopNav (megameny, søk Ctrl+K, innlogging) + mobilmeny + footer; fjern Sidebar
- [x] A4 Forside, /kalkulatorer (søk + kategorifilter), dashboard, Om; /hub-redirect
- [x] A5 PDF-farger i pdfUtils
- [x] B  Per kalkulator: trekk ut logikk uendret → tester → bygg UI på primitiver (ROS, SJA, SHA først)
- [x] C  Verifisering: build, lint, `npm test`, før/etter-sammenligning mot live (gammel) side, tomme/ugyldige/grenseverdier, navigasjon/søk, mobil/nettbrett/desktop, reduced motion, norsk tekst, konsoll, a11y (fokus/kontrast)
- [x] D  Commit + push master, sjekk live (ligger i produksjon; verifisert 2026-11-24 på www.byggnexus.com: /kalkulatorer og /pert-standard, tₑ = 7,00 og σ = 1,67 for 4/6/14, ingen konsollfeil)

## Review (fase 2)
- Logikk flyttet uendret til `src/lib/beregninger/*` (13 moduler). Hver kjernefunksjon og tabell diffet mot original-koden: identisk.
- `npm test`: 143 tester, 143 pass (forventede verdier regnet uavhengig).
- Før/etter mot gammel live-side: U-verdi, Overvann, ROS, WBS, LCC (eksempel), SJA (Stilas-mal) — identiske tall.
  Nye side, scenarioer: PERT std/avansert (3 rader), Koordinat (polar), ROS R=15-grense, katalogfilter/søk — som forventet.
- Build OK (20 ruter), tsc rent, ESLint 27 → 7 (gjenstående er eldre setState-i-effect ved lasting av kladd).
- 375 px: ingen horisontal scroll på 18 sider. Mobilmeny, Ctrl+K-søk, skip-link, tastatur testet.
- Feil funnet og rettet under verifisering: sr-only i tabeller gjorde siden bredere (ankret i scroll-boks),
  mobilmeny 0 px høy (backdrop-filter på header), U-verdi hydreringsfeil (dnd-kit id), sideovergang
  skjulte innhold til JS lastet (nå CSS), doble sidetitler, NS 5814→5815 for Risikovurdering,
  dashbord viste lagrede U-verdier alltid som «ikke TEK17», feil «fordrøyningsvolum»-påstand i registeret.
- Eksisterende feil i beregninger funnet av arbeiderne — IKKE rettet (krever brukers beslutning), se sluttrapport.

# Opprydding – ESLint og README (2026-10-22)
- [x] ESLint 7 → 0 funn
  - useRecentTools, SavedProjects: fjernet setState i effect (avledet verdi / satt i auth-callback)
  - Overvann, SHA-plan: gjenoppretting fra sessionStorage beholdt i effect (unngår hydreringsfeil), regel slått av med begrunnelse
  - Logo: `<img>` → `next/image`
  - layout: Material Symbols-ikonfont beholdt med display=block (hindrer at ikonnavn vises som tekst), regel slått av med begrunnelse
- [x] README skrevet om fra Next.js-mal til prosjektbeskrivelse

# Fase 3 – Premium-redesign (2026-10-22)

## Beslutninger (intervju)
- 3D-hero: ny prosedyremodell i three.js (arkitektonisk snitt: vegglag, dekker, vindu, tak, målelinjer). SVG-reserve beholdes.
- TEK17: nøytral sammenligning («Under/over grenseverdi»), merknad om at det er veiledende — ikke dokumentert oppfyllelse.
- Ikoner: alt til Lucide, fjern Material Symbols-fonten.
- Formspråk: skarpere (4–6 px), linjer i stedet for skygger, færre kort-i-kort.
- Resultat: lyst panel, stort navy tall i mono, oransje aksentstrek.
- PDF: felles rapportmal + nye eksporter for LCC, Overvann, TG, Trippelanslag avansert.
- Målgruppe: fagfolk → kompakte skjema, hjelp i tooltip, avansert sammenleggbart.
- U-verdi: 3D-snitt av veggen (desktop) + 2D-snitt med skravur (reserve og PDF). Synkron markering + R-andel.
- Kun lyst tema. 5 kategorier beholdes. Dashbord: løft «Fortsett der du slapp».
- Tekst: fjern påstander verktøyene ikke dekker (statikk, «fjerne menneskelige feil»).
- Forside-animasjon: innhold alltid synlig, kun diskret bevegelse.
- Levering: stopp for godkjenning etter U-verdi. Samme gren, PR etter godkjenning.

## Steg
- [x] 2. Designtokens + komponenter (Icon→Lucide, Card/Panel/Result/Field/Stat, tooltip)
- [x] 3. Forside (3D-modell, animasjon, tekst)
- [x] 4. U-verdi som referanse (resultat, 3D/2D-snitt, kompakt skjema, TEK17-språk, felles PDF-mal)
- [x] 4b. easyui.site-komponenter tilpasset: megameny (morphing-mekanikk), innloggingskort (kun Google), skrivemaskin (CSS)
- [x] ⏸ Godkjenning fra bruker
- [x] 5. Resten av kalkulatorene
- [x] 6. Oversikt, dashbord, PDF for alle (TG var eneste uten eksport — har nå to)
- [x] 7. QA

## Funn i beregningslogikk (ikke endret — krever faglig avklaring)
- Varmetap (`src/lib/beregninger/varmetap.ts`): `q_limit = bra <= 250 ? 95 : 95 + 1400/bra`. TEK17 § 14-2 energiramme for småhus er etter vår forståelse 100 + 1600/m² oppvarmet BRA. Vises nå som «grenseverdi i verktøyet», ikke som TEK17-oppfyllelse.
- Varmetap: `TEK17_U.vindu = 0.80` (tiltaksmodellen); minstekravet i § 14-3 er 1,2 W/m²K.

## Review (fase 3)
- 18 ruter × desktop/mobil: 0 konsollfeil, én H1 per side, ingen vannrett rulling, 0 døde lenker.
- 3D-reserve verifisert: redusert bevegelse, uten WebGL og mobil → stillbilde (forside) / 2D-snitt (U-verdi).
- PDF testet: U-verdi, Varmetap, LCC, Overvann, PERT standard/avansert, Koordinat (areal), TG (2), ROS, SJA, SHA, Bow tie, WBS.
- Beregningslogikk uendret (eneste endring i src/lib/beregninger: faste id-er for Bow tie-standardnoder). 148/148 tester.
- Fikset underveis: hydreringsfeil i Bow tie, skjulte piler i sløyfediagram, ikoner som brøt linjer, λ/Δ/≤ i PDF, PDF-størrelser.
- Åpne punkter: SJA «Ansvarlig» er nå tomt som standard (bestemt av eier); Varmetap-grenser (se funn over); Om-siden: «pedagogisk verktøy» er fjernet (bestemt av eier). Varmetap-grensen beholdes som den er (bestemt av eier).

# Bygg uten Firebase-nøkler (2026-10-22)
- Problem: alle Vercel-forhåndsvisninger feilet med `auth/invalid-api-key` under prerender, fordi `NEXT_PUBLIC_FIREBASE_*` ikke er satt for Preview-miljøet.
- Løsning: `src/lib/firebase.ts` bruker en plassholder-nøkkel når nøkkelen mangler og eksporterer `firebaseKonfigurert`. `loggInnMedGoogle()` gir da en norsk melding i stedet for å prøve å logge inn. U-verdi bruker nå samme innloggingsfunksjon.
- Med nøkler (produksjon) er oppførselen uendret.
- Verifisert: `next build` uten nøkler → 24/24 sider; 18 ruter × PC/mobil uten feil; innloggingsmeldingen vises. tsc, eslint og 148/148 tester grønne.
- Fortsatt anbefalt: huk av «Preview» for Firebase-variablene i Vercel (begge prosjekter), så innlogging også virker i forhåndsvisninger.

# Snølast på tak og mark (2026-10-26)

## Grunnlag
- Byggforsk 471.041 «Snølast på tak. Dimensjonerende laster» (v. 2.2), pkt. 13, 22, 23 og 3 (tabell 3 fra NS 3491-3).
- Byggforsk 471.031 «Egenlaster for bygningsmaterialer, byggevarer og bygningsdeler» (2013), pkt. 2–4.
- 471.041 er merket med at standardene er utgått (Eurokoder gjelder). Dette vises i kalkulatoren.

## Implementert og testet (`src/lib/beregninger/snolast.ts`, `tests/snolast.test.ts`)
- Tabell 3: alle 480 rader (`snolastTabell.ts`), kontrollert rad for rad mot 471.041 — ingen avvik i tallverdier.
- s_k = s_k,0 + n·Δs_k ≤ s_k,maks, n = ⌈(H − H_g)/100⌉. Varianter («nær Trøndelag» o.l.) velges i egen liste.
- Oslo: høydeintervaller tolket som H ≤ 150, ≤ 250, ≤ 350 og > 350 m (tabellen skriver «> 351»).
- Rader uten H_g/Δs_k (Luster–Veitastrond, Luster–Jostedal): grunnverdien brukes uten høydetillegg, med melding.
- Luster «nær Jostedalsbreen» har ingen s_k,0 i tabellen → ikke beregnet («Avventer faglig grunnlag»).
- μ₁ etter fig. 23 a: 0,8 (α ≤ 30° eller snøfangere), 0,8·(60 − α)/30, 0 (α ≥ 60°). Flatt tak 0,8.
  Eksempelet i pkt. 23 leser μ₁ = 0,5 av figuren for 42°; formelen gir 0,48.
- s = μ·C_e·C_t·s_k, s_γ = 1,5·k_L·s (eksempelet gir 1,75 og 2,10 — testet). C_e og C_t står som 1,0 (pkt. 22), kan endres.
- k_L: klasse 1 = 0,8, klasse 2 = 0,9, klasse 3/4 = 1,0 (471.041 gir ingen reduksjon for 3 og 4).
- Egenlast: takkonstruksjoner tabell 42–46 med tillegg, eller lag for lag med verdier fra tabell 21–37.
  Tretak (tabell 42) gjelder skrå flate → g_h = g / cos α. Massivtretak (tabell 46) er ikke entydig → ikke omregnet.

## Neste steg
- Lastkombinasjoner (pkt. 132/133) krever vindlast (471.043).
- Snø ved oppbygg (pkt. 24), nivåforskjell (pkt. 25), takutstikk (pkt. 27).
- PDF-rapport og lagring.
- Eventuelt kontroll mot NS-EN 1991-1-3 med nasjonalt tillegg.

# Helhetsvurdering — gjennomførte forbedringer (2026-10-26)
- Navigasjon: megamenyen bygges fra kategoriene i registeret; filteret på /kalkulatorer bryter linje.
- Søk: uavhengig av æ/ø/å, bindestrek og store bokstaver; ordstart; flere søkeord; forslag ved null treff (`tests/kalkulatorer.test.ts`).
- Kontrast: `--color-field` (#8090A3, 3,3:1) på skjemafelt, `--color-steel` (#5B6B80, ≥ 4,5:1 på mist), plassholder #7A889C.
- Tekster: Om-siden, sidebeskrivelser (ukontrollerte «iht.» fjernet), «Dashbord», «sikker jobbanalyse», SHA- og Bow tie-veiledning.
- Autolagring: kladder lagres i nettleseren uten innlogging (`bn:kladd:<verktøy>`), i skyen med innlogging. Også SHA-plan og snølast. TG-bibliotek er et oppslagsverk og har ingen kladd.
- Firebase lastes bare for innloggede (flagg `bn:innlogget`) eller når innlogging starter (`src/lib/bruker.ts`). Innloggingskoden forhåndslastes ved peker/fokus på knappen så vinduet ikke blokkeres.
- Felles tallfelt `TallInput` (komma og punktum) erstatter alle `type="number"`. Fallback-verdiene i hver kalkulator er uendret. `src/lib/tall.ts` med tester.
- Snølast: PDF-rapport og eksempel fra 471.041 (Kongsvinger, H = H_u = 146 m).
- U-verdi: symboler med senket skrift; mobil viser materialnavn og R under valget.
- Dashbord: «Mest brukt» etter bruk i nettleseren.
- Fjernet ubrukte malfiler i `public/`.

## Må testes av eier
- Google-innlogging på forhåndsvisningen (lat lasting av Firebase).
- Tallfelt med komma på iPhone/Safari.

## Krever faglig kontroll (ikke endret)
- Varmetap: henvisning til NS 3031 — er SN-NSPEK 3031 gjeldende? Energirammen 95 + 1400/BRA (eiers beslutning: beholdes).
- SJA (NS 5814) og Risikovurdering (NS 5815): riktige standarder for metodene?
- TG-bibliotek: utgave av NS 3424 og formuleringer om «SINTEF TG 20550».
- Snølast: NS-EN 1991-1-3 med nasjonalt tillegg (se `tasks/revisjon-snolast.md`).
- Overvann (IVF-tabell, klimafaktor, Manning) og LCC (NS-EN 15459) er ikke gjennomgått faglig i denne runden.
