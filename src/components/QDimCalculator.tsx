"use client";
import { useState } from "react";
import VisBeregning from "./VisBeregning";

export default function QDimCalculator() {
  const [areal, setAreal] = useState("");
  const [unit, setUnit] = useState<"ha" | "m2">("m2");
  const [ci, setCi] = useState("0.90");
  const [I, setI] = useState("130");
  const [kf, setKf] = useState("1.25");

  function safeFloat(s: string, min: number, max: number): number | null {
    if (s.trim() === "") return null;
    const n = parseFloat(s);
    if (!isFinite(n) || isNaN(n) || n < min || n > max) return null;
    return n;
  }

  const arealVal = safeFloat(areal, 0.0001, 10_000_000);
  const ciVal = safeFloat(ci, 0, 1);
  const IVal = safeFloat(I, 0, 5000);
  const kfVal = safeFloat(kf, 1, 3);

  const errors: string[] = [];
  if (areal && arealVal === null) errors.push("Areal: ugyldig (0,0001 – 10 000 000)");
  if (ciVal === null) errors.push("C_i: må være mellom 0 og 1");
  if (IVal === null) errors.push("I: nedbørsintensitet må være mellom 0 og 5000");
  if (kfVal === null) errors.push("K_f: klimafaktor må være mellom 1 og 3");

  const arealNum = arealVal ?? 0;
  const ciNum = ciVal ?? 0;
  const INum = IVal ?? 0;
  const kfNum = kfVal ?? 1;
  const arealHa = unit === "m2" ? arealNum / 10000 : arealNum;
  const hasValues = arealVal !== null && ciVal !== null && IVal !== null && kfVal !== null && errors.length === 0;
  const Qdim = hasValues ? ciNum * arealHa * INum * kfNum : null;

  const fmt = (n: number) => n.toLocaleString("nb-NO", { maximumFractionDigits: 2 });

  return (
    <div className="card">
      <p style={{ fontSize: "0.875rem", color: "var(--color-on-surface-variant)", marginBottom: "1.25rem" }}>
        Beregner <strong>Q_dim = C_i · A_i · I · K_f</strong> (dimensjonerende avrenning).
      </p>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(2, 1fr)", gap: "1rem", marginBottom: "1rem" }}>
        <div>
          <label className="section-label" style={{ display: "block", marginBottom: "0.25rem" }}>Areal</label>
          <div style={{ display: "flex", gap: "0.5rem" }}>
            <input type="number" value={areal} onChange={(e) => setAreal(e.target.value)} placeholder="0" className="input-field" style={{ flex: 1 }} />
            <select value={unit} onChange={(e) => setUnit(e.target.value as "ha" | "m2")} className="input-field" style={{ width: "5rem", textAlign: "center" }}>
              <option value="m2">m²</option>
              <option value="ha">ha</option>
            </select>
          </div>
          {unit === "m2" && arealVal !== null && (
            <p style={{ fontSize: "0.75rem", color: "var(--color-outline)", marginTop: "0.25rem" }}>= {fmt(arealVal / 10000)} ha</p>
          )}
        </div>
        <div>
          <label className="section-label" style={{ display: "block", marginBottom: "0.25rem" }}>Avrenningskoeffisient (C_i)</label>
          <input type="number" value={ci} onChange={(e) => setCi(e.target.value)} step="0.05" min="0" max="1" className="input-field" />
          <p style={{ fontSize: "0.75rem", color: "var(--color-outline)", marginTop: "0.25rem" }}>0 = grønt · 1 = asfalt/tak</p>
        </div>
        <div>
          <label className="section-label" style={{ display: "block", marginBottom: "0.25rem" }}>Nedbørsintensitet (I) [l/s·ha]</label>
          <input type="number" value={I} onChange={(e) => setI(e.target.value)} className="input-field" />
          <p style={{ fontSize: "0.75rem", color: "var(--color-outline)", marginTop: "0.25rem" }}>Oslo 5-årsregn 15 min = 130</p>
        </div>
        <div>
          <label className="section-label" style={{ display: "block", marginBottom: "0.25rem" }}>Klimafaktor (K_f)</label>
          <input type="number" value={kf} onChange={(e) => setKf(e.target.value)} step="0.05" className="input-field" />
          <p style={{ fontSize: "0.75rem", color: "var(--color-outline)", marginTop: "0.25rem" }}>Standard = 1,25</p>
        </div>
      </div>

      {/* Validation errors */}
      {errors.length > 0 && (
        <div style={{ marginBottom: "1rem", padding: "0.75rem", backgroundColor: "var(--color-error-container)", borderRadius: "0.75rem" }}>
          {errors.map((e) => (
            <p key={e} style={{ fontSize: "0.75rem", color: "var(--color-error)", margin: 0 }}>⚠ {e}</p>
          ))}
        </div>
      )}

      {/* Result */}
      <div style={{ backgroundColor: "var(--color-surface-low)", borderRadius: "0.75rem", padding: "1rem", display: "flex", alignItems: "center", justifyContent: "space-between" }}>
        <div>
          <p className="section-label" style={{ marginBottom: "0.25rem" }}>Q_dim</p>
          <p style={{ fontSize: "1.875rem", fontWeight: 800, color: "var(--color-primary)" }}>
            {Qdim !== null ? `${fmt(Qdim)} l/s` : "—"}
          </p>
          <p style={{ fontSize: "0.75rem", color: "var(--color-outline)", marginTop: "0.25rem" }}>Dimensjonerende vannføring</p>
        </div>
        {Qdim !== null && (
          <div style={{ textAlign: "right" }}>
            <p style={{ fontSize: "0.75rem", color: "var(--color-on-surface-variant)" }}>
              {fmt(ciNum)} × {fmt(arealHa)} ha × {fmt(INum)} × {fmt(kfNum)}
            </p>
          </div>
        )}
      </div>

      {hasValues && Qdim !== null && (
        <VisBeregning>
          <p style={{ marginBottom: "0.375rem" }}><strong>Formel:</strong> Q_dim = C_i · A_i · I · K_f</p>
          {unit === "m2" && arealVal !== null && (
            <p style={{ fontSize: "0.75rem", color: "var(--color-outline)", marginBottom: "0.25rem" }}>
              Areal konvertert: {fmt(arealNum)} m² ÷ 10 000 = {fmt(arealHa)} ha
            </p>
          )}
          <p>Q_dim = {fmt(ciNum)} × {fmt(arealHa)} ha × {fmt(INum)} l/s·ha × {fmt(kfNum)}</p>
          <p style={{ marginTop: "0.5rem", fontWeight: 700, color: "var(--color-primary)" }}>
            Q_dim = {fmt(Qdim)} l/s
          </p>
        </VisBeregning>
      )}
    </div>
  );
}
