"use client";

/**
 * MotionButton — Universell animert knapp for ByggNexus
 *
 * Erstatter vanlig <button> med Framer Motion whileHover/whileTap.
 * Støtter alle eksisterende className-stiler (.btn-primary, .btn-secondary, osv.)
 * og videresender alle standard button-props.
 *
 * Bruk:
 *   <MotionButton className="btn-primary" onClick={handleClick}>
 *     Legg til rad
 *   </MotionButton>
 *
 *   // Med tilpasset stil:
 *   <MotionButton style={{ ... }} onClick={...}>
 *     Eksporter PDF
 *   </MotionButton>
 */

import { motion, type HTMLMotionProps } from "framer-motion";
import { BTN_HOVER, BTN_TAP, BTN_TRANSITION } from "@/lib/animations";

export function MotionButton({
  children,
  disabled,
  style,
  ...rest
}: HTMLMotionProps<"button">) {
  return (
    <motion.button
      whileHover={disabled ? undefined : BTN_HOVER}
      whileTap={disabled ? undefined : BTN_TAP}
      transition={BTN_TRANSITION}
      disabled={disabled}
      style={{ cursor: disabled ? "not-allowed" : "pointer", ...style }}
      {...rest}
    >
      {children}
    </motion.button>
  );
}

/**
 * MotionLink — Animert <a>-tag med samme hover/tap-følelse.
 * Bruk for navigasjonslenker som skal se ut som knapper.
 */
export function MotionLink({
  children,
  style,
  ...rest
}: HTMLMotionProps<"a">) {
  return (
    <motion.a
      whileHover={BTN_HOVER}
      whileTap={BTN_TAP}
      transition={BTN_TRANSITION}
      style={{ cursor: "pointer", ...style }}
      {...rest}
    >
      {children}
    </motion.a>
  );
}
