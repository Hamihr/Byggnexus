# Energiberegning og Graddagstall

> **Relaterte artikler:** [[Varmetap_og_U_verdi]] | [[Excel_Prismodellering_Vinduer]] | [[INDEX]]

---

## 1. Hva er Graddagstall?

**Graddagstall (GD)** er et klimatall som komprimerer to faktorer til én størrelse:
1. **Temperaturforskjell** mellom innetemperatur og utetemperatur
2. **Tid** (antall dager med oppvarmingsbehov gjennom året)

Dette gjør det mulig å sammenligne energibehov på tvers av klimasoner og beregne årlig varmetap med én enkel formel.

- **Enhet:** Kelvindager (Kd) — tilsvarende $°C \cdot \text{dager}$
- **Referansetemperatur:** Typisk $17°C$ (temperaturen der oppvarmingsbehovet begynner)

### Formel for graddagstall:

$$GD = \sum_{t=1}^{365} \max(17°C - T_{ute,t},\ 0)$$

Der $T_{ute,t}$ er gjennomsnittlig utetemperatur for dag $t$.

> **Tolkning:** GD = 3666 Kd (Oslo) betyr at summen av alle daglige temperaturunderskudd gjennom et år er 3666 grad dager. Et kaldere klima gir høyere GD.

---

## 2. Energitaps formel per m² vindu

Ved å kombinere U-verdi med graddagstall kan vi beregne **årlig energitap per kvadratmeter vindu**:

$$E = \frac{U_w \cdot GD \cdot 24}{1000}$$

**Forklaring av faktorene:**
- $U_w$ — U-verdi for vinduet $[W/(m^2 K)]$
- $GD$ — Graddagstall for stedet $[Kd]$
- $24$ — Omregning fra dager til timer (24 timer/dag), siden $U_w$ er per sekund og $GD$ er per dag
- $1000$ — Omregning fra Wh til kWh ($1\ kWh = 1000\ Wh$)

**Enhet for $E$:** $kWh/(m^2 \cdot \text{år})$

---

## 3. Kontrollregnings-eksempel (Oslo)

**Gitte data:**
- $U_w = 1{,}0\ W/(m^2 K)$
- $GD = 3666\ Kd$ (Oslo)

**Beregning:**

$$E = \frac{1{,}0 \cdot 3666 \cdot 24}{1000} = \frac{87\,984}{1000} \approx 88\ kWh/m^2$$

**Tolkning:** Et vindu med $U_w = 1{,}0$ i Oslo slipper ut ca. **88 kWh per kvadratmeter vindu per år** kun gjennom konduksjon (varmeledning). Dette tilsvarer om lag 9 liter fyringsolje per m² vindu per år.

---

## 4. Besparelsesberegning ved utskifting

Dersom man bytter fra et gammelt vindu ($U_{gammel}$) til et nytt ($U_{ny}$), beregnes besparelsen slik:

$$\Delta E = \frac{(U_{gammel} - U_{ny}) \cdot GD \cdot 24}{1000}\ [kWh/m^2]$$

**Eksempel:** Bytte fra $U_w = 2{,}0$ til $U_w = 0{,}8$ i Oslo:

$$\Delta E = \frac{(2{,}0 - 0{,}8) \cdot 3666 \cdot 24}{1000} = \frac{1{,}2 \cdot 87\,984}{1000} \approx 105{,}6\ kWh/m^2$$

---

## 5. Prosjekteringsdata (Oslo-caset)

Følgende verdier brukes som grunnlag for alle beregninger i dette prosjektet:

| Parameter | Verdi | Enhet |
|---|---|---|
| Graddagstall (GD) | 3 666 | Kd |
| Energipris | 1,2 | kr/kWh |
| Analyseperiode | 30 | år |
| Referansetemperatur | 17 | °C |

### Livssykluskostnad (LCC) per m² vindu

Total energikostnad over analyseperioden per m² vindu:

$$LCC = E \cdot \text{Energipris} \cdot \text{Analyseperiode}$$

$$LCC = 88\ kWh/m^2 \cdot 1{,}2\ kr/kWh \cdot 30\ år = 3\,168\ kr/m^2$$

Dette betyr at et vindu med $U_w = 1{,}0$ koster over 3 000 kr/m² i oppvarmingskostnader alene over 30 år — kun grunnet varmetap gjennom glasset.

---

## 6. Eksamensspørsmål

1. Hva måler graddagstall (GD), og hva er enheten?
2. Hvorfor er faktoren 24 med i energitapsformelen $E = U_w \cdot GD \cdot 24 / 1000$?
3. Et vindu med $U_w = 0{,}8\ W/(m^2 K)$ monteres i Oslo (GD = 3666). Beregn energitapet per m² per år.
4. Et gammelt vindu ($U_w = 2{,}0$) byttes ut med et nytt ($U_w = 0{,}9$). Hva er den årlige energibesparelsen per m² i Oslo?
5. Beregn LCC-kostnaden over 30 år for vinduet i spørsmål 3 (energipris 1,2 kr/kWh).
