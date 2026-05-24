"use client";

import { useState, useEffect, useRef, useCallback, useMemo } from "react";
import { useRouter } from "next/navigation";
import { ALLE_VERKTØY } from "./Sidebar";
import type { Article } from "@/lib/content";

const TEAL = "#005147";

interface Props {
  articles: Article[];
}

interface Treff {
  type: "verktøy" | "artikkel";
  href: string;
  label: string;
  sub: string;
  ikon: string;
}

function leseSistBruktHrefs(): string[] {
  if (typeof window === "undefined") return [];
  try { return JSON.parse(localStorage.getItem("byggnexus-sist-brukt-v1") ?? "[]"); }
  catch { return []; }
}

export default function CommandPalette({ articles }: Props) {
  const router = useRouter();
  const [åpen, setÅpen] = useState(false);
  const [query, setQuery] = useState("");
  const [valgt, setValgt] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  // Åpne med Cmd+K / Ctrl+K
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === "k") {
        e.preventDefault();
        setÅpen(v => !v);
        setQuery("");
        setValgt(0);
      }
      if (e.key === "Escape") setÅpen(false);
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, []);

  // Fokuser input når åpen
  useEffect(() => {
    if (åpen) setTimeout(() => inputRef.current?.focus(), 50);
  }, [åpen]);

  const treff = useMemo((): Treff[] => {
    const q = query.trim().toLowerCase();
    const sistBrukt = leseSistBruktHrefs();

    if (!q) {
      // Uten søk: sist brukt øverst, deretter alle verktøy
      const sistBruktVerktøy = sistBrukt
        .map(h => ALLE_VERKTØY.find(v => v.href === h))
        .filter(Boolean) as typeof ALLE_VERKTØY;
      const resten = ALLE_VERKTØY.filter(v => !sistBrukt.includes(v.href));
      return [
        ...sistBruktVerktøy.map(v => ({ type: "verktøy" as const, href: v.href, label: v.label, sub: "Sist brukt", ikon: v.ikon })),
        ...resten.map(v => ({ type: "verktøy" as const, href: v.href, label: v.label, sub: "Verktøy", ikon: v.ikon })),
      ];
    }

    const verktøyTreff: Treff[] = ALLE_VERKTØY
      .filter(v => v.label.toLowerCase().includes(q) || v.href.includes(q))
      .map(v => ({ type: "verktøy", href: v.href, label: v.label, sub: "Verktøy", ikon: v.ikon }));

    const artikkelTreff: Treff[] = articles
      .filter(a => a.title.toLowerCase().includes(q) || a.categoryLabel.toLowerCase().includes(q))
      .slice(0, 4)
      .map(a => ({ type: "artikkel", href: `/kategori/${a.category}/${a.slug}`, label: a.title, sub: a.categoryLabel, ikon: "article" }));

    return [...verktøyTreff, ...artikkelTreff];
  }, [query, articles]);

  const velg = useCallback((t: Treff) => {
    router.push(t.href);
    setÅpen(false);
    setQuery("");
  }, [router]);

  // Tastaturnavigasjon i listen
  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowDown") { e.preventDefault(); setValgt(v => Math.min(v + 1, treff.length - 1)); }
    if (e.key === "ArrowUp")   { e.preventDefault(); setValgt(v => Math.max(v - 1, 0)); }
    if (e.key === "Enter" && treff[valgt]) velg(treff[valgt]);
    if (e.key === "Escape") setÅpen(false);
  };

  // Scroll valgt element inn i syne
  useEffect(() => {
    const el = listRef.current?.querySelector(`[data-idx="${valgt}"]`);
    el?.scrollIntoView({ block: "nearest" });
  }, [valgt]);

  if (!åpen) return null;

  return (
    <div
      onClick={() => setÅpen(false)}
      style={{
        position: "fixed", inset: 0, zIndex: 9000,
        background: "rgba(10,20,18,0.55)",
        backdropFilter: "blur(4px)",
        display: "flex", alignItems: "flex-start", justifyContent: "center",
        paddingTop: "clamp(4rem, 12vh, 8rem)",
      }}
    >
      <div
        onClick={e => e.stopPropagation()}
        style={{
          width: "min(560px, 94vw)",
          background: "#fff",
          borderRadius: "1rem",
          boxShadow: "0 24px 72px rgba(0,81,71,0.18), 0 4px 16px rgba(0,0,0,0.12)",
          overflow: "hidden",
          display: "flex",
          flexDirection: "column",
          maxHeight: "min(480px, 70vh)",
        }}
      >
        {/* Søkefelt */}
        <div style={{ display: "flex", alignItems: "center", gap: "0.75rem", padding: "0.875rem 1rem", borderBottom: "1px solid #e2e8f0" }}>
          <span className="material-symbols-outlined" style={{ fontSize: "20px", color: TEAL, flexShrink: 0 }}>search</span>
          <input
            ref={inputRef}
            value={query}
            onChange={e => { setQuery(e.target.value); setValgt(0); }}
            onKeyDown={handleKeyDown}
            placeholder="Søk blant verktøy og artikler…"
            style={{
              flex: 1, border: "none", outline: "none", fontSize: "1rem",
              fontFamily: "Manrope, sans-serif", color: "#1e293b", background: "transparent",
            }}
          />
          <kbd style={{ fontSize: "0.65rem", color: "#94a3b8", background: "#f1f5f9", padding: "2px 6px", borderRadius: "4px", border: "1px solid #e2e8f0", flexShrink: 0 }}>Esc</kbd>
        </div>

        {/* Resultatliste */}
        <div ref={listRef} style={{ overflowY: "auto", flex: 1 }}>
          {treff.length === 0 ? (
            <div style={{ padding: "2rem 1rem", textAlign: "center", color: "#94a3b8", fontSize: "0.875rem" }}>
              Ingen treff for «{query}»
            </div>
          ) : (
            treff.map((t, i) => (
              <div
                key={t.href + i}
                data-idx={i}
                onClick={() => velg(t)}
                onMouseEnter={() => setValgt(i)}
                style={{
                  display: "flex", alignItems: "center", gap: "0.75rem",
                  padding: "0.625rem 1rem", cursor: "pointer",
                  background: i === valgt ? "rgba(0,81,71,0.07)" : "transparent",
                  borderLeft: i === valgt ? `3px solid ${TEAL}` : "3px solid transparent",
                  transition: "background 80ms",
                }}
              >
                <span
                  className="material-symbols-outlined"
                  style={{ fontSize: "18px", color: i === valgt ? TEAL : "#94a3b8", flexShrink: 0 }}
                >{t.ikon}</span>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontSize: "0.875rem", fontWeight: 600, color: i === valgt ? TEAL : "#1e293b", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                    {t.label}
                  </div>
                  <div style={{ fontSize: "0.7rem", color: "#94a3b8" }}>{t.sub}</div>
                </div>
                {i === valgt && (
                  <kbd style={{ fontSize: "0.6rem", color: "#94a3b8", background: "#f1f5f9", padding: "2px 5px", borderRadius: "3px", border: "1px solid #e2e8f0", flexShrink: 0 }}>↵</kbd>
                )}
              </div>
            ))
          )}
        </div>

        {/* Footer-hint */}
        <div style={{ padding: "0.5rem 1rem", borderTop: "1px solid #f1f5f9", display: "flex", gap: "1rem", fontSize: "0.65rem", color: "#cbd5e1" }}>
          <span><kbd style={{ background: "#f8fafc", border: "1px solid #e2e8f0", borderRadius: "3px", padding: "1px 4px" }}>↑↓</kbd> Naviger</span>
          <span><kbd style={{ background: "#f8fafc", border: "1px solid #e2e8f0", borderRadius: "3px", padding: "1px 4px" }}>↵</kbd> Åpne</span>
          <span><kbd style={{ background: "#f8fafc", border: "1px solid #e2e8f0", borderRadius: "3px", padding: "1px 4px" }}>⌘K</kbd> Veksle</span>
        </div>
      </div>
    </div>
  );
}
