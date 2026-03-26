# Fordrøyning — Volumberegning

> **Relaterte artikler:** [[Fordroyning_og_Magasinering]] | [[LOH_3_Trinnsstrategi]] | [[Rasjonell_Formel_Dimensjonering]] | [[LOH_Cheat_Sheet]] | [[INDEX]]

---

## 1. Prinsipp

Et fordrøyningsmagasin fungerer som en buffer mellom en stor kortvarig nedbørtopp og et jevnt, kontrollert utslipp. Volumet bestemmes av **differansen** mellom alt vannet som renner inn og alt som slippes ut i løpet av nedbørhendelsen.

---

## 2. Formel for magasinstørrelse

$$\boxed{V_{fordr\phi yning} = V_{inn} - V_{ut}}$$

---

## 3. Inngående volum

$$\boxed{V_{inn} = Q_{dim} \cdot T}$$

Der:
- $Q_{dim}$ = dimensjonerende tilrenning fra den rasjonelle formelen $[l/s]$ — se [[Rasjonell_Formel_Dimensjonering]]
- $T$ = konsentrasjonstiden $[s]$ — varigheten av den dimensjonerende nedbørhendelsen

**Enhet:** $[l/s] \cdot [s] = [l]$

---

## 4. Utgående volum

$$V_{ut} = Q_{ut} \cdot T$$

Der:
- $Q_{ut}$ = tillatt utslippsrate fra magasinet $[l/s]$ — fastsatt av kommunen
- $T$ = samme konsentrasjonstid som for $V_{inn}$

---

## 5. Samlet formel

$$V_{fordr\phi yning} = (Q_{dim} - Q_{ut}) \cdot T$$

---

## 6. Konsentrasjonstiden $T$

Konsentrasjonstiden er den tiden det tar for vann fra det fjerneste punktet i nedbørfeltet å nå utløpspunktet. Den bestemmer hvilken varighet man leser av på IVF-kurven.

### Tommelfingerregel for små tiltak

> For nedbørfelt under ca. $0{,}5\ ha$ settes:
>
> $$T = 15\ \text{min} = 900\ \text{sekunder}$$

**Begrunnelse:** Konservativ antagelse som er på sikker side for tette urbane flater. For større eller langstrakte felt bør $T$ beregnes eksplisitt (f.eks. med Kirpich-formelen).

---

## 7. Komplett beregningseksempel

**Gitte data:**
- Takflate: $A = 600\ m^2 = 0{,}06\ ha$, $C_i = 0{,}90$
- 5-årsregn (15 min), Oslo: $I = 130\ l/(s \cdot ha)$
- Klimafaktor: $K_f = 1{,}25$
- Tillatt utslipp: $Q_{ut} = 2{,}0\ l/s$
- Konsentrasjonstid: $T = 15\ min = 900\ s$

**Steg 1 — Dimensjonerende tilrenning:**

$$Q_{dim} = C_i \cdot A_i \cdot I \cdot K_f = 0{,}90 \cdot 0{,}06 \cdot 130 \cdot 1{,}25 = 8{,}775\ l/s$$

**Steg 2 — Inngående volum:**

$$V_{inn} = 8{,}775 \cdot 900 = 7\,898\ l$$

**Steg 3 — Utgående volum:**

$$V_{ut} = 2{,}0 \cdot 900 = 1\,800\ l$$

**Steg 4 — Fordrøyningsvolum:**

$$V_{fordr\phi yning} = 7\,898 - 1\,800 = 6\,098\ l \approx 6{,}1\ m^3$$

---

## 8. Dimensjonering av kassetter

Prefabrikkerte plastkassetter (f.eks. Wavin Q-Bic) har en **voidandel** $\phi$ som angir andelen effektivt lagringsvolum:

$$V_{kassett} = \frac{V_{fordr\phi yning}}{\phi}$$

Med typisk $\phi = 0{,}95$:

$$V_{kassett} = \frac{6{,}1}{0{,}95} \approx 6{,}4\ m^3$$

---

## 9. Eksamensspørsmål

1. Skriv opp formelen for fordrøyningsvolum og forklar hvert ledd.
2. Hva betyr konsentrasjonstid $T$, og hvilken tommelfingerregel brukes for små felt?
3. En parkeringsplass ($A = 1\,000\ m^2$, $C_i = 0{,}90$) skal fordrøyes. $I = 130\ l/(s \cdot ha)$, $K_f = 1{,}25$, $Q_{ut} = 3{,}0\ l/s$. Beregn nødvendig fordrøyningsvolum.
4. Hva er voidandel, og hvorfor er det viktig å ta hensyn til den ved kassettdimensjonering?
5. Hva skjer med $V_{fordr}$ dersom $Q_{ut}$ økes fra 2 til 5 l/s?
