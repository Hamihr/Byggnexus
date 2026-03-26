"use client";
import { useState } from "react";

const MAX_VAL = 1_000_000_000;

function safeFloat(s: string): number | null {
  if (s.trim() === "") return null;
  const n = parseFloat(s);
  if (!isFinite(n) || isNaN(n) || n < 0 || n > MAX_VAL) return null;
  return n;
}

function fmt(n: number) {
  return n.toLocaleString("nb-NO", { maximumFractionDigits: 0 });
}

export default function PERTCalculator() {
  const [L, setL] = useState("");
  const [T, setT] = useState("");
  const [H, setH] = useState("");

  const lv = safeFloat(L);
  const tv = safeFloat(T);
  const hv = safeFloat(H);

  const errors: string[] = [];
  if (L && lv === null) errors.push("L: ugyldig verdi (må være 0 – 1 000 000 000)");
  if (T && tv === null) errors.push("T: ugyldig verdi (må være 0 – 1 000 000 000)");
  if (H && hv === null) errors.push("H: ugyldig verdi (må være 0 – 1 000 000 000)");
  if (lv !== null && tv !== null && lv > tv) errors.push("L må være ≤ T (lavt anslag kan ikke overstige typisk)");
  if (tv !== null && hv !== null && tv > hv) errors.push("T må være ≤ H (typisk anslag kan ikke overstige høyt)");

  const hasValues = lv !== null && tv !== null && hv !== null && errors.length === 0;
  const E = hasValues ? (lv! + 4 * tv! + hv!) / 6 : null;
  const risk = E !== null && tv !== null ? E - tv : null;

  return (
    <div className="card">
      <p style={{ fontSize: "0.875rem", color: "var(--color-on-surface-variant)", marginBottom: "1.25rem" }}>
        Beregner forventningsverdi <strong>E = (L + 4T + H) / 6</strong> i sanntid.
      </p>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: "1rem", marginBottom: "1rem" }}>
        {[
          { label: "Lavt (L) — P10", value: L, set: setL, hint: "Best case" },
          { label: "Typisk (T)", value: T, set: setT, hint: "Mest sannsynlig" },
          { label: "Høyt (H) — P90", value: H, set: setH, hint: "Worst case" },
        ].map(({ label, value, set, hint }) => (
          <div key={label}>
            <label className="section-label" style={{ display: "block", marginBottom: "0.25rem" }}>{label}</label>
            <div style={{ position: "relative" }}>
              <input
                type="number"
                value={value}
                onChange={(e) => set(e.target.value)}
                placeholder="0"
                min="0"
                max={MAX_VAL}
                className="input-field"
                style={{ paddingRight: "2.5rem" }}
              />
              <span style={{ position: "absolute", right: "0.75rem", top: "50%", transform: "translateY(-50%)", color: "var(--color-outline)", fontSize: "0.875rem" }}>kr</span>
            </div>
            <p style={{ fontSize: "0.7rem", color: "var(--color-outline)", marginTop: "0.2rem" }}>{hint}</p>
          </div>
        ))}
      </div>

      {/* Validation errors */}
      {errors.length > 0 && (
        <div style={{ marginBottom: "1rem", padding: "0.75rem", backgroundColor: "var(--color-error-container)", borderRadius: "0.75rem" }}>
          {errors.map((e) => (
            <p key={e} style={{ fontSize: "0.75rem", color: "var(--color-error)", margin: 0 }}>⚠ {e}</p>
          ))}
        </div>
      )}

      {/* Results */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(2, 1fr)", gap: "1rem" }}>
        <div style={{ backgroundColor: "var(--color-surface-low)", borderRadius: "0.75rem", padding: "1rem" }}>
          <p className="section-label" style={{ marginBottom: "0.25rem" }}>Forventningsverdi (E)</p>
          <p style={{ fontSize: "1.5rem", fontWeight: 800, color: "var(--color-primary)" }}>
            {E !== null ? `${fmt(E)} kr` : "—"}
          </p>
          <p style={{ fontSize: "0.75rem", color: "var(--color-outline)", marginTop: "0.25rem" }}>Statistisk korrekt budsjett</p>
        </div>
        <div style={{ backgroundColor: "var(--color-surface-low)", borderRadius: "0.75rem", padding: "1rem" }}>
          <p className="section-label" style={{ marginBottom: "0.25rem" }}>Risikoavsetning (E − T)</p>
          <p style={{ fontSize: "1.5rem", fontWeight: 800, color: risk && risk > 0 ? "var(--color-tertiary)" : "var(--color-outline)" }}>
            {risk !== null ? `${fmt(risk)} kr` : "—"}
          </p>
          <p style={{ fontSize: "0.75rem", color: "var(--color-outline)", marginTop: "0.25rem" }}>Buffer over typisk anslag</p>
        </div>
      </div>

      {hasValues && E !== null && tv !== null && (
        <div style={{ marginTop: "1rem", padding: "0.75rem", backgroundColor: "var(--color-secondary-container)", borderRadius: "0.75rem" }}>
          <p style={{ fontSize: "0.75rem", color: "var(--color-on-secondary-container)" }}>
            <strong>Høyreskjev fordeling:</strong> E ({fmt(E)} kr) ligger{" "}
            <strong>{fmt(E - tv)} kr over</strong> typisk anslag ({fmt(tv)} kr) — kostnader løper lettere oppover enn nedover.
          </p>
        </div>
      )}
    </div>
  );
}
