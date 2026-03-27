"use client";
import { useState, useMemo } from "react";
import { InlineMath, BlockMath } from "react-katex";
import VisBeregning from "../VisBeregning";

// ── Typer ─────────────────────────────────────────────────────────────────────

interface Rad {
  id: string;
  tiltak: string;
  L: string;
  T: string;
  H: string;
}

type FormelType = "standard" | "avansert";

// ── Beregning ─────────────────────────────────────────────────────────────────

function parseN(s: string): number | null {
  const n = parseFloat(s.replace(",", "."));
  return isFinite(n) && n >= 0 ? n : null;
}

function beregnTe(L: number, T: number, H: number, formel: FormelType): number {
  if (formel === "standard") return (L + 4 * T + H) / 6;
  return (L + 2.9 * T + H) / 4.9; // P1=L, M=T, P99=H i tabell-kontekst
}

function fmt(n: number | null): string {
  if (n === null) return "—";
  return n.toLocaleString("nb-NO", { maximumFractionDigits: 0 });
}
function fmt2(n: number | null): string {
  if (n === null) return "—";
  return n.toLocaleString("nb-NO", { maximumFractionDigits: 0 });
}

// ── Standard rader ────────────────────────────────────────────────────────────

const STANDARD_RADER: Rad[] = [
  { id: "sja",       tiltak: "SJA / Risikovurdering",  L: "", T: "", H: "" },
  { id: "vern",      tiltak: "Sikring / Verneutstyr",  L: "", T: "", H: "" },
  { id: "inspeksjon",tiltak: "Inspeksjoner",            L: "", T: "", H: "" },
  { id: "forste",    tiltak: "Førstehjelp",             L: "", T: "", H: "" },
  { id: "opplaering",tiltak: "Opplæring",               L: "", T: "", H: "" },
];

let nextId = 100;

// ── Celle-input ───────────────────────────────────────────────────────────────

