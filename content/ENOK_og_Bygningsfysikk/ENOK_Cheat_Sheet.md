# ENØK — Cheat Sheet

> **Alle formler, enheter og tommelfingerregler på én side**
> Relaterte artikler: [[Varmetap_og_U_verdi]] | [[Energiberegning_og_Graddagstall]] | [[Kuldebroer]] | [[NS3031_og_TEK17]] | [[INDEX]]

---

## Formler

| Navn | Formel | Enhet for svar |
|---|---|---|
| U-verdi fra motstand | $U = \dfrac{1}{R_{tot}}$ | $W/(m^2 K)$ |
| Varmemotstand | $R_{tot} = \dfrac{1}{U}$ | $m^2 K/W$ |
| Graddagstall | $GD = \sum \max(17°C - T_{ute},\ 0)$ | Kd |
| Energitap per m² vindu | $E = \dfrac{U_w \cdot GD \cdot 24}{1000}$ | $kWh/(m^2 \cdot år)$ |
| Besparelse ved utskifting | $\Delta E = \dfrac{(U_{gammel} - U_{ny}) \cdot GD \cdot 24}{1000}$ | $kWh/(m^2 \cdot år)$ |
| LCC energikostnad | $LCC = E \cdot p \cdot n$ | $kr/m^2$ |
| Linjeformet kuldebro | $Q_\psi = \psi \cdot l \cdot \Delta T$ | $W$ |
| Punktformet kuldebro | $Q_\chi = \chi \cdot n \cdot \Delta T$ | $W$ |
| Total varmetransm. | $H_T = \sum U_i A_i + \sum \psi_j l_j + \sum \chi_k n_k$ | $W/K$ |
| Transmisjonsenergitap | $Q_T = \dfrac{H_T \cdot GD \cdot 24}{1000}$ | $kWh/år$ |
| Overflatetemperaturkrav | $f_{Rsi} = \dfrac{T_{si} - T_e}{T_i - T_e} \geq 0{,}80$ | $-$ |

---

## Enheter — hurtigoversikt

| Størrelse | Enhet |
|---|---|
| U-verdi | $W/(m^2 K)$ |
| Varmemotstand $R$ | $m^2 K/W$ |
| Graddagstall GD | Kd (Kelvindager) |
| Energitap $E$ | $kWh/(m^2 \cdot år)$ |
| $\psi$-verdi (kuldebro) | $W/(m \cdot K)$ |
| $\chi$-verdi (kuldebro) | $W/K$ |
| $H_T$ | $W/K$ |

---

## TEK17 minstekrav

| Bygningsdel | Maks $U_w$ |
|---|---|
| Yttervegg | $0{,}22\ W/(m^2 K)$ |
| Tak | $0{,}18\ W/(m^2 K)$ |
| Gulv mot grunn | $0{,}18\ W/(m^2 K)$ |
| Vindu/dør | $1{,}2\ W/(m^2 K)$ |
| Lekkasjetall | $q_{50} \leq 1{,}5\ m^3/(h \cdot m^2)$ |

---

## Prosjekteringsdata — Oslo-caset

| Parameter | Verdi |
|---|---|
| Graddagstall GD | 3 666 Kd |
| Energipris | 1,2 kr/kWh |
| Analyseperiode | 30 år |
| Referansetemperatur | 17 °C |

---

## Tommelfingerregler

- **Alltid $U_w$**, aldri $U_g$ alene i energiberegninger
- **U-dokumentasjon:** EPD eller NTG-sertifikat — ikke brosjyrer
- $R$-verdier **adderes** i serie; $U$-verdier gjør **ikke** det
- Et utvendig hjørne har **negativ** $\psi$ (termisk gevinst)
- $f_{Rsi} \geq 0{,}80$ kreves for å unngå kondens
- Faktor **24** i energiformelen: omregner dager → timer
- Faktor **1000** i energiformelen: omregner Wh → kWh

---

## Kontrolleksempel — huske ved eksamen

$$E = \frac{U_w \cdot GD \cdot 24}{1000} = \frac{1{,}0 \cdot 3666 \cdot 24}{1000} = 88\ kWh/m^2$$

$$LCC = 88 \cdot 1{,}2 \cdot 30 = 3\,168\ kr/m^2$$

---

## Husketeknikker for formler

### "U gange klima gange timer, del på 1000"
$$E = \underbrace{U_w}_{\text{ytelse}} \cdot \underbrace{GD}_{\text{klima}} \cdot \underbrace{24}_{\text{timer}} / \underbrace{1000}_{\text{Wh→kWh}}$$

### "Ledning + Lekkasje + Luft"
$$H_{tot} = \underbrace{H_{tr}}_{\text{Ledning}} + \underbrace{H_{inf}}_{\text{Lekkasje}} + \underbrace{H_{ve}}_{\text{Luft}}$$

### U og R — "de er hverandres inverse, som en brøk snudd"
$$U = \frac{1}{R} \qquad R = \frac{1}{U}$$
R-verdier **adderes**. U-verdier gjør ikke det — gå alltid via R.

### PERT — "Lav + fire·Typisk + Høy, del på 6"
$$E = \frac{L + 4T + H}{6} \qquad \text{(vektene er 1–4–1, sum=6)}$$

### Kuldebroenheter — "størrelsen på "objektet" bestemmer enheten"
- Flate → per m² → $W/(m^2 K)$ (U-verdi)
- Kant/linje → per m → $W/(m \cdot K)$ ($\psi$)
- Punkt → per stk → $W/K$ ($\chi$)
