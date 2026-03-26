# Risikobegrepet og Risikomatrisen

> **Relaterte artikler:** [[Risikovurdering_Nivaer_og_NS5815]] | [[INDEX]]

---

## 1. Definisjon av risiko

**Risiko** er et produkt av to faktorer — sannsynlighet og konsekvens:

$$\boxed{R = S \cdot K}$$

| Symbol | Størrelse | Typisk skala |
|---|---|---|
| $R$ | **Risiko** / Risikonivå | Produkt av $S \cdot K$ |
| $S$ | **Sannsynlighet** for at en uønsket hendelse inntreffer | 1–5 |
| $K$ | **Konsekvens** dersom hendelsen inntreffer | 1–5 |

> **Intuisjonen:** En hendelse med høy sannsynlighet men liten konsekvens kan ha samme risikonivå som en hendelse med lav sannsynlighet men katastrofal konsekvens. Begge krever tiltak, men av ulik type.

---

## 2. Risikomatrisen

Risikomatrisen er et visuelt verktøy som plasserer hendelser i en 5×5-tabell basert på $S$ og $K$. Fargesonene angir akseptabilitet:

```
K →       1         2         3         4         5
        Ubetyd.   Liten    Moderat    Stor    Katastrofal
S ↓
5 Svært     5        10        15        20        25
  sannsynlig
4 Sannsynlig 4         8        12        16        20
3 Mulig      3         6         9        12        15
2 Lite       2         4         6         8        10
  sannsynlig
1 Usannsynlig 1        2         3         4         5
```

**Fargekoder (typisk):**
- 🟢 **Grønn** ($R$ = 1–4): Akseptabel risiko — løpende oppfølging
- 🟡 **Gul** ($R$ = 5–9): Risiko som bør reduseres — tiltak vurderes
- 🔴 **Rød** ($R$ = 10–25): Uakseptabel risiko — tiltak **kreves** før arbeidet starter

---

## 3. Sannsynlighetsskala (1–5)

| Verdi | Betegnelse | Beskrivelse | Eksempel |
|---|---|---|---|
| 1 | **Usannsynlig** | Skjer sjelden eller aldri | Jordskjelv på byggeplass |
| 2 | **Lite sannsynlig** | Kan skje, men uvanlig | Alvorlig fall fra stillas |
| 3 | **Mulig** | Skjer av og til | Støtskade ved maskinarbeid |
| 4 | **Sannsynlig** | Forventes å skje | Støv-/støyeksponering |
| 5 | **Svært sannsynlig** | Skjer regelmessig | Ergonomisk belastning |

---

## 4. Konsekvenskala (1–5)

| Verdi | Betegnelse | Helse | Miljø | Materielle verdier |
|---|---|---|---|---|
| 1 | **Ubetydelig** | Ingen skade | Ingen påvirkning | Neglisjerbar kostnad |
| 2 | **Liten** | Lettere skade | Kortvarig lokalpåvirkning | < 5 % budsjett |
| 3 | **Moderat** | Medisinsk behandling | Reversibel skade | 5–15 % budsjett |
| 4 | **Stor** | Alvorlig skade / sykefravær | Varig skade | 15–30 % budsjett |
| 5 | **Katastrofal** | Død / varig mén | Irreversibel skade | > 30 % budsjett |

---

## 5. Sikkerhetssirkelen

**Sikkerhetssirkelen** er et rammeverk som deler mulige konsekvenser av risikoer inn i fire sektorer. Den sikrer at risikovurderingen dekker **alle** relevante konsekvenstyper, ikke bare personskader.

```
            HELSE
           /      \
          /        \
    MILJØ ────────── SIKKERHET
          \        /  (materielle verdier)
           \      /
         KVALITET /
         ØKONOMI
```

### De fire sektorene

| Sektor | Hva vurderes | Eksempel på konsekvens |
|---|---|---|
| **Helse** | Personskader, sykdom, psykisk belastning | Fallulykke, støyskade, kjemikalieeksponering |
| **Miljø** | Påvirkning på ytre miljø (luft, vann, grunn, flora/fauna) | Oljespill, støvnedfall, støy mot nabo |
| **Sikkerhet** (materielle verdier) | Skade på bygg, utstyr, eiendom | Brann, vannskade, maskinskade |
| **Kvalitet / Økonomi** | Avvik fra krav, kostnadsoverskridelse, omdømmeskade | Feil dimensjon, forsinkelse, klage fra byggherre |

> **Formål med sirkelen:** Ingen risiko skal falle "mellom stolene". En hendelse kan ha lav helsemessig konsekvens, men høy miljøkonsekvens — begge teller.

---

## 6. Eksempel — Risikovurdering av gravearbeid nær kabelgrøft

**Hendelse:** Graving treffer skjult høyspentkabler.

| Parameter | Vurdering | Verdi |
|---|---|---|
| Sannsynlighet $S$ | Kabler er ikke nøyaktig markert, men området er sjekket | 3 |
| Konsekvens helse $K$ | Livsfarlig strøm — potensielt dødelig | 5 |
| Konsekvens miljø $K$ | Begrenset | 1 |
| Konsekvens økonomi $K$ | Reparasjon + driftsavbrudd | 3 |

**Høyeste konsekvens brukes:** $K = 5$

$$R = S \cdot K = 3 \cdot 5 = 15 \quad \rightarrow \text{ ROED: Uakseptabel — SJA kreves}$$

**Tiltak:** Manuell søking med kabeldetektordetektor og håndgraving i fareområdet.

---

## 7. Eksamensspørsmål

1. Skriv opp formelen for risiko og forklar variablene.
2. En hendelse har $S = 4$ og $K = 3$. Beregn $R$ og avgjør om risikoen er akseptabel (grønn/gul/rød).
3. Hva er Sikkerhetssirkelen, og hva er de fire sektorene?
4. Forklar med et eksempel hvorfor man bruker **høyeste** konsekvens i en risikomatrise, ikke gjennomsnitt.
5. Hva skjer med $R$ dersom man innfører et tiltak som halverer $S$?
