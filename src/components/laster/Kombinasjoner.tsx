"use client";

/** Visning av lastkombinasjoner: begreper, lastfaktorer, kombinasjonstabeller og status. */
import { Panel, Badge, Alert, SectionLabel } from "@/components/ui";
import { MedSymboler, Symbol } from "@/components/snolast/Lastfelt";
import { fmt } from "@/lib/beregninger/snolast";
import {
  LASTFAKTORER, SAMLESTATUS_TEKST, SAMLESTATUS_FORKLARING, KILDE_KONSTRUKSJONSBOKA,
  type Kombinasjon, type Kombinasjonsresultat, type Samlestatus,
} from "@/lib/beregninger/lastkombinasjoner";
import { Punktliste } from "./Paneler";

const STATUS_TONE: Record<Samlestatus, "ok" | "warn" | "orange" | "neutral"> = {
  "fullstendig": "ok",
  "begrenset": "orange",
  "forelopig": "warn",
  "ikke-beregnet": "neutral",
};
const STATUS_IKON: Record<Samlestatus, string> = {
  "fullstendig": "check_circle",
  "begrenset": "info",
  "forelopig": "hourglass_empty",
  "ikke-beregnet": "info",
};

export function SamlestatusMerke({ status }: { status: Samlestatus }) {
  return <Badge tone={STATUS_TONE[status]} icon={STATUS_IKON[status]} className="font-sans">{SAMLESTATUS_TEKST[status]}</Badge>;
}

/* ─── Begreper ─────────────────────────────────────────────── */

const BEGREPER: { tittel: string; tekst: string }[] = [
  {
    tittel: "Karakteristisk og dimensjonerende",
    tekst: "Karakteristisk last er lasten slik den er bestemt fra standard eller tabell (f.eks. s og g_h i steg 1). Dimensjonerende last er karakteristisk last multiplisert med lastfaktorer, og er det konstruksjonen kontrolleres for.",
  },
  {
    tittel: "Permanent og variabel",
    tekst: "Permanent last virker hele tiden, som egenlast. Variabel last varierer over tid, som snø, vind og nyttelast. Egenlast som virker stabiliserende (mot oppløft), får faktor 1,0.",
  },
  {
    tittel: "Bruddgrense (ULS) og bruksgrense (SLS)",
    tekst: "Bruddgrensetilstanden gjelder brudd og sammenbrudd (moment-, skjær- og normalkraftkapasitet). Bruksgrensetilstanden gjelder bruken, først og fremst nedbøyning, og har lavere lastfaktorer.",
  },
  {
    tittel: "Ledende og medvirkende last",
    tekst: "I hver kombinasjon er én variabel last ledende (dominerende) og får full faktor. De andre er medvirkende og får redusert faktor. Kalkulatoren prøver hver variabel last som ledende og velger den største.",
  },
];

export function BegreperPanel() {
  return (
    <Panel title="Begreper" description="Det du trenger for å lese tabellene under.">
      <div className="grid gap-3 sm:grid-cols-2">
        {BEGREPER.map((b) => (
          <div key={b.tittel} className="rounded-md border border-line bg-mist/50 px-3.5 py-3">
            <p className="text-[0.8125rem] font-semibold text-navy">{b.tittel}</p>
            <p className="mt-1 text-[0.8125rem] text-steel-700 leading-relaxed"><MedSymboler tekst={b.tekst} /></p>
          </div>
        ))}
      </div>
    </Panel>
  );
}

/* ─── Lastfaktorer ─────────────────────────────────────────── */

