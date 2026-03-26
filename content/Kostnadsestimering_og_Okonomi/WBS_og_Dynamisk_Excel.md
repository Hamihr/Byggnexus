# WBS og Dynamisk Excel-kalkyle

> **Relaterte artikler:** [[Trippelanslag_og_Forventningsverdi]] | [[Risikoavsetning_og_Budsjett]] | [[INDEX]]

---

## 1. Hva er WBS?

**WBS** (Work Breakdown Structure) er en hierarkisk nedbrytning av et prosjekts samlede omfang i håndterbare arbeidspakker.

### Struktur

```
Prosjekt (totalsum)
├── 1. Grunnarbeid
│   ├── 1.1 Masseutskifting
│   ├── 1.2 Sprengning
│   └── 1.3 Drenering
├── 2. Betongarbeider
│   ├── 2.1 Forskaling
│   ├── 2.2 Armering
│   └── 2.3 Støping
└── 3. Klimaskall
    ├── 3.1 Yttervegger
    ├── 3.2 Vinduer og dører
    └── 3.3 Tak
```

- **Hovedposter** gir overordnet struktur (f.eks. "1. Grunnarbeid")
- **Underposter** er de konkrete arbeidspakkene som prissettes (f.eks. "1.1 Masseutskifting")

---

## 2. WBS i Excel-kalkyle

En profesjonell kalkyle i Excel bygges rundt WBS-strukturen. Hver underpost får sitt eget trippelanslag ($L$, $T$, $H$) og beregnet forventningsverdi $E$.

### Dynamiske Excel-funksjoner for WBS-håndtering

| Funksjon | Bruksområde |
|---|---|
| `FILTRER()` | Trekk ut alle underposter som tilhører en gitt hovedpost |
| `UNIK()` | Generer automatisk liste over unike hovedposter fra datasettet |
| `VSTAKK()` | Stable flere dynamiske lister vertikalt for å bygge samlet kalkyle |

**Fordel:** Kalkylen oppdateres automatisk når poster legges til eller endres — ingen manuell kopiering av formler.

### Eksempel på kolonneoppsett

| Kolonne | Innhold |
|---|---|
| A | WBS-kode (f.eks. `1.1`) |
| B | Beskrivelse |
| C | $L$ — Lavt anslag |
| D | $T$ — Typisk anslag |
| E | $H$ — Høyt anslag |
| F | $E = (C + 4 \cdot D + E_{kol}) / 6$ |
| G | Risikoavsetning $= F - D$ |

---

## 3. Eksamensspørsmål

1. Forklar hva WBS er og hvorfor det brukes i kalkyler.
2. Hva er forskjellen på en hovedpost og en underpost i WBS?
3. Hvilke tre Excel-funksjoner nevnes for dynamisk WBS-håndtering, og hva gjør hver av dem?
