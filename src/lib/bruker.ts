/**
 * Innlogget bruker uten å laste Firebase for alle besøkende.
 *
 * Firebase (≈ 0,4 MB JavaScript) lastes bare når
 *  - brukeren har vært innlogget i denne nettleseren før (flagg i localStorage), eller
 *  - brukeren starter innlogging (se lib/innlogging.ts).
 * Andre besøkende får `bruker = null` med en gang, uten nettverkskall.
 */
import { useSyncExternalStore } from "react";
import type { User } from "firebase/auth";

const FLAGG = "bn:innlogget";

type FirebaseModul = typeof import("./firebase");
type AuthModul = typeof import("firebase/auth");

let firebaseLaster: Promise<[FirebaseModul, AuthModul]> | null = null;
/** Ferdig lastede moduler (brukes for å starte innloggingsvinduet uten ventetid). */
export let lastetFirebase: [FirebaseModul, AuthModul] | null = null;

/** Laster Firebase og Firebase Auth én gang. */
export function hentFirebase(): Promise<[FirebaseModul, AuthModul]> {
  firebaseLaster ??= Promise.all([import("./firebase"), import("firebase/auth")]).then((m) => {
    lastetFirebase = m;
    return m;
  });
  return firebaseLaster;
}

export interface Brukertilstand {
  bruker: User | null;
  /** false til vi vet om brukeren er innlogget */
  klar: boolean;
}

const START: Brukertilstand = { bruker: null, klar: false };
let tilstand: Brukertilstand = START;
let lytter = false;
const abonnenter = new Set<() => void>();

function sett(ny: Brukertilstand) {
  tilstand = ny;
  abonnenter.forEach((a) => a());
}

function harFlagg(): boolean {
  try { return localStorage.getItem(FLAGG) === "1"; } catch { return false; }
}

/** Starter lytting på innloggingsstatus (laster Firebase). */
export function startBrukerlytting(): void {
  if (lytter) return;
  lytter = true;
  hentFirebase()
    .then(([{ auth }, { onAuthStateChanged }]) => {
      onAuthStateChanged(auth, (u) => {
        try { if (u) localStorage.setItem(FLAGG, "1"); else localStorage.removeItem(FLAGG); } catch { /* privat modus */ }
        sett({ bruker: u, klar: true });
      });
    })
    .catch((err) => {
      console.error("[ByggNexus] Kunne ikke laste innlogging:", err);
      sett({ bruker: null, klar: true });
    });
}

function abonner(a: () => void): () => void {
  abonnenter.add(a);
  if (!lytter && !tilstand.klar) {
    if (harFlagg()) startBrukerlytting();
    else queueMicrotask(() => { if (!lytter && !tilstand.klar) sett({ bruker: null, klar: true }); });
  }
  return () => { abonnenter.delete(a); };
}

/** Innlogget bruker og om statusen er kjent. */
export function useBrukertilstand(): Brukertilstand {
  return useSyncExternalStore(abonner, () => tilstand, () => START);
}

/** Innlogget bruker, eller null. */
export function useBruker(): User | null {
  return useBrukertilstand().bruker;
}

/** Hent Firebase i bakgrunnen (f.eks. når pekeren er over «Logg inn»), så innloggingsvinduet åpnes uten forsinkelse. */
export function forhandslastInnlogging(): void {
  void hentFirebase();
}
