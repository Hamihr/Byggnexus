"use client";
import { useState, useMemo } from "react";
import { InlineMath, BlockMath } from "react-katex";
import VisBeregning from "../VisBeregning";

// ── Materialbibliotek ─────────────────────────────────────────────────────────
const MATERIALER = [
  { navn: "Betong (tung)",        lambda: 1.70 },
  { navn: "Betong (lett)",        lambda: 0.70 },
  { navn: "Treverk / Bindingsverk", lambda: 0.14 },
  { navn: "Konstruksjonsvirke",   lambda: 0.13 },
  { navn: "Mineralull",           lambda: 0.036 },
  { navn: "EPS-isolasjon",        lambda: 0.038 },
  { navn: "XPS-isolasjon",        lambda: 0.034 },
  { navn: "Gipsplate",            lambda: 0.25 },
  { navn: "Teglstein",            lambda: 0.60 },
  { navn: "Asfalt",               lambda: 0.70 },
];

// TEK17-krav (yttervegg, tak, gulv mot grunn)
const TEK17 = [
  { label: "Yttervegg",       krav: 0.22 },
  { label: "Tak/loft",        krav: 0.18 },
  { label: "Gulv mot grunn",  krav: 0.18 },
  { label: "Vindu/dør",       krav: 0.80 },
];

interface Lag {
  id: number;
  material: string;
  d: string;      // mm
  lambda: string; // W/mK
}

let _id = 1;
function nyId() { return _id++; }

function safeF(s: string): number | null {
  const n = parseFloat(s.replace(",", "."));
  return isFinite(n) && n > 0 ? n : null;
}

function fmt4(n: number) { return n.toFixed(4); }
function fmt2(n: number) { return n.toLocaleString("nb-NO", { maximumFractionDigits: 2 }); }

