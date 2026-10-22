"use client";

/**
 * template.tsx — Global sideovergang for alle ruter i ByggNexus.
 * Re-mountes ved hvert rutebytte; kort fade inn. Reduced motion håndteres
 * av MotionProvider (<MotionConfig reducedMotion="user">).
 * Loggfører også verktøybesøk for innloggede brukere (recentTools).
 */

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { motion } from "framer-motion";
import { PAGE_ANIMATE, PAGE_INITIAL, PAGE_TRANSITION } from "@/lib/animations";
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
    <motion.div initial={PAGE_INITIAL} animate={PAGE_ANIMATE} transition={PAGE_TRANSITION} className="min-h-full">
      {children}
    </motion.div>
  );
}
