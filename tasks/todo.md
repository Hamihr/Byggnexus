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
- ESLint: 31 gjenstående funn er eksisterende (setState i effect, <img>); ingen nye.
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
- [ ] A1 Tokens, fonter, global CSS, motion-presets (reduced motion via MotionConfig finnes)
- [ ] A2 UI-primitiver + CalculatorLayout (EngineeringLayout-API beholdes kompatibelt)
- [ ] A3 Kalkulatorregister + TopNav (megameny, søk Ctrl+K, innlogging) + mobilmeny + footer; fjern Sidebar
- [ ] A4 Forside, /kalkulatorer (søk + kategorifilter), dashboard, Om; /hub-redirect
- [ ] A5 PDF-farger i pdfUtils
- [ ] B  Per kalkulator: trekk ut logikk uendret → tester → bygg UI på primitiver (ROS, SJA, SHA først)
- [ ] C  Verifisering: build, lint, `npm test`, før/etter-sammenligning mot live (gammel) side, tomme/ugyldige/grenseverdier, navigasjon/søk, mobil/nettbrett/desktop, reduced motion, norsk tekst, konsoll, a11y (fokus/kontrast)
- [ ] D  Commit + push master, sjekk live
