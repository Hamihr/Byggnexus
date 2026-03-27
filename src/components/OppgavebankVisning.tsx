"use client";
import { useState, useMemo, useEffect } from "react";
import { InlineMath } from "react-katex";
import { OPPGAVEBANK, type OppgaveKategori, type Vanskelighetsgrad } from "@/lib/oppgavebank-data";
import VisBeregning from "./VisBeregning";

/** Parser tekst med $...$ og **...** og returnerer React-noder */
function MathText({ text }: { text: string }) {
  // Del opp ved $...$ (ikke-grådig)
  const parts = text.replace(/\\\\/g, "").split(/(\$[^$]+\$)/g);
  return (
    <>
      {parts.map((part, i) => {
        if (part.startsWith("$") && part.endsWith("$")) {
          const math = part.slice(1, -1).trim();
          return <InlineMath key={i} math={math} />;
        }
        // Håndter **bold**
        const boldParts = part.split(/(\*\*[^*]+\*\*)/g);
        return (
          <span key={i}>
            {boldParts.map((bp, j) =>
              bp.startsWith("**") && bp.endsWith("**")
                ? <strong key={j}>{bp.slice(2, -2)}</strong>
                : <span key={j}>{bp}</span>
            )}
          </span>
        );
      })}
    </>
  );
}

const STORAGE_KEY = "byggnexus_oppgave_completed";

// ── Hjelpefunksjoner ──────────────────────────────────────────────────────────

function vanskelighetFarge(v: Vanskelighetsgrad): string {
  if (v === "Lett") return "#1b5e20";
  if (v === "Middels") return "#e65100";
  return "#b71c1c";
}
function vanskelighetBg(v: Vanskelighetsgrad): string {
  if (v === "Lett") return "#e8f5e9";
  if (v === "Middels") return "#fff3e0";
  return "#ffebee";
}

function totalOppgaver(kat: OppgaveKategori): number {
  return kat.fag.reduce((sum, f) => sum + f.oppgaver.length, 0);
}

// Flat liste over alle oppgaver med kontekst
function alleOppgaverFlat() {
  return OPPGAVEBANK.flatMap((kat) =>
    kat.fag.flatMap((fag) =>
      fag.oppgaver.map((o) => ({ ...o, katId: kat.id, katTittel: kat.tittel, fagNavn: fag.fag }))
    )
  );
}

// ── Kategori-tab ──────────────────────────────────────────────────────────────

function KategoriTab({
  label,
  icon,
  aktiv,
  antall,
  onClick,
}: {
  label: string;
  icon?: string;
  aktiv: boolean;
  antall: number;
  onClick: () => void;
}) {
  return (
    <button
      onClick={onClick}
      style={{
        display: "flex",
        alignItems: "center",
        gap: "0.5rem",
        padding: "0.625rem 1rem",
        borderRadius: "0.75rem",
        border: "none",
        cursor: "pointer",
        fontFamily: "Manrope, sans-serif",
        fontSize: "0.875rem",
        fontWeight: aktiv ? 700 : 500,
        backgroundColor: aktiv ? "var(--color-secondary-container)" : "transparent",
        color: aktiv ? "var(--color-primary)" : "var(--color-on-surface-variant)",
        transition: "all 150ms",
        whiteSpace: "nowrap",
      }}
      onMouseEnter={(e) => { if (!aktiv) e.currentTarget.style.backgroundColor = "var(--color-surface-container)"; }}
      onMouseLeave={(e) => { if (!aktiv) e.currentTarget.style.backgroundColor = "transparent"; }}
    >
      {icon && (
        <span className="material-symbols-outlined" style={{ fontSize: "1.125rem" }}>{icon}</span>
      )}
      {label}
      <span style={{
        fontSize: "0.65rem",
        fontWeight: 700,
        padding: "0.1rem 0.4rem",
        borderRadius: "9999px",
        backgroundColor: aktiv ? "rgba(0,81,71,0.15)" : "var(--color-surface-container)",
        color: aktiv ? "var(--color-primary)" : "var(--color-outline)",
      }}>
        {antall}
      </span>
    </button>
  );
}

// ── Hoveddashboard ─────────────────────────────────────────────────────────────

