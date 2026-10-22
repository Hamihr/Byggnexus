"use client";
import { useState, useEffect } from "react";

const KEY_NAVN = "bn-prosjektnavn";
const KEY_DATO = "bn-prosjektdato";

function dagsdato() {
  return new Date().toLocaleDateString("sv-SE") /* lokal dato ÅÅÅÅ-MM-DD (toISOString gir UTC) */;
}

function lesLokal(key: string, fallback: string): string {
  if (typeof window === "undefined") return fallback;
  return sessionStorage.getItem(key) ?? fallback;
}

/**
 * Delt prosjektnavn + dato på tvers av alle HMS-sider.
 * Verdiene synkroniseres via sessionStorage og storage-hendelser (cross-tab).
 *
 * Nøkler:
 *   bn-prosjektnavn  — brukes i PDF-header, ProsjektInfo-felt
 *   bn-prosjektdato  — analysedato
 */
export function useProjectSync() {
  const [prosjektNavn, setProsjektNavnState] = useState<string>(() =>
    lesLokal(KEY_NAVN, "")
  );
  const [prosjektDato, setProsjektDatoState] = useState<string>(() =>
    lesLokal(KEY_DATO, dagsdato())
  );

  /* Cross-tab sync */
  useEffect(() => {
    function handler(e: StorageEvent) {
      if (e.key === KEY_NAVN && e.newValue !== null) {
        setProsjektNavnState(e.newValue);
      }
      if (e.key === KEY_DATO && e.newValue !== null) {
        setProsjektDatoState(e.newValue);
      }
    }
    window.addEventListener("storage", handler);
    return () => window.removeEventListener("storage", handler);
  }, []);

  function setNavn(v: string) {
    sessionStorage.setItem(KEY_NAVN, v);
    setProsjektNavnState(v);
  }

  function setDato(v: string) {
    sessionStorage.setItem(KEY_DATO, v);
    setProsjektDatoState(v);
  }

  return { prosjektNavn, setNavn, prosjektDato, setDato };
}