export function FaktorPanel({ kfi }: { kfi: number | null }) {
  const rader = (["B1", "B2", "SLS"] as const).map((id) => LASTFAKTORER[id]);
  return (
    <Panel title="Lastfaktorer" description={<>Fra Konstruksjonsboka s. 23–24 (NS-EN 1990 NA). <Symbol s="K_FI" /> {kfi !== null ? <>= <span className="num">{fmt(kfi, 1)}</span></> : "er ikke valgt"}.</>}>
      <div className="overflow-x-auto -mx-1 px-1">
        <table className="w-full min-w-[30rem] text-[0.8125rem]">
          <thead>
            <tr className="border-b border-line text-left text-[0.75rem] text-steel-700">
              <th className="py-2 pr-3 font-medium">Kombinasjon</th>
              <th className="py-2 pr-3 font-medium text-right">Permanent<br /><span className="font-normal">ugunstig / gunstig</span></th>
              <th className="py-2 pr-3 font-medium text-right">Ledende variabel</th>
              <th className="py-2 font-medium text-right">Andre variable</th>
            </tr>
          </thead>
          <tbody>
            {rader.map((f) => (
              <tr key={f.id} className="border-b border-line last:border-b-0">
                <td className="py-2 pr-3 text-navy">{f.navn}</td>
                <td className="py-2 pr-3 num text-right">{fmt(f.gSup, 2)} / {fmt(f.gInf, 1)}</td>
                <td className="py-2 pr-3 num text-right">{f.id === "SLS" ? fmt(f.ledende, 1) : <>{fmt(f.ledende, 2)} · <Symbol s="K_FI" /></>}</td>
                <td className="py-2 num text-right">{fmt(f.andre, 2)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="mt-3 text-[0.75rem] text-steel">
        B1 er laget for tunge konstruksjoner med høy egenlast; for stål- og trekonstruksjoner blir som regel B2 størst. Begge kontrolleres, og den største brukes. Kategori E (lager) er ikke aktuell for tak med snø og vind.
      </p>
    </Panel>
  );
}

/* ─── Kombinasjonstabell ───────────────────────────────────── */

function Rad({ k, dim }: { k: Kombinasjon; dim: boolean }) {
  return (
    <>
      {/* PC: tabellrad */}
      <tr className={`hidden md:table-row border-b border-line last:border-b-0 align-top ${dim ? "bg-orange-50/60" : ""}`}>
        <td className="py-2.5 pr-3 text-navy">
          {k.navn}
          {dim && <span className="ml-2 align-middle"><Badge tone="orange">Dimensjonerende</Badge></span>}
        </td>
        <td className="py-2.5 pr-3 num text-steel-700 break-words">{k.uttrykk}</td>
        <td className={`py-2.5 pr-3 num text-right whitespace-nowrap ${dim ? "font-semibold text-navy" : ""}`}>{fmt(k.sum, 2)}</td>
        <td className="py-2.5 text-steel whitespace-nowrap">kN/m²</td>
      </tr>
      {/* Mobil: kort */}
      <tr className="md:hidden">
        <td colSpan={4} className="py-1">
          <div className={`rounded-md border px-3 py-2.5 ${dim ? "border-orange/50 bg-orange-50/60" : "border-line"}`}>
            <div className="flex items-start justify-between gap-2">
              <p className="text-[0.8125rem] text-navy">{k.navn}</p>
              <p className={`num text-[0.9375rem] whitespace-nowrap ${dim ? "font-semibold text-navy" : ""}`}>{fmt(k.sum, 2)} <span className="text-[0.75rem] text-steel font-normal">kN/m²</span></p>
            </div>
            <p className="mt-1 num text-[0.75rem] text-steel-700 break-words">{k.uttrykk}</p>
            {dim && <div className="mt-1.5"><Badge tone="orange">Dimensjonerende</Badge></div>}
          </div>
        </td>
      </tr>
    </>
  );
}

export function KombinasjonsPanel({
  tittel, beskrivelse, liste, dimensjonerende, ikkeBeregnet,
}: {
  tittel: string;
  beskrivelse: string;
  liste: Kombinasjon[];
  dimensjonerende: (Kombinasjon | undefined)[];
  ikkeBeregnet?: string[];
}) {
  return (
    <Panel title={tittel} description={beskrivelse}>
      {ikkeBeregnet ? (
        <div className="flex flex-col gap-2">
          <p className="text-[1rem] font-semibold text-navy">Ikke beregnet</p>
          <Punktliste punkter={ikkeBeregnet} />
        </div>
      ) : (
        <table className="w-full text-[0.8125rem] table-fixed md:table-auto">
          <caption className="sr-only">{tittel}</caption>
          <thead className="hidden md:table-header-group">
            <tr className="border-b border-line text-left text-[0.75rem] text-steel-700">
              <th className="py-2 pr-3 font-medium">Kombinasjon</th>
              <th className="py-2 pr-3 font-medium">Uttrykk</th>
              <th className="py-2 pr-3 font-medium text-right">Resultat</th>
              <th className="py-2 font-medium">Enhet</th>
            </tr>
          </thead>
          <tbody>
            {liste.map((k) => <Rad key={k.id} k={k} dim={dimensjonerende.includes(k)} />)}
          </tbody>
        </table>
      )}
    </Panel>
  );
}

/** Leddene i én kombinasjon: last, rolle, karakteristisk verdi, faktor og bidrag. */
export function LeddPanel({ k }: { k: Kombinasjon }) {
  return (
    <Panel title={`Ledd i dimensjonerende kombinasjon`} description={`${k.navn} · ${k.grensetilstand}`}>
      <div className="overflow-x-auto -mx-1 px-1">
        <table className="w-full min-w-[32rem] text-[0.8125rem]">
          <thead>
            <tr className="border-b border-line text-left text-[0.75rem] text-steel-700">
              <th className="py-2 pr-3 font-medium">Last</th>
              <th className="py-2 pr-3 font-medium">Rolle</th>
              <th className="py-2 pr-3 font-medium text-right">Karakteristisk</th>
              <th className="py-2 pr-3 font-medium text-right">Faktor</th>
              <th className="py-2 font-medium text-right">Bidrag</th>
            </tr>
          </thead>
          <tbody>
            {k.ledd.map((l) => (
              <tr key={l.last + l.rolle} className="border-b border-line last:border-b-0">
                <td className="py-2 pr-3 text-navy">{l.navn} <span className="text-steel">(<Symbol s={l.last} />)</span></td>
                <td className="py-2 pr-3 text-steel-700">{l.rolle}</td>
                <td className="py-2 pr-3 num text-right">{fmt(l.karakteristisk, 2)}</td>
                <td className="py-2 pr-3 num text-right">{l.faktorTekst}</td>
                <td className="py-2 num text-right">{fmt(l.bidrag, 2)}</td>
              </tr>
            ))}
            <tr>
              <td colSpan={4} className="pt-2 pr-3 font-semibold text-navy">Sum (kN/m²)</td>
              <td className="pt-2 num text-right font-semibold text-navy">{fmt(k.sum, 2)}</td>
            </tr>
          </tbody>
        </table>
      </div>
    </Panel>
  );
}

/* ─── Status, forutsetninger og mangler ────────────────────── */

export function StatusPanel({ r }: { r: Kombinasjonsresultat }) {
  const merknader = [...new Set(r.kombinasjoner.flatMap((k) => k.merknader))];
  const tone = r.status === "fullstendig" ? "ok" : r.status === "ikke-beregnet" ? "info" : "warn";
  return (
    <Panel title="Status, forutsetninger og mangler" actions={<SamlestatusMerke status={r.status} />}>
      <div className="flex flex-col gap-4">
        <Alert tone={tone} title={`${SAMLESTATUS_TEKST[r.status]}: ${SAMLESTATUS_FORKLARING[r.status]}`}>
          {r.grunner.filter((g) => g !== SAMLESTATUS_FORKLARING[r.status]).length > 0 && (
            <Punktliste punkter={r.grunner.filter((g) => g !== SAMLESTATUS_FORKLARING[r.status])} />
          )}
        </Alert>
        {r.mangler.length > 0 && (
          <div>
            <SectionLabel className="mb-1.5">Mangler og ugyldige inndata</SectionLabel>
            <Punktliste punkter={r.mangler} />
          </div>
        )}
        {merknader.length > 0 && (
          <div>
            <SectionLabel className="mb-1.5">Merknader til faktorene</SectionLabel>
            <Punktliste punkter={merknader} />
          </div>
        )}
        <div className="grid gap-4 md:grid-cols-2">
          <div>
            <SectionLabel className="mb-1.5">Forutsetninger</SectionLabel>
            <Punktliste punkter={r.forutsetninger} />
          </div>
          <div>
            <SectionLabel className="mb-1.5">Ikke med i beregningen</SectionLabel>
            <Punktliste punkter={r.ikkeMed} />
          </div>
        </div>
        <p className="text-[0.75rem] text-steel">Kilde: {KILDE_KONSTRUKSJONSBOKA}. Resultatene må kontrolleres av ansvarlig prosjekterende.</p>
      </div>
    </Panel>
  );
}
