"use client";

import Link from "next/link";
import { motion, type Variants } from "framer-motion";
import { ArrowRight, BookOpenCheck, Calculator, ClipboardList, FileText, Globe, Ruler, Unlock } from "lucide-react";
import { KALKULATORER, finnKalkulator, type Kalkulator } from "@/lib/kalkulatorer";
import HeroVisual from "@/components/landing/HeroVisual";
import Skrivemaskin from "@/components/ui/Skrivemaskin";

// ── Animasjon: kort og presist. Redusert bevegelse håndteres av MotionConfig (reducedMotion="user") ──
const INN: Variants = {
  // Innholdet er alltid synlig (også uten JS): kun en kort, diskret bevegelse ved scroll
  skjult: { opacity: 0.6, y: 8 },
  synlig: { opacity: 1, y: 0, transition: { duration: 0.45, ease: [0.22, 1, 0.36, 1] } },
};
const RAD: Variants = { skjult: {}, synlig: { transition: { staggerChildren: 0.08 } } };
const VIS_VED_SCROLL = { initial: "skjult", whileInView: "synlig", viewport: { once: true, margin: "-80px" } } as const;

const k = (href: string) => finnKalkulator(href) as Kalkulator;

// ── Små tekniske diagrammer for utvalgte verktøy (rene SVG-er, ingen eksterne bilder) ──
function DiagramUverdi() {
  const lag = [
    { w: 6, f: "#FFFFFF" }, { w: 26, f: "#F7DCC6" }, { w: 4, f: "#C9D3E1" }, { w: 10, f: "#E9EEF5" }, { w: 6, f: "#FFFFFF" },
  ];
  let x = 22;
  return (
    <svg viewBox="0 0 120 64" className="w-full h-full" aria-hidden>
      {lag.map((l, i) => { const r = <rect key={i} x={x} y={10} width={l.w} height={44} fill={l.f} stroke="#071B33" strokeOpacity={0.4} strokeWidth={0.8} />; x += l.w; return r; })}
      <path d="M8 32h12m-4-3 4 3-4 3" stroke="#FF6500" strokeWidth={1.6} fill="none" />
      <path d="M78 32h14m-4-3 4 3-4 3" stroke="#FF6500" strokeWidth={1.6} fill="none" strokeOpacity={0.45} />
      <text x={98} y={35} fontSize={9} fontFamily="var(--font-mono)" fill="#071B33">U</text>
    </svg>
  );
}
function DiagramVarmetap() {
  return (
    <svg viewBox="0 0 120 64" className="w-full h-full" aria-hidden>
      <path d="M40 56V30l20-16 20 16v26Z" fill="#FFFFFF" stroke="#071B33" strokeOpacity={0.55} strokeWidth={1} />
      <rect x={54} y={40} width={12} height={16} fill="#E9EEF5" stroke="#071B33" strokeOpacity={0.4} strokeWidth={0.8} />
      {[[30, 34], [90, 34], [60, 6]].map(([x, y], i) => (
        <path key={i} d={i === 2 ? `M${x} ${y + 6}v-6m-3 3 3-3 3 3` : `M${x === 30 ? x + 6 : x - 6} ${y}h${x === 30 ? -8 : 8}m${x === 30 ? 3 : -3}-3 ${x === 30 ? -3 : 3} 3 ${x === 30 ? 3 : -3} 3`} stroke="#FF6500" strokeWidth={1.4} fill="none" />
      ))}
      <path d="M12 58h96" stroke="#3563F6" strokeOpacity={0.6} strokeWidth={0.8} strokeDasharray="2 2" />
    </svg>
  );
}
function DiagramRos() {
  const f = ["#E8F6EF", "#FFF6E5", "#FDECEE"];
  return (
    <svg viewBox="0 0 120 64" className="w-full h-full" aria-hidden>
      {[0, 1, 2].map((r) => [0, 1, 2].map((c) => (
        <rect key={`${r}${c}`} x={36 + c * 17} y={6 + r * 17} width={15} height={15} rx={2}
          fill={f[Math.min(2, Math.max(0, c - r + 1))]} stroke="#071B33" strokeOpacity={0.2} strokeWidth={0.8} />
      )))}
      <circle cx={36 + 2 * 17 + 7.5} cy={6 + 7.5} r={3.2} fill="#FF6500" />
      <text x={20} y={34} fontSize={8} fontFamily="var(--font-mono)" fill="#64748B">K</text>
      <text x={60} y={62} fontSize={8} fontFamily="var(--font-mono)" fill="#64748B">S</text>
    </svg>
  );
}
function DiagramSha() {
  return (
    <svg viewBox="0 0 120 64" className="w-full h-full" aria-hidden>
      <rect x={34} y={4} width={52} height={56} rx={3} fill="#FFFFFF" stroke="#071B33" strokeOpacity={0.45} strokeWidth={1} />
      {[0, 1, 2, 3].map((i) => (
        <g key={i}>
          <rect x={40} y={12 + i * 11} width={7} height={7} rx={1.5} fill={i < 3 ? "#FF6500" : "#FFFFFF"} stroke={i < 3 ? "#FF6500" : "#C9D3E1"} strokeWidth={0.8} />
          <rect x={51} y={14 + i * 11} width={i % 2 ? 22 : 28} height={3} rx={1.5} fill="#DFE6F0" />
        </g>
      ))}
    </svg>
  );
}

