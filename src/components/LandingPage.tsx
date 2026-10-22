"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import { KALKULATORER, KATEGORIER, sokKalkulatorer, type KategoriId } from "@/lib/kalkulatorer";
import { useSistBrukt } from "@/lib/sistBrukt";
import KalkulatorKort from "@/components/KalkulatorKort";
import { ButtonLink } from "@/components/ui/Button";
import Button from "@/components/ui/Button";
import Segmented from "@/components/ui/Segmented";
import { EmptyState } from "@/components/ui/Feedback";
import Icon from "@/components/ui/Icon";

// ── Risikomatrise i hero (illustrasjon av 5 × 5-matrisen fra ROS/risikovurdering) ──

type RiskLevel = "green" | "yellow" | "red";

const MATRIX_ROWS: RiskLevel[][] = [
  ["yellow", "yellow", "red",    "red",    "red"   ], // K5
  ["green",  "yellow", "yellow", "red",    "red"   ], // K4
  ["green",  "green",  "yellow", "yellow", "red"   ], // K3
  ["green",  "green",  "green",  "yellow", "yellow"], // K2
  ["green",  "green",  "green",  "green",  "yellow"], // K1
];

const RISK_STYLE: Record<RiskLevel, string> = {
  green:  "bg-ok-50 border-ok/40",
  yellow: "bg-warn-50 border-[#E59400]/60",
  red:    "bg-danger-50 border-danger/50",
};

function Risikomatrise() {
  return (
    <figure className="relative bg-paper border border-line rounded-xl shadow-card-hover p-6 sm:p-7" aria-label="Eksempel på 5 × 5-risikomatrise">
      <div className="flex items-center justify-between mb-4">
        <figcaption className="text-[0.75rem] font-semibold uppercase tracking-[0.08em] text-steel">Risikomatrise</figcaption>
        <span className="num text-[0.6875rem] font-semibold text-navy bg-navy-100 rounded-sm px-2 py-0.5">NS 5814</span>
      </div>
      <div className="flex gap-2">
        <div className="flex flex-col justify-around num text-[0.625rem] font-semibold text-steel pr-1">
          {[5, 4, 3, 2, 1].map((k) => <span key={k}>K{k}</span>)}
        </div>
        <div className="grid grid-cols-5 gap-1.5" aria-hidden>
          {MATRIX_ROWS.flatMap((row, ri) =>
            row.map((zone, ci) => (
              <motion.div
                key={`${ri}-${ci}`}
                className={`w-9 h-9 sm:w-10 sm:h-10 rounded-md border-2 ${RISK_STYLE[zone]}`}
                initial={{ opacity: 0, scale: 0.6 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ delay: 0.15 + (ri * 5 + ci) * 0.025, duration: 0.22, ease: "easeOut" }}
              />
            )),
          )}
        </div>
      </div>
      <div className="grid grid-cols-5 gap-1.5 ml-7 mt-1.5 num text-[0.625rem] font-semibold text-steel text-center" aria-hidden>
        {["S1", "S2", "S3", "S4", "S5"].map((s) => <span key={s}>{s}</span>)}
      </div>
      <div className="mt-4 flex justify-center gap-4 text-[0.6875rem] text-steel">
        <span className="flex items-center gap-1.5"><i className="w-2.5 h-2.5 rounded-sm bg-ok-50 border border-ok/40" />Lav</span>
        <span className="flex items-center gap-1.5"><i className="w-2.5 h-2.5 rounded-sm bg-warn-50 border border-[#E59400]/60" />Middels</span>
        <span className="flex items-center gap-1.5"><i className="w-2.5 h-2.5 rounded-sm bg-danger-50 border border-danger/50" />Høy</span>
      </div>
      <p className="mt-3 text-center text-[0.6875rem] text-steel">Sannsynlighet (S) × konsekvens (K)</p>
    </figure>
  );
}

type Filter = "alle" | KategoriId;

