# ByggNexus

Gratis fagverktøy for byggingeniører og -studenter: risikoanalyser, prosjektstyring, bygningsfysikk, tilstandsvurdering og vann/oppmåling. Alle verktøy kan brukes uten innlogging; med innlogging lagres utkast og prosjekter i Firebase.

Live: <https://www.byggnexus.com>

## Kalkulatorer

| Kategori | Verktøy | Standard / metode |
|---|---|---|
| HMS og risiko | ROS-analyse (`/ros`) | NS 5814:2021 |
| | SJA – sikker jobbanalyse (`/sja`) | NS 5814 |
| | SHA-plan (`/sha-plan`) | Byggherreforskriften |
| | Bow tie-analyse (`/bowtie`) | – |
| | Risikovurdering (`/skaderisiko`) | NS 5815 |
| Prosjektstyring | WBS – arbeidsnedbrytning (`/wbs`) | – |
| | Trippelanslag (`/pert-standard`) | PERT |
| | Trippelanslag – avansert (`/pert-avansert`) | PERT |
| Bygningsfysikk og energi | U-verdi (`/u-verdi`) | NS-EN ISO 6946, TEK17 |
| | Varmetap og energibehov (`/varmetap`) | NS 3031, TEK17 § 14 |
| | LCC – livssykluskostnad (`/lcc`) | NS-EN 15459 |
| Tilstand | TG-bibliotek (`/tg`) | NS 3424 |
| Vann og oppmåling | Overvann (`/overvann`) | Rasjonell metode, Manning |
| | Koordinatberegning (`/koordinat`) | – |

Listen styres fra `src/lib/kalkulatorer.ts` (meny, forside, søk og sitemap leser derfra).

## Teknologi

Next.js 16 (App Router) · React 19 · TypeScript · Tailwind CSS 4 · Firebase (Auth + Firestore) · three.js (3D på forsiden) · jsPDF (PDF-rapporter) · Recharts · Vercel.

## Kom i gang

```bash
npm install
npm run dev        # http://localhost:3000
```

Opprett `.env.local` med Firebase-nøklene:

```
NEXT_PUBLIC_FIREBASE_API_KEY=
NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN=
NEXT_PUBLIC_FIREBASE_PROJECT_ID=
NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET=
NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID=
NEXT_PUBLIC_FIREBASE_APP_ID=
NEXT_PUBLIC_FIREBASE_MEASUREMENT_ID=
```

## Skript

| Kommando | Hva den gjør |
|---|---|
| `npm run dev` | Utviklingsserver |
| `npm run build` | Produksjonsbygg |
| `npm test` | Enhetstester for all beregningslogikk (`node --test`) |
| `npm run lint` | ESLint |

## Mappestruktur

```
src/
  app/                 Ruter – én mappe per kalkulator
  components/          Kalkulator-UI, forside, navigasjon
    ui/                Felles designsystem (Card, Field, Result, …)
    landing/           Forside med 3D-bygningssnitt
    skaderisiko/       Risikovurdering delt i fasekomponenter
  hooks/               Firestore-synk, utkast, sist brukte verktøy
  lib/
    beregninger/       Ren beregningslogikk (ingen React) – testes i tests/
    kalkulatorer.ts    Register over alle kalkulatorer
tests/                 Én testfil per beregningsmodul
tasks/todo.md          Arbeidslogg og plan
```

**Regel:** Formler og klassifisering skal ligge i `src/lib/beregninger/` med tester, ikke i komponentene.

## Laget av

Hamim Ihrari – [LinkedIn](https://www.linkedin.com/in/hamim-ihrari-527816390/)
