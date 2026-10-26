"use client";
import { useEffect, useState } from "react";
import { finnKalkulator, type Kalkulator } from "./kalkulatorer";

/** «Sist brukt» lagres lokalt i nettleseren (samme nøkkel som tidligere versjon). */
const NOKKEL = "byggnexus-sist-brukt-v1";
const MAKS = 5;
const HENDELSE = "bn:sist-brukt";
/** Antall besøk per kalkulator, for «Mest brukt» på dashbordet. */
const TELLER = "byggnexus-bruk-v1";

function lesTeller(): Record<string, number> {
  try {
    const t = JSON.parse(localStorage.getItem(TELLER) ?? "{}") as Record<string, unknown>;
    return Object.fromEntries(Object.entries(t).filter(([, v]) => typeof v === "number")) as Record<string, number>;
  } catch {
    return {};
  }
}

export function lesSistBrukt(): Kalkulator[] {
  if (typeof window === "undefined") return [];
  try {
    const hrefs: string[] = JSON.parse(localStorage.getItem(NOKKEL) ?? "[]");
    return hrefs.map((h) => finnKalkulator(h)).filter((k): k is Kalkulator => !!k);
  } catch {
    return [];
  }
}

export function registrerBesok(href: string) {
  if (typeof window === "undefined" || !finnKalkulator(href)) return;
  try {
    const eksisterende: string[] = JSON.parse(localStorage.getItem(NOKKEL) ?? "[]");
    const oppdatert = [href, ...eksisterende.filter((h) => h !== href)].slice(0, MAKS);
    localStorage.setItem(NOKKEL, JSON.stringify(oppdatert));
    const teller = lesTeller();
    teller[href] = (teller[href] ?? 0) + 1;
    localStorage.setItem(TELLER, JSON.stringify(teller));
    window.dispatchEvent(new Event(HENDELSE));
  } catch {
    /* lagring utilgjengelig (privat modus) — ignoreres */
  }
}

export function useSistBrukt(): Kalkulator[] {
  const [liste, setListe] = useState<Kalkulator[]>([]);
  useEffect(() => {
    const oppdater = () => setListe(lesSistBrukt());
    oppdater();
    window.addEventListener(HENDELSE, oppdater);
    window.addEventListener("storage", oppdater);
    return () => {
      window.removeEventListener(HENDELSE, oppdater);
      window.removeEventListener("storage", oppdater);
    };
  }, []);
  return liste;
}

/**
 * De mest brukte kalkulatorene i denne nettleseren, fylt opp med `standard`
 * til `antall` verktøy. `harBruk` er false når det ikke finnes noen besøk ennå.
 */
export function useMestBrukt(standard: string[], antall: number): { liste: Kalkulator[]; harBruk: boolean } {
  const [teller, setTeller] = useState<Record<string, number>>({});
  useEffect(() => {
    const oppdater = () => { try { setTeller(lesTeller()); } catch { /* ignoreres */ } };
    oppdater();
    window.addEventListener(HENDELSE, oppdater);
    window.addEventListener("storage", oppdater);
    return () => {
      window.removeEventListener(HENDELSE, oppdater);
      window.removeEventListener("storage", oppdater);
    };
  }, []);
  const brukte = Object.entries(teller).sort((a, b) => b[1] - a[1]).map(([h]) => h);
  const hrefs = [...new Set([...brukte, ...standard])].slice(0, antall);
  return {
    liste: hrefs.map((h) => finnKalkulator(h)).filter((k): k is Kalkulator => !!k),
    harBruk: brukte.length > 0,
  };
}

/** Åpner søkepaletten fra hvor som helst (toppmeny, forside, tomme tilstander). */
export const APNE_SOK = "bn:apne-sok";
export function apneSok() {
  window.dispatchEvent(new Event(APNE_SOK));
}
