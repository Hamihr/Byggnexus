"use client";
import { useState } from "react";
import VisBeregning from "./VisBeregning";

// ── Overflatetyper med avrenningskoeffisienter ────────────────────────────────

type Overflate = {
  label: string;
  C: number;
  icon: string;
  farge: string;
  bakgrunn: string;
  beskrivelse: string;
};

const OVERFLATER: Overflate[] = [
  { label: "Tak (flatt/skrå)",  C: 0.90, icon: "roofing",        farge: "#37474f", bakgrunn: "#eceff1", beskrivelse: "Metall, betong eller takpapp" },
  { label: "Asfalt / betong",   C: 0.85, icon: "local_parking",  farge: "#546e7a", bakgrunn: "#e8eaf6", beskrivelse: "Parkeringsplasser og veier" },
  { label: "Grus / singel",     C: 0.60, icon: "terrain",        farge: "#795548", bakgrunn: "#fbe9e7", beskrivelse: "Grusdekke med delvis infiltrasjon" },
  { label: "Plen / hage",       C: 0.30, icon: "grass",          farge: "#558b2f", bakgrunn: "#f1f8e9", beskrivelse: "Klippet gress med god jorddrenering" },
  { label: "Naturmark / skog",  C: 0.20, icon: "forest",         farge: "#2e7d32", bakgrunn: "#e8f5e9", beskrivelse: "Uberørt terreng, høy infiltrasjon" },
];

function safeFloat(s: string, fallback = 0): number {
  const n = parseFloat(s.replace(",", "."));
  return isFinite(n) && n >= 0 ? n : fallback;
}

function fmt2(n: number): string {
  return n.toLocaleString("nb-NO", { maximumFractionDigits: 3 });
}

// ── Komponent ─────────────────────────────────────────────────────────────────

