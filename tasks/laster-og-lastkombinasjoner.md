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


---

# Revisjon 2 — forenkling, halv husbredde og pålitelighetsklasse (2026-10-26)

## Halv husbredde (lastbredde b = B/2)
Sporet i Konstruksjonsboka:
- **Limtredrager s. 33–34:** innvendig bredde 7200 mm, «Egenlast for taket = 1,0/cos 29° · 3,6 m = 4,12 kN/m», + egenvekt drager 0,28 kN/m = 4,40; snø 2,8 · 3,6 = 10,08 kN/m → B1 15,47, B2 18,89, SLS 14,48 kN/m.
- **Stålbjelke s. 36–37:** bredde 7200 mm, lastbredde 3,6 m, egenvekt bjelke 0,70 kN/m legges til før faktor → B1 10,67, B2 13,15 kN/m.

Implementert i `tilLinjelaster()`: b = B/2, q = q_flate · b (én gang), G = g_h · b + g_bjelke (bjelkens egenvekt ganges ikke med b). Resultatene er linjelast (kN/m). Uten B beregnes ingen kombinasjoner («Husets bredde B mangler»).

Merk: Avrundingsforskjell mot boka (boka avrunder G til 4,40 før faktor): kalkulatoren gir 15,46 / 18,88 / 14,48.

## Pålitelighetsklasse
K_FI påvirker B1/B2 (multipliseres med ledende variabel last, s. 23). Feltet er fjernet fra brukergrensesnittet. Løsning: kalkulatoren er avgrenset til **pålitelighetsklasse 1** (småhus, rekkehus, carport, mindre lager- og landbruksbygg), K_FI = 0,9 — verifisert i boka s. 23 og brukt i alle bokas takeksempler. Avgrensningen vises ved husbreddefeltet, i «Vis beregning» og i PDF. Intern logikk for andre klasser er beholdt (`PALITELIGHETSKLASSER`, `KALKULATOR_PK`).

## Kontroll av koeffisienter mot NS-EN 1990 NA
Standardteksten er ikke tilgjengelig i dette arbeidet (nettkilder blokkert/ikke autoritative). Funn fra sekundærkilder:
- Norsk sett B: γ_G,sup 1,35, ξ = 0,89 (→ 1,2 i 6.10b), γ_Q 1,5 — samsvarer med bokas B1/B2 (1,05 = 1,5 · ψ₀ med ψ₀ = 0,7 for snø).
- ψ₀ vind = 0,6 (to kilder) — avvik mot bokas 1,05 for medvirkende vind. **Uavklart**, bokas verdi beholdt (størst last), merket i resultat og PDF.
- ψ₁ snø: 0,5 (BF 2013) mot 0,4 (SCIA) — **uenige**. ψ₂ snø 0,2, vind 0. Hyppig og tilnærmet permanent kombinasjon er derfor **ikke implementert**.
Ingen koeffisienter er endret.

## Brukergrensesnitt
- Fjernet Begreper-panelet, pålitelighetsklasse-panelet og lange forklaringer. Tilleggsinfo i ⓘ-ikoner og «Vis beregning».
- Steg 3: «Bjelke som bærer halve husbredden» (B, egenvekt bjelke, b = B/2) + Beregn → kort for B1, B2, Oppløft og SLS med laster som merker, kort beregningslinje og merknad. «Dimensjonerende» vises bare når status er fullstendig/begrenset; ellers «Størst (foreløpig)».
- «Last ned PDF», «Tilbake», «Neste», «Beregn».

## PDF
Husbredde, b = B/2, egenvekt bjelke, omregning til linjelast, alle kombinasjoner med beregningslinje, lastfaktorer med K_FI-avgrensning, mangler/uavklart. Test sjekker at tall og uttrykk i PDF er identiske med beregningen.

## Tester (198)
Limtredrager (B = 7,2), stålbjelke (B = 7,2, bjelke 0,70), B = 6,0 og 9,0 regnet for hånd etter bokas metode, b brukes én gang (alle kombinasjoner = per m² · B/2), manglende/ugyldig B, vind med samme lastbredde, manglende vind ≠ fullstendig, PDF = skjerm. Playwright PC/mobil: eksempel → steg 3 (15,46 / 18,88 / 14,48), endring B → 6 (12,95 / 15,79), vind lagt inn og data bevart, hurtigberegning med B = 2 (Stavanger 2,67 / 2,99 / 2,34), uten B → «Ikke beregnet», ingen horisontal rulling eller sidefeil.

---

# Revisjon 3 — brukerens B1/B2-oppsett (2026-10-26)

Brukerens egen beregning (inspirasjon og referanse):
- B1 = g × 1,35 + s × 1,05 = (1,14 × 1,35) + (3,6 × 1,05) = 5,32 kN/m²
- B2 = g × 1,2 + s × 1,5 = (1,14 × 1,2) + (3,6 × 1,5) = 6,77 kN/m² = q_d → «Dimensjoner videre med B2 …»

