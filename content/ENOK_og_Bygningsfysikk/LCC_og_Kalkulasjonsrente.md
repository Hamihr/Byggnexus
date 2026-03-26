# LCC og Kalkulasjonsrente

> **Relaterte artikler:** [[Energiberegning_og_Graddagstall]] | [[Energibehov_Generell_Formel]] | [[Excel_Prismodellering_Vinduer]] | [[ENOK_Cheat_Sheet]] | [[INDEX]]

---

## 1. Hva er LCC?

**LCC** (Life Cycle Cost / Livssykluskostnader) er den **totale kostnaden** av et tiltak eller et produkt over hele dets levetid — ikke bare innkjøpsprisen.

For et energitiltak (f.eks. vindusbytte) inkluderer LCC:

| Kostnadskomponent | Beskrivelse |
|---|---|
| **Investeringskostnad** | Innkjøp og montering |
| **Energikostnader** | Løpende strøm-/varmekostnader over levetiden |
| **Vedlikeholdskostnader** | Periodisk vedlikehold og utskifting av deler |
| **Restverdi** | Eventuell gjenbruksverdi ved levetidsslutt (negativ kostnad) |

### Formål

LCC brukes til å svare på spørsmålet:

> *"Er det lønnsomt å investere 50 000 kr i et bedre vindu, når besparelsen er 2 000 kr/år i energi?"*

Svaret avhenger av hvilken **kalkulasjonsrente** man legger til grunn.

---

## 2. Nåverdi (NV)

**Nåverdi** (også kalt netto nåverdi eller present value) er et verktøy for å sammenligne kostnader og besparelser som skjer på ulike tidspunkter. Grunnprinsippet:

> **100 kr i dag er mer verdt enn 100 kr om 10 år.**

Dette skyldes to faktorer:
1. **Alternativkostnad:** 100 kr investert i dag kan vokse til mer enn 100 kr om 10 år
2. **Risiko:** En fremtidig innsparing er mer usikker enn en sikker kostnad i dag

### Nåverdiformelen for en uniform årlig besparelse

Dersom et tiltak gir en **konstant årlig besparelse** $B$ over $n$ år:

$$NV = B \cdot \frac{(1+r)^n - 1}{r \cdot (1+r)^n}$$

Der:
- $NV$ = nåverdi av samlede besparelser $[kr]$
- $B$ = årlig besparelse $[kr/år]$
- $r$ = kalkulasjonsrente (desimal, f.eks. 0,04 for 4 %)
- $n$ = analyseperiode $[\text{år}]$

Faktoren $\dfrac{(1+r)^n - 1}{r \cdot (1+r)^n}$ kalles **annuitetsfaktoren** og er tabulert i finans- og ingeniørhåndbøker.

### Lønnsomhetskriterium

$$\text{Tiltak er lønnsomt hvis:}\quad NV - I > 0$$

Der $I$ er investeringskostnaden. Dersom nåverdien av alle fremtidige besparelser overstiger investeringen, er tiltaket lønnsomt.

---

## 3. Kalkulasjonsrente

**Kalkulasjonsrente** ($r$) er den renten man bruker for å diskontere fremtidige kostnader og besparelser til nåtidsverdier. Den reflekterer:
- Forventet avkastning på alternativ plassering av kapitalen
- Prosjektets risiko
- Tidspreferanse (man foretrekker å motta penger nå fremfor senere)

Typiske kalkulasjonsrenter i norsk byggsector:

| Sammenheng | Typisk $r$ |
|---|---|
| Offentlige bygg (statlig) | 4 % (Finansdepartementets krav) |
| Private prosjekter | 6–10 % |
| Energiøkonomiske analyser | Se nedenfor |

---

## 4. Relativ energiprisvekst

I energiberegninger kompliseres kalkulasjonsrenten av at **strømprisene forventes å stige raskere enn generell inflasjon** over tid. Dette fenomenet kalles **relativ energiprisvekst**.

### Effektiv kalkulasjonsrente for energitiltak

Dersom:
- $r$ = nominell kalkulasjonsrente (f.eks. 6 %)
- $p$ = forventet relativ energiprisvekst per år (f.eks. 2 %)

Er den **effektive kalkulasjonsrenten** for energitiltak lavere:

$$r_{eff} \approx r - p$$

**Eksempel:** Med $r = 6\ \%$ og $p = 2\ \%$ er $r_{eff} \approx 4\ \%$

### Intuisjonen

> Høyere forventet energiprisvekst → fremtidige energibesparelser er mer verdt → en lavere effektiv rente → tiltaket ser mer lønnsomt ut.

Det er derfor energiøkonomiske tiltak (som godt isolerte vinduer) blir **mer attraktive** i scenarioer med høy energiprisvekst.

---

## 5. Forenklet LCC-beregning

For en rask vurdering uten fullt nåverdiregnskap kan man bruke den forenklede formelen fra prosjekteringsdata (brukt i Oslo-caset):

$$LCC_{forenklet} = E \cdot p_{energi} \cdot n$$

Der:
- $E$ = årlig energibesparelse $[kWh/m^2 \cdot år]$
- $p_{energi}$ = energipris $[kr/kWh]$
- $n$ = analyseperiode $[\text{år}]$

**Merk:** Denne metoden tar **ikke** hensyn til diskontering eller energiprisvekst. Den gir et konservativt (for lavt) estimat av lønnsomheten ved høy energiprisvekst.

---

## 6. Eksamensspørsmål

1. Hva er LCC, og hvilke fire kostnadskomponenter inngår typisk?
2. Forklar med egne ord hva nåverdi betyr, og hvorfor 100 kr i dag er mer verdt enn 100 kr om 10 år.
3. Et tiltak koster 80 000 kr å investere og gir 5 000 kr/år i energibesparelse over 30 år. Er det lønnsomt med $r = 4\ \%$? (Hint: annuitetsfaktor for $r=4\ \%$, $n=30$ er ca. 17,3)
4. Hva er relativ energiprisvekst, og hvordan påvirker den kalkulasjonsrenten i energianalyser?
5. Hvorfor gir den forenklede LCC-formelen et konservativt estimat?
