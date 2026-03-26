# LOH — Cheat Sheet

> **Alle formler, enheter og tommelfingerregler på én side**
> Relaterte artikler: [[Den_Rasjonelle_Formel]] | [[Tre_Trinns_Strategien]] | [[Fordroyning_og_Magasinering]] | [[IVF_kurver_og_NEVINA]] | [[INDEX]]

---

## Formler

| Navn | Formel | Enhet for svar |
|---|---|---|
| Dimensjonerende vannføring | $Q_{dim} = C_i \cdot A_i \cdot I \cdot K_f$ | $l/s$ |
| Justert intensitet | $I_{dim} = I_{NEVINA} \cdot K_f$ | $l/(s \cdot ha)$ |
| Inngående volum | $V_{inn} = Q_{dim} \cdot T$ | $l$ |
| Utgående volum | $V_{ut} = Q_{ut} \cdot T$ | $l$ |
| Fordrøyningsvolum | $V_{fordr} = (Q_{dim} - Q_{ut}) \cdot T$ | $l$ |
| Kassettstørrelse | $V_{kassett} = V_{fordr} / \phi$ | $m^3$ |
| Utstrømning blende | $Q_{ut} = C_d \cdot A_{blende} \cdot \sqrt{2g \cdot h}$ | $l/s$ |

---

## Enheter — hurtigoversikt

| Størrelse | Enhet |
|---|---|
| $Q_{dim}$, $Q_{ut}$ | $l/s$ |
| $A_i$ (areal) | $ha$ (1 ha = 10 000 m²) |
| $I$ (nedbørsintensitet) | $l/(s \cdot ha)$ |
| $V$ (volum) | $l$ eller $m^3$ (1 m³ = 1 000 l) |
| $T$ (konsentrasjonstid) | $s$ (sekunder) |
| $k$ (infiltrasjonskapasitet) | $m/s$ |

---

## Avrenningskoeffisienter $C_i$

| Overflate | Typisk $C_i$ |
|---|---|
| Asfalt / betong / takflate | $0{,}85 – 0{,}95$ |
| Grus | $0{,}40 – 0{,}60$ |
| Gresslette / park | $0{,}10 – 0{,}35$ |
| Skog / naturmark | $0{,}05 – 0{,}20$ |
| Regnbed | $< 0{,}10$ |

---

## Klimafaktor $K_f$

| Tidshorisont | $K_f$ |
|---|---|
| 2021–2050 | $1{,}2$ |
| 2051–2100 | $1{,}4$ |
| Standard (ukjent horisont) | $1{,}25$ |

---

## Tre-trinns strategien — oppsummert

| Trinn | Hendelse | Tiltak |
|---|---|---|
| 1 | Normalregn (≤ 1 år) | Infiltrer: regnbed, grønt tak, permeabelt dekke |
| 2 | 5-årsregn | Fordrøy: kassetter, basseng |
| 3 | 100-årsregn | Flomvei: vei, grøntdrag, hev sokkel |

---

## Tommelfingerregler

- **Konsentrasjonstid** for felt < 0,5 ha: $T_c = 15\ min = 900\ s$
- **Infiltrasjonskapasitet** ukjent grøntareal: $k = 10^{-5}\ m/s$
- **God infiltrasjonskapasitet:** $k > 10^{-3}\ m/s$ (sand/grus)
- **Voidandel** i kassetter: typisk $\phi = 0{,}95$ (95 %)
- $1\ ha = 10\,000\ m^2$ — husk alltid å konvertere fra m² til ha!
- $Q_{dim}$ = TILRENNING, $Q_{ut}$ = UTSLIPP — fordrøyning = differansen

---

## Prosjekteringsdata — Oslo-caset

| Parameter | Verdi |
|---|---|
| Nedbørsintensitet (5-år, 15 min) | $I = 130\ l/(s \cdot ha)$ |
| Klimafaktor | $K_f = 1{,}25$ |
| Konsentrasjonstid (standard) | $T = 15\ min = 900\ s$ |

---

## Kontrolleksempel — huske ved eksamen

**Takflate 500 m², $C_i = 0{,}90$, $K_f = 1{,}25$, $Q_{ut} = 1{,}5\ l/s$:**

$$A_i = 500\ m^2 = 0{,}05\ ha$$

$$Q_{dim} = 0{,}90 \cdot 0{,}05 \cdot 130 \cdot 1{,}25 = 7{,}3\ l/s$$

$$V_{fordr} = (7{,}3 - 1{,}5) \cdot 900 = 5\,220\ l \approx 5{,}2\ m^3$$

---

## Husketeknikker for formler

### "Koeff × areal(ha) × intensitet × klima"
$$Q_{dim} = \underbrace{C_i}_{\text{Koeff}} \cdot \underbrace{A_i}_{\text{areal(ha)}} \cdot \underbrace{I}_{\text{intensitet}} \cdot \underbrace{K_f}_{\text{klima}}$$
**Viktig:** A må alltid være i **ha** — del m² på 10 000!

### "Inn minus ut, ganger tid"
$$V_{fordr} = (\underbrace{Q_{dim}}_{\text{inn}} - \underbrace{Q_{ut}}_{\text{ut}}) \cdot \underbrace{T}_{\text{tid}}$$
$T = 900\ s$ for små felt (under 0,5 ha).

### Hard vs. grønn overflate — $C_i$
- **Nær 1** = hard, tett (tak, asfalt) — nesten alt renner av
- **Nær 0** = grønt, porøst (skog, regnbed) — nesten alt infiltrerer

### Tre-trinn i én setning
**"Infiltrer det du kan, fordrøy det du ikke kan, planlegg flomvei for resten."**

### Enhetskontroll rasjonell formel
$$[C_i] \cdot [ha] \cdot \left[\frac{l}{s \cdot ha}\right] \cdot [-] = \left[\frac{l}{s}\right] \checkmark$$