export default function UverdiKalkulator() {
  const [rsi, setRsi] = useState("0.13");
  const [rse, setRse] = useState("0.04");
  const [lag, setLag] = useState<Lag[]>([
    { id: nyId(), material: "", d: "", lambda: "" },
  ]);
  const [tek17Idx, setTek17Idx] = useState(0);

  function oppdaterLag(id: number, felt: keyof Lag, verdi: string) {
    setLag((prev) =>
      prev.map((l) => {
        if (l.id !== id) return l;
        if (felt === "material") {
          const preset = MATERIALER.find((m) => m.navn === verdi);
          return { ...l, material: verdi, lambda: preset ? String(preset.lambda) : l.lambda };
        }
        return { ...l, [felt]: verdi };
      })
    );
  }

  function leggTilLag() {
    setLag((prev) => [...prev, { id: nyId(), material: "", d: "", lambda: "" }]);
  }

  function fjernLag(id: number) {
    setLag((prev) => prev.filter((l) => l.id !== id));
  }

  const { rTot, U, lagMedR } = useMemo(() => {
    const rsiVal = safeF(rsi) ?? 0.13;
    const rseVal = safeF(rse) ?? 0.04;

    const lagMedR = lag.map((l) => {
      const d = safeF(l.d);
      const lam = safeF(l.lambda);
      const R = d !== null && lam !== null ? (d / 1000) / lam : null;
      return { ...l, R };
    });

    const sumR = lagMedR.reduce((acc, l) => (l.R !== null ? acc + l.R : acc), 0);
    const harUgyldig = lagMedR.some((l) => l.d !== "" && l.lambda !== "" && l.R === null);
    const harNoenLag = lagMedR.some((l) => l.R !== null);

    if (!harNoenLag && harUgyldig) return { rTot: null, U: null, lagMedR };
    const rTot = rsiVal + sumR + rseVal;
    const U = rTot > 0 ? 1 / rTot : null;
    return { rTot, U, lagMedR };
  }, [lag, rsi, rse]);

  const krav = TEK17[tek17Idx].krav;
  const ok = U !== null && U <= krav;

  return (
    <div>
      {/* Formel-header */}
      <div style={{ marginBottom: "1rem", padding: "0.75rem 1rem", backgroundColor: "var(--color-surface-low)", borderRadius: "0.875rem", textAlign: "center" }}>
        <BlockMath math="U = \\frac{1}{R_{si} + \\sum R_{lag} + R_{se}}" />
      </div>

      {/* TEK17 sammenligning */}
      <div style={{ marginBottom: "1rem" }}>
        <label className="section-label" style={{ display: "block", marginBottom: "0.375rem" }}>Sammenlign med TEK17-krav</label>
        <div style={{ display: "flex", gap: "0.375rem", flexWrap: "wrap" }}>
          {TEK17.map((t, i) => (
            <button
              key={t.label}
              onClick={() => setTek17Idx(i)}
              style={{
                padding: "0.375rem 0.75rem",
                borderRadius: "9999px",
                border: "none",
                cursor: "pointer",
                fontSize: "0.75rem",
                fontWeight: 700,
                fontFamily: "Manrope, sans-serif",
                backgroundColor: tek17Idx === i ? "var(--color-primary)" : "var(--color-secondary-container)",
                color: tek17Idx === i ? "white" : "var(--color-on-surface-variant)",
                transition: "all 150ms",
              }}
            >
              {t.label} (≤ {t.krav})
            </button>
          ))}
        </div>
      </div>

      {/* R_si + R_se */}
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "0.75rem", marginBottom: "1rem" }}>
        {[
          { label: "R_{si} — innvendig overgangsm.", val: rsi, set: setRsi },
          { label: "R_{se} — utvendig overgangsm.", val: rse, set: setRse },
        ].map(({ label, val, set }) => (
          <div key={label}>
            <label className="section-label" style={{ display: "block", marginBottom: "0.25rem" }}>
              <InlineMath math={label} /> (m²K/W)
            </label>
            <input type="number" value={val} onChange={(e) => set(e.target.value)}
              className="input-field" step="0.01" min="0" />
          </div>
        ))}
      </div>

      {/* Lag-tabell */}
      <div style={{ marginBottom: "1rem", overflowX: "auto" }}>
        <table style={{ width: "100%", borderCollapse: "separate", borderSpacing: "0 0.375rem" }}>
          <thead>
            <tr>
              {["Materiale", "d (mm)", "λ (W/mK)", "R (m²K/W)", ""].map((h) => (
                <th key={h} style={{ fontSize: "0.65rem", fontWeight: 700, color: "var(--color-outline)", textTransform: "uppercase", letterSpacing: "0.05em", textAlign: "left", padding: "0 0.5rem 0.25rem", whiteSpace: "nowrap" }}>
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {lagMedR.map((l, idx) => (
              <tr key={l.id}>
                {/* Materiale */}
                <td style={{ padding: "0 0.25rem" }}>
                  <select
                    value={l.material}
                    onChange={(e) => oppdaterLag(l.id, "material", e.target.value)}
                    className="input-field"
                    style={{ fontSize: "0.8125rem", minWidth: "11rem" }}
                  >
                    <option value="">— Velg eller skriv —</option>
                    {MATERIALER.map((m) => (
                      <option key={m.navn} value={m.navn}>{m.navn}</option>
                    ))}
                  </select>
                </td>
                {/* d */}
                <td style={{ padding: "0 0.25rem" }}>
                  <input type="number" value={l.d} onChange={(e) => oppdaterLag(l.id, "d", e.target.value)}
                    placeholder="0" min="0" className="input-field" style={{ width: "5rem", fontSize: "0.8125rem" }} />
                </td>
                {/* λ */}
                <td style={{ padding: "0 0.25rem" }}>
                  <input type="number" value={l.lambda} onChange={(e) => oppdaterLag(l.id, "lambda", e.target.value)}
                    placeholder="0.000" min="0" step="0.001" className="input-field" style={{ width: "6rem", fontSize: "0.8125rem" }} />
                </td>
                {/* R */}
                <td style={{ padding: "0 0.5rem", fontSize: "0.875rem", fontWeight: 700, color: "var(--color-primary)", fontVariantNumeric: "tabular-nums", whiteSpace: "nowrap" }}>
                  {l.R !== null ? fmt4(l.R) : "—"}
                </td>
                {/* Fjern */}
                <td style={{ padding: "0 0.25rem" }}>
                  {lagMedR.length > 1 && (
                    <button onClick={() => fjernLag(l.id)} style={{ background: "none", border: "none", cursor: "pointer", padding: "0.25rem", color: "var(--color-outline)", display: "flex", alignItems: "center" }}
                      aria-label={`Fjern lag ${idx + 1}`}>
                      <span className="material-symbols-outlined" style={{ fontSize: "1rem" }}>delete</span>
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>

        <button
          onClick={leggTilLag}
          style={{ marginTop: "0.5rem", display: "flex", alignItems: "center", gap: "0.375rem", padding: "0.375rem 0.875rem", borderRadius: "9999px", border: "1px dashed var(--color-outline-variant)", backgroundColor: "transparent", color: "var(--color-primary)", fontSize: "0.8125rem", fontWeight: 600, cursor: "pointer", fontFamily: "Manrope, sans-serif" }}
        >
          <span className="material-symbols-outlined" style={{ fontSize: "1rem" }}>add</span>
          Legg til lag
        </button>
      </div>

      {/* Resultat */}
      {U !== null && rTot !== null && (
        <div style={{ padding: "1rem", borderRadius: "0.875rem", backgroundColor: ok ? "#c8e6c9" : "var(--color-error-container)", borderLeft: `4px solid ${ok ? "#1b5e20" : "var(--color-error)"}`, marginBottom: "0.75rem" }}>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "0.75rem" }}>
            <div>
              <p className="section-label" style={{ marginBottom: "0.125rem" }}>U-verdi</p>
              <p style={{ fontSize: "1.5rem", fontWeight: 800, color: ok ? "#1b5e20" : "var(--color-error)", fontVariantNumeric: "tabular-nums" }}>
                {fmt2(U)} W/m²K
              </p>
            </div>
            <div>
              <p className="section-label" style={{ marginBottom: "0.125rem" }}>TEK17 krav ({TEK17[tek17Idx].label})</p>
              <p style={{ fontSize: "1.5rem", fontWeight: 800, color: ok ? "#1b5e20" : "var(--color-error)" }}>
                {ok ? "✓ OK" : "✗ For høy"}
              </p>
            </div>
          </div>
          <p style={{ fontSize: "0.75rem", marginTop: "0.5rem", color: ok ? "#2e7d32" : "var(--color-error)", fontWeight: 600 }}>
            U = {fmt2(U)} {ok ? "≤" : ">"} {krav} W/m²K ({TEK17[tek17Idx].label})
          </p>
        </div>
      )}

      {!U && (
        <p style={{ fontSize: "0.8125rem", color: "var(--color-outline)", textAlign: "center", padding: "1rem 0" }}>
          Legg inn minst ett lag med d og <InlineMath math="\lambda" /> for å beregne <InlineMath math="U" />
        </p>
      )}

      <VisBeregning label="Vis trinnvis beregning" steps={[
        <div key="1">
          <p><strong>Formel (NS-EN ISO 6946)</strong></p>
          <div style={{ margin: "0.5rem 0" }}>
            <BlockMath math="U = \\frac{1}{R_{tot}} = \\frac{1}{R_{si} + \\sum_{i} \\frac{d_i}{\\lambda_i} + R_{se}}" />
          </div>
          <p style={{ fontSize: "0.8125rem", color: "var(--color-on-surface-variant)", lineHeight: 1.7 }}>
            Standardverdier: <InlineMath math="R_{si} = 0{,}13" /> m²K/W (innvendig), <InlineMath math="R_{se} = 0{,}04" /> m²K/W (utvendig).
          </p>
        </div>,
        <div key="2">
          <p><strong>Varmemotstand per lag</strong></p>
          <div style={{ margin: "0.5rem 0" }}>
            <BlockMath math="R_i = \\frac{d_i}{\\lambda_i}" />
          </div>
          {lagMedR.filter(l => l.R !== null).map((l, i) => (
            <p key={l.id} style={{ fontSize: "0.8125rem", lineHeight: 1.8 }}>
              Lag {i + 1} ({l.material || "–"}): R = {safeF(l.d)!/1000} / {l.lambda} = <strong>{fmt4(l.R!)}</strong> m²K/W
            </p>
          ))}
        </div>,
        <div key="3">
          {U !== null && rTot !== null && (
            <>
              <p><strong>Total varmemotstand og U-verdi</strong></p>
              <div style={{ margin: "0.5rem 0" }}>
                <BlockMath math={`R_{tot} = ${safeF(rsi) ?? 0.13} + ${lagMedR.filter(l => l.R !== null).map(l => fmt4(l.R!)).join(" + ")} + ${safeF(rse) ?? 0.04} = ${fmt4(rTot)}`} />
                <BlockMath math={`U = \\frac{1}{${fmt4(rTot)}} = ${fmt2(U)}\\ \\text{W/m}^2\\text{K}`} />
              </div>
            </>
          )}
        </div>,
      ]} />

      <p style={{ fontSize: "0.65rem", color: "var(--color-outline)", marginTop: "0.875rem", borderTop: "1px solid rgba(188,201,198,0.15)", paddingTop: "0.5rem" }}>
        NS-EN ISO 6946 · TEK17 § 14-3 · Lag-for-lag varmemotstanadsberegning
      </p>
    </div>
  );
}
