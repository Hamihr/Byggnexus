"use client";
import { useState, useMemo } from "react";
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
import VisBeregning from "../VisBeregning";

// ── Standarddata ──────────────────────────────────────────────────────────────
type Periode = { periode: string; EV: number; PV: number; AC: number };

const START_DATA: Periode[] = [
  { periode: "Uke 1",  EV: 0, PV: 0, AC: 0 },
  { periode: "Uke 2",  EV: 0, PV: 0, AC: 0 },
  { periode: "Uke 3",  EV: 0, PV: 0, AC: 0 },
  { periode: "Uke 4",  EV: 0, PV: 0, AC: 0 },
  { periode: "Uke 5",  EV: 0, PV: 0, AC: 0 },
  { periode: "Uke 6",  EV: 0, PV: 0, AC: 0 },
  { periode: "Uke 7",  EV: 0, PV: 0, AC: 0 },
  { periode: "Uke 8",  EV: 0, PV: 0, AC: 0 },
  { periode: "Uke 9",  EV: 0, PV: 0, AC: 0 },
  { periode: "Uke 10", EV: 0, PV: 0, AC: 0 },
];

// ── Hjelpefunksjoner ──────────────────────────────────────────────────────────

function fmtKr(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(2).replace(".", ",")} MNOK`;
  if (n >= 1_000) return `${Math.round(n / 1_000)} kkr`;
  return `${Math.round(n)} kr`;
}

function indexFarge(v: number): string {
  if (v >= 1.05) return "#1b5e20";
  if (v >= 0.95) return "#e65100";
  return "#ba1a1a";
}

function parseKr(s: string): number {
  const n = parseFloat(s.replace(/\s/g, "").replace(",", "."));
  return isNaN(n) || n < 0 ? 0 : n;
}

const LABEL_STYLE = { fontFamily: "Manrope, sans-serif", fontSize: 10 };

// ── Komponent ─────────────────────────────────────────────────────────────────

export default function EVMTrendGraf() {
  const [perioder, setPerioder] = useState<Periode[]>(START_DATA);
  const [redigerModus, setRedigerModus] = useState(false);
  const [editVerdier, setEditVerdier] = useState<Record<string, string>>({});

  // Beregn SPI/CPI per periode
  const data = useMemo(() =>
    perioder.map((d) => ({
      ...d,
      SPI: +(d.EV / (d.PV || 1)).toFixed(3),
      CPI: +(d.EV / (d.AC || 1)).toFixed(3),
    })), [perioder]);

  const siste = data[data.length - 1];
  const spiTrend = data[data.length - 1].SPI - data[data.length - 2].SPI;
  const cpiTrend = data[data.length - 1].CPI - data[data.length - 2].CPI;

  function oppdaterFelt(periodeIdx: number, felt: "EV" | "PV" | "AC", verdi: string) {
    const key = `${periodeIdx}_${felt}`;
    setEditVerdier((prev) => ({ ...prev, [key]: verdi }));
  }

  function hentEditVerdi(periodeIdx: number, felt: "EV" | "PV" | "AC"): string {
    const key = `${periodeIdx}_${felt}`;
    return editVerdier[key] ?? String(perioder[periodeIdx][felt]);
  }

  function bekreftEndringer() {
    const nyePerioder = perioder.map((p, i) => ({
      ...p,
      EV: parseKr(hentEditVerdi(i, "EV")),
      PV: parseKr(hentEditVerdi(i, "PV")),
      AC: parseKr(hentEditVerdi(i, "AC")),
    }));
    setPerioder(nyePerioder);
    setEditVerdier({});
    setRedigerModus(false);
  }

  function nullstill() {
    setPerioder(START_DATA);
    setEditVerdier({});
    setRedigerModus(false);
  }

  const hasData = perioder.some((p) => p.EV > 0 || p.PV > 0 || p.AC > 0);

  return (
    <div>
      {/* Tom tilstand */}
      {!hasData && !redigerModus && (
        <div style={{
          display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center",
          gap: "0.75rem", padding: "3rem 1.5rem",
          backgroundColor: "var(--color-surface-low)", borderRadius: "0.875rem",
          marginBottom: "1rem", textAlign: "center",
        }}>
          <span className="material-symbols-outlined" style={{ fontSize: "2.5rem", color: "var(--color-primary)", opacity: 0.35 }}>
            show_chart
          </span>
          <p style={{ fontSize: "0.875rem", color: "var(--color-outline)", maxWidth: "24rem", lineHeight: 1.6 }}>
            Ingen data tilgjengelig. Klikk <strong>Rediger data</strong> for å legge inn EV, PV og AC per periode.
          </p>
          <button onClick={() => setRedigerModus(true)} style={{
            padding: "0.5rem 1.125rem", borderRadius: "0.625rem", border: "2px solid var(--color-primary)",
            backgroundColor: "transparent", color: "var(--color-primary)", fontSize: "0.8125rem",
            fontWeight: 700, fontFamily: "Manrope, sans-serif", cursor: "pointer",
          }}>
            Rediger data
          </button>
        </div>
      )}

      {/* Alle grafer og KPIer — kun når data finnes */}
      {hasData && (<>
      {/* KPI-rad */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: "1rem", marginBottom: "1.25rem" }}>
        {[
          { label: "EV – Opptjent verdi", val: siste.EV, color: "var(--color-primary)" },
          { label: "PV – Planlagt verdi",  val: siste.PV, color: "var(--color-on-surface-variant)" },
          { label: "AC – Faktiske kostnader", val: siste.AC, color: "var(--color-tertiary)" },
        ].map(({ label, val, color }) => (
          <div key={label} style={{ backgroundColor: "var(--color-surface-low)", borderRadius: "0.75rem", padding: "0.875rem" }}>
            <p className="section-label" style={{ marginBottom: "0.2rem" }}>{label}</p>
            <p style={{ fontSize: "1.125rem", fontWeight: 800, color, fontVariantNumeric: "tabular-nums" }}>{fmtKr(val)}</p>
          </div>
        ))}
      </div>

      {/* Graf 1: EV / PV / AC */}
      <div style={{ backgroundColor: "var(--color-surface-low)", borderRadius: "0.875rem", padding: "1rem", marginBottom: "1rem" }}>
        <p className="section-label" style={{ marginBottom: "0.5rem" }}>EV · PV · AC over tid</p>
        <div style={{ width: "100%", height: 220 }}>
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={data} margin={{ top: 8, right: 16, bottom: 4, left: 8 }}>
              <CartesianGrid vertical={false} stroke="rgba(188,201,198,0.15)" />
              <XAxis dataKey="periode" tick={{ ...LABEL_STYLE, fill: "#6d7a77" }} tickLine={false} axisLine={false} />
              <YAxis tickFormatter={(v) => fmtKr(v)} tick={{ ...LABEL_STYLE, fill: "#6d7a77" }} tickLine={false} axisLine={false} width={68} />
              <Tooltip
                formatter={(val, name) => [fmtKr(Number(val)), name]}
                contentStyle={{ fontSize: "0.75rem", fontFamily: "Manrope, sans-serif", backgroundColor: "var(--color-surface-lowest)", border: "none", borderRadius: "0.75rem", boxShadow: "0 4px 12px rgba(23,28,31,0.08)" }}
              />
              <Legend wrapperStyle={{ fontSize: "0.75rem", fontFamily: "Manrope, sans-serif" }} />
              <Line type="monotone" dataKey="PV" name="PV – Planlagt" stroke="#6d7a77" strokeWidth={1.5} strokeDasharray="5 3" dot={false} />
              <Line type="monotone" dataKey="EV" name="EV – Opptjent" stroke="#005147" strokeWidth={2.5} dot={false} activeDot={{ r: 5, fill: "#005147" }} />
              <Line type="monotone" dataKey="AC" name="AC – Faktisk" stroke="#924628" strokeWidth={2} dot={false} activeDot={{ r: 5, fill: "#924628" }} />
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Graf 2: SPI og CPI */}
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
              <Line type="monotone" dataKey="SPI" name="SPI – Fremdrift" stroke="#005147" strokeWidth={2.5} dot={{ r: 3, fill: "#005147" }} activeDot={{ r: 5 }} />
              <Line type="monotone" dataKey="CPI" name="CPI – Kostnad" stroke="#924628" strokeWidth={2} dot={{ r: 3, fill: "#924628" }} activeDot={{ r: 5 }} />
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Trend-KPIer + Rediger-knapp */}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", flexWrap: "wrap", gap: "0.75rem", marginBottom: "1rem" }}>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "0.875rem", flex: 1 }}>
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

        {/* Rediger-knapp */}
        <button
          onClick={() => setRedigerModus((v) => !v)}
          style={{ padding: "0.625rem 1.125rem", borderRadius: "0.625rem", border: "2px solid var(--color-primary)", backgroundColor: redigerModus ? "var(--color-primary)" : "transparent", color: redigerModus ? "white" : "var(--color-primary)", fontSize: "0.8125rem", fontWeight: 700, fontFamily: "Manrope, sans-serif", cursor: "pointer", transition: "all 150ms", display: "flex", alignItems: "center", gap: "0.375rem" }}
        >
          <span className="material-symbols-outlined" style={{ fontSize: "1rem" }}>
            {redigerModus ? "close" : "edit"}
          </span>
          {redigerModus ? "Avbryt" : "Rediger data"}
        </button>
      </div>

      {/* Redigeringstabell */}
      {redigerModus && (
        <div style={{ backgroundColor: "var(--color-surface-lowest)", borderRadius: "1rem", padding: "1.25rem", marginBottom: "1rem", boxShadow: "var(--shadow-card)" }}>
          <p className="section-label" style={{ marginBottom: "0.875rem" }}>Rediger EV / PV / AC (kr) per periode</p>
          <div style={{ overflowX: "auto" }}>
            <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "0.8125rem" }}>
              <thead>
                <tr>
                  {["Periode", "EV – Opptjent (kr)", "PV – Planlagt (kr)", "AC – Faktisk (kr)"].map((h) => (
                    <th key={h} style={{ padding: "0.375rem 0.75rem", textAlign: "left", fontWeight: 700, color: "var(--color-outline)", fontSize: "0.7rem", textTransform: "uppercase", letterSpacing: "0.04em", borderBottom: "1px solid rgba(188,201,198,0.2)" }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {perioder.map((p, i) => (
                  <tr key={i}>
                    <td style={{ padding: "0.375rem 0.75rem", color: "var(--color-outline)", fontWeight: 600 }}>{p.periode}</td>
                    {(["EV", "PV", "AC"] as const).map((felt) => (
                      <td key={felt} style={{ padding: "0.25rem 0.5rem" }}>
                        <input
                          type="number"
                          value={hentEditVerdi(i, felt)}
                          onChange={(e) => oppdaterFelt(i, felt, e.target.value)}
                          className="input-field"
                          style={{ fontSize: "0.8125rem", padding: "0.375rem 0.625rem" }}
                          min="0"
                        />
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div style={{ display: "flex", gap: "0.625rem", marginTop: "0.875rem" }}>
            <button onClick={bekreftEndringer} style={{ padding: "0.5rem 1.25rem", borderRadius: "0.625rem", border: "none", backgroundColor: "var(--color-primary)", color: "white", fontSize: "0.8125rem", fontWeight: 700, fontFamily: "Manrope, sans-serif", cursor: "pointer" }}>
              Oppdater grafer
            </button>
            <button onClick={nullstill} style={{ padding: "0.5rem 1rem", borderRadius: "0.625rem", border: "none", backgroundColor: "var(--color-surface-container)", color: "var(--color-on-surface-variant)", fontSize: "0.8125rem", fontWeight: 600, fontFamily: "Manrope, sans-serif", cursor: "pointer" }}>
              Nullstill
            </button>
          </div>
        </div>
      )}

      <VisBeregning
        label="Vis beregning (EVM)"
        steps={[
          <p key="1"><strong>EVM – Earned Value Management:</strong><br />Tre nøkkeltall: <strong>EV</strong> (opptjent verdi), <strong>PV</strong> (planlagt verdi), <strong>AC</strong> (faktiske kostnader).</p>,
          <p key="2"><strong>SPI = EV / PV</strong> (Fremdriftsindeks)<br />SPI &gt; 1 = foran plan · SPI &lt; 1 = bak plan<br />Siste periode: {fmtKr(siste.EV)} / {fmtKr(siste.PV)} = <strong style={{ color: indexFarge(siste.SPI) }}>{siste.SPI.toFixed(3)}</strong></p>,
          <p key="3"><strong>CPI = EV / AC</strong> (Kostnadsindeks)<br />CPI &gt; 1 = under budsjett · CPI &lt; 1 = kostnadssprekk<br />Siste periode: {fmtKr(siste.EV)} / {fmtKr(siste.AC)} = <strong style={{ color: indexFarge(siste.CPI) }}>{siste.CPI.toFixed(3)}</strong></p>,
          <p key="4"><strong>Tolkning — siste periode:</strong><br />SPI {spiTrend >= 0 ? "▲ bedrer seg" : "▼ forverrer seg"} (fremdrift {siste.SPI >= 1 ? "over" : "under"} plan).<br />CPI = {siste.CPI.toFixed(3)} — prosjektet bruker <strong>{((1 / siste.CPI - 1) * 100).toFixed(1)} % mer</strong> enn opptjent verdi tilsier.</p>,
        ]}
      />
      </>)}
    </div>
  );
}
