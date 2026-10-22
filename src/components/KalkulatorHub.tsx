"use client";
import { useMemo, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { AnimatePresence } from "framer-motion";
import { KALKULATORER, KATEGORIER, sokKalkulatorer, type KategoriId } from "@/lib/kalkulatorer";
import KalkulatorKort from "@/components/KalkulatorKort";
import { PageHeader } from "@/components/ui/CalculatorLayout";
import { Alert, EmptyState } from "@/components/ui/Feedback";
import Segmented from "@/components/ui/Segmented";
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
        <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between mb-6">
          <div className="relative w-full md:max-w-sm">
            <Icon name="search" size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-steel pointer-events-none" />
            <input
              type="search"
              value={søk}
              onChange={(e) => setSøk(e.target.value)}
              placeholder="Søk etter kalkulator …"
              aria-label="Søk etter kalkulator"
              className="w-full h-10 pl-9 pr-3 rounded-md border border-line-strong bg-paper text-sm text-navy outline-none transition-[border-color,box-shadow] hover:border-steel focus:border-blue focus:ring-[3px] focus:ring-blue/15 placeholder:text-[#94A3B8]"
            />
          </div>
          <Segmented<Filter>
            label="Filtrer etter kategori"
            value={filter}
            onChange={setFilter}
            size="sm"
            options={[
              { value: "alle", label: <>Alle <span className="num text-steel">{KALKULATORER.length}</span></> },
              ...KATEGORIER.map((k) => ({
                value: k.id,
                label: <>{k.navn} <span className="num text-steel">{KALKULATORER.filter((x) => x.kategori === k.id).length}</span></>,
              })),
            ]}
          />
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
              Prøv et annet ord, for eksempel «risiko», «U-verdi», «NS 3031» eller «PERT».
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
