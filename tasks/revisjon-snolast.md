# Revisjon av snølastkalkulatoren (/snolast) — 2026-10-26

## Grunnlag og begrensning for revisjonen
Tilgjengelig i revisjonen:
- Byggforsk 471.041 «Snølast på tak. Dimensjonerende laster» (v. 2.2), hele bladet med tabell 3.
- Byggforsk 471.031 «Egenlaster for bygningsmaterialer, byggevarer og bygningsdeler» (2013).
- Brukerens transkripsjon av tabell 3 (PDF) og skjermbilder av tabellen.

**Ikke tilgjengelig** (nødvendig for å kontrollere mot gjeldende krav):
1. NS-EN 1991-1-3 med nasjonalt tillegg (NA): tabellen med s_k,0, H_g, Δs_k og s_k,maks per kommune, formelen og avrundingsregelen for høydetillegg, og om tabellen er oppdatert etter kommunereformene 2020/2024.
2. NA-verdier og regler for C_e og C_t, og for formfaktor μ (inkl. snøfangere, parapet og fonner).
3. NS-EN 1990 med NA: lastfaktor for snø, ψ-faktorer og faktor for konsekvensklasse.

Kalkulatoren er derfor **kontrollert mot 471.041/471.031**, ikke mot Eurokodene. Den skal ikke omtales som verifisert eller i samsvar med gjeldende standard.

## 1. Verifisert funksjonalitet
| # | Del | Kontroll | Resultat |
|---|-----|----------|----------|
| 1 | Tabell 3 | Alle 480 rader sammenlignet automatisk med 471.041. 13 rader kontrollert mot skjermbildene. Intern konsistens: H_u < H_g, s_k,0 ≤ s_k,maks, Δs_k ∈ {0,5; 1,0}, H_g = 150, 250, …, 850 | Ingen avvik |
| 1 | Kommuneoppslag | Like navn i flere fylker skilles («Våler (Hedmark)»). Tvetydig navn gir ikke treff. Delområder velges i egen liste | OK |
| 1 | Høydetillegg | s_k = s_k,0 + n·Δs_k ≤ s_k,maks, n = ⌈(H − H_g)/100⌉, n = 0 for H ≤ H_g (471.041 pkt. 3). Grensetilfeller H = 251, 350, 350,5 testet | Samsvarer med 471.041 |
| 2 | Formfaktor | μ₁ = 0,8 (α ≤ 30°), 0,8·(60 − α)/30, 0 (α ≥ 60°). Flatt tak 0,8. Kontinuerlig og avtagende | Samsvarer med 471.041 pkt. 23 og fig. 23 a |
| 2 | Skjev last saltak | 0,5·μ₁ på den ene siden | Samsvarer med pkt. 23 |
| 3 | Snøfangere | μ₁ = 0,8 for alle vinkler | Samsvarer med pkt. 23 |
| 4 | Snølast på tak | s = μ·C_e·C_t·s_k. Eksempelet i pkt. 23 gir 1,75 kN/m² | OK |
| 5 | Egenlast | Tabell 42 (tretak) gjelder skrå flate → g_h = g / cos α (pkt. 41). Andre tak gjelder horisontal flate. 1,1 kN/m² ved 42° gir 1,4802 kN/m² | OK |

## 2. Uverifiserte beregninger
- **Hele snølastberegningen mot NS-EN 1991-1-3 + NA.** Formelen og tabellverdiene er etter alt å dømme videreført i NA, men det er ikke kontrollert. Se punktene 1–2 under «Ikke tilgjengelig».
- **Kommunetabellen etter kommunereformene.** Tabellen bruker kommuner fra før 2020.
- **C_e ≠ 1,0.** Godtas med varsel; gyldige verdier er ikke kontrollert.
- **Tillegg for nedhengt himling (tabell 37) på tretak.** 471.031 sier ikke om verdien gjelder skrå eller horisontal flate. Tillegget legges til før omregning med 1/cos α. Det gir litt for høy egenlast, altså konservativt.
- **Massivtretak (tabell 46).** Flaten er ikke angitt, så egenlasten regnes ikke om. Kalkulatoren merker dette som «Avventer faglig grunnlag».

