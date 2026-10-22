"use client";

import { useState, useEffect, useSyncExternalStore } from "react";
import Link from "next/link";
import { onAuthStateChanged } from "firebase/auth";
import { auth } from "@/lib/firebase";
import { finnKalkulator, kategoriNavn, KALKULATORER, type Kalkulator } from "@/lib/kalkulatorer";
import { useSistBrukt } from "@/lib/sistBrukt";
import RecentTools from "@/components/RecentTools";
import SavedProjects from "@/components/SavedProjects";
import InnloggingKort from "@/components/InnloggingKort";
import { Panel } from "@/components/ui/Card";
import { Alert, EmptyState } from "@/components/ui/Feedback";
import { ButtonLink } from "@/components/ui/Button";
import KalkulatorIkon from "@/components/KalkulatorIkon";
import Icon from "@/components/ui/Icon";

// Faste snarveier (de mest brukte kalkulatorene)
const HURTIGAKSESS = ["/ros", "/sha-plan", "/sja", "/wbs", "/u-verdi", "/overvann"]
  .map((h) => finnKalkulator(h))
  .filter((k): k is Kalkulator => !!k);

function getHilsen(): string {
  const h = new Date().getHours();
  if (h < 5) return "God natt";
  if (h < 10) return "God morgen";
  if (h < 12) return "God formiddag";
  if (h < 14) return "God middag";
  if (h < 18) return "God ettermiddag";
  return "God kveld";
}

function getDatoStreng(): string {
  return new Date().toLocaleDateString("nb-NO", { weekday: "long", day: "numeric", month: "long" });
}

const ingenAbonnement = () => () => {};

export default function HomeDashboard() {
  // Klokkeslett/dato leses i nettleseren (serveren rendrer en nøytral hilsen)
  const hilsen = useSyncExternalStore(ingenAbonnement, getHilsen, () => "Hei");
  const dato = useSyncExternalStore(ingenAbonnement, getDatoStreng, () => "");
  const [innlogget, setInnlogget] = useState<boolean | null>(null);
  const sistBrukt = useSistBrukt();

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (u) => setInnlogget(!!u));
    return () => unsub();
  }, []);

  return (
    <div>
      <div className="border-b border-line bg-paper">
        <div className="mx-auto max-w-[80rem] 2xl:max-w-[88rem] px-4 sm:px-6 lg:px-8 py-6 sm:py-8 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-[0.8125rem] text-steel first-letter:uppercase">{dato || " "}</p>
            <h1 className="mt-1 text-[1.75rem] font-extrabold">{hilsen}</h1>
            <p className="mt-1 text-[0.9375rem] text-steel">Hva skal beregnes i dag?</p>
          </div>
          <ButtonLink href="/kalkulatorer" variant="primary" iconRight="arrow_forward">Alle {KALKULATORER.length} kalkulatorer</ButtonLink>
        </div>
      </div>

      <div className="mx-auto max-w-[80rem] 2xl:max-w-[88rem] px-4 sm:px-6 lg:px-8 py-6 sm:py-8 flex flex-col gap-6">
        <div className="grid gap-6 lg:grid-cols-2 items-start">
          <Panel title="Fortsett der du slapp" description="Sist åpnet på denne enheten" icon="history" bodyClassName="p-2">
            {sistBrukt.length === 0 ? (
              <EmptyState icon="schedule" title="Ingen kalkulatorer åpnet ennå">
                Kalkulatorene du åpner, vises her slik at du raskt kommer tilbake.
              </EmptyState>
            ) : (
              <ul>
                {sistBrukt.map((k) => (
                  <li key={k.href}>
                    <Link href={k.href} className="group flex items-center gap-3 px-3 py-2.5 rounded-md hover:bg-mist">
                      <span className="grid place-items-center w-9 h-9 rounded-md bg-navy-100 text-navy shrink-0 group-hover:bg-navy group-hover:text-white transition-colors">
                        <KalkulatorIkon href={k.href} size={18} />
                      </span>
                      <span className="flex-1 min-w-0">
                        <span className="block text-[0.875rem] font-semibold text-navy truncate">{k.navn}</span>
                        <span className="block text-[0.75rem] text-steel truncate">{kategoriNavn(k.kategori)}{k.standard ? ` · ${k.standard}` : ""}</span>
                      </span>
                      <span className="text-[0.8125rem] font-semibold text-navy opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100 transition-opacity">Åpne</span>
                      <Icon name="arrow_forward" size={16} className="text-line-strong group-hover:text-navy transition-colors" />
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </Panel>

          {innlogget === false ? (
            <InnloggingKort
              tittel="Lagre og synkroniser"
              beskrivelse="Logg inn for å ta vare på arbeidet ditt. Alle kalkulatorene kan fortsatt brukes uten konto."
              fordeler={[
                "Lagre U-verdiberegninger og åpne dem igjen senere",
                "Kladder lagres automatisk i skyen mens du jobber",
                "Sist brukte verktøy synkronisert på tvers av enheter",
              ]}
            />
          ) : (
            <RecentTools />
          )}
        </div>

        <section aria-labelledby="hurtig">
          <h2 id="hurtig" className="text-[0.75rem] font-semibold uppercase tracking-[0.08em] text-steel font-sans mb-3">Hurtigtilgang</h2>
          <ul className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
            {HURTIGAKSESS.map((k) => (
              <li key={k.href}>
                <Link href={k.href} className="group flex flex-col items-center text-center gap-2 h-full rounded-lg border border-line bg-paper px-3 py-4 hover:border-navy/40 hover:shadow-card-hover transition-[border-color,box-shadow]">
                  <span className="grid place-items-center w-10 h-10 rounded-lg bg-navy-100 text-navy group-hover:bg-navy group-hover:text-white transition-colors">
                    <KalkulatorIkon href={k.href} size={20} />
                  </span>
                  <span className="text-[0.8125rem] font-semibold text-navy leading-snug">{k.navn}</span>
                  {k.standard && <span className="num text-[0.6875rem] text-steel">{k.standard}</span>}
                </Link>
              </li>
            ))}
          </ul>
        </section>

        <SavedProjects />

        <Alert tone="info">
          ByggNexus er et faglig støtteverktøy. Alle kritiske beregninger i reelle prosjekter må kontrolleres mot gjeldende
          standarder og utføres av ansvarlig prosjekterende.
        </Alert>
      </div>
    </div>
  );
}
