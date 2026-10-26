"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useId, useRef, useState } from "react";
import { AnimatePresence, motion, useMotionValue, useReducedMotion, useSpring, useTransform } from "framer-motion";
import Logo from "@/components/Logo";
import LoginButton from "@/components/LoginButton";
import Icon from "@/components/ui/Icon";
import { KALKULATORER, KATEGORIER, finnKalkulator, kategoriNavn, type KategoriId } from "@/lib/kalkulatorer";
import { apneSok } from "@/lib/sistBrukt";
import { ArrowRight } from "lucide-react";
import { EASE_UT } from "@/lib/bevegelse";
import KalkulatorIkon from "@/components/KalkulatorIkon";

/* Bevegelse (etter MorphingMegaMenu fra easyui.site): kraftig ease-out, kort lukkeforsinkelse */
const LUKK_ETTER = 120; // ms — pekeren kan krysse gapet mellom knapp og panel
const GAP = 10;          // «hover-bro» over panelet
const PIL = 12;

const LENKER = [
  { href: "/kalkulatorer", label: "Alle kalkulatorer" },
  { href: "/dashboard", label: "Dashbord" },
  { href: "/om", label: "Om ByggNexus" },
];

function SokKnapp({ kompakt = false }: { kompakt?: boolean }) {
  if (kompakt) {
    return (
      <button type="button" onClick={apneSok} aria-label="Søk etter kalkulator"
        className="grid place-items-center w-10 h-10 rounded-md text-navy hover:bg-mist">
        <Icon name="search" size={22} />
      </button>
    );
  }
  return (
    <button
      type="button"
      onClick={apneSok}
      className="group flex items-center gap-2 h-9 w-56 xl:w-64 pl-3 pr-2 rounded-md border border-line-strong bg-mist text-steel text-[0.8125rem] hover:border-steel hover:bg-paper transition-colors"
    >
      <Icon name="search" size={17} />
      <span className="flex-1 text-left">Søk etter kalkulator …</span>
      <kbd className="num text-[0.625rem] border border-line rounded px-1.5 py-0.5 bg-paper">Ctrl K</kbd>
    </button>
  );
}

/**
 * Megameny: kategoriene fra registeret (samme som oversikten og bunnteksten),
 * fordelt på tre kolonner. Kategorier som ikke er plassert her havner i siste kolonne.
 */
const KOLONNER: KategoriId[][] = [["hms"], ["prosjekt", "konstruksjon", "tilstand"], ["energi", "vann"]];
const MENY: { id: KategoriId; tittel: string; hrefs: string[] }[][] = (() => {
  const plassert = new Set(KOLONNER.flat());
  const kolonner = KOLONNER.map((k) => [...k]);
  for (const k of KATEGORIER) if (!plassert.has(k.id)) kolonner[kolonner.length - 1].push(k.id);
  return kolonner.map((ids) => ids.map((id) => ({
    id,
    tittel: kategoriNavn(id),
    hrefs: KALKULATORER.filter((x) => x.kategori === id).map((x) => x.href),
  })).filter((g) => g.hrefs.length > 0));
})();

