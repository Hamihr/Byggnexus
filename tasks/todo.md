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