Endringer:
- **K_FI er et valg:** «Uten K_FI» (standard, brukerens metode: full faktor 1,05 / 1,5 på ledende last) eller «Med K_FI = 0,9 (klasse 1)» (Konstruksjonsboka s. 23). Eksempelet (Røa, PK1) bruker K_FI.
- **Egenvekt av bjelken er fjernet.** B1/B2 regnes per m² som i brukerens oppsett. Husets bredde er valgfri og gir linjelast q_d × B/2 (og SLS × B/2) under resultatet; `tilLinjelaster` er erstattet av `linjelastHalvBredde`.
- **Oppløft er fjernet** (også feltet for vindsug). «Oppløft (vindsug)» står under «Ikke med».
- **Visning i dokumentstil:** «B1 = g × 1,35 + s × 1,05», tallinje med kN/m², q_d med oransje strek, setningen «Dimensjoner videre med B2 …» (eller «… gir størst last. Foreløpig: vind er ikke vurdert.»), linjelast, bruksgrense «SLS = g + s». Alle kombinasjoner og faktorer under «Vis alle kombinasjoner og faktorer».
- **PDF** i samme stil: formel- og tallinjer, q_d, linjelast, valgt K_FI og husbredde.

Tester: brukerens 5,32 / 6,77 (uten K_FI), formler i brukerens skrivemåte, Røa 5,15 med K_FI mot 5,57 uten, bokas linjelaster 4,12 og 10,08 kN/m ved B = 7,2, q_d × B/2 = 24,36, ulike bredder, ingen oppløft/vindsug-krav, PDF = skjerm. Playwright PC/mobil OK.

---

# Steg 4 — statikk for bjelke (2026-10-26)

## Kilde
SINTEF Byggforsk, Byggdetaljer 421.051 «Statikkformler for bjelker» (sept. 2019, v. 4.1). Kilden dekker
fig. 21–27 (fritt opplagt), 31–33 (utkraget), 41–42 (innspent/fritt), 51–52 (utkraging), 61–62 (innspent begge ender),
71–74 og 81–82 (kontinuerlig, to spenn), med R, V, M og nedbøyning.

## Implementert (første versjon)
| Tilfelle | 421.051 | Formler brukt |
|---|---|---|
| Fritt opplagt, jevn last | fig. 21 | R = qℓ/2, Vx = q(ℓ/2 − x), Mx = qx(ℓ − x)/2, Mmaks = qℓ²/8 |
| Fritt opplagt, jevn last på del | fig. 22 | R₁ = qb(2c + b)/2ℓ, R₂ = qb(2a + b)/2ℓ, Mx i tre områder, Mmaks = R₁(a + R₁/2q) |
| Fritt opplagt, én punktlast | fig. 24–25 | R₁ = Fb/ℓ, R₂ = Fa/ℓ, Mmaks = Fab/ℓ, Mx = Fbx/ℓ (x < a) |
| Fritt opplagt, to punktlaster | fig. 26–27 | R₁ = [F₁(ℓ − a) + F₂b]/ℓ, R₂ = [F₁a + F₂(ℓ − b)]/ℓ, M₁ = R₁a, M₂ = R₂b |
| Utkraget, jevn last | fig. 31 | R = qℓ, Vx = qx, Mmaks = qℓ²/2, Mx = qx²/2 |
| Utkraget, én punktlast | fig. 32–33 | R = F, Mmaks = Fb, Mx = F(x − a) |

For x > a i fig. 25 og x > ℓ − b i fig. 27 brukes Mx = R₂(ℓ − x), samme form som fig. 22 og lineært til null som i figurene.
Fortegn: V positiv opp (venstre del), M positiv = strekk i underkant (utkraget gir negativt M).

## Ikke med (bevisst)
Fig. 23 (skrått fordelt), 41–82, nedbøyning (krever E og I), oppadrettet last, flere enn to punktlaster og jevn last + punktlast samtidig (krever superposisjon, som ikke står i kilden). Ingen kapasitetskontroll.

## Lastoverføring
q [kN/m] = areallast [kN/m²] × lastbredde [m] — én gang, vises eksplisitt. Lastbredden fylles inn av brukeren
(bjelke: «Bruk B/2» som snarvei når husbredde er oppgitt i steg 3; sperre: c/c). Lasten kan hentes fra steg 3
(q_d, B1, B2 = dimensjonerende; SLS = karakteristisk) eller oppgis (kN/m eller kN/m² + lastbredde). Punktlaster oppgis i kN.

