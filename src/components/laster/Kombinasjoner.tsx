"use client";

/** Resultat for lastkombinasjoner: kort for B1, B2, oppløft og bruksgrense, med detaljer på forespørsel. */
import type { ReactNode } from "react";
import { Badge, Icon, InfoTip } from "@/components/ui";
import { MedSymboler, Symbol } from "@/components/snolast/Lastfelt";
import { fmt } from "@/lib/beregninger/snolast";
import {
  LASTFAKTORER, SAMLESTATUS_TEKST, SAMLESTATUS_FORKLARING, KILDE_KONSTRUKSJONSBOKA, KFI_GYLDIGHET, VIND_MEDVIRKENDE_AVVIK,
  type Kombinasjon, type Kombinasjonsresultat, type Kombinasjonstype, type Samlestatus, type Linjelaster,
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

/** Sammenleggbar seksjon («Vis beregning» o.l.). */
export function Detaljer({ tittel, children, apen = false }: { tittel: ReactNode; children: ReactNode; apen?: boolean }) {
  return (
    <details open={apen} className="group rounded-lg border border-line bg-paper">
      <summary className="flex items-center gap-2 cursor-pointer select-none list-none px-4 sm:px-5 h-11 text-[0.8125rem] font-semibold text-navy hover:bg-mist/60 rounded-lg [&::-webkit-details-marker]:hidden">
        <Icon name="chevron_right" size={16} className="text-steel transition-transform group-open:rotate-90" />
        {tittel}
      </summary>
      <div className="px-4 sm:px-5 pb-4 pt-1">{children}</div>
    </details>
  );
}

const ROLLE_KORT: Record<string, string> = {
  "permanent, ugunstig": "",
  "permanent, gunstig": "gunstig",
  "ledende variabel": "ledende",
  "medvirkende variabel": "medvirkende",
};

/** Lastene som inngår, som små merker: «G 4,40 · S 10,08 ledende · W 1,87». */
function Lastmerker({ k }: { k: Kombinasjon }) {
  return (
    <ul className="flex flex-wrap gap-1.5" aria-label="Laster i kombinasjonen">
      {k.ledd.map((l) => (
        <li key={l.last + l.rolle} className={`inline-flex items-baseline gap-1 rounded-sm px-1.5 py-0.5 text-[0.6875rem] ${l.rolle === "ledende variabel" ? "bg-navy text-white" : "bg-mist text-steel-700 border border-line"}`}>
          <span className="font-semibold"><Symbol s={l.last} /></span>
          <span className="num">{fmt(Math.abs(l.karakteristisk), 2)}</span>
          {ROLLE_KORT[l.rolle] && <span className="opacity-80">{ROLLE_KORT[l.rolle]}</span>}
        </li>
      ))}
    </ul>
  );
}

/** Kort merknad på kortet; full tekst står under «Forutsetninger, mangler og kilder». */
const kortMerknad = (m: string) => (m === VIND_MEDVIRKENDE_AVVIK ? "Faktor for medvirkende vind er uavklart" : m);

function Kort({
  tittel, k, enhet, merke, fremhev = false, tom, ekstra,
}: {
  tittel: ReactNode;
  k?: Kombinasjon;
  enhet: string;
  merke?: ReactNode;
  /** Oransje ramme (dimensjonerende kombinasjon) */
  fremhev?: boolean;
  /** Vises når kombinasjonen ikke er beregnet */
  tom?: string[];
  ekstra?: ReactNode;
}) {
  return (
    <div className={`relative flex flex-col gap-2.5 rounded-lg border bg-paper p-4 min-w-0 ${fremhev ? "border-orange/60 shadow-[0_0_0_1px_rgba(255,101,0,0.15)]" : "border-line"}`}>
      <div className="flex items-start justify-between gap-2">
        <h3 className="text-[0.8125rem] font-semibold text-navy">{tittel}</h3>
        {merke}
      </div>
      {k ? (
        <>
          <p className="flex items-baseline gap-1.5">
            <span className="num text-[1.75rem] font-semibold leading-none tracking-[-0.02em] text-navy">{fmt(k.sum, 2)}</span>
            <span className="num text-[0.8125rem] text-steel-700">{enhet}</span>
          </p>
          <Lastmerker k={k} />
          <p className="num text-[0.75rem] text-steel break-words">{k.uttrykk}</p>
          {k.merknader.length > 0 && (
            <p className="flex items-start gap-1 text-[0.6875rem] text-warn">
              <Icon name="warning" size={12} className="mt-0.5 shrink-0" />
              <MedSymboler tekst={k.merknader.map(kortMerknad).join(" · ")} />
            </p>
          )}
        </>
      ) : (
        <div>
          <p className="text-[1rem] font-semibold text-steel-700">Ikke beregnet</p>
          {tom && tom.length > 0 && <Punktliste punkter={tom} className="mt-1" />}
        </div>
      )}
      {ekstra}
    </div>
  );
}

const storst = (liste: Kombinasjon[], type: Kombinasjonstype, retning: "nedover" | "oppløft") =>
  liste.filter((k) => k.type === type && k.retning === retning)
    .reduce<Kombinasjon | undefined>((m, k) => (!m || (retning === "nedover" ? k.sum > m.sum : k.sum < m.sum) ? k : m), undefined);

/** Hele resultatvisningen for steg 3 og hurtigberegning av kombinasjoner. */
export function KombinasjonsResultat({ r, linje }: { r: Kombinasjonsresultat; linje: Linjelaster }) {
  const enhet = r.enhet;
  const b1 = storst(r.kombinasjoner, "B1", "nedover");
  const b2 = storst(r.kombinasjoner, "B2", "nedover");
  const opp = r.uls.opp;
  const sls = r.sls.ned;
  const sikker = r.status === "fullstendig" || r.status === "begrenset";
  const dimMerke = (k?: Kombinasjon) => k && r.uls.ned === k
    ? <Badge tone={sikker ? "orange" : "neutral"}>{sikker ? "Dimensjonerende" : "Størst (foreløpig)"}</Badge>
    : undefined;
  const ulsTom = r.uls.status !== "beregnet" ? r.uls.meldinger : undefined;
  const oppTom = r.uls.status !== "beregnet" ? r.uls.meldinger
    : r.status === "forelopig" && !opp ? ["Vind er ikke vurdert."]
    : ["Vindsug er ikke oppgitt."];
  const grunner = r.grunner.filter((g) => g !== SAMLESTATUS_FORKLARING[r.status]);

  return (
    <div id="kombinasjoner-resultat" className="scroll-mt-24 flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <h2 className="text-[1rem] font-bold">Lastkombinasjoner</h2>
        <SamlestatusMerke status={r.status} />
        <span className="text-[0.75rem] text-steel">{SAMLESTATUS_FORKLARING[r.status]}</span>
      </div>
      {grunner.length > 0 && r.status !== "ikke-beregnet" && (
        <ul className="flex flex-col gap-1 rounded-md border border-[#E59400]/30 bg-warn-50 px-3.5 py-2.5 text-[0.75rem] text-navy">
          {grunner.map((g) => <li key={g} className="flex gap-1.5"><Icon name="info" size={13} className="mt-0.5 shrink-0 text-warn" /><MedSymboler tekst={g} /></li>)}
        </ul>
      )}

      <div className="grid gap-3 sm:grid-cols-2">
        <Kort tittel="B1 · Bruddgrense (ULS)" k={b1} enhet={enhet} merke={dimMerke(b1)} fremhev={!!b1 && r.uls.ned === b1} tom={ulsTom ?? r.mangler} />
        <Kort tittel="B2 · Bruddgrense (ULS)" k={b2} enhet={enhet} merke={dimMerke(b2)} fremhev={!!b2 && r.uls.ned === b2} tom={ulsTom ?? r.mangler} />
        <Kort tittel="Oppløft · Bruddgrense (ULS)" k={opp} enhet={enhet} tom={oppTom}
          merke={opp ? <Badge tone={opp.sum < 0 ? "danger" : "ok"}>{opp.sum < 0 ? "Netto oppløft" : "Ikke oppløft"}</Badge> : undefined} />
        <Kort tittel="Bruksgrense (SLS) · karakteristisk" k={sls} enhet={enhet} tom={r.sls.status !== "beregnet" ? r.sls.meldinger : undefined}
          ekstra={
            <p className="flex items-center gap-1 text-[0.6875rem] text-steel">
              Hyppig og tilnærmet permanent: ikke med
              <InfoTip label="Hvorfor ikke med">ψ₁ og ψ₂ for snø er ikke verifisert mot NS-EN 1990 NA (sekundærkilder er uenige om ψ₁). Kombinasjonene er derfor ikke lagt inn.</InfoTip>
            </p>
          } />
      </div>

      <Detaljer tittel="Vis beregning">
        <div className="flex flex-col gap-5">
          {linje.status === "beregnet" && (
            <section>
              <h3 className="text-[0.75rem] font-semibold uppercase tracking-[0.06em] text-steel mb-1.5">Linjelast på bjelken</h3>
              <table className="w-full text-[0.8125rem]">
                <tbody>
                  {linje.trinn.map((t) => (
                    <tr key={t.navn} className="border-b border-line last:border-b-0">
                      <td className="py-1.5 pr-3 text-navy">{t.navn}</td>
                      <td className="py-1.5 pr-3 num text-steel-700 hidden sm:table-cell">{t.uttrykk}</td>
                      <td className="py-1.5 num text-right whitespace-nowrap">{fmt(t.verdi, 2)} <span className="text-[0.75rem] text-steel">{t.navn.startsWith("Lastbredde") ? "m" : "kN/m"}</span></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>
          )}

          {r.kombinasjoner.length > 0 && (
            <section>
              <h3 className="text-[0.75rem] font-semibold uppercase tracking-[0.06em] text-steel mb-1.5">Alle kombinasjoner</h3>
              <ul className="flex flex-col divide-y divide-line">
                {r.kombinasjoner.map((k) => (
                  <li key={k.id} className="py-2 flex flex-col gap-0.5 sm:flex-row sm:items-baseline sm:gap-3">
                    <span className="text-[0.8125rem] text-navy sm:w-[15rem] shrink-0">{k.navn}</span>
                    <span className="num text-[0.75rem] text-steel-700 break-words flex-1">{k.uttrykk}</span>
                    <span className="num text-[0.875rem] font-semibold text-navy whitespace-nowrap sm:text-right">{fmt(k.sum, 2)} <span className="text-[0.75rem] font-normal text-steel">{enhet}</span></span>
                  </li>
                ))}
              </ul>
            </section>
          )}

          <section>
            <h3 className="text-[0.75rem] font-semibold uppercase tracking-[0.06em] text-steel mb-1.5">Lastfaktorer</h3>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[26rem] text-[0.8125rem]">
                <thead>
                  <tr className="border-b border-line text-left text-[0.75rem] text-steel-700">
                    <th className="py-1.5 pr-3 font-medium"></th>
                    <th className="py-1.5 pr-3 font-medium text-right"><Symbol s="G" /> ugunstig / gunstig</th>
                    <th className="py-1.5 pr-3 font-medium text-right">Ledende</th>
                    <th className="py-1.5 font-medium text-right">Medvirkende</th>
                  </tr>
                </thead>
                <tbody>
                  {(["B1", "B2", "SLS"] as const).map((id) => {
                    const f = LASTFAKTORER[id];
                    return (
                      <tr key={id} className="border-b border-line last:border-b-0">
                        <td className="py-1.5 pr-3 text-navy">{id === "SLS" ? "SLS kar." : id}</td>
                        <td className="py-1.5 pr-3 num text-right">{fmt(f.gSup, 2)} / {fmt(f.gInf, 1)}</td>
                        <td className="py-1.5 pr-3 num text-right">{id === "SLS" ? fmt(f.ledende, 1) : <>{fmt(f.ledende, 2)} · <Symbol s="K_FI" /></>}</td>
                        <td className="py-1.5 num text-right">{fmt(f.andre, 2)}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <p className="mt-1.5 text-[0.6875rem] text-steel"><MedSymboler tekst={`${KFI_GYLDIGHET} Kilde: Konstruksjonsboka s. 23–24 (NS-EN 1990 NA).`} /></p>
          </section>
        </div>
      </Detaljer>

      <Detaljer tittel="Forutsetninger, mangler og kilder">
        <div className="grid gap-4 md:grid-cols-2 text-[0.8125rem]">
          {r.mangler.length > 0 && (
            <div className="md:col-span-2">
              <p className="text-[0.75rem] font-semibold text-navy mb-1">Mangler</p>
              <Punktliste punkter={r.mangler} />
            </div>
          )}
          <div>
            <p className="text-[0.75rem] font-semibold text-navy mb-1">Forutsetninger</p>
            <Punktliste punkter={r.forutsetninger} />
          </div>
          <div>
            <p className="text-[0.75rem] font-semibold text-navy mb-1">Ikke med</p>
            <Punktliste punkter={r.ikkeMed} />
          </div>
          <p className="md:col-span-2 text-[0.75rem] text-steel">Kilde: {KILDE_KONSTRUKSJONSBOKA}. Kontrolleres av ansvarlig prosjekterende.</p>
        </div>
      </Detaljer>
    </div>
  );
}
