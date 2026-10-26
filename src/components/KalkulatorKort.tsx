"use client";
import Link from "next/link";
import { motion } from "framer-motion";
import type { Kalkulator } from "@/lib/kalkulatorer";
import { kategoriNavn } from "@/lib/kalkulatorer";
import KalkulatorIkon from "@/components/KalkulatorIkon";
import Icon from "@/components/ui/Icon";

/** Kalkulatorkort: hele kortet er én lenke (stor trykkflate, tydelig fokus). */
export default function KalkulatorKort({ k, visKategori = false }: { k: Kalkulator; visKategori?: boolean }) {
  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.98 }}
      transition={{ duration: 0.18, ease: "easeOut" }}
      className="h-full"
    >
      <Link
        href={k.href}
        className="group relative flex flex-col h-full bg-paper border border-line rounded-lg p-4 sm:p-5 transition-[border-color,box-shadow,transform] duration-200 hover:border-navy/40 hover:shadow-card-hover"
      >
        <span className="absolute left-0 top-5 bottom-5 w-[3px] rounded-r bg-orange scale-y-0 group-hover:scale-y-100 transition-transform duration-200 origin-center" aria-hidden />
        <div className="flex items-start justify-between gap-3">
          <span className="grid place-items-center w-10 h-10 rounded-md bg-navy-100 text-navy group-hover:bg-navy group-hover:text-white transition-colors">
            <KalkulatorIkon href={k.href} size={20} />
          </span>
          {k.underUtvikling ? (
            <span className="text-[0.6875rem] font-semibold text-warn bg-warn-50 rounded-sm px-1.5 py-0.5 whitespace-nowrap">Under utvikling</span>
          ) : k.standard && (
            <span className="num text-[0.6875rem] text-steel border border-line rounded-sm px-1.5 py-0.5 whitespace-nowrap">{k.standard}</span>
          )}
        </div>
        <h3 className="mt-3 text-[0.9375rem] font-bold leading-snug">{k.navn}</h3>
        <p className="mt-1 text-[0.8125rem] text-steel leading-relaxed flex-1">{k.beskrivelse}</p>
        <div className="mt-4 flex items-center justify-between text-[0.8125rem]">
          {visKategori ? <span className="text-steel">{kategoriNavn(k.kategori)}</span> : <span />}
          <span className="inline-flex items-center gap-1 font-semibold text-navy group-hover:text-orange-ink transition-colors">
            Åpne kalkulator
            <Icon name="arrow_forward" size={16} className="transition-transform duration-200 group-hover:translate-x-0.5" />
          </span>
        </div>
      </Link>
    </motion.div>
  );
}