function CelleInput({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return (
    <input
      type="number"
      value={value}
      onChange={(e) => onChange(e.target.value)}
      min="0"
      placeholder="—"
      style={{
        width: "100%",
        background: "none",
        border: "none",
        borderBottom: "2px solid var(--color-outline-variant)",
        padding: "0.25rem 0",
        fontSize: "0.875rem",
        fontFamily: "Manrope, sans-serif",
        color: "var(--color-on-surface)",
        textAlign: "right",
        outline: "none",
        transition: "border-color 150ms",
        fontVariantNumeric: "tabular-nums",
      }}
      onFocus={(e) => (e.currentTarget.style.borderBottomColor = "var(--color-primary)")}
      onBlur={(e) => (e.currentTarget.style.borderBottomColor = "var(--color-outline-variant)")}
    />
  );
}

// ── Komponent ─────────────────────────────────────────────────────────────────

export default function KostnadstabellHMS() {
  const [rader, setRader] = useState<Rad[]>(STANDARD_RADER);
  const [formel, setFormel] = useState<FormelType>("standard");
  const [visForklaring, setVisForklaring] = useState(false);

  function oppdater(id: string, felt: keyof Rad, val: string) {
    setRader((prev) => prev.map((r) => (r.id === id ? { ...r, [felt]: val } : r)));
  }

  function leggTilRad() {
    setRader((prev) => [...prev, { id: `custom_${nextId++}`, tiltak: "", L: "", T: "", H: "" }]);
  }

  function fjernRad(id: string) {
    setRader((prev) => prev.filter((r) => r.id !== id));
  }

  // ── Beregninger ──────────────────────────────────────────────────────────────

  const beregnet = useMemo(() => {
    return rader.map((r) => {
      const lv = parseN(r.L), tv = parseN(r.T), hv = parseN(r.H);
      const ok = lv !== null && tv !== null && hv !== null && lv <= tv && tv <= hv;
      const Te = ok ? beregnTe(lv!, tv!, hv!, formel) : null;
      const risiko = Te !== null && tv !== null ? Te - tv : null;
      return { ...r, lv, tv, hv, Te, risiko };
    });
  }, [rader, formel]);

  const totaler = useMemo(() => {
    const sumL    = beregnet.reduce((s, r) => s + (r.lv ?? 0), 0);
    const sumT    = beregnet.reduce((s, r) => s + (r.tv ?? 0), 0);
    const sumH    = beregnet.reduce((s, r) => s + (r.hv ?? 0), 0);
    const sumTe   = beregnet.reduce((s, r) => s + (r.Te ?? 0), 0);
    const sumRisk = beregnet.reduce((s, r) => s + (r.risiko ?? 0), 0);
    const harData = beregnet.some((r) => r.lv !== null);
    return { sumL, sumT, sumH, sumTe, sumRisk, harData };
  }, [beregnet]);

  const formelLabel = formel === "standard"
    ? "Standard PERT"
    : "Avansert P₁/P₉₉";

  // ── Kolonneoverskrifter ──────────────────────────────────────────────────────

  const kolonneTitler = formel === "standard"
    ? ["Tiltak / HMS-element", "L (Optimistisk)", "T (Typisk)", "H (Pessimistisk)", "Tₑ (Forventet)", "Risikoavsetning"]
    : ["Tiltak / HMS-element", "P₁ (1-persentil)", "M (Modus)", "P₉₉ (99-persentil)", "Tₑ (Forventet)", "Risikoavsetning"];

  return (
    <div>
      {/* Header + formel-toggle */}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "1.25rem", flexWrap: "wrap", gap: "0.875rem" }}>
        <div>
          <p style={{ fontSize: "0.8125rem", color: "var(--color-on-surface-variant)", lineHeight: 1.6 }}>
            Beregner forventet kostnad og risikoavsetning for hvert HMS-tiltak.{" "}
            Formel: <InlineMath math={formel === "standard" ? "T_e = \\frac{L + 4T + H}{6}" : "T_e = \\frac{P_1 + 2{,}9M + P_{99}}{4{,}9}"} />
          </p>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: "0.5rem", flexShrink: 0 }}>
          <span style={{ fontSize: "0.75rem", fontWeight: 600, color: "var(--color-outline)" }}>Formel:</span>
          <div style={{ display: "flex", borderRadius: "0.625rem", overflow: "hidden", border: "1.5px solid var(--color-outline-variant)" }}>
            {(["standard", "avansert"] as FormelType[]).map((f) => (
              <button
                key={f}
                onClick={() => setFormel(f)}
                style={{
                  padding: "0.375rem 0.75rem",
                  background: formel === f ? "var(--color-primary)" : "transparent",
                  color: formel === f ? "white" : "var(--color-on-surface-variant)",
                  border: "none",
                  cursor: "pointer",
                  fontFamily: "Manrope, sans-serif",
                  fontSize: "0.75rem",
                  fontWeight: formel === f ? 700 : 500,
                  transition: "all 150ms",
                }}
              >
                {f === "standard" ? "Standard" : "P₁/P₉₉"}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Tabell */}
      <div style={{ overflowX: "auto" }}>
        <table style={{ width: "100%", borderCollapse: "separate", borderSpacing: "0", minWidth: "680px" }}>
          <thead>
            <tr style={{ backgroundColor: "var(--color-surface-container)" }}>
              {kolonneTitler.map((t, i) => (
                <th
                  key={t}
                  style={{
                    padding: "0.625rem 0.75rem",
                    textAlign: i === 0 ? "left" : "right",
                    fontSize: "0.7rem",
                    fontWeight: 700,
                    color: "var(--color-outline)",
                    textTransform: "uppercase",
                    letterSpacing: "0.04em",
                    whiteSpace: "nowrap",
                    borderBottom: "2px solid var(--color-outline-variant)",
                    borderRadius: i === 0 ? "0.5rem 0 0 0" : i === kolonneTitler.length - 1 ? "0 0.5rem 0 0" : undefined,
                  }}
                >
                  {i === 4 ? <InlineMath math="T_e" /> :
                   i === 5 ? <InlineMath math="T_e - T" /> : t}
                </th>
              ))}
              <th style={{ width: "2rem", borderBottom: "2px solid var(--color-outline-variant)" }} />
            </tr>
          </thead>
          <tbody>
            {beregnet.map((r, idx) => {
              const erUferdig = (r.L || r.T || r.H) && (r.lv === null || r.tv === null || r.hv === null);
              const erUlogisk = r.lv !== null && r.tv !== null && r.hv !== null &&
                (r.lv > r.tv || r.tv > r.hv);

              return (
                <tr
                  key={r.id}
                  style={{
                    backgroundColor: idx % 2 === 0 ? "var(--color-surface-lowest)" : "var(--color-surface-low)",
                    transition: "background 120ms",
                  }}
                  onMouseEnter={(e) => (e.currentTarget.style.backgroundColor = "var(--color-secondary-container)")}
                  onMouseLeave={(e) => (e.currentTarget.style.backgroundColor = idx % 2 === 0 ? "var(--color-surface-lowest)" : "var(--color-surface-low)")}
                >
                  {/* Tiltaksnavn */}
                  <td style={{ padding: "0.5rem 0.75rem", borderBottom: "1px solid rgba(188,201,198,0.15)" }}>
                    <input
                      type="text"
                      value={r.tiltak}
                      onChange={(e) => oppdater(r.id, "tiltak", e.target.value)}
                      placeholder="Tiltaksnavn…"
                      style={{
                        width: "100%", background: "none", border: "none",
                        fontSize: "0.8125rem", fontFamily: "Manrope, sans-serif",
                        color: "var(--color-on-surface)", fontWeight: 500, outline: "none",
                      }}
                    />
                  </td>
                  {/* L, T, H inputs */}
                  {(["L", "T", "H"] as const).map((felt) => (
                    <td key={felt} style={{ padding: "0.5rem 0.75rem", borderBottom: "1px solid rgba(188,201,198,0.15)" }}>
                      <CelleInput value={r[felt]} onChange={(v) => oppdater(r.id, felt, v)} />
                    </td>
                  ))}
                  {/* Te */}
                  <td style={{ padding: "0.5rem 0.75rem", textAlign: "right", borderBottom: "1px solid rgba(188,201,198,0.15)" }}>
                    {erUlogisk ? (
                      <span style={{ fontSize: "0.7rem", color: "var(--color-error)" }}>⚠ L≤T≤H</span>
                    ) : (
                      <span style={{
                        fontSize: "0.9375rem", fontWeight: 800,
                        color: r.Te !== null ? "var(--color-primary)" : "var(--color-outline)",
                        fontVariantNumeric: "tabular-nums",
                      }}>
                        {fmt(r.Te)}
                      </span>
                    )}
                  </td>
                  {/* Risikoavsetning */}
                  <td style={{ padding: "0.5rem 0.75rem", textAlign: "right", borderBottom: "1px solid rgba(188,201,198,0.15)" }}>
                    <span style={{
                      fontSize: "0.9375rem", fontWeight: 800,
                      color: r.risiko !== null && r.risiko > 0 ? "var(--color-accent)" : "var(--color-outline)",
                      fontVariantNumeric: "tabular-nums",
                    }}>
                      {fmt2(r.risiko)}
                    </span>
                  </td>
                  {/* Fjern-knapp */}
                  <td style={{ padding: "0.5rem 0.375rem", borderBottom: "1px solid rgba(188,201,198,0.15)" }}>
                    {rader.length > 1 && (
                      <button
                        onClick={() => fjernRad(r.id)}
                        title="Fjern rad"
                        style={{
                          background: "none", border: "none", cursor: "pointer",
                          color: "var(--color-outline)", padding: "0.25rem",
                          borderRadius: "0.375rem", display: "flex", alignItems: "center",
                          transition: "all 120ms",
                        }}
                        onMouseEnter={(e) => (e.currentTarget.style.color = "var(--color-error)")}
                        onMouseLeave={(e) => (e.currentTarget.style.color = "var(--color-outline)")}
                      >
                        <span className="material-symbols-outlined" style={{ fontSize: "1rem" }}>remove_circle_outline</span>
                      </button>
                    )}
                  </td>
                </tr>
              );
            })}

            {/* + Legg til rad */}
            <tr>
              <td colSpan={7} style={{ padding: "0.375rem 0.75rem" }}>
                <button
                  onClick={leggTilRad}
                  style={{
                    display: "flex", alignItems: "center", gap: "0.375rem",
                    background: "none", border: "none", cursor: "pointer",
                    color: "var(--color-primary)", fontSize: "0.8125rem", fontWeight: 600,
                    fontFamily: "Manrope, sans-serif", padding: "0.25rem 0",
                    transition: "opacity 150ms",
                  }}
                  onMouseEnter={(e) => (e.currentTarget.style.opacity = "0.7")}
                  onMouseLeave={(e) => (e.currentTarget.style.opacity = "1")}
                >
                  <span className="material-symbols-outlined" style={{ fontSize: "1.125rem" }}>add_circle_outline</span>
                  Legg til tiltak
                </button>
              </td>
            </tr>

            {/* Totalrad */}
            {totaler.harData && (
              <tr style={{ backgroundColor: "var(--color-secondary-container)" }}>
                <td style={{ padding: "0.75rem", fontWeight: 800, fontSize: "0.8125rem", color: "var(--color-primary)", borderTop: "2px solid var(--color-primary)" }}>
                  TOTALT
                </td>
                {[totaler.sumL, totaler.sumT, totaler.sumH].map((s, i) => (
                  <td key={i} style={{ padding: "0.75rem", textAlign: "right", fontWeight: 700, fontSize: "0.875rem", color: "var(--color-on-surface-variant)", borderTop: "2px solid var(--color-primary)", fontVariantNumeric: "tabular-nums" }}>
                    {s > 0 ? s.toLocaleString("nb-NO", { maximumFractionDigits: 0 }) : "—"}
                  </td>
                ))}
                <td style={{ padding: "0.75rem", textAlign: "right", fontWeight: 800, fontSize: "1rem", color: "var(--color-primary)", borderTop: "2px solid var(--color-primary)", fontVariantNumeric: "tabular-nums" }}>
                  {totaler.sumTe > 0 ? totaler.sumTe.toLocaleString("nb-NO", { maximumFractionDigits: 0 }) : "—"}
                </td>
                <td style={{ padding: "0.75rem", textAlign: "right", fontWeight: 800, fontSize: "1rem", color: "var(--color-accent)", borderTop: "2px solid var(--color-primary)", fontVariantNumeric: "tabular-nums" }}>
                  {totaler.sumRisk > 0 ? totaler.sumRisk.toLocaleString("nb-NO", { maximumFractionDigits: 0 }) : "—"}
                </td>
                <td style={{ borderTop: "2px solid var(--color-primary)" }} />
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* Pedagogisk accordion */}
      <VisBeregning label="Vis beregningsforklaring" steps={[
        <div key="1">
          <p><strong>Kolonnene L, T/M og H</strong></p>
          <ul style={{ paddingLeft: "1.25rem", marginTop: "0.5rem", lineHeight: 1.8, fontSize: "0.8125rem" }}>
            <li><strong>L</strong> — Lavt / optimistisk anslag: beste tilfelle (P10 eller P1)</li>
            <li><strong>T / M</strong> — Typisk / modus: mest sannsynlig kostnad</li>
            <li><strong>H</strong> — Høyt / pessimistisk anslag: verste realistiske tilfelle (P90 eller P99)</li>
          </ul>
          <p style={{ fontSize: "0.75rem", color: "var(--color-outline)", marginTop: "0.5rem" }}>
            Valgt formel: <strong>{formelLabel}</strong>
          </p>
        </div>,
        <div key="2">
          <p><strong>Formel for <InlineMath math="T_e" /> ({formelLabel})</strong></p>
          <div style={{ margin: "0.5rem 0" }}>
            {formel === "standard"
              ? <BlockMath math="T_e = \frac{L + 4T + H}{6}" />
              : <BlockMath math="T_e = \frac{P_1 + 2{,}9 \cdot M + P_{99}}{4{,}9}" />
            }
          </div>
          <p style={{ fontSize: "0.8125rem", color: "var(--color-on-surface-variant)", lineHeight: 1.7 }}>
            {formel === "standard"
              ? "Beta-fordeling med L=P10, H=P90. T vektes med faktor 4. Brukes for ordinære prosjektanslag."
              : "P1/P99-persentiler (±3σ) gir bredere distribusjon. Mer konservativt — anbefalt for store HMS-budsjetter."
            }
          </p>
        </div>,
        <div key="3">
          <p><strong>Risikoavsetning per tiltak</strong></p>
          <div style={{ margin: "0.5rem 0" }}>
            <BlockMath math="\text{Risiko} = T_e - T_{/M}" />
          </div>
          <p style={{ fontSize: "0.8125rem", color: "var(--color-on-surface-variant)", lineHeight: 1.7 }}>
            Differansen mellom forventet verdi og modus-anslag er den <strong>statistisk korrekte risikoavsetningen</strong>.
            Positiv verdi betyr at budsjett bør settes høyere enn det mest sannsynlige anslaget.
          </p>
        </div>,
        <div key="4">
          <p><strong>Totalraden — summen av alle tiltak</strong></p>
          {totaler.harData ? (
            <div style={{ marginTop: "0.5rem" }}>
              <div><InlineMath math={`\\Sigma T_e = ${totaler.sumTe.toLocaleString("nb-NO", { maximumFractionDigits: 0 })}`} /></div>
              <div style={{ marginTop: "0.25rem" }}><InlineMath math={`\\Sigma \\text{Risiko} = ${totaler.sumRisk.toLocaleString("nb-NO", { maximumFractionDigits: 0 })}`} /></div>
              <p style={{ fontSize: "0.75rem", color: "var(--color-outline)", marginTop: "0.5rem" }}>
                Det totale HMS-budsjettet bør settes til minst <strong>Σ Tₑ</strong>. Risikoavsetningen på <strong>{totaler.sumRisk.toLocaleString("nb-NO", { maximumFractionDigits: 0 })}</strong> er påslaget over summen av modus-anslag.
              </p>
            </div>
          ) : (
            <p style={{ fontSize: "0.8125rem", color: "var(--color-outline)" }}>Fyll inn verdier i tabellen for å se totalberegning.</p>
          )}
        </div>,
      ]} />

      <p style={{ fontSize: "0.65rem", color: "var(--color-outline)", marginTop: "0.875rem", borderTop: "1px solid rgba(188,201,198,0.15)", paddingTop: "0.5rem" }}>
        NS 5815:2006 · PERT/Beta-metoden · Kilde: NS-EN ISO 21500:2021
      </p>
    </div>
  );
}
