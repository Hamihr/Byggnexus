# Varmetap og U-verdi

> **Relaterte artikler:** [[Energiberegning_og_Graddagstall]] | [[Excel_Prismodellering_Vinduer]] | [[INDEX]]

---

## 1. Hva er U-verdi?

**U-verdien** (også kalt varmegjennomgangskoeffisient) er et mål på hvor mye varme som strømmer gjennom en bygningsdel per tidsenhet, per arealenhet og per grads temperaturforskjell mellom inne og ute.

- **Symbol:** $U_w$ (for vinduer — *w* for *window*)
- **Enhet:** $W/(m^2 K)$
- **Tolkning:** En lav U-verdi betyr god isolasjonsevne. En høy U-verdi betyr stort varmetap.

> **Huskeregel:** Tenk på U-verdien som en "lekkasje-koeffisient" — jo lavere tall, jo tettere bygningsdel.

---

## 2. Sammenhengen mellom U-verdi og varmemotstand

U-verdien er **invers av total varmemotstand** $R_{tot}$:

$$U = \frac{1}{R_{tot}}$$

Eller, tilsvarende:

$$R_{tot} = \frac{1}{U}$$

**Enheter:**
- $U$ angis i $W/(m^2 K)$
- $R_{tot}$ angis i $m^2 K/W$

For en sammensatt bygningsdel (f.eks. en vegg med flere lag) er total varmemotstand summen av motstandene i hvert enkelt lag:

$$R_{tot} = R_{si} + R_1 + R_2 + \cdots + R_n + R_{se}$$

der $R_{si}$ og $R_{se}$ er overgangsmotstander på henholdsvis innvendig og utvendig side.

---

## 3. Viktig distinksjon: $U_g$ vs. $U_w$

Dette er en av de vanligste feilkildene i energiberegninger. Det er **kritisk** å forstå forskjellen:

### $U_g$ — Glassets U-verdi
- Gjelder **kun selve glassflaten**, uten karm eller sprosser.
- Måles under kontrollerte laboratorieforhold midt i glasset.
- Er alltid **lavere** (bedre) enn $U_w$.
- Brukes gjerne i markedsføring fordi den ser bedre ut.

### $U_w$ — Vinduets U-verdi (hele vinduet)
- Gjelder **hele vindusenheten**, inkludert:
  - Glass ($U_g$)
  - Karm og ramme
  - Sprosser og profiler
  - Kanteffekter (kuldebroer langs glassperimeteren)
- Er alltid **høyere** (dårligere) enn $U_g$ alene.
- Dette er den **reelle, vektede gjennomsnittsverdien** for hele produktet.

> **Konklusjon: Man skal ALLTID bruke $U_w$ i energiberegninger, aldri $U_g$ alene.**

---

## 4. Dokumentasjon av U-verdi

For at en $U_w$-verdi skal være gyldig i offisielle energiberegninger (f.eks. etter NS 3031 eller TEK17), må den dokumenteres på en av følgende måter:

| Dokumentasjonstype | Beskrivelse |
|---|---|
| **EPD** (Environmental Product Declaration) | Tredjeparts-verifisert produktdokumentasjon etter ISO 14025. Inneholder $U_w$, klimadata og miljøprofil. |
| **NTG-sertifikat** | Norsk Teknisk Godkjenning — uavhengig verifikasjon av produktets egenskaper. |

**Salgsprospekter og brosjyrer er ikke tilstrekkelig dokumentasjon.** Disse oppgir typisk kun $U_g$ eller beste-case-verdier som ikke reflekterer reell ytelse i prosjektet.

---

## 5. Typiske U-verdier for vinduer

| Vindustype | Typisk $U_w$ [$W/(m^2 K)$] |
|---|---|
| Enkeltglass (gammelt) | $\approx 5{,}0$ |
| Dobbeltglass (standard) | $1{,}4 – 2{,}0$ |
| 3-lags tre/PVC | $0{,}7 – 1{,}1$ |
| Passivhus (3-lags + argon/krypton) | $0{,}5 – 0{,}8$ |
| TEK17-krav (maks) | $1{,}2$ |

---

## 6. Eksamensspørsmål

1. Hva er U-verdi, og hva er enheten?
2. En bygningsdel har $R_{tot} = 4{,}5\ m^2 K/W$. Hva er U-verdien?
3. Hva er forskjellen på $U_g$ og $U_w$, og hvilken skal alltid brukes i energiberegninger?
4. Et vindu oppgir $U_g = 0{,}5\ W/(m^2 K)$ i brosjyren. Kan du bruke dette tallet direkte i en energiberegning? Begrunn svaret.
5. Hvilke to dokumentasjonstyper er gyldige for å dokumentere $U_w$ i en offisiell energiberegning?
