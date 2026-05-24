"use client";

/**
 * template.tsx — Global sideovergang for alle ruter i ByggNexus
 *
 * Next.js App Router re-mountes template.tsx ved hvert rutebytte,
 * noe som gjør AnimatePresence unødvendig her — motion.div sin
 * initial/animate er nok for en ren fade-in-slide-up på alle 21 ruter.
 *
 * Reduced-motion håndteres av MotionProvider (<MotionConfig reducedMotion="user">)
 * høyere opp i treet — ingen ekstra logikk trengs her.
 *
 * I tillegg loggfører vi verktøybesøk for innloggede brukere (recentTools).
 */

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { motion } from "framer-motion";
import { PAGE_ANIMATE, PAGE_INITIAL, PAGE_TRANSITION } from "@/lib/animations";
import { onAuthStateChanged } from "firebase/auth";
import { auth } from "@/lib/firebase";
import { useTrackToolVisit } from "@/hooks/useRecentTools";
import { ALLE_VERKTØY } from "@/components/Sidebar";

export default function Template({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [userId, setUserId] = useState<string | null>(null);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (u) => setUserId(u?.uid ?? null));
    return () => unsub();
  }, []);

  // Slå opp gjeldende verktøy fra den sentrale listen
  const currentTool = ALLE_VERKTØY.find((v) => v.href === pathname);
  useTrackToolVisit(
    userId,
    currentTool?.href ?? "",
    currentTool?.label ?? "",
    currentTool?.ikon ?? ""
  );

  return (
    <motion.div
      initial={PAGE_INITIAL}
      animate={PAGE_ANIMATE}
      transition={PAGE_TRANSITION}
      style={{ minHeight: "100%" }}
    >
      {children}
    </motion.div>
  );
}
