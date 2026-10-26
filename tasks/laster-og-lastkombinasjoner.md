# Laster og lastkombinasjoner (/laster) — 2026-10-26

Samlet konstruksjonskalkulator som erstatter /snolast (308 → /laster, kladdnøkkelen «snolast» er beholdt).

## Arkitektur
| Lag | Fil | Ansvar |
|---|---|---|
| Beregning | `src/lib/beregninger/snolast.ts` (uendret) | s_k, μ₁, s, egenlast, g/cos α |
| Beregning | `src/lib/beregninger/lastkombinasjoner.ts` (ny) | Lastfaktorer, K_FI, B1/B2/SLS, oppløft, status, w/cos² α |
| Tilstand | `src/components/laster/useLastgrunnlag.ts` | Én felles tilstand + avledede verdier for alle visninger |
| UI | `Paneler.tsx`, `Kombinasjoner.tsx`, `Stegviser.tsx`, `LastKalkulator.tsx` | Panelene regner ikke selv |
| PDF | `src/lib/rapporter/lastrapport.ts` + `rapportdata.ts` | Bygger RapportConfig fra ferdige verdier (ingen beregning) |

- **Trinnvis:** Steg 1 karakteristiske laster (A–D) → Steg 2 lastoversikt, vind, mangler med «Gå til» → Steg 3 begreper, pålitelighetsklasse, Beregn, tabeller, status. PDF for steg 1 og steg 3.
- **Hurtigberegning:** snølast mark / snølast tak / egenlast / lastkombinasjoner (egne verdier eller fra lastgrunnlaget), «Beregn», PDF per beregning.
- Begge modusene bruker samme tilstand; data går ikke tapt ved bytte av modus eller steg.

## Verifisert mot kilde (Konstruksjonsboka, Byggesaken AS, utg. 2022–2023, kap. 5)
| Størrelse | Verdi | Side | Boka henviser til |
|---|---|---|---|
| B1 | 1,35 / 1,0 · 1,05·K_FI · 1,05 | 23 | NS-EN 1990 NA.A1.2(A)/(B) |
| B2 | 1,2 / 1,0 · 1,5·K_FI · 1,05 | 23 | NS-EN 1990 NA.A1.2(A)/(B) |
| K_FI, PK1 | 0,9 | 23 | NA.A1(901) |
| SLS karakteristisk A–D | 1,0 · 1,0 · 0,7 | 24 | Tabell A1.4 / NA.A1.1 |
| Oppløft | 1,0·G − 1,5·W (PK2) | 29 | — |
| Vind normalt på tak → bjelkelast | w/cos² α | 28 | — |
| s = μ₁·C_e·C_t·s_k, C_e og C_t oftest 1,0 | | 27 | NS-EN 1991-1-3 tabell 5.2, 1.6.8, 1.6.9 |

Tester (`tests/lastkombinasjoner.test.ts`) gjenskaper bokas eksempler: Røa 29° (4,19 / 5,15 / 3,94), Røa 35°, Stavanger (2,67 / 2,99 / 2,34), carport, limtredrager (15,47 / 18,89 / 14,48), eksempel 1 med vind (8,57 / 9,87 kN/m) og eksempel 2 oppløft (−3,50 kN/m).

Funn i boka: carport B2 = 1,2 + 3,78 = **4,98**, boka skriver 5,00. Røa 35° SLS bruker 2,33 i stedet for 2,35 (avrunding).

## Ikke verifisert — dokumentert i kalkulator og PDF
1. **K_FI for PK3 og PK4** — ikke i kildegrunnlaget. Bruddgrense beregnes ikke (status «Avventer faglig grunnlag»).
2. **K_FI = 1,0 for PK2** — bare brukt i bokas eksempler, ikke oppgitt i tabell.
3. **Vind som medvirkende last** — boka bruker 1,05 / 0,7 for alle «andre variable laster». Sekundærkilder (Norsk Industri 2018) oppgir ψ₀ = 0,6 for vind i NA.A1.1 (→ 0,9 / 0,6). Kalkulatoren bruker bokas (største) verdi og setter status «Begrenset» med merknad.
4. **ψ₁ og ψ₂** (ofte forekommende / tilnærmet permanent) — ikke lagt inn.
5. **Gjeldende utgave av NS-EN 1990 NA** — boka merker tabellene NA:2008 og nevner NA:2016; standarden er ikke lest direkte.
6. **Tabell 3 (471.041)** — bare stikkprøvekontrollert mot NA.4.1(901) (Oslo 0–150 m 3,5; Stavanger 1,5).
7. **w/cos² α** gjelder bøyning normalt på en skrå bjelke, ikke aksialkrefter.

## Statuser
- Fullstendig · Begrenset · Foreløpig · Ikke beregnet (forklaring i `SAMLESTATUS_FORKLARING`).
- Vind settes aldri til 0: «Ikke vurdert» → Foreløpig; «Ikke aktuell» krever begrunnelse → Begrenset.

## Ikke med (bevisst avgrenset)
Nyttelast på tak, skjev snølast som eget lasttilfelle, snøfonner, takutstikk, oppløft i SLS, dimensjonering av sperrer/bjelker/søyler/fundamenter/forbindelser.

## QA
- `npm test` 191/191, `eslint .` 0 funn, `tsc` OK, `next build` OK (23 ruter).
- Playwright 1440×900 og 390×844: eksempel → steg 1–3, vind lagt inn i steg 2, tilbake til steg 1 (data bevart), steg 3 oppdatert automatisk, PDF steg 1/3 og hurtig-PDF lastet ned og kontrollert med pdftotext (samme tall som skjerm), hurtigberegning Stavanger, ugyldig takvinkel, ingen horisontal rulling på mobil, ingen sidefeil.
- Regresjon: alle 20 ruter 200, /snolast → /laster, ingen JS-feil.