## Tester (`tests/statikk.test.ts`, 12)
Fig. 21 (q = 5, ℓ = 6 → R 15, M 22,5) og Konstruksjonsboka (limtredrager 56,67 kN; sperre 24,68 kN og 30,84 kNm; takbjelke 178,02 kN og 534,06 kNm), M ∝ ℓ², null og svært liten last, fig. 22 (R 7/5, M 13,125 ved 2,75), fig. 25 ved ulike posisjoner og sprang i V, fig. 24 (Fℓ/4), fig. 27 (62/6, 34/6, M 68/6), fig. 26 (R = F, M = Fa), fig. 31 (R 6, M −9), fig. 32–33, ugyldige data, likevekt i alle tilfeller, dM/dx = V, og areallast × lastbredde (Konstruksjonsboka 9,87 og 10,08 kN/m).

Playwright PC/mobil: eksempel → steg 4 (q = 5,15 × 3,60 = 18,55 kN/m → R 55,64, M 83,46), punktlast (6,67 / 3,33 / 13,33), utkraget (6,00 / −9,00), hurtigberegning (15,00 / 22,50), reaksjoner i skissen, PDF med skisse og diagrammer, ingen horisontal rulling eller sidefeil.

## Revisjon: steg 4 i mm og N (2026-10-26)
Etter ønske fra bruker: steg 4 bruker lengde mm, punktlast/reaksjon/skjærkraft N, linjelast N/mm og moment Nmm
(steg 1–3 beholder kN/m²). Formlene i 421.051 er dimensjonsmessig konsistente, så `beregnStatikk` tar `enheter: "N-mm"`
og gir resultat i N og Nmm uten omregning. Areallast → linjelast: q [N/mm] = areallast [kN/m²] × lastbredde [mm] / 1000.
Kladder fra versjon 1 (m og kN) regnes om (× 1000) ved innlasting. Tester: bokas limtredrager 56 670 N og sperre
24 675 N / 30 843 750 Nmm, N-mm = 1000 × kraft og 10⁶ × moment for alle tilfeller, og 4,937 kN/m² × 2000 mm / 1000 = 9,874 N/mm.

## Revisjon: ryddigere steg 4 (2026-10-26)
Brukeren syntes steg 4 var uryddig og vanskelig å lese. Endringer (ingen endring i beregningene):
1. Én samlet figur: lastskisse, V-diagram og M-diagram stablet med samme bredde og x-akse, som i 421.051.
2. Statisk modell og lasttilfelle velges med piktogramknapper (`Piktogram.tsx`).
3. Lasten fra steg 3 vises som én linje (q = 18,55 N/mm, kilde og omregning) med «Endre» for å velge annen kombinasjon eller oppgi selv.
4. Hvert tall vises én gang: i resultattabellen. Skissen og diagrammene viser bare navn (R₁, V maks, M maks); PDF-en viser fortsatt tall i figurene.
5. Store tall i vanlig skrift med kNm i parentes: «83 462 803 Nmm (= 83,46 kNm)» (`momentTekst`). I PDF-ens hovedresultat står kNm i etiketten.
6. Resultatet oppdateres fortløpende; «Beregn»-knappen i steg 4 er fjernet.
7. PC: inndata til venstre, figur og resultat i fast høyre kolonne. Mobil: modell → figur → mål og last → resultat.
8. Figurnumre, forutsetninger og fortegnsregel er flyttet inn i «Vis beregning».

## Revisjon: egne tilfeller for fig. 24, 26 og 32 (2026-10-26)
Brukeren fant at punktlast ga feil svar: forventet R = V = F/2 uten å måtte oppgi avstand. Årsak: fig. 24, 26 og 32
var slått sammen med de generelle tilfellene (25, 27 og 33), så kalkulatoren krevde alltid a (og b), og en a-verdi
fra et annet tilfelle kunne bli stående. Formlene i motoren var kontrollert mot 421.051 og var riktige.
Rettet:
- Alle tilfellene i 421.051 fig. 21, 22, 24–27 og 31–33 er egne valg med bare figurens inndata og formler:
  24 sentrisk punktlast (F, ℓ): R = V = F/2, Mmaks = Fℓ/4 · 26 to like symmetriske (F, a, ℓ): R = V = F, Mmaks = Fa ·
  32 utkraget, punktlast ytterst (F, ℓ): R = V = F, Mmaks = Fℓ.
- Svar som ikke trenger spennvidden vises med en gang (`utenSpennvidde`): R = F/2 (fig. 24), R = F og Mmaks = Fa
  (fig. 26), R = F (fig. 32 og 33). Moment og diagrammer kommer når ℓ er fylt inn.
- a og b tømmes når brukeren bytter tilfelle (de betyr ulike ting i figurene); ℓ, q og F beholdes.
- Utkraget: Mmaks vises som tallverdi slik boka oppgir den («ved innspenningen, strekk i overkant»); fortegnet vises bare
  i diagrammet. Raden «Innspenningsmoment» (samme tall) er fjernet fra tabell og PDF.
