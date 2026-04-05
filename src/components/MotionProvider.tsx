"use client";

/**
 * MotionProvider — Global Framer Motion konfigurasjon
 *
 * Pakker inn hele applikasjonen med <MotionConfig reducedMotion="user">.
 * Dette gjør at ALLE Framer Motion-animasjoner i portalen automatisk
 * respekterer OS-innstillingen "Reduser bevegelse" (prefers-reduced-motion).
 *
 * Ingen per-komponent useReducedMotion()-kall trengs.
 * Monteres én gang i src/app/layout.tsx.
 */

import { MotionConfig } from "framer-motion";

export default function MotionProvider({ children }: { children: React.ReactNode }) {
  return (
    <MotionConfig reducedMotion="user">
      {children}
    </MotionConfig>
  );
}