const UTVALGT: { k: Kalkulator; tekst: string; Diagram: () => React.JSX.Element }[] = [
  { k: k("/u-verdi"), tekst: "Lag-for-lag beregning av varmegjennomgang, sammenlignet med TEK17-grenseverdier.", Diagram: DiagramUverdi },
  { k: k("/varmetap"), tekst: "Transmisjon, infiltrasjon og ventilasjon gir årlig energibehov og effektbehov.", Diagram: DiagramVarmetap },
  { k: k("/ros"), tekst: "Kartlegg farer, vurder sannsynlighet og konsekvens, og følg opp tiltak.", Diagram: DiagramRos },
  { k: k("/sha-plan"), tekst: "Strukturert SHA-plan med risikoforhold, tiltak og fremdrift — klar som PDF.", Diagram: DiagramSha },
];

const STEG = [
  { nr: "01", tittel: "Planlegg", Ikon: ClipboardList, tekst: "Bryt prosjektet ned, estimer varighet med usikkerhet og legg grunnlaget for SHA-arbeidet.", verktoy: ["/wbs", "/pert-standard", "/sha-plan"] },
  { nr: "02", tittel: "Beregn", Ikon: Calculator, tekst: "Beregn med åpne formler og forutsetninger, med referanse til norske standarder.", verktoy: ["/u-verdi", "/varmetap", "/overvann", "/lcc"] },
  { nr: "03", tittel: "Dokumenter", Ikon: FileText, tekst: "Vurder risiko, følg opp tiltak og eksporter ryddige rapporter til prosjektmappen.", verktoy: ["/ros", "/sja", "/skaderisiko"] },
];

