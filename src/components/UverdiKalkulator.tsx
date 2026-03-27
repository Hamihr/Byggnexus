"use client";
import { useState } from "react";
import VisBeregning from "./VisBeregning";

const MATERIALS: { name: string; lambda: number | null }[] = [
  { name: "Mineralull",        lambda: 0.034 },
  { name: "EPS / Celleplast",  lambda: 0.038 },
  { name: "XPS",               lambda: 0.033 },
  { name: "Betong",            lambda: 1.70  },
  { name: "Mur / teglstein",   lambda: 0.60  },
  { name: "Tre / treverk",     lambda: 0.14  },
  { name: "Gipsplate",         lambda: 0.25  },
  { name: "Stål",              lambda: 50.0  },
  { name: "Glass",             lambda: 1.00  },
  { name: "Luftspalte",        lambda: 0.18  },
  { name: "Annet (manuell)",   lambda: null  },
];

interface Layer {
  id: number;
  material: string;
  lambda: string;
  d: string;
}

let nextId = 1;
function defaultLayer(): Layer {
  return { id: nextId++, material: "Mineralull", lambda: "0.034", d: "0.20" };
}

function uColor(u: number): string {
  if (u <= 0.18) return "#1b5e20";
  if (u <= 0.30) return "#005147";
  if (u <= 0.50) return "#f57f17";
  return "#ba1a1a";
}

function uLabel(u: number): string {
  if (u <= 0.18) return "Passivhus-nivå — svært god isolasjon (U ≤ 0,18 W/m²K)";
  if (u <= 0.22) return "TEK17 krav oppfylt for yttervegg (U ≤ 0,22 W/m²K)";
  if (u <= 0.30) return "Tilfredsstillende — kontrollér mot TEK17 for konstruksjonstype";
  if (u <= 0.50) return "Over TEK17 krav — forbedring anbefales";
  return "Utilstrekkelig isolasjon — tiltak nødvendig";
}

function uBgColor(u: number): string {
  if (u <= 0.18) return "#c8e6c9";
  if (u <= 0.30) return "#e6f2f1";
  if (u <= 0.50) return "#fff9c4";
  return "#ffcdd2";
}