Kontrollert i nettleser for alle 9 tilfellene mot håndregning (q = 5 N/mm, F = 10 000 N osv.), og nye tester for
fig. 24, 26, 32 og svar uten spennvidde.

## Revisjon: komplett steg 4 – flere statiske modeller (2026-10-26)

### Kildegjennomgang (421.051, versjon 4.1, sept. 2019, alle 9 sider lest)
Anvisningen inneholder: kap. 2 fritt opplagt (fig. 21–27), kap. 3 utkraget (31–33), kap. 4 innspent/fritt opplagt (41–42),
kap. 5 fritt opplagt med utkragning (51–52), kap. 6 innspent i begge ender (61–62), kap. 7 kontinuerlig med to like spenn
(71–74) og kap. 8 kontinuerlig med to ulike spenn (81–82). Generelle forutsetninger står ikke uttalt utover betegnelsene
(ℓ, F, q, R, M, V i N og m).

### Implementert og verifisert
| Modell | Figurer | Kontroll |
|---|---|---|
| Fritt opplagt | 21, 22, 24–27 | håndregning, likevekt, dM/dx = V |
| Konsoll (utkraget) | 31–33 | håndregning, likevekt, M = 0 ved fri ende |
| Med utkragning | 51, 52 | håndregning (R, Mfelt, M₂, Mx, My), likevekt |
| Kontinuerlig, to like spenn | 71–74 | håndregning, Clapeyrons tremomentligning for M₂, virtuelt arbeid (nedbøyning 0 ved R₂) |
| Kontinuerlig, to ulike spenn | 81, 82 | som over; like spenn gir samme svar som 71 og 74 |

Felles beregning: reaksjonene er bokas formler. V(x) og M(x) regnes av likevekt for delen til venstre for snittet
(`likevektSegmenter`), og testene kontrollerer at dette gir bokas Mx, Mfelt og M₂. Der V skifter fortegn legges et
punkt inn eksakt, slik at feltmomentet treffes. Største felt- og støttemoment rapporteres hver for seg.

Fortegn: boka oppgir mange størrelser som tallverdi. Kalkulatoren regner med fortegn og viser:
- R₁ i fig. 52 og R₃ i fig. 72–73 som **negative (virker nedover)**: følger av likevekt (f.eks. 7/16 + 10/16 − 1/16 = 1)
  og bokas skjærkraftdiagram.
- M₂ over midtopplager og ved R₂ (utkragning) som støttemoment (strekk i overkant).

### Ikke implementert (dokumentert, ikke gjettet)
- Fig. 23 (skrått fordelt last), kap. 4 (41–42) og kap. 6 (61–62) innspente bjelker: står i kilden, men er ikke prioritert nå.
- Flere enn to punktlaster, legg til/fjern punktlaster og jevn last + punktlast samtidig: krever superposisjon, som ikke er
  formulert i 421.051.
- Oppadrettet last, nedbøyning (krever E og I), kapasitetskontroll (Eurokode 5/3).
- Kontinuerlig bjelke: konstant EI og opplager uten setning er forutsatt (vanlig for slike tabeller, ikke uttalt i kilden).
  Mønsterlast er nevnt: last i ett felt (fig. 72) kan gi større feltmoment enn last i begge (fig. 71).

### Lastgrunnlag
Ved last fra steg 3 vises kombinasjonen med symboler og tall, f.eks. «B2, snølast ledende: g × 1,2 + s × 1,5 × 0,9
= (1,14 × 1,2) + (2,80 × 1,5 × 0,9) = 5,15 kN/m²», hvilke laster som inngår, og at vind ikke er vurdert (foreløpig).
Lastbredden fylles inn av brukeren; B/2 er bare en snarvei. Faktorene i steg 3 er ikke endret.

### Enheter
Steg 4 bruker mm og N med kNm i parentes etter brukerens tidligere beslutning (beregningsmotoren støtter også m og kN).

### Tester
`tests/statikk.test.ts` (32): alle 17 tilfeller med håndregning, likevekt, ingen NaN, M = 0 ved ender, felt-/støttemoment
med riktig fortegn, mm/N = 1000 × kN/m, null og stor last, ugyldige lengder, punktlast ved opplager og ulike posisjoner,
svar uten spennvidde, Clapeyron og virtuelt arbeid for kontinuerlige bjelker, kjeden steg 1–3 → bjelke (Røa 29°:
5,15 kN/m² × 3 600 mm → R = 55 642 N; limtredrager 18,89 kN/m → 56,67 kN), og PDF-innhold (samme resultat, ingen tomme
lastseksjoner for punktlast, R₃ nedover, felt- og støttemoment, kombinasjon). Feil funnet av testene: senket ₃ ble ikke
gjort om i PDF-en (rettet).
