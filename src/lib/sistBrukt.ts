"use client";
import { useEffect, useState } from "react";
import { finnKalkulator, type Kalkulator } from "./kalkulatorer";

/** «Sist brukt» lagres lokalt i nettleseren (samme nøkkel som tidligere versjon). */
const NOKKEL = "byggnexus-sist-brukt-v1";
const MAKS = 5;
const HENDELSE = "bn:sist-brukt";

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

/** Åpner søkepaletten fra hvor som helst (toppmeny, forside, tomme tilstander). */
export const APNE_SOK = "bn:apne-sok";
export function apneSok() {
  window.dispatchEvent(new Event(APNE_SOK));
}
