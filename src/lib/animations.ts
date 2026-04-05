/**
 * animations.ts — Sentrale Framer Motion-konstanter for ByggNexus
 *
 * Importeres av alle 14 fagverktøy og komponenter for å sikre
 * et konsistent visuelt språk på tvers av hele portalen.
 *
 * Reduced-motion håndteres globalt via MotionProvider (<MotionConfig
 * reducedMotion="user" />) og trenger ikke per-komponent sjekk.
 */

import type { Variants, Transition } from "framer-motion";

// ─────────────────────────────────────────────────────────────────────────────
// PAGE TRANSITIONS — brukes av src/app/template.tsx
// ─────────────────────────────────────────────────────────────────────────────

export const PAGE_INITIAL  = { opacity: 0, y: 12 };
export const PAGE_ANIMATE  = { opacity: 1, y: 0  };
export const PAGE_EXIT     = { opacity: 0, y: -6 };
export const PAGE_TRANSITION: Transition = { duration: 0.28, ease: "easeOut" };

// ─────────────────────────────────────────────────────────────────────────────
// FADE & SLIDE — generelle scroll-reveal animasjoner
// ─────────────────────────────────────────────────────────────────────────────

/** Fade inn + gli opp fra bunnen (hoved-reveal). Max 0.45s for lynrask følelse. */
export const FADE_UP: Variants = {
  hidden:  { opacity: 0, y: 22 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.42, ease: "easeOut" as const } },
};

/** Fade inn + gli inn fra høyre (sidepanel/drawer). */
export const FADE_RIGHT: Variants = {
  hidden:  { opacity: 0, x: 24 },
  visible: { opacity: 1, x: 0, transition: { duration: 0.45, ease: "easeOut" as const } },
};

/** Simpel fade (ingen bevegelse). */
export const FADE: Variants = {
  hidden:  { opacity: 0 },
  visible: { opacity: 1, transition: { duration: 0.35 } },
};

// ─────────────────────────────────────────────────────────────────────────────
// STAGGER CONTAINERS — brukes på lister, grids, tabeller
// ─────────────────────────────────────────────────────────────────────────────

/** Stagger med 0.08s delay mellom barn (cards, grid-elementer). */
export const STAGGER: Variants = {
  hidden:  {},
  visible: { transition: { staggerChildren: 0.08, delayChildren: 0.05 } },
};

/** Rask stagger med 0.03s delay (tabellrader) — lynrask men kontrollert. */
export const STAGGER_TABLE: Variants = {
  hidden:  {},
  visible: { transition: { staggerChildren: 0.03 } },
};

/** Meget rask stagger med 0.03s (mange elementer). */
export const STAGGER_FAST: Variants = {
  hidden:  {},
  visible: { transition: { staggerChildren: 0.03 } },
};

// ─────────────────────────────────────────────────────────────────────────────
// CHILD ITEMS — brukes inne i stagger-containers
// ─────────────────────────────────────────────────────────────────────────────

/** Standard barn-item (cards, listeelementer). */
export const ITEM: Variants = {
  hidden:  { opacity: 0, y: 20 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.42, ease: "easeOut" as const } },
};

/** Tabellrad-item (subtil vertikal bevegelse). */
export const TABLE_ROW: Variants = {
  hidden:  { opacity: 0, y: 6 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.3, ease: "easeOut" as const } },
};

/** Liten barn-item (inline-elementer, badges). */
export const ITEM_SMALL: Variants = {
  hidden:  { opacity: 0, scale: 0.9 },
  visible: { opacity: 1, scale: 1, transition: { duration: 0.25, ease: "easeOut" as const } },
};

// ─────────────────────────────────────────────────────────────────────────────
// SPRING CONFIGS — brukes på tree-noder (WBS, ETA, BowTie)
// ─────────────────────────────────────────────────────────────────────────────

/** Organisk spring for tree-noder og logikk-bokser. */
export const SPRING: Transition = {
  type: "spring",
  stiffness: 100,
  damping: 15,
};

/** Rask, responsiv spring (sidebar, modaler, tooltips). */
export const SPRING_SNAPPY: Transition = {
  type: "spring",
  stiffness: 300,
  damping: 30,
};

/** Lett spring for horisontale bevegelser. */
export const SPRING_GENTLE: Transition = {
  type: "spring",
  stiffness: 180,
  damping: 22,
};

// ─────────────────────────────────────────────────────────────────────────────
// BUTTON ANIMATIONS — whileHover / whileTap for alle knapper
// ─────────────────────────────────────────────────────────────────────────────

export const BTN_HOVER = { scale: 1.02, transition: { type: "spring" as const, stiffness: 400, damping: 20 } };
export const BTN_TAP   = { scale: 0.97 };
export const BTN_TRANSITION: Transition = { type: "spring", stiffness: 400, damping: 25 };

// ─────────────────────────────────────────────────────────────────────────────
// SIDEBAR — AnimatePresence inn/ut
// ─────────────────────────────────────────────────────────────────────────────

export const SIDEBAR_OPEN:  { x: number } = { x: 0 };
export const SIDEBAR_CLOSE: { x: number } = { x: -256 };
export const SIDEBAR_TRANSITION: Transition = {
  type: "spring",
  stiffness: 280,
  damping: 28,
};

export const OVERLAY_SHOW = { opacity: 1 };
export const OVERLAY_HIDE = { opacity: 0 };
export const OVERLAY_TRANSITION: Transition = { duration: 0.22 };

// ─────────────────────────────────────────────────────────────────────────────
// TREE NODE VARIANTS — WBS, ETA, BowTie SVG-noder
// ─────────────────────────────────────────────────────────────────────────────

/** Spring-inngang for tree-noder. Brukes på motion.div rundt WBS/ETA-bokser. */
export const TREE_NODE: Variants = {
  hidden:  { opacity: 0, scale: 0.85 },
  visible: {
    opacity: 1,
    scale: 1,
    transition: { type: "spring", stiffness: 100, damping: 15 } as const,
  },
};

/** Stagger for hele tre-visningen (parent container). */
export const TREE_CONTAINER: Variants = {
  hidden:  {},
  visible: { transition: { staggerChildren: 0.06, delayChildren: 0.1 } },
};
