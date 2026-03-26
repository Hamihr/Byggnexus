# IVF-kurver og NEVINA

> **Relaterte artikler:** [[Den_Rasjonelle_Formel]] | [[Tre_Trinns_Strategien]] | [[LOH_Cheat_Sheet]] | [[INDEX]]

---

## 1. Hva er IVF-kurver?

**IVF** står for **Intensitet–Varighet–Frekvens**. En IVF-kurve viser sammenhengen mellom:

- **Intensitet** ($I$): hvor hardt det regner $[l/(s \cdot ha)]$ eller $[mm/time]$
- **Varighet** ($D$): hvor lenge nedbørshendelsen varer $[min]$
- **Frekvens / returperiode** ($T$): gjennomsnittlig antall år mellom hendelser av denne størrelsen $[år]$

**Intuisjonen:** Et kortvarig kraftig regnbyge gir høyere intensitet enn en lang, jevn regnperiode. Samtidig — jo sjeldnere hendelsen er, jo kraftigere er den.

---

## 2. Returperiode (gjentaksintervall)

Returperioden $T$ sier *ikke* at hendelsen skjer nøyaktig hvert $T$-te år. Det er en **statistisk sannsynlighet**:

$$P(\text{overskrides i ett gitt år}) = \frac{1}{T}$$

| Returperiode | Sannsynlighet per år | Typisk bruksområde |
|---|---|---|
| 2 år | 50 % | Dimensjonering av sluk og takrenner |
| 5 år | 20 % | Trinn 2 i tre-trinns strategien |
| 10 år | 10 % | Gater og overvannsrør |
| 100 år | 1 % | Trinn 3 (flomveier), underjordiske anlegg |

> **Viktig:** En 100-årsflom kan godt inntreffe to år på rad — returperioden er et gjennomsnitt, ikke en garanti.

---

## 3. NEVINA — Norges vassdrags- og energidirektorats verktøy

**NEVINA** (Nedbør–Vanning–Avrenning) er NVE og met.nos nettbaserte verktøy for å hente stedsspesifikke IVF-data for norske lokasjoner.

### Slik bruker du NEVINA:

1. Gå til NVEs nettsider og finn NEVINA-kartverktøyet.
2. Klikk på eller søk opp din lokasjon (f.eks. "Oslo sentrum").
3. Velg ønsket **returperiode** (f.eks. 5 år) og **varighet** (f.eks. 15 min).
4. Les av intensiteten $I$ i $l/(s \cdot ha)$.

### Eksempel — Oslo, 5-årsregn:

| Varighet | Intensitet $I$ $[l/(s \cdot ha)]$ |
|---|---|
| 5 min | $\approx 200$ |
| 10 min | $\approx 160$ |
| **15 min** | $\approx 130$ |
| 30 min | $\approx 90$ |
| 60 min | $\approx 60$ |

> **Tommelfingerregel:** For standard dimensjonering av urban overvannshåndtering i Oslo brukes **$I = 130\ l/(s \cdot ha)$** (5-årsregn, 15 min varighet).

---

## 4. Dimensjonerende varighet = konsentrasjonstid

Den intensiteten man skal bruke i den rasjonelle formelen tilsvarer regnet med varighet lik **konsentrasjonstiden** $T_c$ for nedbørfeltet.

**Hvorfor?**

- Nedbør kortere enn $T_c$: Feltet rekker ikke å bidra fullt ut → lavere $Q_{dim}$
- Nedbør lengre enn $T_c$: Intensiteten er lavere → lavere $Q_{dim}$
- Nedbør lik $T_c$: Gir den **høyeste kombinerte** vannføringen → dimensjonerende

$$\text{Velg } I \text{ fra IVF-kurven der varighet} = T_c$$

For de fleste mindre urbane felt er $T_c = 15\ min$ (tommelfingerregelen), og man leser av $I$ ved 15 minutters varighet.

---

## 5. Klimajustering med $K_f$

Historiske IVF-data fra NEVINA er basert på observasjoner fra perioden 1960–2010. Klimaendringer forventes å øke nedbørsintensitetene i fremtiden. Derfor multipliseres $I$ med klimafaktoren $K_f$ (se [[Den_Rasjonelle_Formel]]).

**Justert intensitet:**

$$I_{dim} = I_{NEVINA} \cdot K_f$$

**Eksempel:**
$$I_{dim} = 130 \cdot 1{,}25 = 162{,}5\ l/(s \cdot ha)$$

---

## 6. Fra IVF til den rasjonelle formelen — steg for steg

1. **Finn lokasjon** og les av $I$ fra NEVINA for ønsket returperiode og varighet $= T_c$
2. **Multipliser** med $K_f$ → $I_{dim}$
3. **Bestem** $C_i$ for overflatetypen
4. **Mål** arealet $A_i$ fra kart $[ha]$
5. **Sett inn** i formelen: $Q_{dim} = C_i \cdot A_i \cdot I_{dim}$

---

## 7. Eksamensspørsmål

1. Hva betyr det at et regnvær har 10 års returperiode?
2. Hvorfor er det den nedbørvarigheten som tilsvarer konsentrasjonstiden som er dimensjonerende?
3. Du har et nedbørfelt der $T_c = 20\ min$. Hvilken varighet skal du lese av på IVF-kurven?
4. Hvorfor er historiske IVF-data ikke tilstrekkelig for fremtidig dimensjonering av permanente konstruksjoner?
5. Hva er forskjellen på $I$ direkte fra NEVINA og $I_{dim}$ brukt i den rasjonelle formelen?