function Megameny({
  id, onLukk, opprinnelse, pilX, lenkeRef, onPekerInn, onPekerUt,
}: {
  id: string;
  onLukk: () => void;
  /** Knappens midtpunkt relativt til panelets venstre kant (px) — panelet vokser ut herfra */
  opprinnelse: number;
  pilX: ReturnType<typeof useTransform<number, number>>;
  lenkeRef: (el: HTMLAnchorElement | null) => void;
  onPekerInn: () => void;
  onPekerUt: () => void;
}) {
  const redusert = useReducedMotion();
  return (
    <motion.div
      id={id}
      className="absolute left-4 lg:left-8 top-full w-[min(60rem,calc(100%-4rem))] z-50"
      style={{ paddingTop: GAP, transformOrigin: `${opprinnelse}px 0px` }}
      initial={{ opacity: 0, scale: redusert ? 1 : 0.97 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: redusert ? 1 : 0.98, transition: { duration: 0.12, ease: EASE_UT } }}
      transition={{ duration: 0.18, ease: EASE_UT }}
      onPointerEnter={onPekerInn}
      onPointerLeave={(e) => e.pointerType !== "touch" && onPekerUt()}
    >
      {/* Pil som følger pekeren langs knappen */}
      <motion.span
        aria-hidden
        className="pointer-events-none absolute z-10 block rounded-tl-[3px] border-l border-t border-line bg-paper"
        style={{ width: PIL, height: PIL, x: pilX, rotate: 45, top: GAP - PIL / 2 + 1, left: 0 }}
      />
      <div className="relative rounded-lg border border-line bg-paper shadow-pop overflow-hidden">
        <div className="grid grid-cols-3 divide-x divide-line">
          {MENY.map((kol, ki) => (
            <div key={ki} className="px-5 py-5 flex flex-col gap-5">
              {kol.map((gruppe, gi) => (
                <div key={gruppe.id}>
                  <p className="px-3 mb-2 text-[0.75rem] font-semibold uppercase tracking-[0.08em] text-steel-700">{gruppe.tittel}</p>
                  <ul className="flex flex-col">
                    {gruppe.hrefs.map((href, hi) => (
                      <motion.li
                        key={href}
                        initial={{ opacity: 0, y: redusert ? 0 : 4 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.2, ease: EASE_UT, delay: redusert ? 0 : 0.03 * ki + 0.015 * (gi * 3 + hi) }}
                      >
                        <Link href={href} onClick={onLukk} ref={ki === 0 && gi === 0 && hi === 0 ? lenkeRef : undefined}
                          className="group flex items-center gap-3 px-3 h-11 rounded-md text-[1rem] text-navy outline-none transition-colors duration-150 hover:bg-mist focus-visible:bg-mist focus-visible:ring-2 focus-visible:ring-blue/40">
                          <KalkulatorIkon href={href} size={20} strokeWidth={1.5} className="shrink-0 text-steel-700 transition-colors group-hover:text-orange group-focus-visible:text-orange" />
                          {finnKalkulator(href)?.navn}
                        </Link>
                      </motion.li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          ))}
        </div>
        <div className="flex items-center justify-between px-6 h-14 border-t border-line bg-mist text-[0.9375rem]">
          <span className="text-steel-700">{KALKULATORER.length} fagverktøy for bygg og anlegg</span>
          <Link href="/kalkulatorer" onClick={onLukk} className="group inline-flex items-center gap-2 font-semibold text-navy hover:text-orange-ink">
            Se alle kalkulatorer <ArrowRight size={18} className="transition-transform group-hover:translate-x-0.5" aria-hidden />
          </Link>
        </div>
      </div>
    </motion.div>
  );
}

/** Mobilmeny: søk, lenker og alle kalkulatorer gruppert. */
function Mobilmeny({ id, onLukk, pathname }: { id: string; onLukk: () => void; pathname: string }) {
  return (
    <motion.div
      id={id}
      initial={{ opacity: 0, y: -8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -8 }}
      transition={{ duration: 0.18, ease: "easeOut" }}
      className="lg:hidden fixed inset-x-0 top-16 bottom-0 z-40 overflow-y-auto bg-paper border-t border-line"
    >
      <div className="px-4 py-4 flex flex-col gap-5">
        <button type="button" onClick={() => { onLukk(); apneSok(); }}
          className="flex items-center gap-2 h-11 px-3 rounded-md border border-line-strong bg-mist text-steel text-[0.875rem]">
          <Icon name="search" size={19} /> Søk etter kalkulator …
        </button>
        <nav aria-label="Hovedmeny (mobil)" className="flex flex-col">
          {[{ href: "/", label: "Hjem" }, ...LENKER].map((l) => (
            <Link key={l.href} href={l.href} onClick={onLukk}
              aria-current={pathname === l.href ? "page" : undefined}
              className={`flex items-center justify-between h-11 px-1 border-b border-line text-[0.9375rem] font-medium ${pathname === l.href ? "text-orange-ink" : "text-navy"}`}>
              {l.label}
              <Icon name="chevron_right" size={18} className="text-steel" />
            </Link>
          ))}
        </nav>
        {KATEGORIER.map((kat) => (
          <div key={kat.id}>
            <p className="text-[0.6875rem] font-semibold uppercase tracking-[0.08em] text-steel mb-1">{kat.navn}</p>
            <ul>
              {KALKULATORER.filter((k) => k.kategori === kat.id).map((k) => (
                <li key={k.href}>
                  <Link href={k.href} onClick={onLukk}
                    aria-current={pathname === k.href ? "page" : undefined}
                    className={`flex items-center gap-3 h-11 px-1 text-[0.875rem] ${pathname === k.href ? "font-semibold text-orange-ink" : "text-navy"}`}>
                    <KalkulatorIkon href={k.href} size={18} className="text-steel" />
                    {k.navn}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
        <div className="pt-2 pb-6"><LoginButton full /></div>
      </div>
    </motion.div>
  );
}

export default function TopNav() {
  const pathname = usePathname();
  // Menyene huskes per side: navigasjon til en ny side lukker dem automatisk
  const [megaSti, setMegaSti] = useState<string | null>(null);
  const [mobilSti, setMobilSti] = useState<string | null>(null);
  const megaÅpen = megaSti === pathname;
  const mobilÅpen = mobilSti === pathname;
  const setMegaÅpen = (v: boolean) => setMegaSti(v ? pathname : null);
  const setMobilÅpen = (v: boolean) => setMobilSti(v ? pathname : null);
  const headerRef = useRef<HTMLElement>(null);
  const knappRef = useRef<HTMLButtonElement>(null);
  const forsteLenke = useRef<HTMLAnchorElement | null>(null);
  const lukkTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const [opprinnelse, setOpprinnelse] = useState(0);
  // Pilen følger pekeren langs knappen (fjær), låst innenfor knappens bredde
  const pilRaa = useMotionValue(0);
  const pilFjaer = useSpring(pilRaa, { stiffness: 600, damping: 45, mass: 0.6 });
  const pilX = useTransform(pilFjaer, (v) => v - PIL / 2);
  const megaId = useId();

  /** Knappens geometri relativt til panelets venstre kant */
  const knappGeometri = () => {
    const k = knappRef.current, h = headerRef.current?.firstElementChild as HTMLElement | null;
    if (!k || !h) return null;
    const kr = k.getBoundingClientRect(), hr = h.getBoundingClientRect();
    const panelVenstre = hr.left + (window.innerWidth >= 1024 ? 32 : 16);
    return { midt: kr.left + kr.width / 2 - panelVenstre, venstre: kr.left - panelVenstre, bredde: kr.width };
  };
  const apneMega = () => {
    clearTimeout(lukkTimer.current);
    const g = knappGeometri();
    if (g) {
      setOpprinnelse(g.midt);
      pilRaa.set(g.midt);
      if (!megaÅpen) pilFjaer.jump(g.midt);
    }
    setMegaÅpen(true);
  };
  const planleggLukk = () => {
    clearTimeout(lukkTimer.current);
    lukkTimer.current = setTimeout(() => setMegaSti(null), LUKK_ETTER);
  };
  useEffect(() => () => clearTimeout(lukkTimer.current), []);
  const mobilId = useId();

  // Esc og klikk utenfor lukker megamenyen
  useEffect(() => {
    if (!megaÅpen && !mobilÅpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      if (megaÅpen) knappRef.current?.focus(); // fokus tilbake til knappen
      setMegaSti(null);
      setMobilSti(null);
    };
    const onClick = (e: MouseEvent) => {
      if (megaÅpen && headerRef.current && !headerRef.current.contains(e.target as Node)) setMegaSti(null);
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("mousedown", onClick);
    return () => { window.removeEventListener("keydown", onKey); window.removeEventListener("mousedown", onClick); };
  }, [megaÅpen, mobilÅpen]);

  // Lås bakgrunnsrulling når mobilmenyen er åpen
  useEffect(() => {
    document.body.style.overflow = mobilÅpen ? "hidden" : "";
    return () => { document.body.style.overflow = ""; };
  }, [mobilÅpen]);

  const erKalkulator = KALKULATORER.some((k) => k.href === pathname);

  return (
    <header ref={headerRef} className="sticky top-0 z-50 bg-paper border-b border-line">
      <div className="relative mx-auto max-w-[80rem] 2xl:max-w-[88rem] h-16 px-4 sm:px-6 lg:px-8 flex items-center gap-4">
        <Link href="/" aria-label="ByggNexus – til forsiden" className="shrink-0 rounded-md">
          <Logo height="2rem" />
        </Link>

        <nav aria-label="Hovedmeny" className="hidden lg:flex items-center gap-1 ml-4">
          <button
            ref={knappRef}
            type="button"
            aria-expanded={megaÅpen}
            aria-controls={megaId}
            onClick={() => (megaÅpen ? setMegaÅpen(false) : apneMega())}
            onPointerEnter={(e) => { if (e.pointerType === "mouse") apneMega(); }}
            onPointerLeave={(e) => { if (e.pointerType === "mouse") planleggLukk(); }}
            onPointerMove={(e) => {
              const g = knappGeometri();
              if (!g || !megaÅpen) return;
              const kr = e.currentTarget.getBoundingClientRect();
              const x = g.venstre + Math.min(Math.max(e.clientX - kr.left, 10), kr.width - 10);
              pilRaa.set(x);
            }}
            onKeyDown={(e) => {
              if (e.key === "ArrowDown") {
                e.preventDefault();
                apneMega();
                setTimeout(() => forsteLenke.current?.focus(), 30);
              }
            }}
            className={`inline-flex items-center gap-1 h-9 px-3 rounded-md text-[0.875rem] font-medium transition-colors ${
              megaÅpen || erKalkulator ? "text-navy bg-mist" : "text-steel-700 hover:text-navy hover:bg-mist"
            }`}
          >
            Kalkulatorer
            <Icon name="expand_more" size={18} className={`transition-transform duration-200 ${megaÅpen ? "rotate-180" : ""}`} />
          </button>
          {LENKER.slice(1).map((l) => {
            const aktiv = pathname === l.href;
            return (
              <Link key={l.href} href={l.href} aria-current={aktiv ? "page" : undefined}
                className={`relative inline-flex items-center h-9 px-3 rounded-md text-[0.875rem] font-medium transition-colors ${
                  aktiv ? "text-navy" : "text-steel-700 hover:text-navy hover:bg-mist"
                }`}>
                {l.label}
                {aktiv && <span className="absolute left-3 right-3 -bottom-[13px] h-[2px] bg-orange" aria-hidden />}
              </Link>
            );
          })}
        </nav>

        <div className="ml-auto flex items-center gap-2">
          <div className="hidden md:block"><SokKnapp /></div>
          <div className="md:hidden"><SokKnapp kompakt /></div>
          <Link href="/kalkulatorer" className="hidden lg:inline-flex items-center h-9 px-4 rounded-md bg-orange text-navy text-[0.875rem] font-semibold hover:bg-orange-600 transition-colors">
            Alle kalkulatorer
          </Link>
          <div className="hidden lg:block"><LoginButton /></div>
          <button
            type="button"
            className="lg:hidden grid place-items-center w-10 h-10 rounded-md text-navy hover:bg-mist"
            aria-label={mobilÅpen ? "Lukk meny" : "Åpne meny"}
            aria-expanded={mobilÅpen}
            aria-controls={mobilId}
            onClick={() => setMobilÅpen(!mobilÅpen)}
          >
            <Icon name={mobilÅpen ? "close" : "menu"} size={24} />
          </button>
        </div>
        <AnimatePresence>
          {megaÅpen && (
            <Megameny
              id={megaId}
              onLukk={() => setMegaÅpen(false)}
              opprinnelse={opprinnelse}
              pilX={pilX}
              lenkeRef={(el) => { forsteLenke.current = el; }}
              onPekerInn={() => clearTimeout(lukkTimer.current)}
              onPekerUt={planleggLukk}
            />
          )}
        </AnimatePresence>
      </div>

      <AnimatePresence>
        {mobilÅpen && <Mobilmeny id={mobilId} pathname={pathname} onLukk={() => setMobilÅpen(false)} />}
      </AnimatePresence>
    </header>
  );
}