## 3. Avvik og potensielle ingeniørrisikoer
| Alvor | Funn | Status |
|-------|------|--------|
| Høy | Grunnlaget (471.041, NS 3491-3/NS 3490) er utgått, og advarselen sto bare nederst i veiledningen | **Rettet:** advarsel i resultatpanelet |
| Høy | s_γ = 1,5·k_L·s med k_L fra NS 3490 (0,8/0,9) avviker fra lastfaktorsystemet i NS-EN 1990 + NA | **Rettet:** fjernet (etter ønske). Bare karakteristiske verdier vises |
| Høy | Gamle kommunenavn som også er navn på nye, sammenslåtte kommuner (f.eks. Asker, Kristiansand, Ålesund) gir verdier for det gamle området. Det er ingen kobling fra nye til gamle kommuner | Ikke rettet — krever kommunedata. Hint i feltet |
| Middels | Tilfeller som ikke støttes og som kan gi høyere last: snøfonner ved oppbygg/parapet, nivåforskjell, saltak med ulike vinkler, sagtak, buede tak, takutstikk | **Rettet:** listet i kalkulatoren som «Ikke med» |
| Middels | C_t > 1,0 ble godtatt og økte snølasten | **Rettet:** avvises. C_t < 1,0 gir varsel |
| Middels | C_e ≠ 1,0 ble godtatt uten varsel | **Rettet:** varsel om dokumentasjon (pkt. 22) |
| Middels | Egne verdier: H_g uten Δs_k (eller omvendt) ga stille null høydetillegg | **Rettet:** krever begge eller ingen |
| Lav | Ingen øvre grense på H der tabellen mangler s_k,maks | **Rettet:** viser merknaden «spesielt høye strøk» (pkt. 3) |
| Lav | Oslo uten høyde viste «Velg kommune» | **Rettet:** ber om høyde |
| Lav | Eksempelet i pkt. 23 bruker μ₁ = 0,5 ved 42° (avlest), formelen gir 0,48 | Dokumentert; kalkulatoren bruker formelen |
| Lav | «1.200» tolkes som 1,2 (punktum = desimalskille) | Ikke rettet (tvetydig). Feltene har enheter og tallene vises i sammendraget |
| Lav | Intervaller i 471.031 (f.eks. 0,4–0,5): øvre verdi settes inn | Konservativt, vises for brukeren |
| Lav | Oslo «> 351 m.o.h.» tolkes som H > 350 m | Dokumentert |

## 4. Variable laster og lastkombinasjoner
Ingen variable laster og ingen lastkombinasjoner er implementert. Etter endringen er de heller ikke beskrevet som implementert. Kalkulatoren skriver at snølast og egenlast «ikke er kombinert».

## 5. Formler og kilder mot koden
Formlene i veiledningen («Formler og kilder») er sjekket mot `src/lib/beregninger/snolast.ts`, og de stemmer. Formelen for s_γ er fjernet fra begge stedene.

## 6. Testdekning (`tests/snolast.test.ts`, 20 tester — alle består)
- Tabell 3: antall rader og fylker, 13 rader mot skjermbildene, intern konsistens, oppslag og tvetydige navn.
- s_k: under H_g, avrunding av n (grensetilfeller), s_k,maks, manglende, ugyldig og negativ H, rader uten H_g/Δs_k, rad uten s_k,0, Oslo-intervaller, merknad for høye strøk.
- μ: alle intervaller, snøfangere, flatt tak, ugyldig og manglende vinkel, kontinuitet og at verdien avtar.
- s: eksempelet i 471.041 (1,75), samme tilfelle med formelverdi (1,68), C_e/C_t-validering og varsler, skjev last.
- Egenlast: lag, sum, ufullstendige lag, omregning (30° og 42°), tabell 42–46 flate og tillegg.
- Hele prosjektet: 168/168 tester består. `tsc`, `eslint` og `next build` er feilfrie.

Avvik mellom forventet og faktisk: ingen i testene. Den eneste kjente forskjellen er μ₁ = 0,5 i eksempelet mot 0,48 fra formelen (se over).

## 7. Anbefalte rettelser videre (etter alvor)
1. Skaff NS-EN 1991-1-3 + NA og kontroller tabell, formel, C_e, C_t og μ. Oppdater kildeteksten når dette er gjort.
2. Lag en kobling fra nye kommunenavn til tidligere kommuner (offisiell kommunehistorikk).
3. Implementer snøfonner (oppbygg, parapet, nivåforskjell) og saltak med ulike vinkler, når grunnlaget er avklart.
4. Avklar flaten for tabell 37 og 46 i 471.031.
5. Lastkombinasjoner etter NS-EN 1990 + NA først når vindlast og lastfaktorer er dokumentert.
