"use client";

/**
 * AnimatedTable — Gjenbrukbare animerte tabell-primitiver
 *
 * Bruk:
 *   <table>
 *     <thead>...</thead>
 *     <AnimatedTbody>
 *       {rows.map((row, i) => (
 *         <AnimatedRow key={row.id}>
 *           <td>...</td>
 *         </AnimatedRow>
 *       ))}
 *     </AnimatedTbody>
 *   </table>
 *
 * AnimatedTbody styrer stagger-timingen.
 * AnimatedRow bruker layout-prop for smooth reordering/sletting.
 * Reduced-motion respekteres via global MotionProvider.
 */

import { motion } from "framer-motion";
import { STAGGER_TABLE, TABLE_ROW } from "@/lib/animations";

// ─────────────────────────────────────────────────────────────────────────────
// AnimatedTbody — stagger-container for tabellrader
// ─────────────────────────────────────────────────────────────────────────────

interface TbodyProps {
  children: React.ReactNode;
  /** Trigger re-animasjon når nøkkelen endres (f.eks. ved ny datasett). */
  animationKey?: string | number;
}

export function AnimatedTbody({ children, animationKey }: TbodyProps) {
  return (
    <motion.tbody
      key={animationKey}
      variants={STAGGER_TABLE}
      initial="hidden"
      animate="visible"
    >
      {children}
    </motion.tbody>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// AnimatedRow — enkelt tabellrad med inn-animasjon og layout-overgang
// ─────────────────────────────────────────────────────────────────────────────

interface RowProps {
  children: React.ReactNode;
  style?: React.CSSProperties;
  className?: string;
  /** Sett til false for å deaktivere layout-animasjon (ytelse). */
  enableLayout?: boolean;
}

export function AnimatedRow({
  children,
  style,
  className,
  enableLayout = true,
}: RowProps) {
  return (
    <motion.tr
      variants={TABLE_ROW}
      layout={enableLayout}
      style={style}
      className={className}
    >
      {children}
    </motion.tr>
  );
}
