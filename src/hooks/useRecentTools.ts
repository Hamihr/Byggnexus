"use client";

/**
 * useRecentTools
 *
 * Sporer og leser "sist brukte verktøy" per bruker i Firestore.
 * Data lagres som et felt på users/{userId}-dokumentet:
 *   { recentTools: [{ href, label, icon, visitedAt }] }
 *
 * Eksponerer:
 *   useTrackToolVisit(userId, href, label, icon) — kall ved verktøybesøk
 *   useRecentTools(userId)                       — returnerer listen (live)
 */

import { useEffect, useState } from "react";
import { doc, getDoc, setDoc, onSnapshot } from "firebase/firestore";
import { db } from "@/lib/firebase";

export interface RecentTool {
  href: string;
  label: string;
  icon: string;
  visitedAt: number; // unix ms
}

const MAX_RECENT = 5;

/** Logg et verktøybesøk. Kalt én gang per mount (pathname-endring). */
export function useTrackToolVisit(
  userId: string | null,
  href: string,
  label: string,
  icon: string
): void {
  useEffect(() => {
    if (!userId || !href || !label) return;

    const ref = doc(db, "users", userId);
    getDoc(ref)
      .then((snap) => {
        const existing: RecentTool[] = snap.data()?.recentTools ?? [];
        const entry: RecentTool = { href, label, icon, visitedAt: Date.now() };
        const updated = [
          entry,
          ...existing.filter((t) => t.href !== href),
        ].slice(0, MAX_RECENT);
        return setDoc(ref, { recentTools: updated }, { merge: true });
      })
      .catch((err) => console.error("[ByggNexus] recentTools write:", err));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId, href]);
}

/** Les brukerens sist besøkte verktøy — oppdateres live via onSnapshot. */
export function useRecentTools(userId: string | null): RecentTool[] {
  const [tools, setTools] = useState<RecentTool[]>([]);

  useEffect(() => {
    if (!userId) return;
    const ref = doc(db, "users", userId);
    const unsub = onSnapshot(
      ref,
      (snap) => setTools(snap.data()?.recentTools ?? []),
      (err) => console.error("[ByggNexus] recentTools read:", err)
    );
    return () => unsub();
  }, [userId]);

  // Uten bruker vises ingen liste, selv om forrige brukers data fortsatt ligger i state.
  return userId ? tools : [];
}
