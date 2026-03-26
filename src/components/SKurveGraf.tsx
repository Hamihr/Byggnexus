"use client";
import { useState, useMemo } from "react";
import {
  ComposedChart,
  Bar,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
  ReferenceLine,
} from "recharts";

type Scenario = "Nybygg" | "Rehabilitering" | "Infrastruktur";

const SCENARIOS: Record<Scenario, { k: number; t0: number; riggPeakFrac: number }> = {
  Nybygg:         { k: 8,  t0: 0.45, riggPeakFrac: 0.12 },
  Rehabilitering: { k: 10, t0: 0.35, riggPeakFrac: 0.10 },
  Infrastruktur:  { k: 7,  t0: 0.55, riggPeakFrac: 0.18 },
};

function sigmoid(x: number, k: number, t0: number) {
  return 1 / (1 + Math.exp(-k * (x - t0)));
}

function generateSCurve(
  budget: number,
  weeks: number,
  scenario: Scenario,
  riggPct: number
): { uke: number; ukentlig: number; kumulativ: number }[] {
  const { k, t0 } = SCENARIOS[scenario];
  const riggBudget = budget * (riggPct / 100);
  const mainBudget = budget - riggBudget;

  // Rigg: steep early sigmoid peaking around 10% of project
  const rk = 18, rt0 = 0.08;

  const mainS0 = sigmoid(0, k, t0), mainS1 = sigmoid(1, k, t0);
  const riggS0 = sigmoid(0, rk, rt0), riggS1 = sigmoid(1, rk, rt0);

  // Sample at most 50 points
  const step = Math.max(1, Math.floor(weeks / 50));
  const points: number[] = [];
  for (let w = 0; w <= weeks; w += step) points.push(w);
  if (points[points.length - 1] !== weeks) points.push(weeks);

  return points.map((w, i) => {
    const x = w / weeks;
    const prevW = i === 0 ? 0 : points[i - 1];
    const prevX = prevW / weeks;

    const mainFrac = (sigmoid(x, k, t0) - mainS0) / (mainS1 - mainS0);
    const riggFrac = (sigmoid(x, rk, rt0) - riggS0) / (riggS1 - riggS0);
    const cumKr = mainBudget * mainFrac + riggBudget * riggFrac;

    const prevMainFrac = (sigmoid(prevX, k, t0) - mainS0) / (mainS1 - mainS0);
    const prevRiggFrac = (sigmoid(prevX, rk, rt0) - riggS0) / (riggS1 - riggS0);
    const prevCumKr = i === 0 ? 0 : mainBudget * prevMainFrac + riggBudget * prevRiggFrac;

    return {
      uke: w,
      ukentlig: Math.max(0, Math.round((cumKr - prevCumKr) / 1000)),
      kumulativ: Math.round(cumKr / 1000),
    };
  });
}

function fmtBudget(kr: number): string {
  if (kr >= 1_000_000) return `${(kr / 1_000_000).toFixed(1).replace(".", ",")} MNOK`;
  if (kr >= 1_000) return `${Math.round(kr / 1_000)} kkr`;
  return `${Math.round(kr)} kr`;
}

const LABEL_STYLE = { fontFamily: "Manrope, sans-serif", fontSize: 11 };

