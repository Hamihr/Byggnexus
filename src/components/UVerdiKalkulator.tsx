"use client";
import { useState, useEffect, useMemo, useCallback } from "react";
import { BlockMath } from "react-katex";
import EngineeringLayout, {
  GuideSection,
  GuideFormula,
  GuideExampleButton,
} from "@/components/layout/EngineeringLayout";

/* ── Types ── */
interface Layer {
  id: number;
  material: string;
  lambda: number;
  lambdaOverride: boolean;
  thickness: number; // mm
}

/* ── Material presets ── */
const MATERIALS: { label: string; lambda: number }[] = [
  { label: "Mineralull", lambda: 0.035 },
  { label: "Steinull", lambda: 0.036 },
  { label: "EPS", lambda: 0.038 },
  { label: "XPS", lambda: 0.034 },
  { label: "Betong", lambda: 1.70 },
  { label: "Lettbetong", lambda: 0.30 },
  { label: "Murverk", lambda: 0.79 },
  { label: "Gipsplate", lambda: 0.25 },
  { label: "Trefiberpanel", lambda: 0.13 },
  { label: "Kryssfinér", lambda: 0.14 },
  { label: "OSB-plate", lambda: 0.13 },
  { label: "Treverk", lambda: 0.13 },
  { label: "Luft", lambda: 0.025 },
  { label: "Annet", lambda: 0 },
];

function lambdaForMaterial(name: string): number {
  const found = MATERIALS.find((m) => m.label === name);
  return found ? found.lambda : 0;
}

/* ── Layer colours for SVG ── */
const LAYER_COLORS = [
  "#c8e6c9", "#ffe082", "#b3e5fc", "#f8bbd0",
  "#d1c4e9", "#ffccbc", "#b2dfdb", "#fce4ec",
  "#e8f5e9", "#fff9c4",
];

/* ── Default TEK17-compliant wall ── */
const DEFAULT_LAYERS: Omit<Layer, "id">[] = [
  { material: "Gipsplate",  lambda: 0.25,  lambdaOverride: false, thickness: 13  },
  { material: "Mineralull", lambda: 0.035, lambdaOverride: false, thickness: 198 },
  { material: "OSB-plate",  lambda: 0.13,  lambdaOverride: false, thickness: 12  },
  { material: "Annet",      lambda: 0.35,  lambdaOverride: true,  thickness: 3   },
  { material: "Treverk",    lambda: 0.13,  lambdaOverride: false, thickness: 23  },
];

const TEK17_WALL_EXAMPLE: Omit<Layer, "id">[] = [
  { material: "Gipsplate",  lambda: 0.25,  lambdaOverride: false, thickness: 13  },
  { material: "Mineralull", lambda: 0.035, lambdaOverride: false, thickness: 198 },
  { material: "OSB-plate",  lambda: 0.13,  lambdaOverride: false, thickness: 12  },
  { material: "Annet",      lambda: 0.35,  lambdaOverride: true,  thickness: 3   },
  { material: "Treverk",    lambda: 0.13,  lambdaOverride: false, thickness: 23  },
];

let idCounter = 100;
function makeLayer(base: Omit<Layer, "id">): Layer {
  return { ...base, id: ++idCounter };
}

/* ── Shared styles ── */
const S = {
  card: {
    backgroundColor: "#fff",
    borderRadius: "0.875rem",
    boxShadow: "0 1px 6px rgba(0,81,71,0.07)",
    padding: "1.25rem 1.375rem",
    marginBottom: "1.25rem",
  } as React.CSSProperties,
  label: {
    fontSize: "0.6875rem",
    fontWeight: 700,
    letterSpacing: "0.07em",
    textTransform: "uppercase" as const,
    color: "#64748b",
    marginBottom: "0.25rem",
    display: "block",
  },
  input: {
    width: "100%",
    padding: "0.4375rem 0.625rem",
    border: "1.5px solid #e2e8f0",
    borderRadius: "0.5rem",
    fontSize: "0.875rem",
    fontFamily: "Manrope, sans-serif",
    color: "#1e293b",
    backgroundColor: "#fff",
    outline: "none",
    boxSizing: "border-box" as const,
  } as React.CSSProperties,
  inputReadonly: {
    width: "100%",
    padding: "0.4375rem 0.625rem",
    border: "1.5px solid #e2e8f0",
    borderRadius: "0.5rem",
    fontSize: "0.875rem",
    fontFamily: "Manrope, sans-serif",
    color: "#64748b",
    backgroundColor: "#f8fafc",
    outline: "none",
    boxSizing: "border-box" as const,
  } as React.CSSProperties,
  btn: {
    padding: "0.4375rem 0.875rem",
    borderRadius: "0.5rem",
    border: "none",
    cursor: "pointer",
    fontFamily: "Manrope, sans-serif",
    fontWeight: 600,
    fontSize: "0.8125rem",
  } as React.CSSProperties,
  thCell: {
    fontSize: "0.6875rem",
    fontWeight: 700,
    letterSpacing: "0.06em",
    textTransform: "uppercase" as const,
    color: "#64748b",
    padding: "0.375rem 0.5rem",
    textAlign: "left" as const,
    borderBottom: "1.5px solid #e2e8f0",
  } as React.CSSProperties,
  tdCell: {
    padding: "0.375rem 0.4rem",
    verticalAlign: "middle" as const,
  } as React.CSSProperties,
};

