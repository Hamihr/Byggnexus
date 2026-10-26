"use client";

/**
 * useFirestoreDraft
 *
 * Automatisk lagring av kalkulatorkladd:
 *  - Innlogget: i Firestore under users/{userId}/drafts/{toolId} (synkroniseres mellom enheter).
 *  - Ikke innlogget: lokalt i nettleseren (localStorage), så arbeidet ikke går tapt ved oppdatering.
 *
 * Flyt:
 *  1. Ved mount / brukerbytte → henter kladd og kaller onLoad()
 *  2. Etter lasting: enhver endring i `data` → debounce → lagres automatisk
 *  3. Returnerer status for visning («idle» | «saving» | «saved»)
 *
 * Firestore importeres først når en bruker er innlogget.
 */

import { useEffect, useRef, useState } from "react";

export type DraftStatus = "idle" | "saving" | "saved";

const lokalNokkel = (toolId: string) => `bn:kladd:${toolId}`;

function lesLokalt(toolId: string): Record<string, unknown> | null {
  try {
    const tekst = localStorage.getItem(lokalNokkel(toolId));
    return tekst ? (JSON.parse(tekst) as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

function skrivLokalt(toolId: string, data: object): boolean {
  try {
    localStorage.setItem(lokalNokkel(toolId), JSON.stringify(data));
    return true;
  } catch {
    return false; // privat modus, full lagring e.l.
  }
}

const hentFirestore = () => Promise.all([import("@/lib/firebase"), import("firebase/firestore")]);

export function useFirestoreDraft<T extends object>(
  toolId: string,
  userId: string | null,
  data: T,
  onLoad: (draft: Partial<T>) => void,
  debounceMs = 2000
): DraftStatus {
  const [ready, setReady] = useState(false);
  const [status, setStatus] = useState<DraftStatus>("idle");
  // Forhindrer at data som nettopp er lastet umiddelbart lagres igjen
  const justLoadedRef = useRef(false);

  // ── Last kladd ved mount / brukerbytte ──────────────────────────────────────
  useEffect(() => {
    let avbrutt = false;
    setReady(false);
    if (!userId) {
      const lokal = lesLokalt(toolId);
      if (lokal) {
        justLoadedRef.current = true;
        onLoad(lokal as Partial<T>);
      }
      setReady(true);
      return;
    }
    hentFirestore()
      .then(async ([{ db }, { doc, getDoc }]) => {
        const snap = await getDoc(doc(db, "users", userId, "drafts", toolId));
        if (!avbrutt && snap.exists()) {
          // eslint-disable-next-line @typescript-eslint/no-unused-vars
          const { savedAt: _savedAt, ...rest } = snap.data() as Record<string, unknown>;
          justLoadedRef.current = true;
          onLoad(rest as Partial<T>);
        }
      })
      .catch((err) => console.error("[ByggNexus] Draft load:", err))
      .finally(() => { if (!avbrutt) setReady(true); });
    return () => { avbrutt = true; };
    // onLoad er stabil (useCallback i foreldrekomponent) — trygt å utelate
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId, toolId]);

  // ── Auto-lagring med debounce ───────────────────────────────────────────────
  useEffect(() => {
    if (!ready) return;

    // Hopp over den første oppdateringen etter at vi lastet kladden
    if (justLoadedRef.current) {
      justLoadedRef.current = false;
      return;
    }

    // Lokalt: rask og stille lagring (ingen statusvisning)
    if (!userId) {
      const timer = setTimeout(() => skrivLokalt(toolId, data), Math.min(debounceMs, 800));
      return () => clearTimeout(timer);
    }

    setStatus("saving");
    const timer = setTimeout(async () => {
      try {
        const [{ db }, { doc, setDoc, serverTimestamp }] = await hentFirestore();
        await setDoc(doc(db, "users", userId, "drafts", toolId), { ...data, savedAt: serverTimestamp() });
        setStatus("saved");
        setTimeout(() => setStatus("idle"), 2000);
      } catch (err) {
        console.error("[ByggNexus] Draft save:", err);
        setStatus("idle");
      }
    }, debounceMs);

    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data, ready, userId]);

  return status;
}
