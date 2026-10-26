"use client";

/**
 * template.tsx — Global sideovergang for alle ruter i ByggNexus.
 * Re-mountes ved hvert rutebytte; kort fade inn via CSS (.side-inn i globals.css),
 * slik at innholdet er synlig selv før JavaScript har lastet. Reduced motion
 * håndteres av den globale prefers-reduced-motion-regelen.
 * Loggfører også verktøybesøk for innloggede brukere (recentTools).
 */

import { usePathname } from "next/navigation";
import { useBruker } from "@/lib/bruker";
import { useTrackToolVisit } from "@/hooks/useRecentTools";
import { finnKalkulator } from "@/lib/kalkulatorer";

export default function Template({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const userId = useBruker()?.uid ?? null;

  const currentTool = finnKalkulator(pathname);
  useTrackToolVisit(userId, currentTool?.href ?? "", currentTool?.navn ?? "", currentTool?.ikon ?? "");

  return (
    <div className="min-h-full side-inn">
      {children}
    </div>
  );
}
