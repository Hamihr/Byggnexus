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
 */

import { motion } from "framer-motion";
import { PAGE_ANIMATE, PAGE_INITIAL, PAGE_TRANSITION } from "@/lib/animations";

export default function Template({ children }: { children: React.ReactNode }) {
  return (
    <motion.div
      initial={PAGE_INITIAL}
      animate={PAGE_ANIMATE}
      transition={PAGE_TRANSITION}
      // full høyde slik at innholdet ikke kollapser under overgangen
      style={{ minHeight: "100%" }}
    >
      {children}
    </motion.div>
  );
}