export default function LandingPage() {
  const sistBrukt = useSistBrukt();
  const [søk, setSøk] = useState("");
  const [filter, setFilter] = useState<Filter>("alle");

  const treff = useMemo(() => {
    const liste = filter === "alle" ? KALKULATORER : KALKULATORER.filter((k) => k.kategori === filter);
    return sokKalkulatorer(søk, liste);
  }, [søk, filter]);

  return (
    <div>
      {/* ── Hero ── */}
      <section className="relative overflow-hidden border-b border-line bg-paper">
        <div className="absolute inset-0 blueprint-grid [mask-image:linear-gradient(to_bottom,black,transparent_85%)]" aria-hidden />
        <div className="relative mx-auto max-w-[80rem] px-4 sm:px-6 lg:px-8 py-12 sm:py-16 lg:py-20 grid gap-10 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-center">
          <div className="max-w-2xl">
            <p className="inline-flex items-center gap-2 h-7 px-2.5 rounded-sm bg-orange-50 text-orange-ink text-[0.75rem] font-semibold">
              <span className="w-1.5 h-1.5 rounded-full bg-orange" aria-hidden />
              {KALKULATORER.length} kalkulatorer · bygg og anlegg
            </p>
            <h1 className="mt-4 text-[2.25rem] sm:text-[3rem] font-extrabold leading-[1.05] tracking-[-0.035em]">
              Kalkulatorer for bygg og anlegg
            </h1>
            <p className="mt-4 text-[1.0625rem] text-steel-700 leading-relaxed max-w-xl">
              Fra U-verdi og varmetap til ROS-analyse og SHA-plan — bygget på norske standarder som NS 3031,
              NS-EN ISO 6946 og NS 5814. Gratis og rett i nettleseren.
            </p>

            <form
              role="search"
              className="mt-7 relative max-w-xl"
              onSubmit={(e) => { e.preventDefault(); document.getElementById("kalkulatorer")?.scrollIntoView({ behavior: "smooth" }); }}
            >
              <Icon name="search" size={20} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-steel pointer-events-none" />
              <input
                type="search"
                value={søk}
                onChange={(e) => setSøk(e.target.value)}
                placeholder="Hva skal du beregne? F.eks. «U-verdi» eller «risiko»"
                aria-label="Søk etter kalkulator"
                aria-controls="kalkulatorer"
                className="w-full h-12 pl-11 pr-28 rounded-lg border border-line-strong bg-paper text-[0.9375rem] text-navy shadow-card outline-none transition-[border-color,box-shadow] hover:border-steel focus:border-blue focus:ring-[3px] focus:ring-blue/15 placeholder:text-[#94A3B8]"
              />
              <button type="submit" className="absolute right-1.5 top-1.5 h-9 px-4 rounded-md bg-orange text-navy text-[0.875rem] font-semibold hover:bg-orange-600 transition-colors">
                Søk
              </button>
            </form>

            <div className="mt-5 flex flex-wrap gap-2">
              <ButtonLink href="/kalkulatorer" variant="navy" iconRight="arrow_forward">Se alle kalkulatorer</ButtonLink>
              <ButtonLink href="/dashboard" variant="secondary" icon="space_dashboard">Mitt dashbord</ButtonLink>
            </div>
          </div>

          <motion.div
            className="hidden md:block justify-self-center"
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4, delay: 0.1, ease: "easeOut" }}
          >
            <Risikomatrise />
          </motion.div>
        </div>
      </section>

      {/* ── Sist brukt (lokalt) ── */}
      {sistBrukt.length > 0 && (
        <section aria-labelledby="sist-brukt" className="mx-auto max-w-[80rem] px-4 sm:px-6 lg:px-8 pt-8">
          <h2 id="sist-brukt" className="flex items-center gap-2 text-[0.8125rem] font-semibold text-steel font-sans">
            <Icon name="history" size={17} /> Sist brukt
          </h2>
          <ul className="mt-3 flex flex-wrap gap-2">
            {sistBrukt.map((k) => (
              <li key={k.href}>
                <Link href={k.href} className="inline-flex items-center gap-2 h-9 pl-2 pr-3 rounded-md border border-line bg-paper text-[0.8125rem] font-medium text-navy hover:border-navy transition-colors">
                  <Icon name={k.ikon} size={17} className="text-orange-ink" />
                  {k.navn}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* ── Kalkulatorer ── */}
      <section id="kalkulatorer" aria-labelledby="kalk-tittel" className="mx-auto max-w-[80rem] px-4 sm:px-6 lg:px-8 py-10 sm:py-14 scroll-mt-20">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between mb-6">
          <div>
            <h2 id="kalk-tittel" className="text-[1.5rem] sm:text-[1.75rem] font-extrabold">Velg kalkulator</h2>
            <p className="mt-1 text-[0.9375rem] text-steel">Fem fagområder — alt du trenger for prosjektering og dokumentasjon.</p>
          </div>
          <Segmented<Filter>
            label="Filtrer etter kategori"
            value={filter}
            onChange={setFilter}
            size="sm"
            options={[{ value: "alle", label: "Alle" }, ...KATEGORIER.map((k) => ({ value: k.id, label: k.navn }))]}
          />
        </div>

        <p className="sr-only" aria-live="polite">{treff.length} kalkulatorer vises</p>

        {treff.length === 0 ? (
          <div className="bg-paper border border-line rounded-xl">
            <EmptyState
              title={`Ingen kalkulatorer passer «${søk}»`}
              action={<Button variant="secondary" icon="close" onClick={() => { setSøk(""); setFilter("alle"); }}>Nullstill søk</Button>}
            >
              Prøv et annet ord, for eksempel «energi», «NS 3031» eller «PERT».
            </EmptyState>
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <AnimatePresence mode="popLayout">
              {treff.map((k) => <KalkulatorKort key={k.href} k={k} visKategori />)}
            </AnimatePresence>
          </div>
        )}
      </section>

      {/* ── Bakgrunn ── */}
      <section aria-labelledby="bakgrunn" className="border-t border-line bg-paper">
        <div className="mx-auto max-w-[80rem] px-4 sm:px-6 lg:px-8 py-12 sm:py-16 grid gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)] lg:items-center">
          <div>
            <p className="text-[0.75rem] font-semibold uppercase tracking-[0.08em] text-orange-ink">Bakgrunnen</p>
            <h2 id="bakgrunn" className="mt-2 text-[1.75rem] sm:text-[2rem] font-extrabold leading-tight">
              Ett hode. {KALKULATORER.length} verktøy.
            </h2>
            <p className="mt-3 text-[0.9375rem] text-steel leading-relaxed">
              Utviklet av én student som har sittet i samme båt, for alle oss andre som vil levere bedre.
            </p>
          </div>
          <div>
            <blockquote className="border-l-[3px] border-orange pl-5 py-1 text-[1rem] leading-relaxed text-steel-700">
              ByggNexus er broen mellom tunge standarder og moderne digitalisering, egenhendig utviklet av{" "}
              <strong className="text-navy">Hamim Ihrari</strong>. Behovet for et system som ikke bare regner riktig, men som også
              forklarer logikken bak, lå til grunn.
            </blockquote>
            <dl className="mt-6 grid grid-cols-1 sm:grid-cols-3 gap-3">
              {[
                { icon: "person", label: "Utviklet av", value: "Hamim Ihrari" },
                { icon: "calculate", label: "Kalkulatorer", value: String(KALKULATORER.length) },
                { icon: "gavel", label: "Bygget på", value: "Norsk Standard" },
              ].map(({ icon, label, value }) => (
                <div key={label} className="flex items-center gap-3 rounded-lg border border-line bg-mist px-3.5 py-3">
                  <Icon name={icon} size={20} className="text-navy" />
                  <div>
                    <dt className="text-[0.6875rem] font-semibold uppercase tracking-[0.06em] text-steel">{label}</dt>
                    <dd className="text-[0.875rem] font-semibold text-navy">{value}</dd>
                  </div>
                </div>
              ))}
            </dl>
            <div className="mt-5">
              <ButtonLink href="/om" variant="ghost" size="sm" iconRight="arrow_forward">Les mer om ByggNexus</ButtonLink>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