export default function UverdiKalkulator() {
  const [layers, setLayers] = useState<Layer[]>([defaultLayer()]);
  const [rsi, setRsi] = useState("0.13");
  const [rse, setRse] = useState("0.04");

  function updateLayer(id: number, field: "lambda" | "d", value: string) {
    setLayers((prev) => prev.map((l) => (l.id === id ? { ...l, [field]: value } : l)));
  }

  function selectMaterial(id: number, name: string) {
    const mat = MATERIALS.find((m) => m.name === name);
    setLayers((prev) =>
      prev.map((l) =>
        l.id === id
          ? { ...l, material: name, lambda: mat?.lambda != null ? String(mat.lambda) : l.lambda }
          : l
      )
    );
  }

  function addLayer() {
    setLayers((prev) => [...prev, defaultLayer()]);
  }

  function removeLayer(id: number) {
    setLayers((prev) => prev.filter((l) => l.id !== id));
  }

  const rsiNum = parseFloat(rsi) || 0.13;
  const rseNum = parseFloat(rse) || 0.04;

  const layerData = layers.map((l) => {
    const lam = parseFloat(l.lambda);
    const d = parseFloat(l.d);
    const R = isFinite(lam) && lam > 0 && isFinite(d) && d >= 0 ? d / lam : null;
    return { ...l, lamNum: lam, dNum: d, R };
  });

  const allValid = layerData.every((l) => l.R !== null);
  const sumR = allValid ? layerData.reduce((s, l) => s + (l.R ?? 0), 0) : null;
  const Rtotal = sumR !== null ? rsiNum + sumR + rseNum : null;
  const U = Rtotal !== null && Rtotal > 0 ? 1 / Rtotal : null;

  const fmt4 = (n: number) => n.toLocaleString("nb-NO", { minimumFractionDigits: 4, maximumFractionDigits: 4 });
  const fmt3 = (n: number) => n.toLocaleString("nb-NO", { minimumFractionDigits: 3, maximumFractionDigits: 3 });
  const fmt2 = (n: number) => n.toLocaleString("nb-NO", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

  return (
    <div className="card">
      <p style={{ fontSize: "0.875rem", color: "var(--color-on-surface-variant)", marginBottom: "1.25rem" }}>
        Legg til materiallag og beregn <strong>U = 1 / (R_si + Σ(d/λ) + R_se)</strong> i sanntid.
      </p>

      {/* Surface resistances */}
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "0.75rem", marginBottom: "1.25rem" }}>
        <div>
          <label className="section-label" style={{ display: "block", marginBottom: "0.25rem" }}>R_si [m²K/W]</label>
          <input
            type="number"
            value={rsi}
            onChange={(e) => setRsi(e.target.value)}
            className="input-field"
            step="0.01"
            min="0"
            max="1"
          />
          <p style={{ fontSize: "0.7rem", color: "var(--color-outline)", marginTop: "0.2rem" }}>
            Innvendig overflatemotstand (standard = 0,13)
          </p>
        </div>
        <div>
          <label className="section-label" style={{ display: "block", marginBottom: "0.25rem" }}>R_se [m²K/W]</label>
          <input
            type="number"
            value={rse}
            onChange={(e) => setRse(e.target.value)}
            className="input-field"
            step="0.01"
            min="0"
            max="1"
          />
          <p style={{ fontSize: "0.7rem", color: "var(--color-outline)", marginTop: "0.2rem" }}>
            Utvendig overflatemotstand (standard = 0,04)
          </p>
        </div>
      </div>

      {/* Column headers */}
      <div style={{ display: "grid", gridTemplateColumns: "2fr 1fr 1fr auto", gap: "0.5rem", marginBottom: "0.25rem" }}>
        <span className="section-label">Materiale</span>
        <span className="section-label">λ [W/m·K]</span>
        <span className="section-label">d [m]</span>
        <span />
      </div>

      {/* Layer rows */}
      {layerData.map((l) => (
        <div key={l.id} style={{ display: "grid", gridTemplateColumns: "2fr 1fr 1fr auto", gap: "0.5rem", marginBottom: "0.5rem", alignItems: "center" }}>
          <select
            value={l.material}
            onChange={(e) => selectMaterial(l.id, e.target.value)}
            className="input-field"
            style={{ fontSize: "0.8125rem" }}
          >
            {MATERIALS.map((m) => (
              <option key={m.name}>{m.name}</option>
            ))}
          </select>
          <input
            type="number"
            value={l.lambda}
            onChange={(e) => updateLayer(l.id, "lambda", e.target.value)}
            className="input-field"
            step="0.001"
            min="0.001"
            style={{ fontSize: "0.8125rem" }}
          />
          <input
            type="number"
            value={l.d}
            onChange={(e) => updateLayer(l.id, "d", e.target.value)}
            className="input-field"
            step="0.01"
            min="0"
            style={{ fontSize: "0.8125rem" }}
          />
          <button
            onClick={() => removeLayer(l.id)}
            disabled={layers.length === 1}
            style={{
              background: "none",
              border: "none",
              cursor: layers.length === 1 ? "not-allowed" : "pointer",
              color: layers.length === 1 ? "var(--color-outline-variant)" : "var(--color-error)",
              fontSize: "1.25rem",
              lineHeight: 1,
              padding: "0.25rem 0.5rem",
              fontFamily: "Manrope, sans-serif",
            }}
          >
            ×
          </button>
        </div>
      ))}

      {/* R per layer (shown inline) */}
      {allValid && layerData.length > 0 && (
        <div style={{ marginBottom: "0.75rem" }}>
          {layerData.map((l, i) => (
            <p key={l.id} style={{ fontSize: "0.7rem", color: "var(--color-outline)", margin: "0.1rem 0" }}>
              Lag {i + 1} ({l.material}): R = {l.dNum} / {l.lamNum} = {fmt4(l.R!)} m²K/W
            </p>
          ))}
        </div>
      )}

      <button
        onClick={addLayer}
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          gap: "0.5rem",
          background: "none",
          border: "1.5px dashed var(--color-outline-variant)",
          borderRadius: "0.5rem",
          padding: "0.5rem 1rem",
          cursor: "pointer",
          color: "var(--color-outline)",
          fontSize: "0.8125rem",
          fontWeight: 600,
          fontFamily: "Manrope, sans-serif",
          width: "100%",
          marginBottom: "1.25rem",
          marginTop: "0.25rem",
        }}
      >
        + Legg til lag
      </button>

      {/* Result */}
      <div style={{ backgroundColor: "var(--color-surface-low)", borderRadius: "0.75rem", padding: "1rem" }}>
        <p className="section-label" style={{ marginBottom: "0.25rem" }}>U-verdi</p>
        <p style={{ fontSize: "1.875rem", fontWeight: 800, color: U !== null ? uColor(U) : "var(--color-outline)" }}>
          {U !== null ? `${fmt2(U)} W/(m²·K)` : "—"}
        </p>
        {Rtotal !== null && (
          <p style={{ fontSize: "0.75rem", color: "var(--color-outline)", marginTop: "0.25rem" }}>
            R_total = {fmt3(Rtotal)} m²K/W
          </p>
        )}
      </div>

      {/* TEK17 guidance */}
      {U !== null && (
        <div
          style={{
            marginTop: "0.75rem",
            padding: "0.75rem 1rem",
            backgroundColor: uBgColor(U),
            borderRadius: "0.75rem",
          }}
        >
          <p style={{ fontSize: "0.8125rem", fontWeight: 600, color: uColor(U) }}>{uLabel(U)}</p>
        </div>
      )}

      {/* Vis beregning */}
      {allValid && U !== null && Rtotal !== null && sumR !== null && (
        <VisBeregning>
          <p style={{ marginBottom: "0.375rem" }}><strong>Formel:</strong> U = 1 / (R_si + Σ(d/λ) + R_se)</p>
          <p>R_si = {rsiNum} m²K/W</p>
          {layerData.map((l, i) => (
            <p key={l.id}>
              Lag {i + 1} ({l.material}): d/λ = {l.dNum} / {l.lamNum} = {fmt4(l.R!)} m²K/W
            </p>
          ))}
          <p>R_se = {rseNum} m²K/W</p>
          <p style={{ marginTop: "0.5rem" }}>
            Σ(d/λ) = {fmt4(sumR)} m²K/W
          </p>
          <p>
            R_total = {rsiNum} + {fmt4(sumR)} + {rseNum} = {fmt4(Rtotal)} m²K/W
          </p>
          <p style={{ marginTop: "0.5rem", fontWeight: 700, color: uColor(U) }}>
            U = 1 / {fmt4(Rtotal)} = {fmt2(U)} W/(m²·K)
          </p>
        </VisBeregning>
      )}
    </div>
  );
}
