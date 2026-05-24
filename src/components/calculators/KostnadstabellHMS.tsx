"use client";
import { useState, useMemo, useEffect, useCallback, useRef } from "react";
import { InlineMath, BlockMath } from "react-katex";
import VisBeregning from "../VisBeregning";
import { onAuthStateChanged, type User } from "firebase/auth";
import { auth } from "@/lib/firebase";
import { useFirestoreDraft, type DraftStatus } from "@/hooks/useFirestoreDraft";
import { generateByggNexusPDF } from "@/lib/pdfUtils";

// ── Typer ──────────────────────────────────────────────────────────────────────
interface Rad {
  id: string;
  tiltak: string;
  L: string;
  T: string;
  H: string;
}

// ── Beregning ──────────────────────────────────────────────────────────────────
function parseN(s: string): number | null {
  const n = parseFloat(s.replace(",", "."));
  return isFinite(n) && n >= 0 ? n : null;
}

function beregnTe(L: number, T: number, H: number): number {
  return (L + 4 * T + H) / 6;
}

function beregnSigma(L: number, H: number): number {
  return (H - L) / 6;
}

function fmt2(n: number | null): string {
  if (n === null) return "—";
  return n.toLocaleString("nb-NO", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function fmt0(n: number | null): string {
  if (n === null) return "—";
  return n.toLocaleString("nb-NO", { maximumFractionDigits: 0 });
}

// ── Startrader ────────────────────────────────────────────────────────────────
const STANDARD_RADER: Rad[] = [
  { id: "sja",        tiltak: "SJA / Risikovurdering", L: "", T: "", H: "" },
  { id: "vern",       tiltak: "Sikring / Verneutstyr",  L: "", T: "", H: "" },
  { id: "inspeksjon", tiltak: "Inspeksjoner",            L: "", T: "", H: "" },
  { id: "forste",     tiltak: "Førstehjelp",             L: "", T: "", H: "" },
  { id: "opplaering", tiltak: "Opplæring",               L: "", T: "", H: "" },
];

let nextId = 300;

// ── NormalGraf ────────────────────────────────────────────────────────────────
const SVG_W = 560, SVG_H = 160;
const PAD = { l: 16, r: 16, t: 28, b: 36 };
const INNER_W = SVG_W - PAD.l - PAD.r;
const INNER_H = SVG_H - PAD.t - PAD.b;

function normalPDF(x: number, mu: number, sigma: number): number {
  if (sigma <= 0) return 0;
  const z = (x - mu) / sigma;
  return Math.exp(-0.5 * z * z) / (sigma * Math.sqrt(2 * Math.PI));
}

function NormalGraf({ mu, sigma }: { mu: number; sigma: number }) {
  if (sigma <= 0 || mu <= 0) return null;

  const lo = mu - 3.5 * sigma;
  const hi = mu + 3.5 * sigma;
  const p85 = mu + 1.04 * sigma;
  const range = hi - lo;
  const POINTS = 120;

  const ys: number[] = [];
  for (let i = 0; i <= POINTS; i++) {
    const x = lo + (i / POINTS) * range;
    ys.push(normalPDF(x, mu, sigma));
  }
  const maxY = Math.max(...ys);

  function toSVG(xVal: number, yVal: number) {
    const px = PAD.l + ((xVal - lo) / range) * INNER_W;
    const py = PAD.t + INNER_H - (yVal / maxY) * INNER_H;
    return { px, py };
  }

  const pathPts = ys.map((y, i) => {
    const xVal = lo + (i / POINTS) * range;
    const { px, py } = toSVG(xVal, y);
    return `${i === 0 ? "M" : "L"}${px.toFixed(1)},${py.toFixed(1)}`;
  });
  const firstPt = toSVG(lo, 0);
  const lastPt  = toSVG(hi, 0);
  const fillPath = pathPts.join(" ") + ` L${lastPt.px},${lastPt.py} L${firstPt.px},${firstPt.py} Z`;

  const sigLow  = mu - sigma;
  const sigHigh = mu + sigma;
  const sigmaZonePts: string[] = [];
  for (let i = 0; i <= POINTS; i++) {
    const xVal = lo + (i / POINTS) * range;
    if (xVal < sigLow || xVal > sigHigh) continue;
    const { px, py } = toSVG(xVal, ys[i]);
    sigmaZonePts.push(`${sigmaZonePts.length === 0 ? "M" : "L"}${px.toFixed(1)},${py.toFixed(1)}`);
  }
  const sigLowPx  = toSVG(sigLow,  0);
  const sigHighPx = toSVG(sigHigh, 0);
  const sigmaFill =
    sigmaZonePts.length > 1
      ? sigmaZonePts.join(" ") + ` L${sigHighPx.px},${sigHighPx.py} L${sigLowPx.px},${sigLowPx.py} Z`
      : "";

  const refs = [
    { val: mu,  label: "P50", color: "#005147", dash: undefined, w: 2   },
    { val: p85, label: "P85", color: "#723521", dash: "4 3",     w: 1.5 },
  ];

  const xAxisVals = [mu - 2 * sigma, mu - sigma, mu, mu + sigma, mu + 2 * sigma];

  return (
    <svg viewBox={`0 0 ${SVG_W} ${SVG_H}`} style={{ width: "100%", height: "auto" }} aria-hidden="true">
      <defs>
        <linearGradient id="normGradHMS" x1="0" y1="0" x2="0" y2="1">
          <stop offset="5%"  stopColor="#005147" stopOpacity={0.22} />
          <stop offset="95%" stopColor="#005147" stopOpacity={0.03} />
        </linearGradient>
      </defs>
      <line x1={PAD.l} y1={PAD.t + INNER_H} x2={PAD.l + INNER_W} y2={PAD.t + INNER_H} stroke="#e0e8e6" strokeWidth={1} />
      <path d={fillPath} fill="url(#normGradHMS)" />
      {sigmaFill && <path d={sigmaFill} fill="#005147" fillOpacity={0.15} />}
      <path d={pathPts.join(" ")} fill="none" stroke="#005147" strokeWidth={2} />
      {refs.map(({ val, label, color, dash, w }) => {
        const xP = PAD.l + ((val - lo) / range) * INNER_W;
        if (xP < PAD.l || xP > PAD.l + INNER_W) return null;
        return (
          <g key={label}>
            <line x1={xP} y1={PAD.t} x2={xP} y2={PAD.t + INNER_H}
              stroke={color} strokeWidth={w} strokeDasharray={dash} strokeOpacity={0.85} />
            <text x={xP} y={PAD.t - 6} textAnchor="middle"
              style={{ fontSize: "9px", fontWeight: 700, fill: color, fontFamily: "Manrope, sans-serif" }}>
              {label}
            </text>
          </g>
        );
      })}
      {xAxisVals.map((val) => {
        const xP = PAD.l + ((val - lo) / range) * INNER_W;
        return (
          <text key={val} x={xP} y={PAD.t + INNER_H + 16} textAnchor="middle"
            style={{ fontSize: "8px", fill: "#94a3b8", fontFamily: "Manrope, sans-serif" }}>
            {fmt0(val)}
          </text>
        );
      })}
    </svg>
  );
}

// ── CelleInput ────────────────────────────────────────────────────────────────
function CelleInput({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return (
    <input
      type="number"
      value={value}
      onChange={(e) => onChange(e.target.value)}
      min="0"
      placeholder="—"
      style={{
        width: "100%",
        background: "none",
        border: "none",
        borderBottom: "1.5px solid rgba(0,81,71,0.2)",
        padding: "0.25rem 0",
        fontSize: "0.875rem",
        fontFamily: "Manrope, sans-serif",
        color: "#1e293b",
        textAlign: "right",
        outline: "none",
        transition: "border-color 150ms",
        fontVariantNumeric: "tabular-nums",
      }}
      onFocus={(e) => (e.currentTarget.style.borderBottomColor = "#005147")}
      onBlur={(e)  => (e.currentTarget.style.borderBottomColor = "rgba(0,81,71,0.2)")}
    />
  );
}

// ── DiffCell ──────────────────────────────────────────────────────────────────
function DiffCell({ diff }: { diff: number | null }) {
  if (diff === null) return <span style={{ color: "#94a3b8" }}>—</span>;
  if (Math.abs(diff) < 0.005)
    return <span style={{ color: "#94a3b8", fontVariantNumeric: "tabular-nums" }}>0,00</span>;
  if (diff > 0)
    return (
      <span style={{ color: "#dc2626", fontWeight: 700, fontVariantNumeric: "tabular-nums" }}>
        +{fmt2(diff)}
      </span>
    );
  return (
    <span style={{ color: "#059669", fontWeight: 700, fontVariantNumeric: "tabular-nums" }}>
      {fmt2(diff)}
    </span>
  );
}

// ── MetaInput ──────────────────────────────────────────────────────────────────
function MetaInput({ label, value, onChange, placeholder }: {
  label: string; value: string; onChange: (v: string) => void; placeholder?: string;
}) {
  return (
    <div style={{ flex: 1, minWidth: "180px" }}>
      <label style={{
        fontSize: "0.625rem", fontWeight: 700, letterSpacing: "0.07em",
        textTransform: "uppercase" as const, color: "#64748b",
        display: "block", marginBottom: "0.25rem",
      }}>
        {label}
      </label>
      <input
        type="text"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        style={{
          width: "100%", background: "none", border: "none",
          borderBottom: "1.5px solid rgba(0,81,71,0.2)",
          fontSize: "0.875rem", fontFamily: "Manrope, sans-serif",
          color: "#1e293b", outline: "none", padding: "0.25rem 0",
          transition: "border-color 150ms",
        }}
        onFocus={(e) => (e.currentTarget.style.borderBottomColor = "#005147")}
        onBlur={(e)  => (e.currentTarget.style.borderBottomColor = "rgba(0,81,71,0.2)")}
      />
    </div>
  );
}

// ── Komponent ──────────────────────────────────────────────────────────────────
export default function KostnadstabellHMS() {
  const [rader, setRader]   = useState<Rad[]>(STANDARD_RADER);
  const [prosjektnavn, setProsjektnavn] = useState("");
  const [ansvarlig, setAnsvarlig] = useState("");
  const grafRef = useRef<HTMLDivElement>(null);

  const [user, setUser] = useState<User | null>(null);
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, setUser);
    return () => unsub();
  }, []);

  const draftData = useMemo(() => ({ rader, prosjektnavn, ansvarlig }), [rader, prosjektnavn, ansvarlig]);
  const handleDraftLoad = useCallback((draft: Partial<typeof draftData>) => {
    if (Array.isArray(draft.rader) && draft.rader.length > 0) setRader(draft.rader);
    if (typeof draft.prosjektnavn === "string") setProsjektnavn(draft.prosjektnavn);
    if (typeof draft.ansvarlig === "string") setAnsvarlig(draft.ansvarlig);
  }, []);
  const draftStatus: DraftStatus = useFirestoreDraft(
    "hms-tiltak",
    user?.uid ?? null,
    draftData,
    handleDraftLoad
  );

  // ── Beregninger ───────────────────────────────────────────────────────────────
  const beregnet = useMemo(() => {
    return rader.map((r) => {
      const lv = parseN(r.L), tv = parseN(r.T), hv = parseN(r.H);
      const ok = lv !== null && tv !== null && hv !== null && lv <= tv && tv <= hv;
      const Te    = ok ? beregnTe(lv!, tv!, hv!) : null;
      const sigma = ok ? beregnSigma(lv!, hv!)   : null;
      const diff  = Te !== null && tv !== null ? Te - tv : null;
      return { ...r, lv, tv, hv, Te, sigma, diff };
    });
  }, [rader]);

  const totaler = useMemo(() => {
    const harData   = beregnet.some((r) => r.Te !== null);
    const sumL      = beregnet.reduce((s, r) => s + (r.lv  ?? 0), 0);
    const sumT      = beregnet.reduce((s, r) => s + (r.tv  ?? 0), 0);
    const sumH      = beregnet.reduce((s, r) => s + (r.hv  ?? 0), 0);
    const sumTe     = beregnet.reduce((s, r) => s + (r.Te  ?? 0), 0);
    const varSum    = beregnet.reduce((s, r) => s + ((r.sigma ?? 0) ** 2), 0);
    const sigmaTot  = Math.sqrt(varSum);
    const p85       = sumTe > 0 ? sumTe + 1.04 * sigmaTot : 0;
    const risikoAvs = p85 - sumTe;
    return { harData, sumL, sumT, sumH, sumTe, sigmaTot, p85, risikoAvs };
  }, [beregnet]);

  // ── Rad-operasjoner ───────────────────────────────────────────────────────────
  function oppdater(id: string, felt: keyof Rad, val: string) {
    setRader((prev) => prev.map((r) => (r.id === id ? { ...r, [felt]: val } : r)));
  }
  function leggTilRad() {
    setRader((prev) => [...prev, { id: `custom_${nextId++}`, tiltak: "", L: "", T: "", H: "" }]);
  }
  function fjernRad(id: string) {
    setRader((prev) => prev.filter((r) => r.id !== id));
  }

  const kolonner = ["TILTAK / HMS-ELEMENT", "L (OPTIMISTISK)", "T (TYPISK)", "H (PESSIMISTISK)"];

  // ── PDF ───────────────────────────────────────────────────────────────────────
  async function eksporterPDF() {
    await generateByggNexusPDF({
      title: "HMS-tiltak Kostnadsestimat",
      standard: "NS 5815:2006 · NS-EN ISO 21500:2021",
      prosjekt: prosjektnavn || undefined,
      ansvarlig: ansvarlig || undefined,
      graphLast: true,
      visualElement: grafRef.current ?? undefined,
      keyResults: totaler.harData
        ? [
            { label: "P50 – Forventet total HMS",  value: fmt0(totaler.sumTe)     },
            { label: "P85 – Budsjettgrense",        value: fmt0(totaler.p85)       },
            { label: "Risikoavsetning",              value: fmt2(totaler.risikoAvs) },
          ]
        : undefined,
      table: {
        columns: [...kolonner, "Tₑ", "Tₑ − T"],
        rows: beregnet.map((r) => [
          r.tiltak || "—",
          r.lv !== null ? fmt2(r.lv) : "—",
          r.tv !== null ? fmt2(r.tv) : "—",
          r.hv !== null ? fmt2(r.hv) : "—",
          fmt2(r.Te),
          r.diff !== null
            ? r.diff > 0.005 ? `+${fmt2(r.diff)}` : fmt2(r.diff)
            : "—",
        ]),
        columnStyles: {
          0: { halign: "left"  as const },
          1: { halign: "right" as const },
          2: { halign: "right" as const },
          3: { halign: "right" as const },
          4: { halign: "right" as const },
          5: { halign: "right" as const },
        },
      },
      filename: `ByggNexus_HMS_Tiltak_${new Date().toLocaleDateString("nb-NO").replace(/\./g, "-")}.pdf`,
    });
  }

  return (
    <div>
      {/* ── Metadata ── */}
      <div style={{ display: "flex", gap: "1.5rem", marginBottom: "1.25rem", flexWrap: "wrap" }}>
        <MetaInput label="Prosjektnavn" value={prosjektnavn} onChange={setProsjektnavn} placeholder="Navn på prosjekt…" />
        <MetaInput label="Ansvarlig" value={ansvarlig} onChange={setAnsvarlig} placeholder="Navn på ansvarlig…" />
      </div>

      {/* ── Header: formel-info + draft-status ── */}
      <div style={{
        display: "flex", justifyContent: "space-between", alignItems: "center",
        marginBottom: "1.25rem", flexWrap: "wrap", gap: "0.875rem",
      }}>
        <p style={{ fontSize: "0.8125rem", color: "#64748b", lineHeight: 1.6 }}>
          Formel: <InlineMath math="T_e = \frac{L + 4T + H}{6}" />
        </p>
        {user && draftStatus !== "idle" && (
          <span style={{
            fontSize: "0.65rem",
            color: draftStatus === "saved" ? "#16a34a" : "#94a3b8",
            display: "flex", alignItems: "center", gap: "0.25rem",
          }}>
            <span className="material-symbols-outlined" style={{ fontSize: "13px" }}>
              {draftStatus === "saved" ? "cloud_done" : "cloud_sync"}
            </span>
            {draftStatus === "saving" ? "Lagrer…" : "Lagret"}
          </span>
        )}
      </div>

      {/* ── Tabell ── */}
      <div style={{ borderRadius: "0.75rem", overflow: "hidden", border: "1px solid rgba(0,81,71,0.1)" }}>
        <div style={{ overflowX: "auto" }}>
          <table style={{ width: "100%", borderCollapse: "collapse", minWidth: "700px" }}>
            <thead>
              <tr style={{ backgroundColor: "#005147" }}>
                {kolonner.map((t, i) => (
                  <th key={t} style={{
                    padding: "0.75rem 0.875rem",
                    textAlign: i === 0 ? "left" : "right",
                    fontSize: "0.6875rem", fontWeight: 700,
                    color: "white", letterSpacing: "0.04em",
                    whiteSpace: "nowrap",
                  }}>
                    {t}
                  </th>
                ))}
                <th style={{ padding: "0.75rem 0.875rem", textAlign: "right", fontSize: "0.6875rem", fontWeight: 700, color: "white" }}>
                  <InlineMath math="T_e" />
                </th>
                <th style={{ padding: "0.75rem 0.875rem", textAlign: "right", fontSize: "0.6875rem", fontWeight: 700, color: "white" }}>
                  <InlineMath math="T_e - T" />
                </th>
                <th style={{ width: "2.5rem", backgroundColor: "#005147" }} />
              </tr>
            </thead>
            <tbody>
              {beregnet.map((r, idx) => {
                const erUlogisk =
                  r.lv !== null && r.tv !== null && r.hv !== null &&
                  (r.lv > r.tv || r.tv > r.hv);
                return (
                  <tr
                    key={r.id}
                    style={{
                      backgroundColor: idx % 2 === 0 ? "white" : "rgba(0,81,71,0.025)",
                      borderBottom: "1px solid rgba(0,81,71,0.07)",
                    }}
                  >
                    {/* Tiltaksnavn */}
                    <td style={{ padding: "0.5rem 0.875rem" }}>
                      <input
                        type="text"
                        value={r.tiltak}
                        onChange={(e) => oppdater(r.id, "tiltak", e.target.value)}
                        placeholder="Tiltaksnavn…"
                        style={{
                          width: "100%", background: "none", border: "none",
                          borderBottom: "1.5px solid rgba(0,81,71,0.15)",
                          fontSize: "0.8125rem", fontFamily: "Manrope, sans-serif",
                          color: "#1e293b", fontWeight: 500, outline: "none",
                          padding: "0.25rem 0",
                        }}
                      />
                    </td>
                    {(["L", "T", "H"] as const).map((felt) => (
                      <td key={felt} style={{ padding: "0.5rem 0.875rem" }}>
                        <CelleInput value={r[felt]} onChange={(v) => oppdater(r.id, felt, v)} />
                      </td>
                    ))}
                    <td style={{ padding: "0.5rem 0.875rem", textAlign: "right" }}>
                      {erUlogisk ? (
                        <span style={{ fontSize: "0.7rem", color: "#ef4444" }}>⚠ L≤T≤H</span>
                      ) : (
                        <span style={{
                          fontSize: "0.9375rem", fontWeight: 800,
                          color: r.Te !== null ? "#005147" : "#94a3b8",
                          fontVariantNumeric: "tabular-nums",
                        }}>
                          {fmt2(r.Te)}
                        </span>
                      )}
                    </td>
                    <td style={{ padding: "0.5rem 0.875rem", textAlign: "right" }}>
                      <DiffCell diff={r.diff} />
                    </td>
                    <td style={{ padding: "0.5rem 0.375rem", textAlign: "center" }}>
                      {rader.length > 1 && (
                        <button
                          onClick={() => fjernRad(r.id)}
                          title="Fjern rad"
                          style={{
                            background: "none", border: "none", cursor: "pointer",
                            color: "#94a3b8", padding: "0.25rem",
                            borderRadius: "0.375rem",
                            display: "flex", alignItems: "center",
                            transition: "color 120ms",
                          }}
                          onMouseEnter={(e) => (e.currentTarget.style.color = "#ef4444")}
                          onMouseLeave={(e) => (e.currentTarget.style.color = "#94a3b8")}
                        >
                          <span className="material-symbols-outlined" style={{ fontSize: "1rem" }}>delete_outline</span>
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}

              {/* + Legg til rad */}
              <tr style={{ backgroundColor: "white" }}>
                <td colSpan={7} style={{ padding: "0.5rem 0.875rem", borderTop: "1px solid rgba(0,81,71,0.07)" }}>
                  <button
                    onClick={leggTilRad}
                    style={{
                      display: "flex", alignItems: "center", gap: "0.375rem",
                      background: "none", border: "none", cursor: "pointer",
                      color: "#005147", fontSize: "0.8125rem", fontWeight: 600,
                      fontFamily: "Manrope, sans-serif", padding: "0.25rem 0",
                      transition: "opacity 150ms",
                    }}
                    onMouseEnter={(e) => (e.currentTarget.style.opacity = "0.7")}
                    onMouseLeave={(e) => (e.currentTarget.style.opacity = "1")}
                  >
                    <span className="material-symbols-outlined" style={{ fontSize: "1.125rem" }}>add_circle_outline</span>
                    + Legg til tiltak
                  </button>
                </td>
              </tr>

              {/* Totalrad */}
              {totaler.harData && (
                <tr style={{ backgroundColor: "rgba(0,81,71,0.05)", borderTop: "2px solid #005147" }}>
                  <td style={{ padding: "0.75rem 0.875rem", fontWeight: 800, fontSize: "0.8125rem", color: "#005147" }}>
                    TOTALT
                  </td>
                  {[totaler.sumL, totaler.sumT, totaler.sumH].map((s, i) => (
                    <td key={i} style={{ padding: "0.75rem 0.875rem", textAlign: "right", fontWeight: 700, fontSize: "0.875rem", color: "#64748b", fontVariantNumeric: "tabular-nums" }}>
                      {s > 0 ? fmt2(s) : "—"}
                    </td>
                  ))}
                  <td style={{ padding: "0.75rem 0.875rem", textAlign: "right", fontWeight: 800, fontSize: "1rem", color: "#005147", fontVariantNumeric: "tabular-nums" }}>
                    {fmt2(totaler.sumTe)}
                  </td>
                  <td style={{ padding: "0.75rem 0.875rem", textAlign: "right" }}>
                    <DiffCell diff={totaler.sumTe - totaler.sumT > 0.005 ? totaler.sumTe - totaler.sumT : null} />
                  </td>
                  <td />
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* ── Sammendrag + graf ── */}
      {totaler.harData && totaler.sumTe > 0 && (
        <>
          <div style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(130px, 1fr))",
            gap: "0.625rem",
            margin: "1rem 0",
          }}>
            {[
              { label: "P50 – Forventet HMS-kostnad", val: fmt0(totaler.sumTe),     color: "#005147", big: true,  highlight: false },
              { label: "Standardavvik σ tot",          val: fmt2(totaler.sigmaTot),  color: "#334155", big: false, highlight: false },
              { label: "P85 – Budsjettgrense",         val: fmt0(totaler.p85),       color: "#005147", big: true,  highlight: true  },
              { label: "Risikoavsetning",               val: fmt2(totaler.risikoAvs), color: "#723521", big: false, highlight: false },
            ].map(({ label, val, color, big, highlight }) => (
              <div key={label} style={{
                padding: "0.875rem 1rem",
                backgroundColor: highlight ? "rgba(0,81,71,0.06)" : "white",
                borderRadius: "0.75rem",
                border: highlight ? "1.5px solid rgba(0,81,71,0.2)" : "1px solid rgba(0,81,71,0.1)",
              }}>
                <p style={{
                  fontSize: "0.625rem", fontWeight: 700,
                  letterSpacing: "0.07em", textTransform: "uppercase",
                  color: "#64748b", marginBottom: "0.25rem",
                }}>
                  {label}
                </p>
                <p style={{
                  fontSize: big ? "1.375rem" : "1.0625rem",
                  fontWeight: 800, color,
                  fontVariantNumeric: "tabular-nums", lineHeight: 1.2,
                }}>
                  {val}
                </p>
              </div>
            ))}
          </div>

          <div
            ref={grafRef}
            style={{
              backgroundColor: "white", borderRadius: "0.875rem",
              border: "1px solid rgba(0,81,71,0.1)", padding: "0.875rem 1rem",
              marginBottom: "1rem",
            }}
          >
            <p style={{
              fontSize: "0.6875rem", fontWeight: 700,
              letterSpacing: "0.07em", textTransform: "uppercase",
              color: "#64748b", marginBottom: "0.5rem",
            }}>
              Normalfordeling rundt P50 (sentralgrenseteoremet)
            </p>
            <NormalGraf mu={totaler.sumTe} sigma={totaler.sigmaTot} />
          </div>
        </>
      )}

      {/* ── VisBeregning ── */}
      <VisBeregning label="Vis beregningsforklaring" steps={[
        <div key="1">
          <p><strong>Kolonnene L, T og H</strong></p>
          <ul style={{ paddingLeft: "1.25rem", marginTop: "0.5rem", lineHeight: 1.8, fontSize: "0.8125rem" }}>
            <li><strong>L</strong> — Lavt / optimistisk: beste tilfelle (P10 eller P1)</li>
            <li><strong>T / M</strong> — Typisk / modus: mest sannsynlig kostnad</li>
            <li><strong>H</strong> — Høyt / pessimistisk: verste realistiske tilfelle (P90 eller P99)</li>
          </ul>
          <p style={{ fontSize: "0.75rem", color: "#64748b", marginTop: "0.5rem" }}>
            Metode: <strong>Standard PERT</strong> — Beta-fordeling
          </p>
        </div>,
        <div key="2">
          <p><strong>Formel for <InlineMath math="T_e" /> (Standard PERT)</strong></p>
          <div style={{ margin: "0.5rem 0" }}>
            <BlockMath math="T_e = \frac{L + 4T + H}{6}" />
          </div>
          <p style={{ fontSize: "0.8125rem", color: "#64748b", lineHeight: 1.7 }}>
            Beta-fordeling med L=P10, H=P90. T vektes med faktor 4.
          </p>
        </div>,
        <div key="3">
          <p><strong>Risikoavsetning per tiltak (<InlineMath math="T_e - T" />)</strong></p>
          <div style={{ margin: "0.5rem 0" }}>
            <BlockMath math="\text{Risikoavsetning} = T_e - T_{/M}" />
          </div>
          <p style={{ fontSize: "0.8125rem", color: "#64748b", lineHeight: 1.7 }}>
            Positiv verdi (rød) = budsjett bør settes høyere enn modus.
            Negativ verdi (grønn) = statistisk besparelse i forhold til typisk.
          </p>
        </div>,
        <div key="4">
          <p><strong>P85 – Totalbudsjett inkl. usikkerhet</strong></p>
          <div style={{ margin: "0.5rem 0" }}>
            <BlockMath math="P_{85} = \Sigma T_e + 1{,}04 \cdot \sqrt{\sum_i \sigma_i^2}" />
          </div>
          {totaler.harData && totaler.sumTe > 0 && (
            <p style={{ fontSize: "0.8125rem", color: "#64748b" }}>
              <InlineMath math={`P_{85} = ${fmt0(totaler.sumTe)} + 1{,}04 \\times ${fmt2(totaler.sigmaTot)} = ${fmt0(totaler.p85)}`} />
            </p>
          )}
        </div>,
      ]} />

      {/* ── PDF ── */}
      <div style={{ marginTop: "1rem", display: "flex", justifyContent: "flex-end" }}>
        <button
          onClick={eksporterPDF}
          style={{
            display: "flex", alignItems: "center", gap: "0.375rem",
            padding: "0.5rem 1rem", borderRadius: "0.625rem",
            backgroundColor: "#005147", color: "white",
            border: "none", cursor: "pointer",
            fontFamily: "Manrope, sans-serif", fontSize: "0.8125rem", fontWeight: 600,
          }}
        >
          <span className="material-symbols-outlined" style={{ fontSize: "1rem" }}>picture_as_pdf</span>
          Eksporter PDF
        </button>
      </div>

      <p style={{ fontSize: "0.65rem", color: "#94a3b8", marginTop: "0.75rem", borderTop: "1px solid rgba(0,81,71,0.08)", paddingTop: "0.5rem" }}>
        NS 5815:2006 · PERT/Beta-metoden · Kilde: NS-EN ISO 21500:2021
      </p>
    </div>
  );
}