export default function LandingPage() {
  return (
    <div>
      {/* ═══ Hero ═══ */}
      <section className="relative overflow-hidden border-b border-line bg-paper" aria-labelledby="hero-tittel">
        <div className="absolute inset-0 blueprint-grid opacity-60 [mask-image:linear-gradient(to_bottom,black,transparent_85%)]" aria-hidden />
        <div className="relative mx-auto max-w-[80rem] 2xl:max-w-[88rem] px-4 sm:px-6 lg:px-8 py-14 sm:py-20 lg:py-24 grid gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)] lg:items-center">
          <div className="max-w-xl">
            <p style={{ animationDelay: "0ms" }} className="inn inline-flex items-center gap-2 text-[0.75rem] font-semibold uppercase tracking-[0.14em] text-orange-ink">
              <span className="h-px w-8 bg-orange" aria-hidden /> <Skrivemaskin tekst="Fagverktøy for bygg og anlegg" />
            </p>
            <h1 id="hero-tittel" style={{ animationDelay: "80ms" }} className="inn mt-5 text-[2.5rem] sm:text-[3.5rem] lg:text-[4rem] font-extrabold leading-[1.02] tracking-[-0.04em]">
              Presisjon i hvert prosjekt.
            </h1>
            <p style={{ animationDelay: "160ms" }} className="inn mt-6 text-[1.0625rem] sm:text-[1.125rem] leading-relaxed text-steel-700">
              Digitale fagverktøy for bygg og anlegg. Fra bygningsfysikk og energiberegninger til risikoanalyse og
              prosjektstyring — samlet på ett sted.
            </p>
            <div style={{ animationDelay: "240ms" }} className="inn mt-9 flex flex-wrap gap-3">
              <Link href="#fagverktoy" className="group inline-flex items-center gap-2 h-12 px-6 rounded-md bg-orange text-navy font-semibold hover:bg-orange-600 transition-colors">
                Utforsk fagverktøy
                <ArrowRight size={18} className="transition-transform group-hover:translate-x-0.5" aria-hidden />
              </Link>
              <Link href="#slik-fungerer" className="inline-flex items-center gap-2 h-12 px-6 rounded-md border border-line-strong bg-paper text-navy font-semibold hover:border-navy transition-colors">
                Slik fungerer ByggNexus
              </Link>
            </div>
          </div>

          <div className="relative inn" style={{ animationDelay: "150ms" }}>
            <HeroVisual />
          </div>
        </div>
      </section>

      {/* ═══ Tillit og verdi ═══ */}
      <section aria-label="Hva ByggNexus tilbyr" className="border-b border-line bg-paper">
        <motion.ul {...VIS_VED_SCROLL} variants={RAD} className="mx-auto max-w-[80rem] 2xl:max-w-[88rem] px-4 sm:px-6 lg:px-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 lg:divide-x divide-line">
          {[
            { Ikon: Ruler, t: "Norske standarder", s: "NS 3031 · NS-EN ISO 6946 · NS 5814" },
            { Ikon: Globe, t: "Rett i nettleseren", s: "Ingen installasjon" },
            { Ikon: FileText, t: "PDF-rapporter", s: "Fra de fleste verktøyene" },
            { Ikon: Unlock, t: "Gratis å bruke", s: "Innlogging er valgfritt" },
          ].map(({ Ikon, t, s }) => (
            <motion.li key={t} variants={INN} className="flex items-center gap-3 py-5 lg:px-6 first:lg:pl-0">
              <Ikon size={22} strokeWidth={1.5} className="text-navy shrink-0" aria-hidden />
              <div>
                <p className="text-[0.9375rem] font-semibold text-navy">{t}</p>
                <p className="text-[0.8125rem] text-steel num">{s}</p>
              </div>
            </motion.li>
          ))}
        </motion.ul>
      </section>

      {/* ═══ Utvalgte verktøy ═══ */}
      <section id="fagverktoy" aria-labelledby="utvalgt-tittel" className="scroll-mt-20 mx-auto max-w-[80rem] 2xl:max-w-[88rem] px-4 sm:px-6 lg:px-8 py-20 sm:py-24">
        <motion.div {...VIS_VED_SCROLL} variants={RAD} className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
          <div className="max-w-2xl">
            <motion.p variants={INN} className="text-[0.75rem] font-semibold uppercase tracking-[0.14em] text-orange-ink">Utvalgte fagverktøy</motion.p>
            <motion.h2 variants={INN} className="mt-3 text-[2rem] sm:text-[2.5rem] font-extrabold leading-tight tracking-[-0.03em]">
              Verktøy for virkelige byggeprosjekter
            </motion.h2>
          </div>
          <motion.div variants={INN}>
            <Link href="/kalkulatorer" className="group inline-flex items-center gap-2 font-semibold text-navy hover:text-orange-ink">
              Se alle {KALKULATORER.length} fagverktøy
              <ArrowRight size={18} className="transition-transform group-hover:translate-x-0.5" aria-hidden />
            </Link>
          </motion.div>
        </motion.div>

        <motion.ul {...VIS_VED_SCROLL} variants={RAD} className="mt-12 grid gap-px bg-line border border-line rounded-xl overflow-hidden sm:grid-cols-2 lg:grid-cols-4">
          {UTVALGT.map(({ k, tekst, Diagram }) => (
            <motion.li key={k.href} variants={INN} className="bg-paper">
              <Link href={k.href} className="group flex flex-col h-full p-6 sm:p-7 hover:bg-mist/60 focus-visible:bg-mist/60 transition-colors">
                <div className="h-24 -mx-1 rounded-lg bg-mist border border-line p-3 group-hover:border-navy/25 transition-colors">
                  <Diagram />
                </div>
                <div className="mt-6 flex items-center justify-between gap-2">
                  <h3 className="text-[1.125rem] font-bold">{k.navn}</h3>
                  {k.standard && <span className="num text-[0.6875rem] text-steel whitespace-nowrap">{k.standard}</span>}
                </div>
                <p className="mt-2 text-[0.875rem] leading-relaxed text-steel-700 flex-1">{tekst}</p>
                <span className="mt-6 inline-flex items-center gap-1.5 text-[0.875rem] font-semibold text-navy group-hover:text-orange-ink transition-colors">
                  Åpne verktøy <ArrowRight size={16} className="transition-transform group-hover:translate-x-0.5" aria-hidden />
                </span>
              </Link>
            </motion.li>
          ))}
        </motion.ul>
      </section>

      {/* ═══ Slik fungerer ByggNexus ═══ */}
      <section id="slik-fungerer" aria-labelledby="slik-tittel" className="scroll-mt-20 border-y border-line bg-paper">
        <div className="mx-auto max-w-[80rem] 2xl:max-w-[88rem] px-4 sm:px-6 lg:px-8 py-20 sm:py-24">
          <motion.div {...VIS_VED_SCROLL} variants={RAD} className="max-w-2xl">
            <motion.p variants={INN} className="text-[0.75rem] font-semibold uppercase tracking-[0.14em] text-orange-ink">Ingeniørarbeid i praksis</motion.p>
            <motion.h2 id="slik-tittel" variants={INN} className="mt-3 text-[2rem] sm:text-[2.5rem] font-extrabold leading-tight tracking-[-0.03em]">
              Slik fungerer ByggNexus
            </motion.h2>
            <motion.p variants={INN} className="mt-4 text-[1rem] leading-relaxed text-steel-700">
              Verktøyene følger arbeidsflyten i et byggeprosjekt — fra planlegging og beregning til dokumentasjon.
            </motion.p>
          </motion.div>

          <div className="relative mt-14">
            {/* Forbindelseslinje som tegnes inn */}
            <svg className="hidden lg:block absolute left-0 right-0 top-6 h-2 w-full" preserveAspectRatio="none" viewBox="0 0 100 2" aria-hidden>
              <motion.line x1="4" y1="1" x2="96" y2="1" stroke="#C9D3E1" strokeWidth="0.3" strokeDasharray="1 1"
                initial={{ pathLength: 0 }} whileInView={{ pathLength: 1 }} viewport={{ once: true }} transition={{ duration: 1.1, ease: "easeInOut" }} />
            </svg>
            <motion.ol {...VIS_VED_SCROLL} variants={RAD} className="relative grid gap-10 lg:grid-cols-3 lg:gap-12">
              {STEG.map(({ nr, tittel, Ikon, tekst, verktoy }) => (
                <motion.li key={nr} variants={INN}>
                  <div className="flex items-center gap-3">
                    <span className="grid place-items-center w-12 h-12 rounded-lg bg-navy text-white"><Ikon size={22} strokeWidth={1.6} aria-hidden /></span>
                    <span className="num text-[0.8125rem] font-semibold text-orange-ink">{nr}</span>
                  </div>
                  <h3 className="mt-5 text-[1.375rem] font-bold">{tittel}</h3>
                  <p className="mt-2 text-[0.9375rem] leading-relaxed text-steel-700">{tekst}</p>
                  <ul className="mt-5 flex flex-wrap gap-2">
                    {verktoy.map((h) => {
                      const kk = finnKalkulator(h);
                      return kk ? (
                        <li key={h}>
                          <Link href={h} className="inline-flex items-center h-8 px-3 rounded-md border border-line bg-paper text-[0.8125rem] font-medium text-navy hover:border-navy transition-colors">
                            {kk.navn}
                          </Link>
                        </li>
                      ) : null;
                    })}
                  </ul>
                </motion.li>
              ))}
            </motion.ol>
          </div>
        </div>
      </section>

      {/* ═══ Om ByggNexus ═══ */}
      <section aria-labelledby="bakgrunn" className="mx-auto max-w-[80rem] 2xl:max-w-[88rem] px-4 sm:px-6 lg:px-8 py-20 sm:py-24">
        <motion.div {...VIS_VED_SCROLL} variants={RAD} className="grid gap-10 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
          <div>
            <motion.p variants={INN} className="text-[0.75rem] font-semibold uppercase tracking-[0.14em] text-orange-ink">Bakgrunnen</motion.p>
            <motion.h2 id="bakgrunn" variants={INN} className="mt-3 text-[2rem] sm:text-[2.5rem] font-extrabold leading-tight tracking-[-0.03em]">
              Ett hode. {KALKULATORER.length} verktøy.
            </motion.h2>
            <motion.p variants={INN} className="mt-4 text-[1rem] leading-relaxed text-steel-700">
              Utviklet av én student som har sittet i samme båt, for alle oss andre som vil levere bedre.
            </motion.p>
          </div>
          <motion.div variants={INN}>
            <blockquote className="border-l-2 border-orange pl-6 text-[1.125rem] leading-relaxed text-navy">
              ByggNexus er broen mellom tunge standarder og moderne digitalisering, egenhendig utviklet av{" "}
              <strong>Hamim Ihrari</strong>. Behovet for et system som ikke bare regner riktig, men som også
              forklarer logikken bak, lå til grunn.
            </blockquote>
            <div className="mt-8 flex flex-wrap items-center gap-x-8 gap-y-3 text-[0.875rem]">
              <span className="text-steel">Utviklet av <span className="font-semibold text-navy">Hamim Ihrari</span></span>
              <Link href="/om" className="group inline-flex items-center gap-1.5 font-semibold text-navy hover:text-orange-ink">
                <BookOpenCheck size={17} aria-hidden /> Les mer om ByggNexus
                <ArrowRight size={16} className="transition-transform group-hover:translate-x-0.5" aria-hidden />
              </Link>
            </div>
          </motion.div>
        </motion.div>
      </section>

      {/* ═══ Avsluttende handling ═══ */}
      <section aria-labelledby="cta-tittel" className="relative overflow-hidden bg-navy">
        <div className="absolute inset-0 opacity-[0.07] [background-image:linear-gradient(#fff_1px,transparent_1px),linear-gradient(90deg,#fff_1px,transparent_1px)] [background-size:24px_24px]" aria-hidden />
        <motion.div {...VIS_VED_SCROLL} variants={RAD} className="relative mx-auto max-w-[80rem] 2xl:max-w-[88rem] px-4 sm:px-6 lg:px-8 py-16 sm:py-20 flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
          <motion.h2 id="cta-tittel" variants={INN} className="text-[1.75rem] sm:text-[2.25rem] font-extrabold leading-tight tracking-[-0.03em] text-white max-w-xl">
            Finn riktig fagverktøy for prosjektet ditt
          </motion.h2>
          <motion.div variants={INN}>
            <Link href="/kalkulatorer" className="group inline-flex items-center gap-2 h-12 px-6 rounded-md bg-orange text-navy font-semibold hover:bg-orange-600 transition-colors">
              Utforsk alle kalkulatorer
              <ArrowRight size={18} className="transition-transform group-hover:translate-x-0.5" aria-hidden />
            </Link>
          </motion.div>
        </motion.div>
      </section>
    </div>
  );
}
