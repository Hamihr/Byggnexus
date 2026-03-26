# NS 3031 og TEK17

> **Relaterte artikler:** [[Varmetap_og_U_verdi]] | [[Kuldebroer]] | [[Energiberegning_og_Graddagstall]] | [[ENOK_Cheat_Sheet]] | [[INDEX]]

---

## 1. Hva er NS 3031 og TEK17?

**TEK17** er *Byggteknisk forskrift* — norsk lov som setter **minimumskrav** til alle nye bygg. Den sier *hva* som kreves, men ikke alltid *hvordan* man skal beregne det.

**NS 3031** er den norske standarden som definerer **beregningsmetoden** for energiytelse i bygninger — den sier *hvordan* man regner ut om et bygg oppfyller TEK17s krav.

> **Analogi:** TEK17 er som eksamenskravet ("du må bestå"), NS 3031 er som regnereglene ("her er metoden du bruker for å vise det").

---

## 2. TEK17 — de viktigste minstekravene

### U-verdi-krav (§ 14-3)

| Bygningsdel | Maks $U$-verdi $[W/(m^2 K)]$ |
|---|---|
| Yttervegger | $0{,}22$ |
| Tak | $0{,}18$ |
| Gulv mot grunn | $0{,}18$ |
| Vinduer og dører (samlet) | $1{,}2$ |
| Glassvegger, takvindu | $1{,}2$ |

> Dette er **minstekrav** — et bygg kan godt ha bedre verdier enn dette.

### Lufttetthet (§ 14-3)

- Maks lekkasjetall: $q_{50} \leq 1{,}5\ m^3/(h \cdot m^2)$ ved 50 Pa trykkdifferanse
- Passivhusnivå: $q_{50} \leq 0{,}6\ m^3/(h \cdot m^2)$

---

## 3. To veier til å oppfylle TEK17 energikrav

TEK17 § 14-2 tillater to alternative beregningsmetoder:

### Alternativ 1: Energiramme

Beregn byggets totale netto energibehov $[kWh/(m^2 \cdot år)]$ og vis at det er lavere enn grensen:

| Bygningstype | Energiramme $[kWh/(m^2 \cdot år)]$ |
|---|---|
| Boligblokk | $\leq 100$ |
| Småhus | $\leq 120$ |
| Barnehage | $\leq 115$ |
| Kontor | $\leq 115$ |

Her kan man **kompensere**: et dårlig vindu kan veies opp med bedre vegg eller mer effektiv ventilasjon.

### Alternativ 2: Minstekrav (tiltaksmodellen)

Alle bygningsdeler og tekniske installasjoner oppfyller de individuelle minstekravene i tabellen over. Ingen totalberegning nødvendig.

> **Praktisk råd:** Tiltaksmodellen er enklere å dokumentere for mindre prosjekter. Energirammen gir mer fleksibilitet men krever fullstendig NS 3031-beregning.

---

## 4. NS 3031-beregning — prinsippet

NS 3031 beregner **netto energibehov** som summen av alle varmetap minus interne varmetilskudd og solvarme:

$$E_{netto} = Q_{H,nd} + Q_{C,nd} + Q_{W,nd} + Q_{L,nd}$$

Der:
- $Q_{H,nd}$ = netto energibehov til oppvarming $[kWh]$
- $Q_{C,nd}$ = netto energibehov til kjøling
- $Q_{W,nd}$ = varmtvannsbehov
- $Q_{L,nd}$ = belysning og utstyr (ikke-bolig)

### Varmetapsbudsjett for oppvarming

$$Q_{H,nd} = Q_T + Q_V - Q_{int} - Q_{sol}$$

| Ledd | Beskrivelse |
|---|---|
| $Q_T$ | Transmisjon (varmetap gjennom bygningskappen) |
| $Q_V$ | Ventilasjon (varmetap med avtrekksluft) |
| $Q_{int}$ | Interne varmetilskudd (mennesker, utstyr, belysning) — **reduserer** behovet |
| $Q_{sol}$ | Solvarme gjennom vinduer — **reduserer** behovet |

---

## 5. Transmisjonsenergitap $Q_T$

Knytter direkte an til kuldebroberegning fra [[Kuldebroer]]:

$$Q_T = H_T \cdot (T_i - T_e) \cdot t$$

Der:
- $H_T = \sum U_i A_i + \sum \psi_j l_j + \sum \chi_k n_k$ — total varmetransmisjonskoeffisient $[W/K]$
- $T_i - T_e$ = temperaturforskjell $[K]$
- $t$ = tid $[h]$

Over ett år erstattes $(T_i - T_e) \cdot t$ med graddagstallet (se [[Energiberegning_og_Graddagstall]]):

$$Q_T \approx H_T \cdot GD \cdot 24\ [Wh] = \frac{H_T \cdot GD \cdot 24}{1000}\ [kWh]$$

---

## 6. Spesifikt varmetap — normering per m² BRA

For å sammenligne bygg av ulik størrelse normeres energibehovet mot **bruksareal (BRA)**:

$$e_{netto} = \frac{E_{netto}}{A_{BRA}}\ [kWh/(m^2 \cdot år)]$$

Dette er verdien som sammenlignes mot energirammen i TEK17.

---

## 7. Eksamensspørsmål

1. Hva er forskjellen på energiramme-metoden og tiltaksmodellen i TEK17?
2. Hva er maks tillatt U-verdi for yttervegger og vinduer etter TEK17?
3. Skriv opp formelen for netto oppvarmingsbehov $Q_{H,nd}$ og forklar hvert ledd.
4. Hvordan henger $H_T$ fra NS 3031 sammen med U-verdier og kuldebroer?
5. Et småhus har beregnet $e_{netto} = 115\ kWh/(m^2 \cdot år)$. Oppfyller det TEK17? Begrunn svaret.
