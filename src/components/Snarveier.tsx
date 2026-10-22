"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { apneSok } from "@/lib/sistBrukt";
import { EASE_UT } from "@/lib/bevegelse";

/**
 * Tastatursnarveier for PC:
 *   /            åpne søk
 *   ?            vis snarveier
 *   g h|k|d|o    gå til hjem, kalkulatorer, dashbord, om
 *   Ctrl/⌘ ⇧ E   eksporter PDF i gjeldende verktøy (klikker verktøyets egen eksportknapp)
 * Enkelttaster virker ikke mens man skriver i et felt.
 */
const GA_TIL: Record<string, { href: string; navn: string }> = {
  h: { href: "/", navn: "Hjem" },
  k: { href: "/kalkulatorer", navn: "Alle kalkulatorer" },
  d: { href: "/dashboard", navn: "Dashbord" },
  o: { href: "/om", navn: "Om ByggNexus" },
};

// Eksportknappene har ulike tekster i verktøyene; første synlige, aktive knapp i innholdet brukes
const PDF_KNAPP = /^(eksporter( til)? pdf|last ned pdf|generer rapport|eksporter pdf \(.*\))$/i;

function skriverITekst(el: EventTarget | null): boolean {
  const e = el as HTMLElement | null;
  if (!e) return false;
  return e.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(e.tagName);
}

export function klikkPdfKnapp(): boolean {
  const knapper = Array.from(document.querySelectorAll<HTMLButtonElement>("#innhold button"));
  const knapp = knapper.find((b) => !b.disabled && b.offsetParent !== null && PDF_KNAPP.test((b.textContent ?? "").trim()));
  knapp?.click();
  return !!knapp;
}

function Tast({ children }: { children: React.ReactNode }) {
  return <kbd className="num inline-grid place-items-center min-w-6 h-6 px-1.5 rounded-sm border border-line-strong bg-mist text-[0.75rem] text-navy">{children}</kbd>;
}

export default function Snarveier() {
  const router = useRouter();
  const [apen, setApen] = useState(false);
  const venterG = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lukkRef = useRef<HTMLButtonElement>(null);
  const redusert = useReducedMotion();
  const erMac = typeof navigator !== "undefined" && /Mac|iPhone|iPad/.test(navigator.platform);

  const lukk = useCallback(() => setApen(false), []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      // Ctrl/⌘ + Shift + E: eksporter PDF (virker også fra et felt)
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === "e") {
        if (klikkPdfKnapp()) e.preventDefault();
        return;
      }
      if (e.ctrlKey || e.metaKey || e.altKey || skriverITekst(e.target)) return;

      if (venterG.current) {
        const mal = GA_TIL[e.key.toLowerCase()];
        clearTimeout(venterG.current);
        venterG.current = null;
        if (mal) { e.preventDefault(); router.push(mal.href); }
        return;
      }
      if (e.key === "/") { e.preventDefault(); apneSok(); return; }
      if (e.key === "?") { e.preventDefault(); setApen((v) => !v); return; }
      if (e.key === "g") venterG.current = setTimeout(() => { venterG.current = null; }, 1000);
      if (e.key === "Escape") setApen(false);
    };
    const onApne = () => setApen(true);
    window.addEventListener("keydown", onKey);
    window.addEventListener("bn:vis-snarveier", onApne);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("bn:vis-snarveier", onApne);
    };
  }, [router]);

  useEffect(() => { if (apen) lukkRef.current?.focus(); }, [apen]);

  const mod = erMac ? "⌘" : "Ctrl";
  const rader: [React.ReactNode, string][] = [
    [<><Tast>{mod}</Tast><Tast>K</Tast></>, "Søk etter kalkulator"],
    [<Tast key="s">/</Tast>, "Søk etter kalkulator"],
    [<><Tast>{mod}</Tast><Tast>⇧</Tast><Tast>E</Tast></>, "Eksporter PDF i verktøyet du står i"],
    ...Object.entries(GA_TIL).map(([t, m]) => [<><Tast>g</Tast><Tast>{t}</Tast></>, `Gå til ${m.navn === "Om ByggNexus" ? m.navn : m.navn.toLowerCase()}`] as [React.ReactNode, string]),
    [<Tast key="q">?</Tast>, "Vis denne oversikten"],
  ];

  return (
    <AnimatePresence>
      {apen && (
        <motion.div
          className="fixed inset-0 z-[90] grid place-items-center bg-navy/40 p-4"
          initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
          transition={{ duration: 0.15 }}
          onClick={lukk}
        >
          <motion.div
            role="dialog" aria-modal="true" aria-labelledby="snarveier-tittel"
            className="w-full max-w-md rounded-lg border border-line bg-paper shadow-pop"
            initial={{ opacity: 0, y: redusert ? 0 : 8, scale: redusert ? 1 : 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: redusert ? 0 : 4 }}
            transition={{ duration: 0.18, ease: EASE_UT }}
            onClick={(e) => e.stopPropagation()}
            onKeyDown={(e) => { if (e.key === "Escape") lukk(); }}
          >
            <header className="flex items-center justify-between gap-3 px-5 h-14 border-b border-line">
              <h2 id="snarveier-tittel" className="text-[1rem] font-bold">Tastatursnarveier</h2>
              <button ref={lukkRef} type="button" onClick={lukk} className="h-8 px-2.5 rounded-md text-[0.8125rem] font-medium text-steel-700 hover:bg-mist hover:text-navy">
                Lukk <span className="num text-steel">Esc</span>
              </button>
            </header>
            <ul className="divide-y divide-line px-5 py-2">
              {rader.map(([taster, tekst], i) => (
                <li key={i} className="flex items-center justify-between gap-4 py-2.5 text-[0.875rem] text-navy">
                  <span>{tekst}</span>
                  <span className="flex items-center gap-1 shrink-0">{taster}</span>
                </li>
              ))}
            </ul>
            <p className="px-5 pb-4 text-[0.75rem] text-steel">Enkelttastene virker ikke mens du skriver i et felt.</p>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

/** Lenke i bunnteksten (kun PC) som åpner oversikten over snarveier. */
export function VisSnarveierKnapp() {
  return (
    <button type="button" onClick={() => window.dispatchEvent(new Event("bn:vis-snarveier"))}
      className="hidden lg:inline-flex items-center gap-1.5 hover:text-navy">
      Tastatursnarveier <kbd className="num rounded-sm border border-line-strong bg-mist px-1 text-[0.6875rem]">?</kbd>
    </button>
  );
}
