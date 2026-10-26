"use client";

import { useState, useEffect, useRef, useCallback, useMemo, useId } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import { KALKULATORER, kategoriNavn, sokKalkulatorer, type Kalkulator } from "@/lib/kalkulatorer";
import { APNE_SOK, useSistBrukt } from "@/lib/sistBrukt";
import KalkulatorIkon from "@/components/KalkulatorIkon";
import Icon from "@/components/ui/Icon";

/** Søkepalett (Ctrl/⌘ + K) over de faktiske kalkulatorene. */
export default function CommandPalette() {
  const router = useRouter();
  const sistBrukt = useSistBrukt();
  const [åpen, setÅpen] = useState(false);
  const [query, setQuery] = useState("");
  const [valgt, setValgt] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const forrigeFokus = useRef<HTMLElement | null>(null);
  const listId = useId();

  const åpne = useCallback(() => {
    forrigeFokus.current = document.activeElement as HTMLElement;
    setQuery("");
    setValgt(0);
    setÅpen(true);
  }, []);
  const lukk = useCallback(() => {
    setÅpen(false);
    forrigeFokus.current?.focus?.();
  }, []);

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        if (åpen) lukk(); else åpne();
      }
    };
    window.addEventListener("keydown", handler);
    window.addEventListener(APNE_SOK, åpne);
    return () => {
      window.removeEventListener("keydown", handler);
      window.removeEventListener(APNE_SOK, åpne);
    };
  }, [åpen, åpne, lukk]);

  useEffect(() => {
    if (åpen) requestAnimationFrame(() => inputRef.current?.focus());
  }, [åpen]);

  const treff = useMemo((): { k: Kalkulator; sub: string }[] => {
    if (!query.trim()) {
      const sist = new Set(sistBrukt.map((k) => k.href));
      return [
        ...sistBrukt.map((k) => ({ k, sub: "Sist brukt" })),
        ...KALKULATORER.filter((k) => !sist.has(k.href)).map((k) => ({ k, sub: kategoriNavn(k.kategori) })),
      ];
    }
    return sokKalkulatorer(query).map((k) => ({ k, sub: kategoriNavn(k.kategori) }));
  }, [query, sistBrukt]);

  const velg = useCallback((k: Kalkulator) => {
    setÅpen(false);
    router.push(k.href);
  }, [router]);

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowDown") { e.preventDefault(); setValgt((v) => Math.min(v + 1, treff.length - 1)); }
    if (e.key === "ArrowUp")   { e.preventDefault(); setValgt((v) => Math.max(v - 1, 0)); }
    if (e.key === "Enter" && treff[valgt]) velg(treff[valgt].k);
    if (e.key === "Escape") { e.preventDefault(); lukk(); }
    if (e.key === "Tab") e.preventDefault(); // hold fokus i dialogen
  };

  useEffect(() => {
    listRef.current?.querySelector(`[data-idx="${valgt}"]`)?.scrollIntoView({ block: "nearest" });
  }, [valgt]);

  return (
    <AnimatePresence>
      {åpen && (
        <motion.div
          key="palett"
          className="fixed inset-0 z-[9000] flex items-start justify-center px-3 pt-[clamp(4rem,12vh,8rem)] bg-navy/50"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.15 }}
          onMouseDown={lukk}
        >
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label="Søk etter kalkulator"
            className="w-full max-w-[36rem] bg-paper rounded-xl border border-line shadow-pop overflow-hidden flex flex-col max-h-[min(30rem,72vh)]"
            initial={{ opacity: 0, y: -8, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -6, scale: 0.98 }}
            transition={{ duration: 0.16, ease: "easeOut" }}
            onMouseDown={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-3 px-4 h-14 border-b border-line">
              <Icon name="search" size={20} className="text-steel" />
              <input
                ref={inputRef}
                value={query}
                onChange={(e) => { setQuery(e.target.value); setValgt(0); }}
                onKeyDown={handleKeyDown}
                placeholder="Søk etter kalkulator, standard eller emne …"
                role="combobox"
                aria-expanded="true"
                aria-controls={listId}
                aria-activedescendant={treff[valgt] ? `${listId}-${valgt}` : undefined}
                aria-label="Søk etter kalkulator"
                className="flex-1 bg-transparent outline-none text-[0.9375rem] text-navy placeholder:text-placeholder"
              />
              <button type="button" onClick={lukk} className="text-[0.6875rem] text-steel border border-line rounded px-1.5 py-0.5 hover:text-navy">
                Esc
              </button>
            </div>

            {treff.length === 0 ? (
              <div className="px-4 py-10 text-center">
                <p className="font-semibold text-navy">Ingen treff for «{query}»</p>
                <p className="mt-1 text-[0.8125rem] text-steel">Prøv et annet ord, for eksempel «risiko», «isolasjon», «snø» eller «PERT».</p>
                <button type="button" onClick={() => { lukk(); router.push("/kalkulatorer"); }} className="mt-3 text-[0.8125rem] font-semibold text-navy underline underline-offset-2">Se alle kalkulatorer</button>
              </div>
            ) : (
              <ul ref={listRef} id={listId} role="listbox" aria-label="Kalkulatorer" className="overflow-y-auto flex-1 py-1.5">
                {treff.map(({ k, sub }, i) => {
                  const aktiv = i === valgt;
                  return (
                    <li
                      key={k.href + sub}
                      id={`${listId}-${i}`}
                      role="option"
                      aria-selected={aktiv}
                      data-idx={i}
                      onClick={() => velg(k)}
                      onMouseMove={() => setValgt(i)}
                      className={`mx-1.5 flex items-center gap-3 px-3 py-2 rounded-md cursor-pointer ${aktiv ? "bg-navy-100" : ""}`}
                    >
                      <span className={`grid place-items-center w-8 h-8 rounded-md shrink-0 ${aktiv ? "bg-navy text-white" : "bg-mist text-steel-700 border border-line"}`}>
                        <KalkulatorIkon href={k.href} size={17} />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block text-[0.875rem] font-semibold text-navy truncate">{k.navn}</span>
                        <span className="block text-[0.75rem] text-steel truncate">{sub}{k.standard ? ` · ${k.standard}` : ""}</span>
                      </span>
                      {aktiv && <Icon name="keyboard_return" size={16} className="text-steel" />}
                    </li>
                  );
                })}
              </ul>
            )}

            <div className="hidden sm:flex gap-4 px-4 py-2 border-t border-line text-[0.6875rem] text-steel">
              <span><kbd className="num border border-line rounded px-1">↑↓</kbd> Naviger</span>
              <span><kbd className="num border border-line rounded px-1">↵</kbd> Åpne</span>
              <span><kbd className="num border border-line rounded px-1">Ctrl K</kbd> Lukk</span>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
