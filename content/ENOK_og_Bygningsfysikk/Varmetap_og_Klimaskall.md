# Varmetap og Klimaskall

> **Relaterte artikler:** [[Varmetap_og_U_verdi]] | [[Kuldebroer]] | [[Energibehov_Generell_Formel]] | [[NS3031_og_TEK17]] | [[ENOK_Cheat_Sheet]] | [[INDEX]]

---

## 1. Hva er klimaskallet?

**Klimaskallet** (også kalt bygningsskallet eller bygningskappen) er den samlede konstruksjonen som skiller det oppvarmede inneklima fra utemiljøet. Det er klimaskallets isolasjonsevne som i stor grad bestemmer byggets varmebehov.

### Komponenter i klimaskallet

| Komponent | Beskrivelse |
|---|---|
| **Yttervegg** | Alle yttervegger mot det fri eller mot uoppvarmet rom |
| **Tak / yttertak** | Skrått tak, flatt tak, takkonstruksjoner |
| **Gulv mot grunn** | Gulvkonstruksjon mot ubygd grunn, kryprom eller kjeller |
| **Vindu** | Alle glassflater inkludert karm (bruker $U_w$, se [[Varmetap_og_U_verdi]]) |
| **Dør** | Ytterdører, inkludert glassdører |
| **Kuldebroer** | Linjeformede og punktformede svakheter i klimaskallet (se [[Kuldebroer]]) |

> **Tommelfingerregel:** Alt som "inngjerder" det oppvarmede volumet er en del av klimaskallet.

---

## 2. Tre typer varmetap

Det totale varmetapet fra et bygg skyldes tre separate mekanismer:

$$\boxed{H_{tot} = H_{tr} + H_{inf} + H_{ve}}$$

Der enheten er $W/K$ — watt per kelvin temperaturforskjell.

---

### $H_{tr}$ — Transmisjonsvarmetap

Varme som ledes gjennom de faste konstruksjonsdelene i klimaskallet:

$$H_{tr} = \sum_i (U_i \cdot A_i) + \sum_j (\psi_j \cdot l_j) + \sum_k (\chi_k \cdot n_k)$$

- Domineres av yttervegger, tak og vinduer
- Reduseres ved å øke isolasjonstykkelse og velge vinduer med lav $U_w$
- Kuldebroer kan utgjøre 10–30 % av $H_{tr}$ i et moderne bygg

---

### $H_{inf}$ — Infiltrasjonsvarmetap

Varme som tapes ved ukontrollert luftlekkasje gjennom utettheter i klimaskallet (sprekker, gjennomføringer, dårlige tettelister):

$$H_{inf} = 0{,}33 \cdot n_{50} \cdot V / e$$

Der:
- $n_{50}$ = luftskifte ved 50 Pa trykkdifferanse $[h^{-1}]$, målt ved blower-door test
- $V$ = oppvarmet volum $[m^3]$
- $e$ = korreksjonsfaktor for bygningens eksponering (typisk 20 for normale bygg)
- $0{,}33$ = varmekapasitet for luft $[Wh/(m^3 \cdot K)]$

---

### $H_{ve}$ — Ventilasjonsvarmetap

Varme som tapes ved **kontrollert** ventilasjonsluft — luften som bevisst skiftes ut for å sikre god innekvalitet:

$$H_{ve} = 0{,}33 \cdot q_{vent} \cdot (1 - \eta_{vvx})$$

Der:
- $q_{vent}$ = ventilasjonsluftmengde $[m^3/h]$
- $\eta_{vvx}$ = varmevekslereffektivitet (typisk 0,80–0,85 for moderne balansert ventilasjon)
- $0{,}33$ = varmekapasitet for luft

> **Viktig distinksjon:** $H_{inf}$ er utilsiktet og ukontrollert lekkasje. $H_{ve}$ er tilsiktet og kan reduseres med varmegjenvinning. Begge representerer varmetap, men løsningene er forskjellige.

---

## 3. Spesifikt varmetapstall

For å sammenligne bygg av ulik størrelse normeres varmetapet mot **bruksareal (BRA)**:

$$\boxed{H'' = \frac{H_{tot}}{BRA}}$$

Der:
- $H''$ = spesifikt varmetapstall $[W/(m^2 K)]$
- $H_{tot}$ = totalt varmetap $[W/K]$
- $BRA$ = oppvarmet bruksareal $[m^2]$

**Tolkning:** $H''$ forteller deg hvor mange watt som lekker ut per kvadratmeter oppvarmet areal per grads temperaturforskjell. Lavere er bedre.

### Typiske verdier

| Bygningstype | Typisk $H''$ $[W/(m^2 K)]$ |
|---|---|
| Eldre bygg (pre-1987) | $0{,}8 – 1{,}5$ |
| TEK10/TEK17-bygg | $0{,}35 – 0{,}55$ |
| Passivhus | $< 0{,}25$ |
| Nesten nullenergibygg (nZEB) | $< 0{,}20$ |

---

## 4. Fra $H_{tot}$ til energibehov

Koblingen mellom klimaskallets varmetap og faktisk energiforbruk beregnes ved å multiplisere med graddagstallet — se [[Energibehov_Generell_Formel]].

---

## 5. Eksamensspørsmål

1. List opp de fem komponentene i et byggs klimaskall.
2. Skriv opp formelen for totalt varmetap $H_{tot}$ og forklar hvert ledd.
3. Hva er forskjellen på $H_{inf}$ og $H_{ve}$, og hva er løsningen for å redusere hvert av dem?
4. Et bygg har $H_{tot} = 280\ W/K$ og $BRA = 400\ m^2$. Beregn spesifikt varmetapstall $H''$.
5. Hva sier $H''$ om et bygg, og hvorfor er det nyttig å normere mot BRA?
