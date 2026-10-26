"use client";

import { useState, type ReactNode } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { AlertCircle, ArrowRight, Check } from "lucide-react";
import { loggInnMedGoogle } from "@/lib/innlogging";
import { forhandslastInnlogging } from "@/lib/bruker";
import { EASE_UT, FJAER_KVIKK } from "@/lib/bevegelse";
import { GoogleIkon } from "@/components/LoginButton";

/**
 * Innloggingskort (etter Login-komponenten fra easyui.site, tilpasset ByggNexus).
 * ByggNexus har kun Google-innlogging — kortet viser derfor ingen e-post/passord-felt.
 * `fordeler` skal kun beskrive funksjoner som faktisk finnes.
 */
export default function InnloggingKort({
  tittel = "Logg inn på ByggNexus",
  beskrivelse = "Innlogging er valgfritt. Alle kalkulatorene kan brukes uten konto.",
  fordeler,
  className = "",
}: {
  tittel?: string;
  beskrivelse?: ReactNode;
  fordeler: string[];
  className?: string;
}) {
  const [laster, setLaster] = useState(false);
  const [feil, setFeil] = useState<string | null>(null);
  const redusert = useReducedMotion();

  async function loggInn() {
    setFeil(null);
    setLaster(true);
    const melding = await loggInnMedGoogle();
    setLaster(false);
    if (melding) setFeil(melding);
  }

  return (
    <div className={`relative overflow-hidden rounded-lg border border-line bg-paper p-6 sm:p-7 ${className}`}>
      <span className="absolute inset-x-0 top-0 h-[3px] bg-orange" aria-hidden />

      <div className="flex items-start gap-3.5">
        <span className="grid place-items-center w-10 h-10 rounded-md border border-line bg-mist shrink-0">
          {/* eslint-disable-next-line @next/next/no-img-element -- liten statisk logo */}
          <img src="/logo-ikon.png" alt="" className="h-6 w-auto" style={{ aspectRatio: "411 / 351" }} />
        </span>
        <div className="min-w-0">
          <h2 className="text-[1.125rem] font-bold leading-snug">{tittel}</h2>
          <p className="mt-1 text-[0.8125rem] leading-relaxed text-steel-700">{beskrivelse}</p>
        </div>
      </div>

      <AnimatePresence initial={false}>
        {feil && (
          <motion.div
            initial={{ opacity: 0, y: redusert ? 0 : -6, height: 0 }}
            animate={{ opacity: 1, y: 0, height: "auto" }}
            exit={{ opacity: 0, y: redusert ? 0 : -6, height: 0 }}
            transition={redusert ? { duration: 0 } : FJAER_KVIKK}
            className="overflow-hidden"
          >
            <div role="alert" className="mt-4 flex items-start gap-2 rounded-md border border-danger/25 bg-danger-50 px-3 py-2.5 text-[0.8125rem] text-danger">
              <AlertCircle size={16} className="mt-0.5 shrink-0" aria-hidden />
              <span>{feil}</span>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <ul className="mt-5 flex flex-col gap-2">
        {fordeler.map((f, i) => (
          <motion.li
            key={f}
            initial={{ opacity: 0, x: redusert ? 0 : -4 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.25, ease: EASE_UT, delay: redusert ? 0 : 0.05 * i }}
            className="flex items-start gap-2 text-[0.8125rem] text-navy"
          >
            <Check size={15} strokeWidth={2} className="mt-0.5 shrink-0 text-orange-ink" aria-hidden />
            {f}
          </motion.li>
        ))}
      </ul>

      <motion.button
        type="button"
        onClick={loggInn}
        onPointerEnter={forhandslastInnlogging}
        onFocus={forhandslastInnlogging}
        onTouchStart={forhandslastInnlogging}
        disabled={laster}
        whileHover={laster || redusert ? undefined : { y: -1 }}
        whileTap={laster || redusert ? undefined : { scale: 0.98 }}
        transition={FJAER_KVIKK}
        className="group mt-6 flex w-full items-center justify-center gap-2.5 h-11 rounded-md border border-line-strong bg-paper text-[0.9375rem] font-semibold text-navy transition-colors hover:border-navy hover:bg-mist disabled:opacity-60 disabled:pointer-events-none"
      >
        {laster ? (
          <>
            <span className="w-4 h-4 rounded-full border-2 border-line-strong border-t-navy animate-spin" aria-hidden />
            Venter på Google …
          </>
        ) : (
          <>
            <GoogleIkon />
            Fortsett med Google
            <ArrowRight size={16} className="text-steel transition-transform group-hover:translate-x-0.5" aria-hidden />
          </>
        )}
      </motion.button>
      <p className="mt-3 text-center text-[0.6875rem] text-steel">Du logges inn med Google-kontoen din i et eget vindu.</p>
    </div>
  );
}
