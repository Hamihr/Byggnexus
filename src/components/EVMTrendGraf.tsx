"use client";
import { useMemo } from "react";
import {
  ComposedChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
  ReferenceLine,
} from "recharts";
import VisBeregning from "./VisBeregning";

// ── Demo-data: 10 perioder med EV, PV og AC (kr) ─────────────────────────────
// Scenario: Prosjektet starter bakpå (SPI < 1), henter seg inn mot slutten.
// Kostnadsindeks er under press gjennom hele prosjektet (CPI < 1).
const RAW_DATA = [
  { periode: "Uke 1",  EV:   95_000, PV:  100_000, AC:  108_000 },
  { periode: "Uke 2",  EV:  195_000, PV:  210_000, AC:  222_000 },
  { periode: "Uke 3",  EV:  310_000, PV:  335_000, AC:  355_000 },
  { periode: "Uke 4",  EV:  445_000, PV:  470_000, AC:  512_000 },
  { periode: "Uke 5",  EV:  600_000, PV:  615_000, AC:  688_000 },
  { periode: "Uke 6",  EV:  768_000, PV:  770_000, AC:  882_000 },
  { periode: "Uke 7",  EV:  940_000, PV:  935_000, AC: 1_080_000 },
  { periode: "Uke 8",  EV: 1_110_000, PV: 1_090_000, AC: 1_275_000 },
  { periode: "Uke 9",  EV: 1_280_000, PV: 1_235_000, AC: 1_465_000 },
  { periode: "Uke 10", EV: 1_450_000, PV: 1_370_000, AC: 1_660_000 },
];

