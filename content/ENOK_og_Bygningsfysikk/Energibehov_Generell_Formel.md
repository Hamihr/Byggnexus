# Energibehov — Generell Formel

> **Relaterte artikler:** [[Varmetap_og_Klimaskall]] | [[Varmetap_og_U_verdi]] | [[Energiberegning_og_Graddagstall]] | [[LCC_og_Kalkulasjonsrente]] | [[ENOK_Cheat_Sheet]] | [[INDEX]]

---

## 1. Den generelle formelen

For å beregne **årlig energitap** fra en bygningsdel eller et helt bygg kombineres varmetapet ($H$) med klimadataene (graddagstall):

$$\boxed{E = \frac{H \cdot GD \cdot 24}{1000}}$$

**Enhet for $E$:** $kWh/år$

---

## 2. Variabelforklaring

### $H$ — Varmetap $[W/K]$

$H$ er varmetapet i **watt per kelvin** temperaturforskjell. Det kan referere til:

| Kontekst | $H$ refererer til |
|---|---|
| Ett vindu (areal $A$) | $H = U_w \cdot A$ |
| Alle vinduer i et bygg | $H = \sum U_{w,i} \cdot A_i$ |
| Hele klimaskallet | $H = H_{tot} = H_{tr} + H_{inf} + H_{ve}$ (se [[Varmetap_og_Klimaskall]]) |
| En kuldebrostrekning | $H = \psi \cdot l$ |

Formelen fungerer likt uansett om $H$ representerer ett element eller hele bygget.

---

### $GD$ — Graddagstall $[Kd]$

Graddagstall er en klimaparameter som summerer temperaturunderskuddet gjennom hele fyringssesongen:

$$GD = \sum_{t=1}^{365} \max(17°C - T_{ute,t},\ 0)$$

Verdien varierer med geografisk beliggenhet:

| Sted | GD $[Kd]$ |
|---|---|
| Bergen | ~2 900 |
| Oslo | ~3 666 |
| Trondheim | ~3 900 |
| Tromsø | ~5 200 |

---

### Faktor $24$ — timer per døgn

Graddagstallet er definert per **døgn** (Kelvin-døgn), mens $H$ er en effekt per **sekund** (W = J/s). For å gjøre enhetene kompatible multipliseres med 24 timer/døgn:

$$[W/K] \cdot [K \cdot \text{døgn}] \cdot [24\ h/\text{døgn}] = [Wh]$$

---

### Faktor $1000$ — omregning fra Wh til kWh

$$\frac{Wh}{1000} = kWh$$

---

## 3. Enhetskontroll

$$E = \frac{\underbrace{H}_{W/K} \cdot \underbrace{GD}_{K \cdot \text{døgn}} \cdot \underbrace{24}_{h/\text{døgn}}}{\underbrace{1000}_{Wh/kWh}} = \frac{[W/K] \cdot [K \cdot \text{døgn}] \cdot [h/\text{døgn}]}{1000} = \frac{[Wh]}{1000} = [kWh]$$

---

## 4. Eksempler

### Eksempel A — Ett vindu
Et vindu med $U_w = 1{,}0\ W/(m^2 K)$ og areal $A = 2{,}0\ m^2$ i Oslo ($GD = 3666$):

$$H = U_w \cdot A = 1{,}0 \cdot 2{,}0 = 2{,}0\ W/K$$

$$E = \frac{2{,}0 \cdot 3666 \cdot 24}{1000} = \frac{175\,968}{1000} \approx 176\ kWh/år$$

### Eksempel B — Hele bygget
Et bygg med $H_{tot} = 350\ W/K$ i Oslo:

$$E = \frac{350 \cdot 3666 \cdot 24}{1000} = \frac{30\,793\,200}{1000} \approx 30\,793\ kWh/år$$

---

## 5. Kobling til spesifikt energibehov

For å normere mot BRA og sammenligne med TEK17-krav (se [[NS3031_og_TEK17]]):

$$e = \frac{E}{BRA}\ [kWh/(m^2 \cdot år)]$$

---

## 6. Eksamensspørsmål

1. Skriv opp den generelle energitapsformelen og forklar alle faktorer med enheter.
2. Hvorfor er faktoren 24 nødvendig i formelen?
3. Et tak har $U = 0{,}15\ W/(m^2 K)$ og areal $80\ m^2$. Beregn årlig energitap i Oslo.
4. Hva er forskjellen på å bruke $H = U_w \cdot A$ og $H = H_{tot}$ i formelen?
5. Beregn spesifikt energibehov for Eksempel B over, dersom $BRA = 200\ m^2$.
