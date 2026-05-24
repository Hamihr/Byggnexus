"use client";

/**
 * useFirestoreDraft
 *
 * Generisk hook for auto-load + debounced auto-save av kalkulatorkladd til Firestore.
 * Kladden lagres under: users/{userId}/drafts/{toolId}
 *
 * Flyt:
 *  1. Ved mount (userId kjent) → henter kladd fra Firestore og kaller onLoad()
 *  2. Etter load: enhver endring i `data` → debounce 2s → lagres automatisk
 *  3. Returnerer saveStatus for UI-feedback ("idle" | "saving" | "saved")
 */

import { useEffect, useRef, useState } from "react";
import { doc, getDoc, setDoc, serverTimestamp } from "firebase/firestore";
import { db } from "@/lib/firebase";

export type DraftStatus = "idle" | "saving" | "saved";

export function useFirestoreDraft<T extends object>(
  toolId: string,
  userId: string | null,
  data: T,
  onLoad: (draft: Partial<T>) => void,
  debounceMs = 2000
): DraftStatus {
  const [ready, setReady] = useState(false);
  const [status, setStatus] = useState<DraftStatus>("idle");
  // Forhindrer at data lastet fra Firestore umiddelbart trigger en auto-save
  const justLoadedRef = useRef(false);

  // ── Last kladd ved mount / brukerbytte ──────────────────────────────────────
  useEffect(() => {
    if (!userId) {
      setReady(true);
      return;
    }
    getDoc(doc(db, "users", userId, "drafts", toolId))
      .then((snap) => {
        if (snap.exists()) {
          // eslint-disable-next-line @typescript-eslint/no-unused-vars
          const { savedAt: _savedAt, ...rest } = snap.data() as Record<string, unknown>;
          justLoadedRef.current = true;
          onLoad(rest as Partial<T>);
        }
      })
      .catch((err) => console.error("[ByggNexus] Draft load:", err))
      .finally(() => setReady(true));
    // onLoad er stabil (useCallback i foreldrekomponent) — trygt å utelate
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId, toolId]);

  // ── Auto-save med debounce ──────────────────────────────────────────────────
  useEffect(() => {
    if (!ready || !userId) return;

    // Hopp over den første oppdateringen etter at vi lastet kladden
    if (justLoadedRef.current) {
      justLoadedRef.current = false;
      return;
    }

    setStatus("saving");
    const timer = setTimeout(async () => {
      try {
        await setDoc(
          doc(db, "users", userId, "drafts", toolId),
          { ...data, savedAt: serverTimestamp() }
        );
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