export default function LOHKalkulator() {
  const [overflatIdx, setOverflatIdx] = useState(1); // Asfalt som standard
  const [IStr, setIStr] = useState("250");
  const [AStr, setAStr] = useState("2000");
  const [kfStr, setKfStr] = useState("1.25");

  const overflt = OVERFLATER[overflatIdx];
  const C  = overflt.C;
  const I  = safeFloat(IStr, 250);
  const A  = safeFloat(AStr, 2000);
  const kf = safeFloat(kfStr, 1.25);

  const A_ha  = A / 10_000;
  const Q_dim = C * I * A_ha * kf;
  const harVerdier = A > 0 && I > 0 && kf > 0;

  return (
    <div>
      {/* Overflatevelger */}
      <div style={{ marginBottom: "1.25rem" }}>
        <p className="section-label" style={{ marginBottom: "0.625rem" }}>Overflatedekke</p>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(130px, 1fr))", gap: "0.5rem" }}>
          {OVERFLATER.map((o, i) => (
            <button
              key={o.label}
              onClick={() => setOverflatIdx(i)}
              style={{
                padding: "0.75rem 0.625rem",
                borderRadius: "0.875rem",
                border: i === overflatIdx ? `2px solid ${o.farge}` : "2px solid transparent",
                backgroundColor: i === overflatIdx ? o.bakgrunn : "var(--color-surface-low)",
                cursor: "pointer",
                textAlign: "center",
                transition: "all 150ms",
                fontFamily: "Manrope, sans-serif",
              }}
            >
              <span className="material-symbols-outlined" style={{ fontSize: "1.5rem", color: i === overflatIdx ? o.farge : "var(--color-outline)", display: "block", marginBottom: "0.25rem" }}>
                {o.icon}
              </span>
              <p style={{ fontSize: "0.7rem", fontWeight: i === overflatIdx ? 700 : 500, color: i === overflatIdx ? o.farge : "var(--color-on-surface-variant)", lineHeight: 1.3 }}>{o.label}</p>
              <p style={{ fontSize: "0.625rem", fontWeight: 800, color: i === overflatIdx ? o.farge : "var(--color-outline)", marginTop: "0.2rem" }}>C = {o.C}</p>
            </button>
          ))}
        </div>
        <p style={{ fontSize: "0.7rem", color: "var(--color-outline)", marginTop: "0.375rem" }}>
          <strong style={{ color: overflt.farge }}>C = {overflt.C}</strong> — {overflt.beskrivelse}
        </p>
      </div>

      {/* Input-felter */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: "0.875rem", marginBottom: "1.25rem" }}>
        <div>
          <label className="section-label" style={{ display: "block", marginBottom: "0.25rem" }}>Regnintensitet I</label>
          <div style={{ position: "relative" }}>
            <input type="number" value={IStr} onChange={(e) => setIStr(e.target.value)} className="input-field" style={{ paddingRight: "3.5rem", fontSize: "0.8125rem" }} min="0" />
            <span style={{ position: "absolute", right: "0.75rem", top: "50%", transform: "translateY(-50%)", color: "var(--color-outline)", fontSize: "0.7rem", whiteSpace: "nowrap" }}>l/s·ha</span>
          </div>
          <p style={{ fontSize: "0.65rem", color: "var(--color-outline)", marginTop: "0.2rem" }}>Fra IVF-kurve (NEVINA)</p>
        </div>
        <div>
          <label className="section-label" style={{ display: "block", marginBottom: "0.25rem" }}>Nedbørfeltareal A</label>
          <div style={{ position: "relative" }}>
            <input type="number" value={AStr} onChange={(e) => setAStr(e.target.value)} className="input-field" style={{ paddingRight: "2.25rem", fontSize: "0.8125rem" }} min="0" />
            <span style={{ position: "absolute", right: "0.75rem", top: "50%", transform: "translateY(-50%)", color: "var(--color-outline)", fontSize: "0.75rem" }}>m²</span>
          </div>
          <p style={{ fontSize: "0.65rem", color: "var(--color-outline)", marginTop: "0.2rem" }}>Totalt avrenningsfelt</p>
        </div>
        <div>
          <label className="section-label" style={{ display: "block", marginBottom: "0.25rem" }}>Klimafaktor k<sub>f</sub></label>
          <input type="number" value={kfStr} onChange={(e) => setKfStr(e.target.value)} className="input-field" style={{ fontSize: "0.8125rem" }} min="1" step="0.05" />
          <p style={{ fontSize: "0.65rem", color: "var(--color-outline)", marginTop: "0.2rem" }}>Klimajustering (≥1,0)</p>
        </div>
      </div>

      {/* Resultat */}
      <div style={{ padding: "1.25rem 1.5rem", borderRadius: "1rem", backgroundColor: "var(--color-secondary-container)", marginBottom: "0.75rem", display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: "1rem" }}>
        <div>
          <p className="section-label" style={{ marginBottom: "0.25rem" }}>Q<sub>dim</sub> — Dimensjonerende avrenning</p>
          <p style={{ fontSize: "2.5rem", fontWeight: 800, color: "var(--color-primary)", lineHeight: 1, fontVariantNumeric: "tabular-nums" }}>
            {harVerdier ? `${fmt2(Q_dim)} l/s` : "—"}
          </p>
          {harVerdier && (
            <p style={{ fontSize: "0.75rem", color: "var(--color-on-secondary-container)", marginTop: "0.25rem" }}>
              {Q_dim < 10 ? "Lavt avrenningsnivå — vurder infiltrasjonsgrøft" : Q_dim < 50 ? "Middels — fordrøyningskum anbefales" : "Høyt — dimensjonér fordrøyningsmagasin"}
            </p>
          )}
        </div>
        <div style={{ textAlign: "right" }}>
          <p style={{ fontSize: "0.8125rem", fontWeight: 700, color: "var(--color-on-secondary-container)", fontFamily: "monospace" }}>
            Q = {overflt.C} × {I} × {fmt2(A_ha)} × {kf}
          </p>
          <p style={{ fontSize: "0.7rem", color: "var(--color-outline)", marginTop: "0.2rem" }}>A_ha = {A} / 10 000 = {fmt2(A_ha)} ha</p>
        </div>
      </div>

      {/* Steg-for-steg VisBeregning */}
      {harVerdier && (
        <VisBeregning
          label="Vis trinnvis beregning"
          steps={[
            <div key="1">
              <p><strong>Trinn 1 — Identifiser parametere</strong></p>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(2, 1fr)", gap: "0.5rem", marginTop: "0.5rem" }}>
                {[
                  { sym: "C",  val: String(C),   enhet: "",         forklaring: `Avrenningskoeffisient (${overflt.label})` },
                  { sym: "I",  val: String(I),    enhet: "l/(s·ha)", forklaring: "Regnintensitet fra IVF-kurve" },
                  { sym: "A",  val: `${A}`,       enhet: "m²",       forklaring: "Nedbørfeltareal" },
                  { sym: "kf", val: String(kf),   enhet: "",         forklaring: "Klimafaktor for fremtidig klima" },
                ].map(({ sym, val, enhet, forklaring }) => (
                  <div key={sym} style={{ padding: "0.5rem 0.75rem", backgroundColor: "var(--color-secondary-container)", borderRadius: "0.5rem" }}>
                    <p style={{ fontSize: "0.875rem", fontWeight: 800, color: "var(--color-primary)" }}>{sym} = {val} {enhet}</p>
                    <p style={{ fontSize: "0.65rem", color: "var(--color-outline)", marginTop: "0.1rem" }}>{forklaring}</p>
                  </div>
                ))}
              </div>
            </div>,
            <div key="2">
              <p><strong>Trinn 2 — Konverter areal til hektar</strong></p>
              <p style={{ marginTop: "0.375rem" }}>A_ha = A / 10 000 m²/ha</p>
              <p>A_ha = {A} / 10 000</p>
              <p style={{ fontWeight: 700, color: "var(--color-primary)", marginTop: "0.25rem" }}>A_ha = {fmt2(A_ha)} ha</p>
              <p style={{ fontSize: "0.7rem", color: "var(--color-outline)", marginTop: "0.25rem" }}>Regnintensiteten I er oppgitt per hektar — arealenheten må konverteres.</p>
            </div>,
            <p key="3">
              <strong>Trinn 3 — Sett opp formelen</strong><br />
              <span style={{ fontFamily: "monospace", fontSize: "1rem", color: "var(--color-on-surface)", display: "block", marginTop: "0.375rem" }}>
                Q<sub>dim</sub> = C · I · A<sub>ha</sub> · k<sub>f</sub>
              </span>
              <span style={{ fontSize: "0.7rem", color: "var(--color-outline)", display: "block", marginTop: "0.25rem" }}>
                Enhetskontroll: [−] × [l/(s·ha)] × [ha] × [−] = <strong>[l/s]</strong> ✓
              </span>
            </p>,
            <p key="4">
              <strong>Trinn 4 — Utfør multiplikasjonen</strong><br />
              <span style={{ fontFamily: "monospace", display: "block", marginTop: "0.375rem" }}>
                Q<sub>dim</sub> = {C} × {I} × {fmt2(A_ha)} × {kf}
              </span>
              <span style={{ fontFamily: "monospace", display: "block" }}>
                Q<sub>dim</sub> = {fmt2(C * I)} × {fmt2(A_ha)} × {kf}
              </span>
              <span style={{ fontFamily: "monospace", display: "block" }}>
                Q<sub>dim</sub> = {fmt2(C * I * A_ha)} × {kf}
              </span>
            </p>,
            <div key="5">
              <p><strong>Trinn 5 — Sluttresultat</strong></p>
              <p style={{ fontSize: "1.5rem", fontWeight: 800, color: "var(--color-primary)", marginTop: "0.375rem", fontVariantNumeric: "tabular-nums" }}>
                Q<sub>dim</sub> = {fmt2(Q_dim)} l/s
              </p>
              <p style={{ marginTop: "0.5rem", padding: "0.5rem 0.75rem", backgroundColor: "var(--color-secondary-container)", borderRadius: "0.5rem", fontSize: "0.75rem", color: "var(--color-on-secondary-container)" }}>
                <strong>Tolkning:</strong> Dreneringssystemet (rørledning, renne, fordrøyningskum) må dimensjoneres for <strong>{fmt2(Q_dim)} l/s</strong>.
                {Q_dim > 50 && " Dette er et høyt avrenningsnivå — vurder fordrøyningsmagasin (NS-EN 752)."}
              </p>
            </div>,
          ]}
        />
      )}

      {/* Kildehenvisning */}
      <p style={{ fontSize: "0.65rem", color: "var(--color-outline)", marginTop: "1rem", borderTop: "1px solid rgba(188,201,198,0.15)", paddingTop: "0.625rem" }}>
        Rasjonell metode · NVE Veileder 4/2015 · Klimafaktor etter NOU 2015:16
      </p>
    </div>
  );
}