/* ── Main Component ── */
export default function UVerdiKalkulator() {
  const [rsi, setRsi] = useState(0.13);
  const [rse, setRse] = useState(0.04);
  const [layers, setLayers] = useState<Layer[]>(() => DEFAULT_LAYERS.map(makeLayer));
  const [tek17Type, setTek17Type] = useState<"yttervegg" | "tak" | "gulv">("yttervegg");
  const [showCalc, setShowCalc] = useState(false);
  const [hydrated, setHydrated] = useState(false);

  /* localStorage hydration */
  useEffect(() => {
    try {
      const raw = localStorage.getItem("u-verdi-data");
      if (raw) {
        const saved = JSON.parse(raw);
        if (saved.rsi !== undefined) setRsi(saved.rsi);
        if (saved.rse !== undefined) setRse(saved.rse);
        if (Array.isArray(saved.layers)) setLayers(saved.layers);
      }
    } catch {}
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try {
      localStorage.setItem("u-verdi-data", JSON.stringify({ rsi, rse, layers }));
    } catch {}
  }, [rsi, rse, layers, hydrated]);

  /* Calculations */
  const layerR = useMemo(
    () => layers.map((l) => (l.lambda > 0 ? (l.thickness / 1000) / l.lambda : 0)),
    [layers]
  );
  const rTot = useMemo(
    () => rsi + layerR.reduce((a, b) => a + b, 0) + rse,
    [rsi, rse, layerR]
  );
  const uValue = useMemo(() => (rTot > 0 ? 1 / rTot : 0), [rTot]);

  const tek17Limits: Record<string, number> = { yttervegg: 0.18, tak: 0.13, gulv: 0.10 };
  const tek17Limit = tek17Limits[tek17Type];
  const meetsTek17 = uValue <= tek17Limit;

  /* Layer mutations */
  const updateLayer = useCallback(
    (id: number, field: keyof Layer, value: string | number | boolean) => {
      setLayers((prev) =>
        prev.map((l) => {
          if (l.id !== id) return l;
          if (field === "material" && typeof value === "string") {
            const preset = lambdaForMaterial(value);
            return {
              ...l,
              material: value,
              lambda: preset > 0 ? preset : l.lambda,
              lambdaOverride: preset === 0,
            };
          }
          return { ...l, [field]: value };
        })
      );
    },
    []
  );

  const addLayer = useCallback(() => {
    setLayers((prev) => [
      ...prev,
      makeLayer({ material: "Mineralull", lambda: 0.035, lambdaOverride: false, thickness: 100 }),
    ]);
  }, []);

  const removeLayer = useCallback((id: number) => {
    setLayers((prev) => prev.filter((l) => l.id !== id));
  }, []);

  const loadExample = useCallback(() => {
    setRsi(0.13);
    setRse(0.04);
    setLayers(TEK17_WALL_EXAMPLE.map(makeLayer));
    setTek17Type("yttervegg");
  }, []);

  /* SVG cross-section */
  const totalThickness = layers.reduce((s, l) => s + l.thickness, 0);
  const svgHeight = 200;
  const svgWidth = 280;
  const barWidth = 100;
  const barX = 20;

  const svgLayers = useMemo(() => {
    let y = 0;
    return layers.map((l, i) => {
      const h = totalThickness > 0 ? (l.thickness / totalThickness) * svgHeight : 0;
      const rect = { y, h, color: LAYER_COLORS[i % LAYER_COLORS.length] };
      y += h;
      return { ...l, ...rect };
    });
  }, [layers, totalThickness]);

  /* Guide panel */
  const guide = (
    <>
      <GuideSection title="Varmegjennomgang">
        <p style={{ marginBottom: "0.5rem" }}>
          U-verdien beskriver hvor mye varme som strømmer gjennom 1 m² av en konstruksjon per grad
          temperaturforskjell. Lavere U-verdi betyr bedre isolasjonsevne.
        </p>
        <p style={{ marginBottom: "0.5rem" }}>
          Beregningen følger NS-EN ISO 6946, der total termisk motstand R_tot er summen av
          overflatemotstandene og hvert lags motstand d/λ.
        </p>
        <p>Standard: <strong>NS-EN ISO 6946</strong></p>
      </GuideSection>

      <GuideSection title="Formel">
        <GuideFormula>
          <div style={{ fontSize: "0.8125rem", color: "#005147", fontFamily: "monospace" }}>
            U = 1 / (Rsi + ΣRn + Rse)
          </div>
          <div style={{ fontSize: "0.75rem", color: "#64748b", marginTop: "0.25rem" }}>
            Rn = dn / λn
          </div>
        </GuideFormula>
        <div style={{ fontSize: "0.75rem", color: "#64748b" }}>
          <div>dn = tykkelse [m], λn = ledningsevne [W/mK]</div>
          <div>Rsi = 0.13, Rse = 0.04 m²K/W (standard)</div>
        </div>
      </GuideSection>

      <GuideSection title="TEK17-krav (maks U)">
        <table style={{ width: "100%", fontSize: "0.8125rem", borderCollapse: "collapse" }}>
          <tbody>
            {(
              [
                ["Yttervegg", "0.18 W/m²K"],
                ["Tak", "0.13 W/m²K"],
                ["Gulv", "0.10 W/m²K"],
              ] as [string, string][]
            ).map(([label, val]) => (
              <tr key={label}>
                <td style={{ padding: "0.2rem 0", color: "#334155" }}>{label}</td>
                <td style={{ padding: "0.2rem 0", color: "#005147", fontWeight: 700, textAlign: "right" }}>{val}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </GuideSection>

      <GuideExampleButton onClick={loadExample} label="Last inn TEK17 Yttervegg (0.18)" />
    </>
  );

  return (
    <EngineeringLayout
      title="U-verdi Kalkulator"
      standard="NS-EN ISO 6946"
      category="Tekniske Beregninger"
      categoryHref="/kalkulatorer"
      guide={guide}
    >
      {/* ── Surface resistances ── */}
      <div style={S.card}>
        <p style={{ ...S.label, marginBottom: "0.75rem" }}>Overflatemotstand</p>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "1rem" }}>
          <div>
            <label style={S.label}>Rsi (m²K/W) — Innvendig</label>
            <input
              type="number"
              step="0.01"
              value={rsi}
              onChange={(e) => setRsi(parseFloat(e.target.value) || 0)}
              style={S.input}
            />
          </div>
          <div>
            <label style={S.label}>Rse (m²K/W) — Utvendig</label>
            <input
              type="number"
              step="0.01"
              value={rse}
              onChange={(e) => setRse(parseFloat(e.target.value) || 0)}
              style={S.input}
            />
          </div>
        </div>
      </div>

      {/* ── Layers table ── */}
      <div style={S.card}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "0.875rem" }}>
          <p style={{ ...S.label, margin: 0 }}>Konstruksjonslag</p>
          <button
            onClick={addLayer}
            style={{
              ...S.btn,
              backgroundColor: "#005147",
              color: "#fff",
              display: "flex",
              alignItems: "center",
              gap: "0.375rem",
            }}
          >
            <span className="material-symbols-outlined" style={{ fontSize: "15px" }}>add</span>
            Legg til lag
          </button>
        </div>

        <div style={{ overflowX: "auto" }}>
          <table style={{ width: "100%", borderCollapse: "collapse", minWidth: "520px" }}>
            <thead>
              <tr>
                <th style={{ ...S.thCell, width: "35%" }}>Materiale</th>
                <th style={{ ...S.thCell, width: "18%" }}>Tykkelse (mm)</th>
                <th style={{ ...S.thCell, width: "18%" }}>λ (W/mK)</th>
                <th style={{ ...S.thCell, width: "18%" }}>R (m²K/W)</th>
                <th style={{ ...S.thCell, width: "11%" }}></th>
              </tr>
            </thead>
            <tbody>
              {layers.map((layer, i) => {
                const r = layerR[i];
                return (
                  <tr key={layer.id} style={{ borderBottom: "1px solid #f1f5f9" }}>
                    <td style={S.tdCell}>
                      <select
                        value={layer.material}
                        onChange={(e) => updateLayer(layer.id, "material", e.target.value)}
                        style={{ ...S.input, paddingRight: "0.25rem" }}
                      >
                        {MATERIALS.map((m) => (
                          <option key={m.label} value={m.label}>{m.label}</option>
                        ))}
                      </select>
                    </td>
                    <td style={S.tdCell}>
                      <input
                        type="number"
                        min={0}
                        step={1}
                        value={layer.thickness}
                        onChange={(e) =>
                          updateLayer(layer.id, "thickness", parseFloat(e.target.value) || 0)
                        }
                        style={S.input}
                      />
                    </td>
                    <td style={S.tdCell}>
                      <input
                        type="number"
                        step="0.001"
                        min={0}
                        value={layer.lambda}
                        onChange={(e) => {
                          updateLayer(layer.id, "lambda", parseFloat(e.target.value) || 0);
                          updateLayer(layer.id, "lambdaOverride", true);
                        }}
                        style={S.input}
                      />
                    </td>
                    <td style={S.tdCell}>
                      <input readOnly value={r.toFixed(4)} style={S.inputReadonly} />
                    </td>
                    <td style={{ ...S.tdCell, textAlign: "center" }}>
                      <button
                        onClick={() => removeLayer(layer.id)}
                        style={{
                          background: "none",
                          border: "none",
                          cursor: "pointer",
                          color: "#94a3b8",
                          padding: "0.25rem",
                          borderRadius: "0.375rem",
                          display: "flex",
                          alignItems: "center",
                        }}
                        title="Fjern lag"
                      >
                        <span className="material-symbols-outlined" style={{ fontSize: "16px" }}>delete</span>
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* ── Result box ── */}
      <div style={{ ...S.card, borderLeft: `4px solid ${meetsTek17 ? "#16a34a" : "#dc2626"}` }}>
        <div style={{ display: "flex", gap: "1.5rem", alignItems: "flex-start", flexWrap: "wrap" }}>
          <div style={{ flex: 1, minWidth: "160px" }}>
            <p style={S.label}>R_tot</p>
            <p style={{ fontSize: "1.5rem", fontWeight: 800, color: "#005147", margin: 0 }}>
              {rTot.toFixed(3)}{" "}
              <span style={{ fontSize: "0.875rem", fontWeight: 500, color: "#64748b" }}>m²K/W</span>
            </p>
          </div>
          <div style={{ flex: 1, minWidth: "160px" }}>
            <p style={S.label}>U-verdi</p>
            <p style={{ fontSize: "2rem", fontWeight: 800, color: meetsTek17 ? "#16a34a" : "#dc2626", margin: 0 }}>
              {uValue.toFixed(3)}{" "}
              <span style={{ fontSize: "0.875rem", fontWeight: 500, color: "#64748b" }}>W/m²K</span>
            </p>
          </div>
          <div style={{ flex: 1, minWidth: "200px" }}>
            <p style={S.label}>TEK17-sjekk</p>
            <div style={{ display: "flex", alignItems: "center", gap: "0.5rem", marginBottom: "0.375rem" }}>
              <select
                value={tek17Type}
                onChange={(e) => setTek17Type(e.target.value as typeof tek17Type)}
                style={{ ...S.input, width: "auto", flex: 1 }}
              >
                <option value="yttervegg">Yttervegg ≤ 0.18</option>
                <option value="tak">Tak ≤ 0.13</option>
                <option value="gulv">Gulv ≤ 0.10</option>
              </select>
            </div>
            <div
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: "0.375rem",
                padding: "0.3125rem 0.75rem",
                borderRadius: "99px",
                backgroundColor: meetsTek17 ? "#dcfce7" : "#fee2e2",
                color: meetsTek17 ? "#16a34a" : "#dc2626",
                fontWeight: 700,
                fontSize: "0.8125rem",
              }}
            >
              <span className="material-symbols-outlined" style={{ fontSize: "14px" }}>
                {meetsTek17 ? "check_circle" : "cancel"}
              </span>
              {meetsTek17 ? `OK — ≤ ${tek17Limit} W/m²K` : `Ikke OK — krav ${tek17Limit} W/m²K`}
            </div>
          </div>
        </div>
      </div>

      {/* ── SVG cross-section ── */}
      <div style={S.card}>
        <p style={{ ...S.label, marginBottom: "0.875rem" }}>Tverrsnitt (proporsjonal)</p>
        {layers.length === 0 || totalThickness === 0 ? (
          <p style={{ color: "#94a3b8", fontSize: "0.8125rem" }}>Legg til lag for å se tverrsnitt.</p>
        ) : (
          <svg
            width="100%"
            viewBox={`0 0 ${svgWidth} ${svgHeight}`}
            style={{ display: "block", maxWidth: "320px" }}
          >
            {svgLayers.map((l, i) => (
              <g key={l.id}>
                <rect
                  x={barX}
                  y={l.y}
                  width={barWidth}
                  height={Math.max(l.h, 1)}
                  fill={l.color}
                  stroke="#e2e8f0"
                  strokeWidth={0.5}
                />
                {l.h > 10 && (
                  <text
                    x={barX + barWidth + 8}
                    y={l.y + l.h / 2}
                    dominantBaseline="middle"
                    fontSize="9"
                    fill="#334155"
                    fontFamily="Manrope, sans-serif"
                  >
                    {l.material} {l.thickness}mm
                  </text>
                )}
              </g>
            ))}
            {svgLayers
              .filter((l) => l.h <= 10 && l.h > 0)
              .map((l) => (
                <line
                  key={`tick-${l.id}`}
                  x1={barX + barWidth}
                  y1={l.y + l.h / 2}
                  x2={barX + barWidth + 6}
                  y2={l.y + l.h / 2}
                  stroke="#94a3b8"
                  strokeWidth={0.75}
                />
              ))}
          </svg>
        )}
      </div>

      {/* ── Vis beregning accordion ── */}
      <div style={S.card}>
        <button
          onClick={() => setShowCalc((v) => !v)}
          style={{
            width: "100%",
            background: "none",
            border: "none",
            cursor: "pointer",
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            padding: 0,
            fontFamily: "Manrope, sans-serif",
          }}
        >
          <span style={{ fontSize: "0.875rem", fontWeight: 700, color: "#005147" }}>
            Vis beregning
          </span>
          <span className="material-symbols-outlined" style={{ fontSize: "18px", color: "#005147" }}>
            {showCalc ? "expand_less" : "expand_more"}
          </span>
        </button>

        {showCalc && (
          <div style={{ marginTop: "1rem" }}>
            <p style={{ ...S.label, marginBottom: "0.5rem" }}>Steg 1 — R for hvert lag</p>
            {layers.map((l, i) => (
              <div key={l.id} style={{ marginBottom: "0.5rem" }}>
                <BlockMath
                  math={`R_{${i + 1}} = \\frac{${(l.thickness / 1000).toFixed(3)}\\,\\text{m}}{${l.lambda}\\,\\text{W/mK}} = ${layerR[i].toFixed(4)}\\,\\text{m}^2\\text{K/W}`}
                />
              </div>
            ))}

            <p style={{ ...S.label, marginTop: "1rem", marginBottom: "0.5rem" }}>Steg 2 — R_tot</p>
            <BlockMath
              math={`R_{tot} = ${rsi} + ${layers.map((_, i) => layerR[i].toFixed(4)).join(" + ")} + ${rse} = ${rTot.toFixed(4)}\\,\\text{m}^2\\text{K/W}`}
            />

            <p style={{ ...S.label, marginTop: "1rem", marginBottom: "0.5rem" }}>Steg 3 — U-verdi</p>
            <BlockMath
              math={`U = \\frac{1}{R_{tot}} = \\frac{1}{${rTot.toFixed(4)}} = ${uValue.toFixed(3)}\\,\\text{W/m}^2\\text{K}`}
            />
          </div>
        )}
      </div>
    </EngineeringLayout>
  );
}
