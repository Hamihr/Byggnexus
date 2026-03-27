"use client";
import { useState } from "react";
import { BlockMath } from "react-katex";
import VisBeregning from "../VisBeregning";

function safePositive(s: string): number | null {
  const n = parseFloat(s.replace(",", "."));
  return isFinite(n) && n > 0 ? n : null;
}
function indexFarge(v: number | null): string {
  if (v === null) return "var(--color-outline)";
  if (v >= 1.05) return "#1b5e20";
  if (v >= 0.95) return "#f57f17";
  return "var(--color-error)";
}
function indexBg(v: number | null): string {
  if (v === null) return "var(--color-surface-low)";
  if (v >= 1.05) return "#c8e6c9";
  if (v >= 0.95) return "#fff9c4";
  return "var(--color-error-container)";
}
function indexStatus(v: number | null): string {
  if (v === null) return "Fyll inn verdier";
  if (v >= 1.05) return "Foran plan";
  if (v >= 0.95) return "Innenfor toleranse";
  return "Bak plan – tiltak vurderes";
}
function fmtNO(n: number): string {
  return n.toLocaleString("nb-NO", { maximumFractionDigits: 2 });
}

export default function EVMKalkulator({ kortId }: { kortId: "SPI" | "CPI" }) {
  const [ev, setEv] = useState("");
  const [nevner, setNevner] = useState("");

  const evNum = safePositive(ev);
  const nevnerNum = safePositive(nevner);
  const index = evNum && nevnerNum ? evNum / nevnerNum : null;

  const nevnerKey = kortId === "SPI" ? "PV" : "AC";
  const nevnerLabel = kortId === "SPI" ? "Planlagt verdi" : "Faktiske kostnader";
  const tittel = kortId === "SPI" ? "Fremdriftsindeks" : "Kostnadsindeks";

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "1rem" }}>
      <div style={{ display: "flex", alignItems: "center", gap: "0.75rem" }}>
        <div style={{ width: "2.5rem", height: "2.5rem", borderRadius: "0.75rem", backgroundColor: "var(--color-secondary-container)", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
          <span className="material-symbols-outlined" style={{ color: "var(--color-primary)", fontSize: "1.25rem" }}>
            {kortId === "SPI" ? "schedule" : "savings"}
          </span>
        </div>
        <div>
          <p className="section-label" style={{ marginBottom: 0 }}>{kortId} ({tittel})</p>
        </div>
      </div>

      <div style={{ padding: "1.25rem 1rem", borderRadius: "1rem", backgroundColor: indexBg(index), textAlign: "center" }}>
        <p style={{ fontSize: "2.5rem", fontWeight: 800, color: indexFarge(index), lineHeight: 1, fontVariantNumeric: "tabular-nums" }}>
          {index !== null ? index.toFixed(2) : "—"}
        </p>
        <p style={{ fontSize: "0.75rem", fontWeight: 600, color: indexFarge(index), marginTop: "0.375rem" }}>
          {indexStatus(index)}
        </p>
      </div>

      <div style={{ display: "flex", flexDirection: "column", gap: "0.625rem" }}>
        <div>
          <label className="section-label" style={{ display: "block", marginBottom: "0.25rem" }}>EV – Opptjent verdi (kr)</label>
          <input type="number" value={ev} onChange={(e) => setEv(e.target.value)} placeholder="0" className="input-field" min="0" />
        </div>
        <div>
          <label className="section-label" style={{ display: "block", marginBottom: "0.25rem" }}>{nevnerKey} – {nevnerLabel} (kr)</label>
          <input type="number" value={nevner} onChange={(e) => setNevner(e.target.value)} placeholder="0" className="input-field" min="0" />
        </div>
      </div>

      <VisBeregning label="Vis beregning" steps={[
        <div key="1">
          <p><strong>Formel ({kortId})</strong></p>
          <div style={{ margin: "0.5rem 0" }}>
            <BlockMath math={kortId === "SPI" ? "\\text{SPI} = \\frac{EV}{PV}" : "\\text{CPI} = \\frac{EV}{AC}"} />
          </div>
          <p style={{ fontSize: "0.8125rem", color: "var(--color-on-surface-variant)" }}>
            {kortId === "SPI"
              ? "EV = opptjent verdi, PV = planlagt verdi. SPI ≥ 1 betyr foran plan."
              : "EV = opptjent verdi, AC = faktiske kostnader. CPI ≥ 1 betyr under budsjett."}
          </p>
        </div>,
        <div key="2">
          {index !== null && evNum && nevnerNum ? (
            <>
              <p><strong>Sett inn verdiene</strong></p>
              <div style={{ margin: "0.5rem 0" }}>
                <BlockMath math={`${kortId} = \\frac{${fmtNO(evNum)}}{${fmtNO(nevnerNum)}} = ${index.toFixed(3)}`} />
              </div>
              <p style={{ fontSize: "0.8125rem", color: indexFarge(index) }}>{indexStatus(index)}</p>
            </>
          ) : (
            <p style={{ fontSize: "0.8125rem", color: "var(--color-outline)" }}>Fyll inn EV og {nevnerKey} for å se beregning.</p>
          )}
        </div>,
      ]} />

      <p style={{ fontSize: "0.65rem", color: "var(--color-outline)", borderTop: "1px solid rgba(188,201,198,0.15)", paddingTop: "0.5rem" }}>
        NS-EN ISO 21508:2018 · Earned Value Management
      </p>
    </div>
  );
}
