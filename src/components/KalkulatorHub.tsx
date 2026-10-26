"use client";
import { useMemo, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { AnimatePresence } from "framer-motion";
import { KALKULATORER, KATEGORIER, sokKalkulatorer, type KategoriId } from "@/lib/kalkulatorer";
import KalkulatorKort from "@/components/KalkulatorKort";
import { PageHeader } from "@/components/ui/CalculatorLayout";
import { Alert, EmptyState } from "@/components/ui/Feedback";
import Button from "@/components/ui/Button";
import Icon from "@/components/ui/Icon";

type Filter = "alle" | KategoriId;

/** Oversikt over alle kalkulatorer: søk + kategorifilter (synkronisert med ?kategori=). */
export default function KalkulatorHub() {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const fraUrl = params.get("kategori");
  const startFilter: Filter = KATEGORIER.some((k) => k.id === fraUrl) ? (fraUrl as KategoriId) : "alle";

  const [søk, setSøk] = useState("");
  const [filter, setFilterState] = useState<Filter>(startFilter);

  const setFilter = (f: Filter) => {
    setFilterState(f);
    router.replace(f === "alle" ? pathname : `${pathname}?kategori=${f}`, { scroll: false });
  };

  const treff = useMemo(() => {
    const iKategori = filter === "alle" ? KALKULATORER : KALKULATORER.filter((k) => k.kategori === filter);
    return sokKalkulatorer(søk, iKategori);
  }, [søk, filter]);

  const gruppert = filter === "alle" && !søk.trim();

  return (
    <div>
      <PageHeader
        crumbs={[{ label: "Hjem", href: "/" }, { label: "Kalkulatorer" }]}
        title="Alle kalkulatorer"
        description={`${KALKULATORER.length} kalkulatorer for bygg og anlegg, gruppert etter fagområde. Søk på navn, standard eller emne.`}
      />

      <div className="mx-auto max-w-[80rem] 2xl:max-w-[88rem] px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
        <div className="flex flex-col gap-3 mb-6">
          <div className="relative w-full md:max-w-sm">
            <Icon name="search" size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-steel pointer-events-none" />
            <input
              type="search"
              value={søk}
              onChange={(e) => setSøk(e.target.value)}
              placeholder="Søk etter kalkulator …"
              aria-label="Søk etter kalkulator"
              className="w-full h-10 pl-9 pr-3 rounded-md border border-field bg-paper text-sm text-navy outline-none transition-[border-color,box-shadow] hover:border-steel focus:border-blue focus:ring-[3px] focus:ring-blue/15 placeholder:text-placeholder"
            />
          </div>
          <div role="group" aria-label="Filtrer etter kategori" className="flex flex-wrap gap-1.5">
            {[
              { value: "alle" as Filter, label: "Alle", antall: KALKULATORER.length },
              ...KATEGORIER.map((k) => ({ value: k.id as Filter, label: k.navn, antall: KALKULATORER.filter((x) => x.kategori === k.id).length })),
            ].map((o) => {
              const aktiv = filter === o.value;
              return (
                <button key={o.value} type="button" aria-pressed={aktiv} onClick={() => setFilter(o.value)}
                  className={`inline-flex items-center gap-1.5 h-8 px-3 rounded-md border text-[0.8125rem] font-medium transition-colors ${aktiv ? "bg-navy text-white border-navy" : "bg-paper text-navy border-line-strong hover:border-navy"}`}>
                  {o.label} <span className={`num text-[0.75rem] ${aktiv ? "text-white/75" : "text-steel"}`}>{o.antall}</span>
                </button>
              );
            })}
          </div>
        </div>

        <p className={søk.trim() || filter !== "alle" ? "mb-4 text-[0.8125rem] text-steel-700" : "sr-only"} aria-live="polite">
          {treff.length} {treff.length === 1 ? "kalkulator" : "kalkulatorer"} vises
        </p>

        {treff.length === 0 ? (
          <div className="bg-paper border border-line rounded-lg">
            <EmptyState
              title={`Ingen kalkulatorer passer «${søk}»`}
              action={<Button variant="secondary" icon="close" onClick={() => { setSøk(""); setFilter("alle"); }}>Nullstill søk og filter</Button>}
            >
              Prøv et annet ord, for eksempel «risiko», «isolasjon», «snø» eller «PERT» — eller bla i en kategori:
              <span className="mt-3 flex flex-wrap justify-center gap-1.5">
                {KATEGORIER.map((k) => (
                  <button key={k.id} type="button" onClick={() => { setSøk(""); setFilter(k.id); }}
                    className="h-7 px-2.5 rounded-md border border-line-strong bg-paper text-[0.75rem] font-medium text-navy hover:border-navy">
                    {k.navn}
                  </button>
                ))}
              </span>
            </EmptyState>
          </div>
        ) : gruppert ? (
          <div className="flex flex-col gap-10">
            {KATEGORIER.map((kat) => (
              <section key={kat.id} aria-labelledby={`kat-${kat.id}`}>
                <div className="flex items-end justify-between gap-4 mb-3 pb-2 border-b border-line">
                  <div>
                    <h2 id={`kat-${kat.id}`} className="flex items-center gap-2 text-[1.0625rem] font-bold">
                      <Icon name={kat.ikon} size={20} className="text-orange-ink" />
                      {kat.navn}
                    </h2>
                    <p className="text-[0.8125rem] text-steel mt-0.5">{kat.beskrivelse}</p>
                  </div>
                </div>
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
                  {KALKULATORER.filter((k) => k.kategori === kat.id).map((k) => <KalkulatorKort key={k.href} k={k} />)}
                </div>
              </section>
            ))}
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
            <AnimatePresence mode="popLayout">
              {treff.map((k) => <KalkulatorKort key={k.href} k={k} visKategori />)}
            </AnimatePresence>
          </div>
        )}

        <Alert tone="info" className="mt-10">
          Verktøyene har referanse til norske standarder og er ment som støtteverktøy. Beregninger i reelle prosjekter skal kontrolleres av ansvarlig prosjekterende.
        </Alert>
      </div>
    </div>
  );
}
