# Trippelanslag og Forventningsverdi (PERT)

> **Relaterte artikler:** [[Risikoavsetning_og_Budsjett]] | [[WBS_og_Dynamisk_Excel]] | [[INDEX]]

---

## 1. Hva er PERT-estimering?

**PERT** (Program Evaluation and Review Technique) er en metode for kostnadsestimering under usikkerhet. I stedet for ett anslag brukes **tre anslag** som fanger opp usikkerhetsbredden.

---

## 2. De tre anslagene

| Symbol | Navn | Også kalt | Beskrivelse |
|---|---|---|---|
| $L$ | **Lavt anslag** | P10 | Alt går bra — beste realistiske utfall |
| $T$ | **Typisk anslag** | Mest sannsynlig | Toppen av fordelingen — normalforløp |
| $H$ | **Høyt anslag** | P90 | Realistisk worst-case — mye går galt |

---

## 3. Forventningsverdi

$$\boxed{E = \frac{L + 4T + H}{6}}$$

- $E$ = **Forventningsverdi** — det statistisk korrekte budsjettet
- Vektingen **1 – 4 – 1** (sum = 6) gir det typiske anslaget fire ganger mer vekt
- For en høyreskjev fordeling vil alltid $E > T$

---

## 4. Høyreskjev sannsynlighetsfordeling

I byggeprosjekter er kostnadsfordelingen **høyreskjev**:

- Det finnes en **fast nedre grense** — man kan ikke bruke negative ressurser
- Det finnes **nesten ingen øvre grense** — forsinkelser, materialstigning og uforutsette forhold kan alltid drive kostnaden høyere

**Konsekvens:** Forventningsverdien trekkes alltid til høyre for det typiske anslaget. Et budsjett satt lik $T$ vil systematisk sprekke.

---

## 5. Eksempel

| Anslag | Verdi |
|---|---|
| $L$ (P10) | 180 000 kr |
| $T$ (mest sannsynlig) | 240 000 kr |
| $H$ (P90) | 360 000 kr |

$$E = \frac{180\,000 + 4 \cdot 240\,000 + 360\,000}{6} = \frac{1\,500\,000}{6} = 250\,000\ \text{kr}$$

---

## 6. Eksamensspørsmål

1. Skriv opp PERT-formelen og forklar alle variablene.
2. Hva betyr P10 og P90?
3. Hvorfor er $E$ alltid høyere enn $T$ i et høyreskjevt prosjekt?
4. Beregn $E$ for $L = 50\,000$, $T = 80\,000$, $H = 140\,000$ kr.
