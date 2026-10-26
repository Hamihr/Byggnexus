"use client";

/**
 * Resultat for B1 og B2, skrevet slik det føres i en beregning:
 *   B1 = g × 1,35 + s × 1,05
 *   B1 = (1,14 kN/m² × 1,35) + (3,60 kN/m² × 1,05) = 5,32 kN/m²
 *   q_d = største av B1 og B2
 */
import type { ReactNode } from "react";
import { Badge, Icon, InfoTip } from "@/components/ui";
import { MedSymboler, Symbol } from "@/components/snolast/Lastfelt";
import { fmt, type Utfall } from "@/lib/beregninger/snolast";
import {
  LASTFAKTORER, SAMLESTATUS_TEKST, SAMLESTATUS_FORKLARING, KILDE_KONSTRUKSJONSBOKA,
  formel, tallformel,
  type Kombinasjon, type Kombinasjonsresultat, type Kombinasjonstype, type Samlestatus,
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

/** Sammenleggbar seksjon («Vis alle kombinasjoner» o.l.). */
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

/** Største kombinasjon av en type (hver variabel last er prøvd som ledende). */
export const storst = (liste: Kombinasjon[], type: Kombinasjonstype) =>
  liste.filter((k) => k.type === type && k.retning === "nedover")
    .reduce<Kombinasjon | undefined>((m, k) => (!m || k.sum > m.sum ? k : m), undefined);

/** «B1 = g × 1,35 + s × 1,05» og «B1 = (…) + (…) = 5,32 kN/m²» */
function Formelblokk({ navn, k, uthev }: { navn: string; k: Kombinasjon; uthev: boolean }) {
  return (
    <div className="flex flex-col gap-1">
      <p className="text-[0.9375rem] font-bold text-navy">{navn} = {formel(k)}</p>
      <p className="tabular-nums text-[0.875rem] text-steel-700 leading-relaxed break-words">
        {navn} = {tallformel(k)} = <span className={uthev ? "font-bold text-navy" : "font-semibold text-navy"}>{fmt(k.sum, 2)} kN/m²</span>
      </p>
    </div>
  );
}

export function KombinasjonsResultat({ r, qdLinje }: { r: Kombinasjonsresultat; qdLinje: Utfall<{ b: number; q: number }> | null }) {
  const b1 = storst(r.kombinasjoner, "B1");
  const b2 = storst(r.kombinasjoner, "B2");
  const qd = r.uls.ned;
  const sls = r.sls.ned;
  const dimNavn = qd ? qd.type : "";
  // «Vind er ikke vurdert» står allerede ved q_d
  const grunner = r.grunner.filter((g) => g !== SAMLESTATUS_FORKLARING[r.status] && !g.startsWith("Vind er ikke vurdert"));
  const vindMerknad = r.kombinasjoner.some((k) => k.merknader.length > 0);

  return (
    <div id="kombinasjoner-resultat" className="scroll-mt-24 flex flex-col gap-4">
      <section className="relative bg-paper border border-line rounded-lg overflow-hidden">
        <span className="absolute inset-x-0 top-0 h-[3px] bg-orange" aria-hidden />
        <header className="flex flex-wrap items-center gap-x-3 gap-y-1.5 px-4 sm:px-6 pt-5 pb-1">
          <h2 className="text-[1.0625rem] font-extrabold">Bruddgrensetilstand – B1 og B2</h2>
          <SamlestatusMerke status={r.status} />
        </header>

        <div className="px-4 sm:px-6 pb-5 pt-3 flex flex-col gap-5" aria-live="polite">
          {!b1 || !b2 || !qd ? (
            <div>
              <p className="text-[1rem] font-semibold text-steel-700">Ikke beregnet</p>
              <Punktliste punkter={r.uls.meldinger.length ? r.uls.meldinger : r.mangler} className="mt-1" />
            </div>
          ) : (
            <>
              <Formelblokk navn="B1" k={b1} uthev={qd === b1} />
              <Formelblokk navn="B2" k={b2} uthev={qd === b2} />

              <div className="border-t border-line pt-4 flex flex-col gap-2">
                <p className="flex items-baseline gap-2 border-l-[3px] border-orange pl-3">
                  <span className="text-[1rem] font-bold text-navy"><Symbol s="q_d" /> =</span>
                  <span className="num text-[1.75rem] font-bold leading-none tracking-[-0.02em] text-navy">{fmt(qd.sum, 2)}</span>
                  <span className="num text-[0.9375rem] font-semibold text-navy">kN/m²</span>
                </p>
                <p className="text-[0.875rem] text-navy">
                  {r.status === "forelopig"
                    ? <>{dimNavn} gir størst last. <span className="text-warn">Foreløpig: vind er ikke vurdert.</span></>
                    : <>Dimensjoner videre med {dimNavn}, siden det er det mest ugunstige lastbildet.</>}
                </p>
                {qdLinje?.status === "beregnet" ? (
                  <p className="tabular-nums text-[0.875rem] text-steel-700">
                    Linjelast på bjelke: <Symbol s="q_d" /> × B/2 = {fmt(qd.sum, 2)} kN/m² × {fmt(qdLinje.verdi!.b, 2)} m = <span className="font-bold text-navy">{fmt(qdLinje.verdi!.q, 2)} kN/m</span>
                  </p>
                ) : qdLinje?.status === "ugyldig" ? (
                  <p className="text-[0.75rem] text-danger">{qdLinje.meldinger.join(" ")}</p>
                ) : (
                  <p className="text-[0.75rem] text-steel">Oppgi husets bredde for linjelast på bjelke (B/2).</p>
                )}
              </div>
            </>
          )}

          {(grunner.length > 0 || vindMerknad) && r.status !== "ikke-beregnet" && (
            <ul className="flex flex-col gap-1 text-[0.75rem] text-steel-700">
              {grunner.map((g) => <li key={g} className="flex gap-1.5"><Icon name="info" size={13} className="mt-0.5 shrink-0 text-warn" /><MedSymboler tekst={g} /></li>)}
            </ul>
          )}
        </div>
      </section>

      {sls && (
        <section className="bg-paper border border-line rounded-lg px-4 sm:px-6 py-4 flex flex-col gap-1">
          <h3 className="flex items-center gap-1.5 text-[0.875rem] font-bold text-navy">
            Bruksgrensetilstand (karakteristisk)
            <InfoTip label="Om bruksgrense">Brukes til kontroll av nedbøyning. Hyppig og tilnærmet permanent kombinasjon er ikke med (ψ₁/ψ₂ ikke verifisert).</InfoTip>
          </h3>
          <p className="text-[0.875rem] font-semibold text-navy">SLS = {formel(sls)}</p>
          <p className="tabular-nums text-[0.8125rem] text-steel-700 break-words">SLS = {tallformel(sls)} = <span className="font-bold text-navy">{fmt(sls.sum, 2)} kN/m²</span></p>
          {qdLinje?.status === "beregnet" && (
            <p className="tabular-nums text-[0.8125rem] text-steel-700">Linjelast: {fmt(sls.sum, 2)} kN/m² × {fmt(qdLinje.verdi!.b, 2)} m = <span className="font-semibold text-navy">{fmt(sls.sum * qdLinje.verdi!.b, 2)} kN/m</span></p>
          )}
        </section>
      )}

      {r.kombinasjoner.length > 0 && (
        <Detaljer tittel="Vis alle kombinasjoner og faktorer">
          <div className="flex flex-col gap-5">
            <ul className="flex flex-col divide-y divide-line">
              {r.kombinasjoner.map((k) => (
                <li key={k.id} className="py-2 flex flex-col gap-0.5">
                  <span className="flex flex-wrap items-baseline justify-between gap-2">
                    <span className="text-[0.8125rem] text-navy">{k.navn}</span>
                    <span className="num text-[0.875rem] font-semibold text-navy whitespace-nowrap">{fmt(k.sum, 2)} <span className="text-[0.75rem] font-normal text-steel">kN/m²</span></span>
                  </span>
                  <span className="tabular-nums text-[0.75rem] text-steel-700 break-words">{tallformel(k)}</span>
                </li>
              ))}
            </ul>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[24rem] text-[0.8125rem]">
                <thead>
                  <tr className="border-b border-line text-left text-[0.75rem] text-steel-700">
                    <th className="py-1.5 pr-3 font-medium"></th>
                    <th className="py-1.5 pr-3 font-medium text-right">Egenlast</th>
                    <th className="py-1.5 pr-3 font-medium text-right">Ledende variabel</th>
                    <th className="py-1.5 font-medium text-right">Andre variable</th>
                  </tr>
                </thead>
                <tbody>
                  {(["B1", "B2", "SLS"] as const).map((id) => {
                    const f = LASTFAKTORER[id];
                    return (
                      <tr key={id} className="border-b border-line last:border-b-0">
                        <td className="py-1.5 pr-3 text-navy">{id}</td>
                        <td className="py-1.5 pr-3 num text-right">{fmt(f.gSup, 2)}</td>
                        <td className="py-1.5 pr-3 num text-right">{id === "SLS" || r.kfi === 1 ? fmt(f.ledende, 2) : <>{fmt(f.ledende, 2)} × {fmt(r.kfi ?? 1, 1)}</>}</td>
                        <td className="py-1.5 num text-right">{fmt(f.andre, 2)}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <div className="grid gap-4 md:grid-cols-2 text-[0.8125rem]">
              <div>
                <p className="text-[0.75rem] font-semibold text-navy mb-1">Forutsetninger</p>
                <Punktliste punkter={r.forutsetninger} />
              </div>
              <div>
                <p className="text-[0.75rem] font-semibold text-navy mb-1">Ikke med</p>
                <Punktliste punkter={r.ikkeMed} />
              </div>
            </div>
            {vindMerknad && <p className="text-[0.75rem] text-steel"><MedSymboler tekst={r.kombinasjoner.find((k) => k.merknader.length)!.merknader[0]} /></p>}
            <p className="text-[0.75rem] text-steel">Kilde: {KILDE_KONSTRUKSJONSBOKA} (NS-EN 1990 NA). Kontrolleres av ansvarlig prosjekterende.</p>
          </div>
        </Detaljer>
      )}
    </div>
  );
}