export default function SKurveGraf() {
  const [budgetStr, setBudgetStr] = useState("19700000");
  const [weeks, setWeeks] = useState(32);
  const [scenario, setScenario] = useState<Scenario>("Nybygg");
  const [riggPct, setRiggPct] = useState(15);

  const budget = Math.max(100_000, Math.min(10_000_000_000, parseFloat(budgetStr) || 19_700_000));
  const weeksNum = Math.max(4, Math.min(200, weeks));

  const data = useMemo(
    () => generateSCurve(budget, weeksNum, scenario, riggPct),
    [budget, weeksNum, scenario, riggPct]
  );

  const peakWeek = Math.round(weeksNum * SCENARIOS[scenario].riggPeakFrac);

  return (
    <div
      style={{
        backgroundColor: "var(--color-surface-lowest)",
        borderRadius: "1.5rem",
        padding: "1.5rem",
        boxShadow: "var(--shadow-card)",
      }}
    >
      <p className="section-label" style={{ marginBottom: "0.25rem" }}>
        S-kurve: kumulativ kostnad over prosjektets levetid
      </p>
      <p style={{ fontSize: "0.8125rem", color: "var(--color-on-surface-variant)", marginBottom: "1rem" }}>
        Legg merke til den bratte stigningen tidlig i prosjektet — dette er{" "}
        <strong>rigg og drift</strong> som gir høy kostnad i oppstartsfasen.
      </p>

      {/* Controls */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(2, 1fr)", gap: "0.75rem", marginBottom: "1.25rem" }}>
        <div>
          <label className="section-label" style={{ display: "block", marginBottom: "0.25rem" }}>
            Totalbudsjett (kr)
          </label>
          <input
            type="number"
            value={budgetStr}
            onChange={(e) => setBudgetStr(e.target.value)}
            className="input-field"
            min="100000"
            step="100000"
          />
        </div>
        <div>
          <label className="section-label" style={{ display: "block", marginBottom: "0.25rem" }}>
            Prosjektlengde (uker)
          </label>
          <input
            type="number"
            value={weeks}
            onChange={(e) => setWeeks(Number(e.target.value))}
            className="input-field"
            min="4"
            max="200"
          />
        </div>
        <div>
          <label className="section-label" style={{ display: "block", marginBottom: "0.25rem" }}>
            Prosjekttype
          </label>
          <select
            value={scenario}
            onChange={(e) => setScenario(e.target.value as Scenario)}
            className="input-field"
          >
            <option value="Nybygg">Nybygg</option>
            <option value="Rehabilitering">Rehabilitering</option>
            <option value="Infrastruktur">Infrastruktur</option>
          </select>
        </div>
        <div>
          <label className="section-label" style={{ display: "block", marginBottom: "0.25rem" }}>
            Rigg- og driftsandel: {riggPct}% ({fmtBudget(budget * riggPct / 100)})
          </label>
          <input
            type="range"
            value={riggPct}
            onChange={(e) => setRiggPct(Number(e.target.value))}
            min="5"
            max="40"
            step="1"
            style={{ width: "100%", accentColor: "var(--color-primary)", marginTop: "0.625rem" }}
          />
        </div>
      </div>

      {/* Chart */}
      <div style={{ width: "100%", height: 260 }}>
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart data={data} margin={{ top: 8, right: 20, bottom: 8, left: 10 }}>
            <CartesianGrid vertical={false} stroke="rgba(188,201,198,0.15)" />
            <XAxis
              dataKey="uke"
              label={{ value: "Uke", position: "insideBottomRight", offset: -4, style: LABEL_STYLE }}
              tick={{ ...LABEL_STYLE, fill: "#6d7a77" }}
              tickLine={false}
              axisLine={false}
            />
            <YAxis
              yAxisId="left"
              tick={{ ...LABEL_STYLE, fill: "#6d7a77" }}
              tickLine={false}
              axisLine={false}
              label={{ value: "Ukentlig (kkr)", angle: -90, position: "insideLeft", offset: 14, style: LABEL_STYLE }}
            />
            <YAxis
              yAxisId="right"
              orientation="right"
              tickFormatter={(v) => fmtBudget(v * 1000)}
              tick={{ ...LABEL_STYLE, fill: "#00685f" }}
              tickLine={false}
              axisLine={false}
            />
            <Tooltip
              formatter={(val, name) =>
                name === "Ukentlig kostnad"
                  ? [`${Number(val).toLocaleString("nb-NO")} kkr`, name]
                  : [fmtBudget(Number(val) * 1000), name]
              }
              labelFormatter={(w) => `Uke ${w}`}
              contentStyle={{
                fontSize: "0.75rem",
                fontFamily: "Manrope, sans-serif",
                backgroundColor: "var(--color-surface-lowest)",
                border: "none",
                borderRadius: "0.75rem",
                boxShadow: "0 4px 12px rgba(23,28,31,0.08)",
              }}
            />
            <Legend wrapperStyle={{ fontSize: "0.75rem", fontFamily: "Manrope, sans-serif" }} />
            <ReferenceLine
              yAxisId="right"
              x={peakWeek}
              stroke="#924628"
              strokeDasharray="4 3"
              label={{
                value: "Rigg-topp",
                position: "top",
                fontSize: 9,
                fill: "#924628",
                fontFamily: "Manrope, sans-serif",
              }}
            />
            <Bar
              yAxisId="left"
              dataKey="ukentlig"
              name="Ukentlig kostnad"
              fill="#c2ebe3"
              radius={[3, 3, 0, 0]}
              maxBarSize={18}
            />
            <Line
              yAxisId="right"
              type="monotone"
              dataKey="kumulativ"
              name="Kumulativ (S-kurve)"
              stroke="#00685f"
              strokeWidth={2.5}
              dot={false}
              activeDot={{ r: 5, fill: "#00685f" }}
            />
          </ComposedChart>
        </ResponsiveContainer>
      </div>

      {/* Summary stats */}
      <div style={{ display: "flex", gap: "1rem", marginTop: "0.75rem", flexWrap: "wrap" }}>
        <div style={{ flex: 1, minWidth: "120px", backgroundColor: "var(--color-surface-low)", borderRadius: "0.75rem", padding: "0.75rem" }}>
          <p className="section-label" style={{ marginBottom: "0.25rem" }}>Totalbudsjett</p>
          <p style={{ fontSize: "1.25rem", fontWeight: 800, color: "var(--color-primary)" }}>
            {fmtBudget(budget)}
          </p>
        </div>
        <div style={{ flex: 1, minWidth: "120px", backgroundColor: "var(--color-surface-low)", borderRadius: "0.75rem", padding: "0.75rem" }}>
          <p className="section-label" style={{ marginBottom: "0.25rem" }}>Rigg-topp</p>
          <p style={{ fontSize: "1.25rem", fontWeight: 800, color: "var(--color-tertiary)" }}>Uke {peakWeek}</p>
        </div>
        <div style={{ flex: 1, minWidth: "120px", backgroundColor: "var(--color-surface-low)", borderRadius: "0.75rem", padding: "0.75rem" }}>
          <p className="section-label" style={{ marginBottom: "0.25rem" }}>Prosjektlengde</p>
          <p style={{ fontSize: "1.25rem", fontWeight: 800, color: "var(--color-on-surface)" }}>{weeksNum} uker</p>
        </div>
      </div>
    </div>
  );
}
