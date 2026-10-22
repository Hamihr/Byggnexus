"use client";

/**
 * template.tsx — Global sideovergang for alle ruter i ByggNexus.
 * Re-mountes ved hvert rutebytte; kort fade inn via CSS (.side-inn i globals.css),
 * slik at innholdet er synlig selv før JavaScript har lastet. Reduced motion
 * håndteres av den globale prefers-reduced-motion-regelen.
 * Loggfører også verktøybesøk for innloggede brukere (recentTools).
 */

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { onAuthStateChanged } from "firebase/auth";
import { auth } from "@/lib/firebase";
import { useTrackToolVisit } from "@/hooks/useRecentTools";
import { finnKalkulator } from "@/lib/kalkulatorer";

export default function Template({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [userId, setUserId] = useState<string | null>(null);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (u) => setUserId(u?.uid ?? null));
    return () => unsub();
  }, []);

  const currentTool = finnKalkulator(pathname);
  useTrackToolVisit(userId, currentTool?.href ?? "", currentTool?.navn ?? "", currentTool?.ikon ?? "");

  return (
    <div className="min-h-full side-inn">
      {children}
    </div>
  );
}
