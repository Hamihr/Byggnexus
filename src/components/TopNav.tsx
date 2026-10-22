"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useId, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import Logo from "@/components/Logo";
import LoginButton from "@/components/LoginButton";
import Icon from "@/components/ui/Icon";
import { KALKULATORER, KATEGORIER } from "@/lib/kalkulatorer";
import { apneSok } from "@/lib/sistBrukt";

const LENKER = [
  { href: "/kalkulatorer", label: "Alle kalkulatorer" },
  { href: "/dashboard", label: "Dashbord" },
  { href: "/om", label: "Om" },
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

/** Megameny med kalkulatorene gruppert etter kategori. */
function Megameny({ id, onLukk }: { id: string; onLukk: () => void }) {
  return (
    <motion.div
      id={id}
      initial={{ opacity: 0, y: -6 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -6 }}
      transition={{ duration: 0.16, ease: "easeOut" }}
      className="absolute left-0 right-0 top-full border-b border-line bg-paper shadow-pop"
    >
      <div className="mx-auto max-w-[80rem] px-6 lg:px-8 py-6 grid grid-cols-5 gap-6">
        {KATEGORIER.map((kat) => (
          <div key={kat.id} className="min-w-0">
            <p className="flex items-center gap-1.5 text-[0.6875rem] font-semibold uppercase tracking-[0.08em] text-steel mb-2">
              <Icon name={kat.ikon} size={14} />
              {kat.navn}
            </p>
            <ul className="flex flex-col gap-0.5">
              {KALKULATORER.filter((k) => k.kategori === kat.id).map((k) => (
                <li key={k.href}>
                  <Link href={k.href} onClick={onLukk}
                    className="group flex items-start gap-2.5 -mx-2 px-2 py-2 rounded-md hover:bg-mist">
                    <span className="mt-0.5 grid place-items-center w-7 h-7 rounded-md bg-navy-100 text-navy shrink-0 group-hover:bg-navy group-hover:text-white transition-colors">
                      <Icon name={k.ikon} size={15} />
                    </span>
                    <span className="min-w-0">
                      <span className="block text-[0.8125rem] font-semibold text-navy leading-snug">{k.navn}</span>
                      <span className="block text-[0.75rem] text-steel leading-snug line-clamp-2">{k.beskrivelse}</span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      <div className="border-t border-line bg-mist">
        <div className="mx-auto max-w-[80rem] px-6 lg:px-8 h-11 flex items-center justify-between text-[0.8125rem]">
          <span className="text-steel">{KALKULATORER.length} kalkulatorer for bygg og anlegg</span>
          <Link href="/kalkulatorer" onClick={onLukk} className="inline-flex items-center gap-1 font-semibold text-blue hover:underline underline-offset-2">
            Se alle kalkulatorer <Icon name="arrow_forward" size={15} />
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
                    <Icon name={k.ikon} size={18} className="text-steel" />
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
  const megaId = useId();
  const mobilId = useId();

  // Esc og klikk utenfor lukker megamenyen
  useEffect(() => {
    if (!megaÅpen && !mobilÅpen) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") { setMegaSti(null); setMobilSti(null); } };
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
    <header ref={headerRef} className="sticky top-0 z-50 bg-paper/95 backdrop-blur-sm border-b border-line">
      <div className="mx-auto max-w-[80rem] h-16 px-4 sm:px-6 lg:px-8 flex items-center gap-4">
        <Link href="/" aria-label="ByggNexus – til forsiden" className="shrink-0 rounded-md">
          <Logo height="2rem" />
        </Link>

        <nav aria-label="Hovedmeny" className="hidden lg:flex items-center gap-1 ml-4">
          <button
            type="button"
            aria-expanded={megaÅpen}
            aria-controls={megaId}
            onClick={() => setMegaÅpen(!megaÅpen)}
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
      </div>

      <AnimatePresence>
        {megaÅpen && <Megameny id={megaId} onLukk={() => setMegaÅpen(false)} />}
      </AnimatePresence>
      <AnimatePresence>
        {mobilÅpen && <Mobilmeny id={mobilId} pathname={pathname} onLukk={() => setMobilÅpen(false)} />}
      </AnimatePresence>
    </header>
  );
}
