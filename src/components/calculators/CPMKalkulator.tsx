"use client";
import { useState, useMemo } from "react";
import VisBeregning from "../VisBeregning";

// ── Typer ─────────────────────────────────────────────────────────────────────

interface Aktivitet {
  id: string;
  navn: string;
  varighet: number;
  forutsetninger: string[];
}

interface BeregnetAktivitet extends Aktivitet {
  ES: number;
  EF: number;
  LS: number;
  LF: number;
  TF: number; // Total Float
  erKritisk: boolean;
}

// ── Demo-prosjekt: Nybygg ─────────────────────────────────────────────────────

const DEMO_AKTIVITETER: Aktivitet[] = [
  { id: "A", navn: "Grunnarbeid",    varighet: 5, forutsetninger: [] },
  { id: "B", navn: "Betong/mur",     varighet: 8, forutsetninger: ["A"] },
  { id: "C", navn: "Stålmontasje",   varighet: 4, forutsetninger: ["A"] },
  { id: "D", navn: "Isolasjon",      varighet: 3, forutsetninger: ["B"] },
  { id: "E", navn: "Taktekking",     varighet: 6, forutsetninger: ["C"] },
  { id: "F", navn: "Fasadearbeid",   varighet: 5, forutsetninger: ["D", "E"] },
  { id: "G", navn: "Innredning",     varighet: 4, forutsetninger: ["F"] },
];

// ── CPM-algoritme ─────────────────────────────────────────────────────────────

function beregnCPM(aktiviteter: Aktivitet[]): BeregnetAktivitet[] {
  if (aktiviteter.length === 0) return [];

  const map = new Map(aktiviteter.map((a) => [a.id, a]));

  // Topologisk sortering (Kahn's algorithm)
  const inDegree: Record<string, number> = {};
  const etterfolgere: Record<string, string[]> = {};
  for (const a of aktiviteter) { inDegree[a.id] = 0; etterfolgere[a.id] = []; }
  for (const a of aktiviteter) {
    for (const p of a.forutsetninger) {
      if (etterfolgere[p]) etterfolgere[p].push(a.id);
      inDegree[a.id]++;
    }
  }
  const kø = aktiviteter.filter((a) => inDegree[a.id] === 0).map((a) => a.id);
  const sortering: string[] = [];
  while (kø.length > 0) {
    const curr = kø.shift()!;
    sortering.push(curr);
    for (const neste of etterfolgere[curr]) {
      inDegree[neste]--;
      if (inDegree[neste] === 0) kø.push(neste);
    }
  }
  // Aktiviteter uten gyldig id i kartet ignoreres
  const gyldig = sortering.filter((id) => map.has(id));

  // Fremoverpassering (ES og EF)
  const ES: Record<string, number> = {};
  const EF: Record<string, number> = {};
  for (const id of gyldig) {
    const a = map.get(id)!;
    const gyldigeForeldre = a.forutsetninger.filter((p) => EF[p] !== undefined);
    ES[id] = gyldigeForeldre.length === 0 ? 0 : Math.max(...gyldigeForeldre.map((p) => EF[p]));
    EF[id] = ES[id] + a.varighet;
  }

  const maxEF = Math.max(0, ...Object.values(EF));

  // Bakoverpassering (LF og LS)
  const LF: Record<string, number> = {};
  const LS: Record<string, number> = {};
  for (const id of [...gyldig].reverse()) {
    const succs = etterfolgere[id].filter((s) => LS[s] !== undefined);
    LF[id] = succs.length === 0 ? maxEF : Math.min(...succs.map((s) => LS[s]));
    LS[id] = LF[id] - map.get(id)!.varighet;
  }

  return gyldig.map((id) => {
    const a = map.get(id)!;
    const tf = (LF[id] ?? 0) - (EF[id] ?? 0);
    return { ...a, ES: ES[id] ?? 0, EF: EF[id] ?? 0, LS: LS[id] ?? 0, LF: LF[id] ?? 0, TF: tf, erKritisk: tf === 0 };
  });
}

// ── UI-komponenter ────────────────────────────────────────────────────────────