function fmtKr(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(2).replace(".", ",")} MNOK`;
  if (n >= 1_000) return `${Math.round(n / 1_000)} kkr`;
  return `${Math.round(n)} kr`;
}

function indexFarge(v: number): string {
  if (v >= 1.05) return "#1b5e20";
  if (v >= 0.95) return "#f57f17";
  return "#ba1a1a";
}

const LABEL_STYLE = { fontFamily: "Manrope, sans-serif", fontSize: 10 };

export default function EVMTrendGraf() {
  const data = useMemo(() =>
    RAW_DATA.map((d) => ({
      ...d,
      SPI: +(d.EV / d.PV).toFixed(3),
      CPI: +(d.EV / d.AC).toFixed(3),
    })), []);

  const siste = data[data.length - 1];
  const spiTrend = data[data.length - 1].SPI - data[data.length - 2].SPI;
  const cpiTrend = data[data.length - 1].CPI - data[data.length - 2].CPI;

  return (
    <div>
      {/* KPI-rad */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: "1rem", marginBottom: "1.25rem" }}>
        {[
          { label: "EV (opptjent)", val: siste.EV, color: "var(--color-primary)" },
          { label: "PV (planlagt)", val: siste.PV, color: "var(--color-on-surface-variant)" },
          { label: "AC (faktisk)", val: siste.AC, color: "var(--color-tertiary)" },
        ].map(({ label, val, color }) => (
          <div key={label} style={{ backgroundColor: "var(--color-surface-low)", borderRadius: "0.75rem", padding: "0.875rem" }}>
            <p className="section-label" style={{ marginBottom: "0.2rem" }}>{label}</p>
            <p style={{ fontSize: "1.125rem", fontWeight: 800, color, fontVariantNumeric: "tabular-nums" }}>{fmtKr(val)}</p>
          </div>
        ))}
      </div>

      {/* Graf 1: EV / PV / AC linjer */}
      <div style={{ backgroundColor: "var(--color-surface-low)", borderRadius: "0.875rem", padding: "1rem", marginBottom: "1rem" }}>
        <p className="section-label" style={{ marginBottom: "0.5rem" }}>EV · PV · AC over tid</p>
        <div style={{ width: "100%", height: 220 }}>
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={data} margin={{ top: 8, right: 16, bottom: 4, left: 8 }}>
              <CartesianGrid vertical={false} stroke="rgba(188,201,198,0.15)" />
              <XAxis dataKey="periode" tick={{ ...LABEL_STYLE, fill: "#6d7a77" }} tickLine={false} axisLine={false} />
              <YAxis tickFormatter={(v) => fmtKr(v)} tick={{ ...LABEL_STYLE, fill: "#6d7a77" }} tickLine={false} axisLine={false} width={64} />
              <Tooltip
                formatter={(val, name) => [fmtKr(Number(val)), name]}
                contentStyle={{ fontSize: "0.75rem", fontFamily: "Manrope, sans-serif", backgroundColor: "var(--color-surface-lowest)", border: "none", borderRadius: "0.75rem", boxShadow: "0 4px 12px rgba(23,28,31,0.08)" }}
              />
              <Legend wrapperStyle={{ fontSize: "0.75rem", fontFamily: "Manrope, sans-serif" }} />
              <Line type="monotone" dataKey="PV" name="PV – Planlagt verdi" stroke="#6d7a77" strokeWidth={1.5} strokeDasharray="5 3" dot={false} />
              <Line type="monotone" dataKey="EV" name="EV – Opptjent verdi" stroke="#005147" strokeWidth={2.5} dot={false} activeDot={{ r: 5, fill: "#005147" }} />
              <Line type="monotone" dataKey="AC" name="AC – Faktiske kostnader" stroke="#924628" strokeWidth={2} dot={false} activeDot={{ r: 5, fill: "#924628" }} />
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Graf 2: SPI og CPI trendlinjer */}
      <div style={{ backgroundColor: "var(--color-surface-low)", borderRadius: "0.875rem", padding: "1rem", marginBottom: "1.25rem" }}>
        <p className="section-label" style={{ marginBottom: "0.5rem" }}>SPI og CPI — trendanalyse</p>
        <div style={{ width: "100%", height: 180 }}>
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={data} margin={{ top: 8, right: 16, bottom: 4, left: 8 }}>
              <CartesianGrid vertical={false} stroke="rgba(188,201,198,0.15)" />
              <XAxis dataKey="periode" tick={{ ...LABEL_STYLE, fill: "#6d7a77" }} tickLine={false} axisLine={false} />
              <YAxis domain={[0.7, 1.3]} tickFormatter={(v) => v.toFixed(2)} tick={{ ...LABEL_STYLE, fill: "#6d7a77" }} tickLine={false} axisLine={false} />
              <ReferenceLine y={1} stroke="#6d7a77" strokeDasharray="4 3" label={{ value: "1,00", position: "right", style: { ...LABEL_STYLE, fill: "#6d7a77" } }} />
              <Tooltip
                formatter={(val, name) => [Number(val).toFixed(3), name]}
                contentStyle={{ fontSize: "0.75rem", fontFamily: "Manrope, sans-serif", backgroundColor: "var(--color-surface-lowest)", border: "none", borderRadius: "0.75rem", boxShadow: "0 4px 12px rgba(23,28,31,0.08)" }}
              />
              <Legend wrapperStyle={{ fontSize: "0.75rem", fontFamily: "Manrope, sans-serif" }} />
              <Line type="monotone" dataKey="SPI" name="SPI – Fremdriftsindeks" stroke="#005147" strokeWidth={2.5} dot={{ r: 3, fill: "#005147" }} activeDot={{ r: 5 }} />
              <Line type="monotone" dataKey="CPI" name="CPI – Kostnadsindeks" stroke="#924628" strokeWidth={2} dot={{ r: 3, fill: "#924628" }} activeDot={{ r: 5 }} />
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Trend-status */}
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "0.875rem", marginBottom: "1rem" }}>
        {[
          { label: "SPI (siste)", val: siste.SPI, trend: spiTrend, navn: "Fremdriftsindeks" },
          { label: "CPI (siste)", val: siste.CPI, trend: cpiTrend, navn: "Kostnadsindeks" },
        ].map(({ label, val, trend, navn }) => (
          <div key={label} style={{ backgroundColor: "var(--color-surface-low)", borderRadius: "0.875rem", padding: "1rem" }}>
            <p className="section-label" style={{ marginBottom: "0.25rem" }}>{label} — {navn}</p>
            <div style={{ display: "flex", alignItems: "baseline", gap: "0.5rem" }}>
              <p style={{ fontSize: "1.75rem", fontWeight: 800, color: indexFarge(val), fontVariantNumeric: "tabular-nums" }}>
                {val.toFixed(3)}
              </p>
              <span style={{ fontSize: "0.75rem", fontWeight: 700, color: trend >= 0 ? "#1b5e20" : "#ba1a1a" }}>
                {trend >= 0 ? "▲" : "▼"} {Math.abs(trend).toFixed(3)}
              </span>
            </div>
            <p style={{ fontSize: "0.7rem", color: "var(--color-outline)", marginTop: "0.25rem" }}>
              {val >= 1.05 ? "Foran plan" : val >= 0.95 ? "Innenfor toleranse" : "Bak plan – tiltak vurderes"}
            </p>
          </div>
        ))}
      </div>

      <VisBeregning label="Vis beregning (EVM-trend)">
        <p><strong>EVM-formler:</strong></p>
        <p>SPI = EV / PV &nbsp;·&nbsp; CPI = EV / AC</p>
        <p style={{ marginTop: "0.5rem" }}><strong>Siste periode (Uke 10):</strong></p>
        <p>SPI = {fmtKr(siste.EV)} / {fmtKr(siste.PV)} = <strong>{siste.SPI.toFixed(3)}</strong></p>
        <p>CPI = {fmtKr(siste.EV)} / {fmtKr(siste.AC)} = <strong>{siste.CPI.toFixed(3)}</strong></p>
        <p style={{ marginTop: "0.5rem" }}><strong>Tolkning:</strong></p>
        <p>SPI {spiTrend >= 0 ? "▲ stiger" : "▼ synker"} — fremdrift er {siste.SPI >= 1 ? "over" : "under"} plan og {spiTrend >= 0 ? "bedrer seg" : "forverrer seg"}.</p>
        <p>CPI = {siste.CPI.toFixed(3)} &lt; 1,0 — kostnadsoverskridelse. Prosjektet bruker {((1 / siste.CPI - 1) * 100).toFixed(1)} % mer enn opptjent verdi tilsier.</p>
      </VisBeregning>
    </div>
  );
}