export default function OppgavebankVisning() {
  const [aktivKatId, setAktivKatId] = useState<string>("alle");
  const [søk, setSøk] = useState("");
  const [vanskelighet, setVanskelighet] = useState<string>("alle");
  const [completed, setCompleted] = useState<Set<string>>(new Set());

  // Last fra localStorage ved mount
  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) setCompleted(new Set(JSON.parse(raw) as string[]));
    } catch { /* ignore */ }
  }, []);

  // Lagre til localStorage ved endring
  function toggleCompleted(id: string) {
    setCompleted((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      try { localStorage.setItem(STORAGE_KEY, JSON.stringify([...next])); } catch { /* ignore */ }
      return next;
    });
  }

  const alleFlat = useMemo(() => alleOppgaverFlat(), []);
  const totalt = alleFlat.length;

  // Filtrer oppgaver
  const filtrert = useMemo(() => {
    const q = søk.trim().toLowerCase();
    return alleFlat.filter((o) => {
      if (aktivKatId !== "alle" && o.katId !== aktivKatId) return false;
      if (vanskelighet !== "alle" && o.vanskelighetsgrad !== vanskelighet) return false;
      if (q && !o.spørsmål.toLowerCase().includes(q) && !o.fagNavn.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [alleFlat, aktivKatId, søk, vanskelighet]);

  // Grupper filtrerte oppgaver per fag
  type FagGruppe = { fagNavn: string; katTittel: string; oppgaver: typeof filtrert };
  const gruppert = useMemo<FagGruppe[]>(() => {
    const map = new Map<string, FagGruppe>();
    for (const o of filtrert) {
      const key = o.fagNavn;
      if (!map.has(key)) map.set(key, { fagNavn: o.fagNavn, katTittel: o.katTittel, oppgaver: [] });
      map.get(key)!.oppgaver.push(o);
    }
    return [...map.values()];
  }, [filtrert]);

  const progresPst = totalt > 0 ? Math.round((completed.size / totalt) * 100) : 0;
  const harFilter = søk.trim() !== "" || vanskelighet !== "alle";

  return (
    <div style={{ maxWidth: "72rem", margin: "0 auto", padding: "2.5rem 2rem 4rem" }}>

      {/* ── Hero ── */}
      <div style={{ marginBottom: "2rem" }}>
        <div style={{ display: "flex", alignItems: "center", gap: "0.875rem", marginBottom: "0.625rem" }}>
          <div style={{ width: "2.75rem", height: "2.75rem", borderRadius: "0.875rem", background: "linear-gradient(135deg, var(--color-primary), var(--color-primary-container))", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
            <span className="material-symbols-outlined" style={{ color: "white", fontSize: "1.375rem" }}>quiz</span>
          </div>
          <h1 style={{ fontSize: "2.25rem", fontWeight: 800, letterSpacing: "-0.025em", color: "var(--color-on-surface)" }}>
            Oppgavebank
          </h1>
        </div>
        <p style={{ fontSize: "1rem", color: "var(--color-on-surface-variant)", maxWidth: "40rem", lineHeight: 1.6 }}>
          Øv deg på eksamensspørsmål fra alle fagmoduler. Klikk{" "}
          <strong style={{ color: "var(--color-primary)" }}>Vis fasit ▼</strong> for å se løsningsforslaget — prøv selv først!
        </p>

        {/* Statistikk + Progresjon */}
        <div style={{ display: "flex", gap: "1.5rem", marginTop: "1.25rem", flexWrap: "wrap" }}>
          {/* Statistikkrad */}
          <div style={{ display: "flex", gap: "1.5rem", padding: "1rem 1.5rem", backgroundColor: "var(--color-surface-lowest)", borderRadius: "1rem", boxShadow: "var(--shadow-card)", flexWrap: "wrap", alignItems: "center" }}>
            <div>
              <p style={{ fontSize: "1.5rem", fontWeight: 800, color: "var(--color-primary)", lineHeight: 1 }}>{totalt}</p>
              <p style={{ fontSize: "0.75rem", color: "var(--color-outline)", marginTop: "0.25rem" }}>Oppgaver totalt</p>
            </div>
            {OPPGAVEBANK.map((k) => (
              <div key={k.id}>
                <p style={{ fontSize: "1.5rem", fontWeight: 800, color: "var(--color-on-surface-variant)", lineHeight: 1 }}>{totalOppgaver(k)}</p>
                <p style={{ fontSize: "0.75rem", color: "var(--color-outline)", marginTop: "0.25rem" }}>{k.tittel.split(" ")[0]}</p>
              </div>
            ))}
          </div>

          {/* Progresjonsbar */}
          <div style={{ flex: 1, minWidth: "220px", padding: "1rem 1.5rem", backgroundColor: "var(--color-surface-lowest)", borderRadius: "1rem", boxShadow: "var(--shadow-card)" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", marginBottom: "0.5rem" }}>
              <p className="section-label">Din fremgang</p>
              <p style={{ fontSize: "1.25rem", fontWeight: 800, color: "var(--color-primary)" }}>{progresPst}%</p>
            </div>
            <div style={{ width: "100%", height: "0.5rem", backgroundColor: "var(--color-surface-low)", borderRadius: "9999px", overflow: "hidden" }}>
              <div style={{ height: "100%", width: `${progresPst}%`, backgroundColor: "var(--color-primary)", borderRadius: "9999px", transition: "width 400ms ease" }} />
            </div>
            <p style={{ fontSize: "0.7rem", color: "var(--color-outline)", marginTop: "0.375rem" }}>
              {completed.size} av {totalt} oppgaver fullført
            </p>
          </div>
        </div>
      </div>

      {/* ── Søk og filtre ── */}
      <div style={{ display: "flex", gap: "0.75rem", marginBottom: "1.25rem", flexWrap: "wrap", alignItems: "center" }}>
        {/* Søkefelt */}
        <div style={{ position: "relative", flex: "1 1 220px", minWidth: "180px" }}>
          <span className="material-symbols-outlined" style={{ position: "absolute", left: "0.75rem", top: "50%", transform: "translateY(-50%)", fontSize: "1rem", color: "var(--color-outline)", pointerEvents: "none" }}>
            search
          </span>
          <input
            type="search"
            value={søk}
            onChange={(e) => setSøk(e.target.value)}
            placeholder="Søk i oppgaver…"
            className="input-field"
            style={{ paddingLeft: "2.25rem", fontSize: "0.8125rem" }}
          />
        </div>

        {/* Vanskelighetsgrad dropdown */}
        <select
          value={vanskelighet}
          onChange={(e) => setVanskelighet(e.target.value)}
          className="input-field"
          style={{ flex: "0 1 180px", fontSize: "0.8125rem", cursor: "pointer" }}
        >
          <option value="alle">Alle vanskelighetsgrader</option>
          <option value="Lett">Lett</option>
          <option value="Middels">Middels</option>
          <option value="Vanskelig">Vanskelig</option>
        </select>

        {/* Nullstill-knapp */}
        {harFilter && (
          <button
            onClick={() => { setSøk(""); setVanskelighet("alle"); }}
            style={{ padding: "0.625rem 1rem", borderRadius: "0.625rem", border: "none", cursor: "pointer", fontSize: "0.8125rem", fontFamily: "Manrope, sans-serif", backgroundColor: "var(--color-surface-container)", color: "var(--color-on-surface-variant)", fontWeight: 600 }}
          >
            Nullstill filter
          </button>
        )}
      </div>

      {/* ── Kategori-faner ── */}
      <div style={{ display: "flex", gap: "0.375rem", flexWrap: "wrap", padding: "0.5rem", backgroundColor: "var(--color-surface-lowest)", borderRadius: "1rem", boxShadow: "var(--shadow-card)", marginBottom: "2rem", overflowX: "auto" }}>
        <KategoriTab
          label="Alle"
          aktiv={aktivKatId === "alle"}
          antall={alleFlat.length}
          onClick={() => setAktivKatId("alle")}
        />
        {OPPGAVEBANK.map((kat) => (
          <KategoriTab
            key={kat.id}
            label={kat.tittel}
            icon={kat.icon}
            aktiv={aktivKatId === kat.id}
            antall={totalOppgaver(kat)}
            onClick={() => setAktivKatId(kat.id)}
          />
        ))}
      </div>

      {/* ── Resultater ── */}
      {filtrert.length === 0 ? (
        <div style={{ textAlign: "center", padding: "4rem 2rem", backgroundColor: "var(--color-surface-lowest)", borderRadius: "1.5rem", boxShadow: "var(--shadow-card)" }}>
          <span className="material-symbols-outlined" style={{ fontSize: "3rem", color: "var(--color-outline)", marginBottom: "1rem", display: "block" }}>search_off</span>
          <p style={{ fontSize: "1.125rem", fontWeight: 700, color: "var(--color-on-surface)" }}>Ingen oppgaver funnet</p>
          <p style={{ fontSize: "0.875rem", color: "var(--color-outline)", marginTop: "0.375rem" }}>Prøv et annet søkeord eller juster filtrene.</p>
        </div>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: "2rem" }}>
          {gruppert.map((gruppe) => (
            <div key={gruppe.fagNavn} style={{ backgroundColor: "var(--color-surface-lowest)", borderRadius: "1.5rem", padding: "1.5rem", boxShadow: "var(--shadow-card)" }}>
              {/* Fagheader */}
              <div style={{ display: "flex", alignItems: "center", gap: "0.75rem", marginBottom: "1.25rem" }}>
                <div style={{ width: "2rem", height: "2rem", borderRadius: "0.5rem", backgroundColor: "var(--color-secondary-container)", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0, fontSize: "0.7rem", fontWeight: 800, color: "var(--color-primary)" }}>
                  {gruppe.oppgaver.length}
                </div>
                <div>
                  <h3 style={{ fontSize: "1rem", fontWeight: 700, color: "var(--color-on-surface)", letterSpacing: "-0.01em" }}>
                    {gruppe.fagNavn}
                  </h3>
                  <p style={{ fontSize: "0.7rem", color: "var(--color-outline)", marginTop: "0.125rem" }}>
                    {gruppe.katTittel} · {gruppe.oppgaver.length} oppgave{gruppe.oppgaver.length !== 1 ? "r" : ""}
                  </p>
                </div>
              </div>

              {/* Oppgaveliste */}
              <div style={{ display: "flex", flexDirection: "column", gap: "1rem" }}>
                {gruppe.oppgaver.map((oppgave, i) => {
                  const erFullfort = completed.has(oppgave.id);
                  return (
                    <div
                      key={oppgave.id}
                      style={{
                        padding: "1rem 1.25rem",
                        backgroundColor: erFullfort ? "rgba(0,81,71,0.05)" : "var(--color-surface-low)",
                        borderRadius: "0.875rem",
                        border: erFullfort ? "1.5px solid rgba(0,81,71,0.2)" : "1.5px solid transparent",
                        transition: "all 150ms",
                      }}
                    >
                      {/* Oppgavenummer + vanskelighetsgrad + checkbox */}
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: "0.5rem", gap: "0.5rem" }}>
                        <div style={{ display: "flex", gap: "0.625rem", flex: 1 }}>
                          <span style={{ minWidth: "1.5rem", height: "1.5rem", borderRadius: "9999px", backgroundColor: "var(--color-primary)", color: "white", fontSize: "0.6875rem", fontWeight: 700, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0, marginTop: "0.125rem" }}>
                            {i + 1}
                          </span>
                          <p style={{ fontSize: "0.875rem", fontWeight: 500, color: "var(--color-on-surface)", lineHeight: 1.55 }}>
                            <MathText text={oppgave.spørsmål} />
                          </p>
                        </div>
                        <div style={{ display: "flex", alignItems: "center", gap: "0.5rem", flexShrink: 0 }}>
                          {/* Vanskelighetsgrad badge */}
                          <span style={{ fontSize: "0.6rem", fontWeight: 700, padding: "0.2rem 0.5rem", borderRadius: "9999px", backgroundColor: vanskelighetBg(oppgave.vanskelighetsgrad), color: vanskelighetFarge(oppgave.vanskelighetsgrad), textTransform: "uppercase", letterSpacing: "0.04em" }}>
                            {oppgave.vanskelighetsgrad}
                          </span>
                          {/* Sirkel-checkbox */}
                          <button
                            onClick={() => toggleCompleted(oppgave.id)}
                            title={erFullfort ? "Merk som ugjort" : "Merk som fullført"}
                            style={{
                              width: "1.625rem",
                              height: "1.625rem",
                              borderRadius: "9999px",
                              border: erFullfort ? "none" : "2px solid var(--color-outline-variant)",
                              backgroundColor: erFullfort ? "var(--color-primary)" : "transparent",
                              cursor: "pointer",
                              display: "flex",
                              alignItems: "center",
                              justifyContent: "center",
                              transition: "all 150ms",
                              flexShrink: 0,
                            }}
                            onMouseEnter={(e) => { if (!erFullfort) e.currentTarget.style.borderColor = "var(--color-primary)"; }}
                            onMouseLeave={(e) => { if (!erFullfort) e.currentTarget.style.borderColor = "var(--color-outline-variant)"; }}
                          >
                            {erFullfort && (
                              <span className="material-symbols-outlined" style={{ fontSize: "0.875rem", color: "white", fontVariationSettings: "'FILL' 1, 'wght' 600, 'GRAD' 0, 'opsz' 24" }}>
                                check
                              </span>
                            )}
                          </button>
                        </div>
                      </div>

                      {/* Vis fasit */}
                      <div style={{ paddingLeft: "2.125rem" }}>
                        <VisBeregning label="Vis fasit">
                          <p style={{ whiteSpace: "pre-wrap" }}>
                            <MathText text={oppgave.fasit} />
                          </p>
                        </VisBeregning>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