function KritiskBadge({ erKritisk }: { erKritisk: boolean }) {
  return (
    <span style={{
      fontSize: "0.6rem", fontWeight: 700, padding: "0.15rem 0.45rem", borderRadius: "9999px",
      backgroundColor: erKritisk ? "#ffebee" : "var(--color-surface-container)",
      color: erKritisk ? "#b71c1c" : "var(--color-outline)",
      textTransform: "uppercase", letterSpacing: "0.04em",
    }}>
      {erKritisk ? "Kritisk" : "Float"}
    </span>
  );
}

// ── Gantt-diagram ─────────────────────────────────────────────────────────────

function GanttDiagram({ beregnet }: { beregnet: BeregnetAktivitet[] }) {
  const maxDager = Math.max(0, ...beregnet.map((a) => a.LF));
  if (maxDager === 0) return null;

  return (
    <div style={{ marginTop: "1.5rem" }}>
      <p className="section-label" style={{ marginBottom: "0.875rem" }}>Nettverksdiagram (Gantt)</p>
      <div style={{ overflowX: "auto" }}>
        <div style={{ minWidth: "500px" }}>
          {/* Dag-header */}
          <div style={{ display: "flex", marginBottom: "0.375rem", paddingLeft: "9rem" }}>
            {Array.from({ length: maxDager + 1 }, (_, i) => (
              <div key={i} style={{ flex: `0 0 ${100 / maxDager}%`, fontSize: "0.625rem", color: "var(--color-outline)", textAlign: "center", fontWeight: i % 5 === 0 ? 700 : 400 }}>
                {i > 0 && i % 5 === 0 ? i : i === 0 ? "0" : ""}
              </div>
            ))}
          </div>

          {/* Aktivitetsrader */}
          {beregnet.map((a) => (
            <div key={a.id} style={{ display: "flex", alignItems: "center", marginBottom: "0.375rem", height: "2rem" }}>
              {/* Aktivitetsnavn */}
              <div style={{ width: "9rem", flexShrink: 0, fontSize: "0.75rem", fontWeight: 600, color: a.erKritisk ? "#b71c1c" : "var(--color-on-surface-variant)", paddingRight: "0.5rem", textAlign: "right", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                {a.id}: {a.navn}
              </div>

              {/* Gantt-linje */}
              <div style={{ flex: 1, position: "relative", height: "100%" }}>
                {/* Float-bar (grå, fra ES til LF) */}
                {a.TF > 0 && (
                  <div style={{
                    position: "absolute",
                    left: `${(a.ES / maxDager) * 100}%`,
                    width: `${((a.LF - a.ES) / maxDager) * 100}%`,
                    height: "0.625rem",
                    top: "50%",
                    transform: "translateY(-50%)",
                    backgroundColor: "var(--color-surface-container)",
                    borderRadius: "9999px",
                  }} />
                )}
                {/* Aktivitetsbar (farget, fra ES til EF) */}
                <div
                  title={`${a.navn}: Dag ${a.ES}–${a.EF} · Float = ${a.TF} d`}
                  style={{
                    position: "absolute",
                    left: `${(a.ES / maxDager) * 100}%`,
                    width: `${(a.varighet / maxDager) * 100}%`,
                    height: "1.375rem",
                    top: "50%",
                    transform: "translateY(-50%)",
                    backgroundColor: a.erKritisk ? "#005147" : "var(--color-secondary-container)",
                    borderRadius: "0.25rem",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    fontSize: "0.6rem",
                    fontWeight: 700,
                    color: a.erKritisk ? "white" : "var(--color-primary)",
                    overflow: "hidden",
                    whiteSpace: "nowrap",
                    cursor: "default",
                    boxShadow: a.erKritisk ? "0 2px 6px rgba(0,81,71,0.25)" : "none",
                  }}
                >
                  {a.varighet}d
                </div>
              </div>
            </div>
          ))}

          {/* Dag-footer */}
          <div style={{ paddingLeft: "9rem", marginTop: "0.25rem", fontSize: "0.7rem", color: "var(--color-outline)", display: "flex", justifyContent: "space-between" }}>
            <span>Dag 0</span>
            <span>Dag {maxDager} (prosjektlengde)</span>
          </div>
        </div>
      </div>
      <p style={{ fontSize: "0.7rem", color: "var(--color-outline)", marginTop: "0.5rem" }}>
        <span style={{ display: "inline-block", width: "0.75rem", height: "0.75rem", backgroundColor: "#005147", borderRadius: "2px", marginRight: "0.25rem", verticalAlign: "middle" }} />Kritisk sti &nbsp;&nbsp;
        <span style={{ display: "inline-block", width: "0.75rem", height: "0.75rem", backgroundColor: "var(--color-secondary-container)", borderRadius: "2px", marginRight: "0.25rem", verticalAlign: "middle" }} />Ikke-kritisk &nbsp;&nbsp;
        <span style={{ display: "inline-block", width: "0.75rem", height: "0.375rem", backgroundColor: "var(--color-surface-container)", borderRadius: "9999px", marginRight: "0.25rem", verticalAlign: "middle" }} />Float-rom
      </p>
    </div>
  );
}

// ── Hoveddashboard ─────────────────────────────────────────────────────────────

export default function CPMKalkulator() {
  const [aktiviteter, setAktiviteter] = useState<Aktivitet[]>(DEMO_AKTIVITETER);
  const [nyNavn, setNyNavn] = useState("");
  const [nyVarighet, setNyVarighet] = useState("");
  const [nyForutsetninger, setNyForutsetninger] = useState("");
  const [valgtId, setValgtId] = useState<string | null>("A");

  const beregnet = useMemo(() => beregnCPM(aktiviteter), [aktiviteter]);

  const kritiskSti = beregnet.filter((a) => a.erKritisk).map((a) => a.id).join(" → ");
  const prosjektLengde = beregnet.length > 0 ? Math.max(...beregnet.map((a) => a.EF)) : 0;

  function leggTilAktivitet() {
    const navn = nyNavn.trim();
    if (!navn) return;
    const varighet = Math.max(1, parseInt(nyVarighet) || 1);
    const forutsetninger = nyForutsetninger
      .split(",")
      .map((s) => s.trim().toUpperCase())
      .filter((s) => s && aktiviteter.some((a) => a.id === s));
    const id = navn.substring(0, 1).toUpperCase() + (aktiviteter.length + 1);
    setAktiviteter((prev) => [...prev, { id, navn, varighet, forutsetninger }]);
    setNyNavn(""); setNyVarighet(""); setNyForutsetninger("");
  }

  function fjernAktivitet(id: string) {
    setAktiviteter((prev) =>
      prev
        .filter((a) => a.id !== id)
        .map((a) => ({ ...a, forutsetninger: a.forutsetninger.filter((p) => p !== id) }))
    );
  }

  return (
    <div style={{ maxWidth: "72rem", margin: "0 auto", padding: "2.5rem 2rem 4rem" }}>

      {/* Hero */}
      <div style={{ marginBottom: "2rem" }}>
        <div style={{ display: "flex", alignItems: "center", gap: "0.875rem", marginBottom: "0.625rem" }}>
          <div style={{ width: "2.75rem", height: "2.75rem", borderRadius: "0.875rem", background: "linear-gradient(135deg, var(--color-primary), var(--color-primary-container))", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
            <span className="material-symbols-outlined" style={{ color: "white", fontSize: "1.375rem" }}>account_tree</span>
          </div>
          <div>
            <h1 style={{ fontSize: "2.25rem", fontWeight: 800, letterSpacing: "-0.025em", color: "var(--color-on-surface)" }}>CPM-kalkulator</h1>
            <p style={{ fontSize: "0.875rem", color: "var(--color-outline)" }}>Critical Path Method · NS-EN ISO 21500</p>
          </div>
        </div>
        <p style={{ fontSize: "1rem", color: "var(--color-on-surface-variant)", maxWidth: "44rem", lineHeight: 1.6, marginTop: "0.5rem" }}>
          Legg inn prosjektaktiviteter med varighet og avhengigheter. CPM beregner <strong>kritisk sti</strong> — aktivitetene som ikke kan forsinkes uten å forlenge hele prosjektet.
        </p>

        {/* KPI-rad */}
        {beregnet.length > 0 && (
          <div style={{ display: "flex", gap: "1.5rem", marginTop: "1.25rem", padding: "1rem 1.5rem", backgroundColor: "var(--color-surface-lowest)", borderRadius: "1rem", boxShadow: "var(--shadow-card)", flexWrap: "wrap" }}>
            <div>
              <p style={{ fontSize: "1.5rem", fontWeight: 800, color: "var(--color-primary)", lineHeight: 1 }}>{prosjektLengde}</p>
              <p style={{ fontSize: "0.75rem", color: "var(--color-outline)", marginTop: "0.25rem" }}>Dager totalt</p>
            </div>
            <div>
              <p style={{ fontSize: "1.5rem", fontWeight: 800, color: "#b71c1c", lineHeight: 1 }}>{beregnet.filter((a) => a.erKritisk).length}</p>
              <p style={{ fontSize: "0.75rem", color: "var(--color-outline)", marginTop: "0.25rem" }}>Kritiske aktiviteter</p>
            </div>
            <div style={{ flex: 1, minWidth: "200px" }}>
              <p style={{ fontSize: "0.875rem", fontWeight: 700, color: "#b71c1c", lineHeight: 1, fontFamily: "monospace" }}>{kritiskSti || "—"}</p>
              <p style={{ fontSize: "0.75rem", color: "var(--color-outline)", marginTop: "0.25rem" }}>Kritisk sti</p>
            </div>
          </div>
        )}
      </div>

      {/* Grid: Aktivitetstabeller + Beregningsresultater */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(12, 1fr)", gap: "1.5rem", alignItems: "start" }}>

        {/* Aktivitetsliste + legg til */}
        <div className="bento-col-5" style={{ backgroundColor: "var(--color-surface-lowest)", borderRadius: "1.5rem", padding: "1.5rem", boxShadow: "var(--shadow-card)" }}>
          <h2 style={{ fontSize: "1rem", fontWeight: 700, color: "var(--color-on-surface)", marginBottom: "1.25rem", letterSpacing: "-0.01em" }}>Aktiviteter</h2>

          {/* Liste */}
          <div style={{ display: "flex", flexDirection: "column", gap: "0.5rem", marginBottom: "1.25rem" }}>
            {aktiviteter.map((a) => (
              <div key={a.id} style={{ display: "flex", alignItems: "center", gap: "0.625rem", padding: "0.5rem 0.75rem", backgroundColor: "var(--color-surface-low)", borderRadius: "0.5rem" }}>
                <span style={{ minWidth: "1.75rem", height: "1.75rem", borderRadius: "0.375rem", backgroundColor: "var(--color-secondary-container)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: "0.7rem", fontWeight: 800, color: "var(--color-primary)", flexShrink: 0 }}>
                  {a.id}
                </span>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <p style={{ fontSize: "0.8125rem", fontWeight: 600, color: "var(--color-on-surface)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{a.navn}</p>
                  <p style={{ fontSize: "0.7rem", color: "var(--color-outline)" }}>
                    {a.varighet} dager{a.forutsetninger.length > 0 ? ` · Etter: ${a.forutsetninger.join(", ")}` : " · Startaktivitet"}
                  </p>
                </div>
                <button onClick={() => fjernAktivitet(a.id)} style={{ background: "none", border: "none", cursor: "pointer", padding: "0.25rem", color: "var(--color-outline)", display: "flex" }}>
                  <span className="material-symbols-outlined" style={{ fontSize: "1rem" }}>delete</span>
                </button>
              </div>
            ))}
          </div>

          {/* Legg til form */}
          <div style={{ borderTop: "1px solid rgba(188,201,198,0.15)", paddingTop: "1rem" }}>
            <p className="section-label" style={{ marginBottom: "0.625rem" }}>Legg til aktivitet</p>
            <div style={{ display: "flex", flexDirection: "column", gap: "0.5rem" }}>
              <input type="text" value={nyNavn} onChange={(e) => setNyNavn(e.target.value)} placeholder="Aktivitetsnavn" className="input-field" style={{ fontSize: "0.8125rem" }} />
              <input type="number" value={nyVarighet} onChange={(e) => setNyVarighet(e.target.value)} placeholder="Varighet (dager)" className="input-field" style={{ fontSize: "0.8125rem" }} min="1" />
              <input type="text" value={nyForutsetninger} onChange={(e) => setNyForutsetninger(e.target.value)} placeholder="Forutsetninger (f.eks. A, B)" className="input-field" style={{ fontSize: "0.8125rem" }} />
              <button onClick={leggTilAktivitet} style={{ padding: "0.625rem 1rem", borderRadius: "0.625rem", border: "none", backgroundColor: "var(--color-primary)", color: "white", fontSize: "0.8125rem", fontWeight: 700, fontFamily: "Manrope, sans-serif", cursor: "pointer" }}>
                + Legg til
              </button>
              <button onClick={() => setAktiviteter(DEMO_AKTIVITETER)} style={{ padding: "0.5rem", borderRadius: "0.5rem", border: "none", backgroundColor: "transparent", color: "var(--color-outline)", fontSize: "0.75rem", fontFamily: "Manrope, sans-serif", cursor: "pointer" }}>
                ↺ Last inn demo-prosjekt
              </button>
            </div>
          </div>
        </div>

        {/* Beregningsresultater */}
        <div className="bento-col-7" style={{ backgroundColor: "var(--color-surface-lowest)", borderRadius: "1.5rem", padding: "1.5rem", boxShadow: "var(--shadow-card)" }}>
          <h2 style={{ fontSize: "1rem", fontWeight: 700, color: "var(--color-on-surface)", marginBottom: "1.25rem", letterSpacing: "-0.01em" }}>Beregningsresultater</h2>

          {beregnet.length === 0 ? (
            <p style={{ fontSize: "0.875rem", color: "var(--color-outline)", textAlign: "center", padding: "2rem" }}>Ingen aktiviteter å beregne</p>
          ) : (
            <div style={{ overflowX: "auto" }}>
              <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "0.8125rem" }}>
                <thead>
                  <tr>
                    {["ID", "Aktivitet", "Var.", "ES", "EF", "LS", "LF", "TF", ""].map((h) => (
                      <th key={h} style={{ padding: "0.5rem 0.5rem", textAlign: h === "Aktivitet" ? "left" : "center", fontWeight: 700, color: "var(--color-outline)", fontSize: "0.65rem", textTransform: "uppercase", letterSpacing: "0.04em", borderBottom: "1px solid rgba(188,201,198,0.2)", whiteSpace: "nowrap" }}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {beregnet.map((a) => (
                    <tr
                      key={a.id}
                      onClick={() => setValgtId(a.id === valgtId ? null : a.id)}
                      style={{
                        backgroundColor: a.id === valgtId ? "rgba(0,81,71,0.06)" : a.erKritisk ? "rgba(183,28,28,0.04)" : "transparent",
                        cursor: "pointer",
                        outline: a.id === valgtId ? "2px solid var(--color-primary)" : "none",
                        outlineOffset: "-1px",
                      }}
                    >
                      <td style={{ padding: "0.5rem", textAlign: "center" }}>
                        <span style={{ fontWeight: 800, fontSize: "0.875rem", color: a.erKritisk ? "#b71c1c" : "var(--color-primary)" }}>{a.id}</span>
                      </td>
                      <td style={{ padding: "0.5rem", fontWeight: 600, color: "var(--color-on-surface)", maxWidth: "120px", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{a.navn}</td>
                      <td style={{ padding: "0.5rem", textAlign: "center", color: "var(--color-on-surface-variant)" }}>{a.varighet}d</td>
                      <td style={{ padding: "0.5rem", textAlign: "center", color: "var(--color-on-surface-variant)", fontVariantNumeric: "tabular-nums" }}>{a.ES}</td>
                      <td style={{ padding: "0.5rem", textAlign: "center", color: "var(--color-on-surface-variant)", fontVariantNumeric: "tabular-nums" }}>{a.EF}</td>
                      <td style={{ padding: "0.5rem", textAlign: "center", color: "var(--color-on-surface-variant)", fontVariantNumeric: "tabular-nums" }}>{a.LS}</td>
                      <td style={{ padding: "0.5rem", textAlign: "center", color: "var(--color-on-surface-variant)", fontVariantNumeric: "tabular-nums" }}>{a.LF}</td>
                      <td style={{ padding: "0.5rem", textAlign: "center" }}>
                        <span style={{ fontWeight: 700, color: a.TF === 0 ? "#b71c1c" : "#1b5e20" }}>{a.TF}d</span>
                      </td>
                      <td style={{ padding: "0.5rem" }}><KritiskBadge erKritisk={a.erKritisk} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>

              {/* Forklaring av kolonner */}
              <div style={{ marginTop: "1rem", padding: "0.75rem 1rem", backgroundColor: "var(--color-surface-low)", borderRadius: "0.625rem", fontSize: "0.7rem", color: "var(--color-outline)", lineHeight: 1.7 }}>
                <strong style={{ color: "var(--color-on-surface-variant)" }}>Kolonneforklaring:</strong>{" "}
                ES = Earliest Start · EF = Earliest Finish · LS = Latest Start · LF = Latest Finish · TF = Total Float (slakktid i dager)
              </div>

              {/* Steg-for-steg for valgt aktivitet */}
              {valgtId && (() => {
                const a = beregnet.find((b) => b.id === valgtId);
                if (!a) return null;
                return (
                  <div style={{ marginTop: "1rem" }}>
                    <p style={{ fontSize: "0.75rem", color: "var(--color-outline)", marginBottom: "0.5rem" }}>
                      Klikk en rad for å se trinnvis beregning · Valgt:{" "}
                      <strong style={{ color: "var(--color-primary)" }}>{a.id} – {a.navn}</strong>
                    </p>
                    <VisBeregning
                      label={`Vis trinnvis beregning for ${a.id}`}
                      steps={[
                        <div key="1">
                          <p><strong>Trinn 1 — Fremoverpassering (ES og EF)</strong></p>
                          <p style={{ fontSize: "0.8125rem", color: "var(--color-on-surface-variant)", marginTop: "0.375rem", lineHeight: 1.6 }}>
                            ES (Earliest Start) = maks EF blant alle forgjengere. Hvis ingen forgjengere: ES = 0.
                          </p>
                          <div style={{ marginTop: "0.5rem", padding: "0.75rem 1rem", backgroundColor: "var(--color-secondary-container)", borderRadius: "0.5rem", fontFamily: "monospace", fontSize: "0.8125rem" }}>
                            <p>ES<sub>{a.id}</sub> = {a.forutsetninger.length === 0 ? "0 (startaktivitet)" : `max(EF_forgjengere) = ${a.ES}`}</p>
                            <p style={{ marginTop: "0.25rem", fontWeight: 700, color: "var(--color-primary)" }}>
                              EF<sub>{a.id}</sub> = ES + varighet = {a.ES} + {a.varighet} = <strong>{a.EF}</strong>
                            </p>
                          </div>
                        </div>,
                        <div key="2">
                          <p><strong>Trinn 2 — Bakoverpassering (LS og LF)</strong></p>
                          <p style={{ fontSize: "0.8125rem", color: "var(--color-on-surface-variant)", marginTop: "0.375rem", lineHeight: 1.6 }}>
                            LF (Latest Finish) = minimum LS blant alle etterfølgere. Hvis siste aktivitet: LF = prosjektlengde = {prosjektLengde}.
                          </p>
                          <div style={{ marginTop: "0.5rem", padding: "0.75rem 1rem", backgroundColor: "var(--color-secondary-container)", borderRadius: "0.5rem", fontFamily: "monospace", fontSize: "0.8125rem" }}>
                            <p>LF<sub>{a.id}</sub> = {a.LF}</p>
                            <p style={{ marginTop: "0.25rem", fontWeight: 700, color: "var(--color-primary)" }}>
                              LS<sub>{a.id}</sub> = LF − varighet = {a.LF} − {a.varighet} = <strong>{a.LS}</strong>
                            </p>
                          </div>
                        </div>,
                        <div key="3">
                          <p><strong>Trinn 3 — Total Float (TF = slakktid)</strong></p>
                          <p style={{ fontSize: "0.8125rem", color: "var(--color-on-surface-variant)", marginTop: "0.375rem", lineHeight: 1.6 }}>
                            TF viser hvor mange dager aktiviteten kan utsettes uten å forsinke prosjektet.
                          </p>
                          <div style={{ marginTop: "0.5rem", padding: "0.75rem 1rem", backgroundColor: "var(--color-secondary-container)", borderRadius: "0.5rem", fontFamily: "monospace", fontSize: "0.8125rem" }}>
                            <p>TF = LF − EF = LS − ES</p>
                            <p>TF = {a.LF} − {a.EF} = {a.LS} − {a.ES}</p>
                            <p style={{ marginTop: "0.25rem", fontWeight: 700, color: a.TF === 0 ? "#b71c1c" : "#1b5e20" }}>
                              TF<sub>{a.id}</sub> = <strong>{a.TF} dager</strong>
                            </p>
                          </div>
                        </div>,
                        <div key="4">
                          <p><strong>Trinn 4 — Konklusjon</strong></p>
                          <div style={{ marginTop: "0.5rem", padding: "0.75rem 1rem", borderRadius: "0.5rem", backgroundColor: a.erKritisk ? "#ffebee" : "#e8f5e9", borderLeft: `3px solid ${a.erKritisk ? "#b71c1c" : "#1b5e20"}` }}>
                            {a.erKritisk ? (
                              <>
                                <p style={{ fontWeight: 700, color: "#b71c1c" }}>⚠ Kritisk aktivitet — TF = 0</p>
                                <p style={{ fontSize: "0.8125rem", color: "#b71c1c", marginTop: "0.25rem", lineHeight: 1.6 }}>
                                  {a.id} ({a.navn}) ligger på kritisk sti. Enhver forsinkelse her forsinker hele prosjektet med tilsvarende antall dager. Prioriter ressurser og overvåk nøye.
                                </p>
                              </>
                            ) : (
                              <>
                                <p style={{ fontWeight: 700, color: "#1b5e20" }}>✓ Ikke-kritisk — TF = {a.TF} dager</p>
                                <p style={{ fontSize: "0.8125rem", color: "#1b5e20", marginTop: "0.25rem", lineHeight: 1.6 }}>
                                  {a.id} ({a.navn}) har {a.TF} dagers slakk. Aktiviteten kan utsettes opptil {a.TF} dager uten å påvirke prosjektlengden.
                                </p>
                              </>
                            )}
                          </div>
                        </div>,
                      ]}
                    />
                  </div>
                );
              })()}

              {/* Gantt */}
              <GanttDiagram beregnet={beregnet} />
            </div>
          )}
        </div>

        {/* Teori-kort */}
        <div className="bento-col-12" style={{ backgroundColor: "var(--color-surface-lowest)", borderRadius: "1.5rem", padding: "1.5rem", boxShadow: "var(--shadow-card)" }}>
          <h2 style={{ fontSize: "1rem", fontWeight: 700, color: "var(--color-on-surface)", marginBottom: "1rem", letterSpacing: "-0.01em" }}>Teori: CPM-metoden</h2>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: "1rem" }}>
            {[
              { tittel: "Fremoverpassering", formel: "ES = max(EF_forgjengere)\nEF = ES + Varighet", farge: "var(--color-primary)" },
              { tittel: "Bakoverpassering", formel: "LF = min(LS_etterfølgere)\nLS = LF − Varighet", farge: "var(--color-tertiary)" },
              { tittel: "Total Float (TF)", formel: "TF = LF − EF = LS − ES\nTF = 0 → Kritisk aktivitet", farge: "#b71c1c" },
              { tittel: "Kritisk sti", formel: "Lengste vei gjennom nettet\n= minimum prosjektlengde", farge: "#1b5e20" },
            ].map(({ tittel, formel, farge }) => (
              <div key={tittel} style={{ padding: "1rem", backgroundColor: "var(--color-surface-low)", borderRadius: "0.75rem", borderLeft: `3px solid ${farge}` }}>
                <p style={{ fontSize: "0.75rem", fontWeight: 700, color: farge, marginBottom: "0.375rem", textTransform: "uppercase", letterSpacing: "0.04em" }}>{tittel}</p>
                <pre style={{ fontSize: "0.8125rem", fontFamily: "monospace", color: "var(--color-on-surface)", lineHeight: 1.6, margin: 0, whiteSpace: "pre-wrap" }}>{formel}</pre>
              </div>
            ))}
          </div>
          <p style={{ fontSize: "0.65rem", color: "var(--color-outline)", marginTop: "1rem", borderTop: "1px solid rgba(188,201,198,0.15)", paddingTop: "0.625rem" }}>
            Critical Path Method · NS-EN ISO 21500:2021 · PMI PMBOK Guide 7th ed.
          </p>
        </div>
      </div>

      {/* Ansvarsfraskrivelse */}
      <div style={{ marginTop: "2rem", padding: "1rem 1.25rem", backgroundColor: "var(--color-surface-low)", borderRadius: "0.875rem", borderLeft: "3px solid var(--color-outline-variant)" }}>
        <p style={{ fontSize: "0.7rem", color: "var(--color-outline)", lineHeight: 1.6 }}>
          <strong style={{ color: "var(--color-on-surface-variant)" }}>Merk:</strong>{" "}
          Dette er et pedagogisk verktøy for studenter. Alle kritiske beregninger i reelle prosjekter må kontrolleres mot gjeldende standarder og utføres av ansvarlig prosjekterende.
        </p>
      </div>
    </div>
  );
}
