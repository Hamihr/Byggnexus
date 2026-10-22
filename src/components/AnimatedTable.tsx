"use client";

/**
 * AnimatedTable — animerte tabell-primitiver.
 *
 *   <table>
 *     <thead>...</thead>
 *     <AnimatedTbody>
 *       {rows.map(row => <AnimatedRow key={row.id}>…</AnimatedRow>)}
 *     </AnimatedTbody>
 *   </table>
 *
 * Kun nye/fjernede rader animeres (kort fade, ≤ 0,15 s) — ingen stagger av hele tabellen.
 * Reduced-motion respekteres via global MotionConfig.
 */

import { AnimatePresence, motion } from "framer-motion";

export function AnimatedTbody({ children }: { children: React.ReactNode }) {
  return (
    <tbody>
      <AnimatePresence initial={false}>{children}</AnimatePresence>
    </tbody>
  );
}

export function AnimatedRow({
  children,
  style,
  className,
}: {
  children: React.ReactNode;
  style?: React.CSSProperties;
  className?: string;
}) {
  return (
    <motion.tr
      initial={{ opacity: 0, y: -4 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.15, ease: "easeOut" }}
      style={style}
      className={className}
    >
      {children}
    </motion.tr>
  );
}
