"use client";
import { useState, useEffect, useMemo, useCallback } from "react";
import { onAuthStateChanged, type User } from "firebase/auth";
import { auth } from "@/lib/firebase";
import { useFirestoreDraft, type DraftStatus } from "@/hooks/useFirestoreDraft";
import { BlockMath } from "react-katex";
import {
  PieChart,
  Pie,
  Cell,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from "recharts";
import EngineeringLayout, {
  GuideSection,
  GuideFormula,
  GuideExampleButton,
} from "@/components/layout/EngineeringLayout";
import { generateStandardPDF } from "@/lib/pdfUtils";

/* ── Types ── */
interface Surface {
  id: number;
  type: string;
  c: number;
  areal: number; // m²
}

/* ── Surface presets ── */
const SURFACE_TYPES: { label: string; c: number }[] = [
  { label: "Tak",        c: 0.90 },
  { label: "Asfalt",     c: 0.85 },
  { label: "Gategrunn",  c: 0.70 },
  { label: "Grus",       c: 0.40 },
  { label: "Plen",       c: 0.25 },
  { label: "Skog",       c: 0.15 },
];

function cForType(name: string): number {
  const found = SURFACE_TYPES.find((s) => s.label === name);
  return found ? found.c : 0.5;
}

/* ── IVF table — Norwegian typical values ── */
const IVF: Record<number, number> = {
  2:   70,
  5:   100,
  10:  130,
  20:  160,
  50:  200,
  100: 240,
};

/* ── Manning roughness ── */
const PIPE_TYPES = [
  { label: "Betong", n: 0.013 },
  { label: "PVC",    n: 0.011 },
  { label: "PE",     n: 0.010 },
];

/* ── Standard pipe diameters (mm) ── */
const STD_DIAMETERS = [100, 125, 150, 200, 250, 315, 400, 500];

/* ── Pie chart colours ── */
const PIE_COLORS = ["#005147", "#723521", "#b3e5fc", "#ffe082", "#c8e6c9", "#f8bbd0"];

/* ── Default state ── */
let idCounter = 200;
function makeSurface(base: Omit<Surface, "id">): Surface {
  return { ...base, id: ++idCounter };
}

const DEFAULT_SURFACES: Omit<Surface, "id">[] = [
  { type: "Tak",    c: 0.90, areal: 500 },
  { type: "Asfalt", c: 0.85, areal: 800 },
];

const PARKING_EXAMPLE: Omit<Surface, "id">[] = [
  { type: "Asfalt", c: 0.85, areal: 2000 },
  { type: "Tak",    c: 0.90, areal: 500  },
];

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

/* ── Manning: solve for D, return in mm ── */
function manningDiameter(Q_ls: number, n: number, S_promille: number): number {
  // Q in m³/s
  const Q = Q_ls / 1000;
  const S = S_promille / 1000;
  if (Q <= 0 || S <= 0) return 0;
  // Full-pipe: Q = (1/n) * (pi/4 * D^2) * (D/4)^(2/3) * sqrt(S)
  // => Q = (1/n) * (pi/4) * D^2 * D^(2/3) / 4^(2/3) * sqrt(S)
  // => Q = (1/n) * (pi/4) / 4^(2/3) * D^(8/3) * sqrt(S)
  // => D^(8/3) = Q * n * 4^(2/3) * 4 / (pi * sqrt(S))
  const coeff = (n * Math.pow(4, 2 / 3) * 4) / (Math.PI * Math.sqrt(S));
  const D = Math.pow(Q * coeff, 3 / 8);
  return D * 1000; // mm
}

function roundUpDiameter(d_mm: number): number {
  for (const std of STD_DIAMETERS) {
    if (std >= d_mm) return std;
  }
  return STD_DIAMETERS[STD_DIAMETERS.length - 1];
}

/* ── Main Component ── */
/* ── Kirpich Tc ── */
function kirpichTc(L_m: number, H_m: number): number {
  // Tc [min] = 0.0195 * L^0.77 * S^-0.385 where S = H/L (dimensionless)
  if (L_m <= 0 || H_m <= 0) return 0;
  const S = H_m / L_m;
  return 0.0195 * Math.pow(L_m, 0.77) * Math.pow(S, -0.385);
}

export default function OvervannKalkulator() {
  const [prosjekt, setProsjekt] = useState("");
  const [gjentaks, setGjentaks] = useState<number>(10);
  const [klimafaktor, setKlimafaktor] = useState(1.25);
  const [surfaces, setSurfaces] = useState<Surface[]>(() => DEFAULT_SURFACES.map(makeSurface));
  const [ledningsfall, setLedningsfall] = useState(5);
  const [pipeType, setPipeType] = useState("PVC");
  const [showCalc, setShowCalc] = useState(false);
  const [hydrated, setHydrated] = useState(false);
  /* Tc inputs */
  const [tcL, setTcL] = useState(200);   // lengde nedbørfelt [m]
  const [tcH, setTcH] = useState(10);    // høydeforskjell [m]
  const [showTc, setShowTc] = useState(false);

  const [user, setUser] = useState<User | null>(null);
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, setUser);
    return () => unsub();
  }, []);

  const draftData = useMemo(
    () => ({ prosjekt, gjentaks, klimafaktor, surfaces, ledningsfall, pipeType }),
    [prosjekt, gjentaks, klimafaktor, surfaces, ledningsfall, pipeType]
  );

  const handleDraftLoad = useCallback((draft: Partial<typeof draftData>) => {
    if (draft.prosjekt !== undefined) setProsjekt(draft.prosjekt);
    if (draft.gjentaks !== undefined) setGjentaks(draft.gjentaks);
    if (draft.klimafaktor !== undefined) setKlimafaktor(draft.klimafaktor);
    if (Array.isArray(draft.surfaces)) setSurfaces(draft.surfaces);
    if (draft.ledningsfall !== undefined) setLedningsfall(draft.ledningsfall);
    if (draft.pipeType !== undefined) setPipeType(draft.pipeType);
  }, []);

  const draftStatus: DraftStatus = useFirestoreDraft("overvann", user?.uid ?? null, draftData, handleDraftLoad);

  /* sessionStorage */
  useEffect(() => {
    try {
      const raw = sessionStorage.getItem("overvann-data");
      if (raw) {
        const saved = JSON.parse(raw);
        if (saved.prosjekt !== undefined) setProsjekt(saved.prosjekt);
        if (saved.gjentaks !== undefined) setGjentaks(saved.gjentaks);
        if (saved.klimafaktor !== undefined) setKlimafaktor(saved.klimafaktor);
        if (Array.isArray(saved.surfaces)) setSurfaces(saved.surfaces);
        if (saved.ledningsfall !== undefined) setLedningsfall(saved.ledningsfall);
        if (saved.pipeType !== undefined) setPipeType(saved.pipeType);
      }
    } catch {}
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try {
      sessionStorage.setItem(
        "overvann-data",
        JSON.stringify({ prosjekt, gjentaks, klimafaktor, surfaces, ledningsfall, pipeType })
      );
    } catch {}
  }, [prosjekt, gjentaks, klimafaktor, surfaces, ledningsfall, pipeType, hydrated]);

  /* Calculations */
  const I_base = IVF[gjentaks] ?? 130; // l/(s·ha)
  const I_design = I_base * klimafaktor;

  const surfaceContribs = useMemo(
    () =>
      surfaces.map((s) => ({
        ...s,
        q: (s.c * I_design * s.areal) / 10000, // l/s
      })),
    [surfaces, I_design]
  );

  const totalAreal = useMemo(() => surfaces.reduce((a, s) => a + s.areal, 0), [surfaces]);

  const compositeC = useMemo(() => {
    if (totalAreal === 0) return 0;
    const num = surfaces.reduce((a, s) => a + s.c * s.areal, 0);
    return num / totalAreal;
  }, [surfaces, totalAreal]);

  const qTotal = useMemo(
    () => (compositeC * I_design * totalAreal) / 10000,
    [compositeC, I_design, totalAreal]
  );

  const manningN = useMemo(
    () => PIPE_TYPES.find((p) => p.label === pipeType)?.n ?? 0.011,
    [pipeType]
  );
  const dCalc = useMemo(
    () => manningDiameter(qTotal, manningN, ledningsfall),
    [qTotal, manningN, ledningsfall]
  );
  const dStd = useMemo(() => roundUpDiameter(dCalc), [dCalc]);

  /* Surface mutations */
  const updateSurface = useCallback(
    (id: number, field: keyof Surface, value: string | number) => {
      setSurfaces((prev) =>
        prev.map((s) => {
          if (s.id !== id) return s;
          if (field === "type" && typeof value === "string") {
            return { ...s, type: value, c: cForType(value) };
          }
          return { ...s, [field]: value };
        })
      );
    },
    []
  );

  const addSurface = useCallback(() => {
    setSurfaces((prev) => [
      ...prev,
      makeSurface({ type: "Asfalt", c: 0.85, areal: 500 }),
    ]);
  }, []);

  const removeSurface = useCallback((id: number) => {
    setSurfaces((prev) => prev.filter((s) => s.id !== id));
  }, []);

  const loadExample = useCallback(() => {
    setProsjekt("Parkeringsplass-case");
    setGjentaks(20);
    setKlimafaktor(1.25);
    setSurfaces(PARKING_EXAMPLE.map(makeSurface));
    setTcL(300); setTcH(8);
  }, []);

  /* Tc */
  const tcMin  = kirpichTc(tcL, tcH);
  const tcS    = tcH / tcL;

  /* PDF */
  function eksporterPDF() {
    generateStandardPDF({
      title: "Overvann — Dimensjonering",
      standard: "SVV V110 / TEK17",
      prosjekt,
      keyResults: [
        { label: "Q total", value: `${qTotal.toFixed(2)} l/s` },
        { label: "Anbefalt rørdim.", value: `DN ${dStd} mm` },
        { label: `I (${gjentaks}-år × kf)`, value: `${I_design.toFixed(1)} l/(s·ha)` },
        { label: "Tc (Kirpich)", value: tcMin > 0 ? `${tcMin.toFixed(1)} min` : "—" },
      ],
      tables: [
        {
          title: "Nedbørsfelt",
          columns: ["Flatetype", "C [-]", "Areal (m²)", "Q (l/s)"],
          rows: surfaceContribs.map((s) => [s.type, s.c.toFixed(3), s.areal, s.q.toFixed(2)]),
        },
        {
          title: "Rørdimensjonering",
          columns: ["Parameter", "Verdi"],
          rows: [
            ["Rørtype", pipeType],
            ["Ledningsfall S", `${ledningsfall} ‰`],
            ["Beregnet diameter", `${dCalc.toFixed(1)} mm`],
            ["Anbefalt DN", `DN ${dStd} mm`],
          ],
        },
      ],
    });
  }

  /* Pie chart data */
  const pieData = useMemo(
    () =>
      surfaces
        .filter((s) => s.areal > 0)
        .map((s) => ({ name: s.type, value: s.areal })),
    [surfaces]
  );

  /* Guide */
  const guide = (
    <>
      <GuideSection title="Rasjonell Metode">
        <p style={{ marginBottom: "0.5rem" }}>
          Den rasjonelle metoden beregner maksimal avrenning fra et nedbørsfelt basert på
          avrenningskoeffisient, nedbørintensitet og areal.
        </p>
        <p style={{ marginBottom: "0.5rem" }}>
          Metoden forutsetter at hele feltet bidrar simultant og er best egnet for urbane felt
          under ca. 1 km². Klimafaktoren korrigerer for fremtidig nedbørsøkning.
        </p>
        <p>Standard: <strong>SVV Håndbok V110</strong></p>
      </GuideSection>

      <GuideSection title="Formler">
        <GuideFormula>
          <div style={{ fontSize: "0.8125rem", color: "#005147", fontFamily: "monospace" }}>
            Q = C · i · A / 10 000
          </div>
          <div style={{ fontSize: "0.75rem", color: "#64748b", marginTop: "0.25rem" }}>
            Q [l/s], C [-], i [l/(s·ha)], A [m²]
          </div>
        </GuideFormula>
        <GuideFormula>
          <div style={{ fontSize: "0.8125rem", color: "#005147", fontFamily: "monospace" }}>
            Manning: Q = (1/n) · A · R^(2/3) · S^(1/2)
          </div>
          <div style={{ fontSize: "0.75rem", color: "#64748b", marginTop: "0.25rem" }}>
            Fullt rør: A = πD²/4, R = D/4
          </div>
        </GuideFormula>
      </GuideSection>

      <GuideSection title="TEK17 — Viktige krav">
        <p style={{ fontSize: "0.8125rem", color: "#334155" }}>
          Kritiske anlegg (underganger, pumpestasjoner m.m.) skal dimensjoneres for 100-årsregn
          iht. TEK17 §15-8. Klimafaktor anbefales 1.25 for de fleste norske forhold.
        </p>
      </GuideSection>

      <GuideExampleButton onClick={loadExample} label="Last inn Parkeringsplass-case" />
    </>
  );

  return (
    <EngineeringLayout
      title="Overvann — Dimensjonering"
      standard="SVV V110 / TEK17"
      category="Tekniske Beregninger"
      categoryHref="/kalkulatorer"
      guide={guide}
    >
      {/* ── Project fields ── */}
      <div style={S.card}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "0.75rem" }}>
          <p style={{ ...S.label, margin: 0 }}>Prosjektinformasjon</p>
          <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
          {user && draftStatus !== "idle" && (
            <span style={{ fontSize: "0.65rem", color: draftStatus === "saved" ? "#16a34a" : "#94a3b8", display: "flex", alignItems: "center", gap: "0.25rem" }}>
              <span className="material-symbols-outlined" style={{ fontSize: "13px" }}>
                {draftStatus === "saved" ? "cloud_done" : "cloud_sync"}
              </span>
              {draftStatus === "saving" ? "Lagrer kladd…" : "Kladd lagret"}
            </span>
          )}
          <button
            onClick={eksporterPDF}
            style={{
              ...S.btn,
              backgroundColor: "#723521",
              color: "#fff",
              display: "flex",
              alignItems: "center",
              gap: "0.375rem",
            }}
          >
            <span className="material-symbols-outlined" style={{ fontSize: "15px" }}>picture_as_pdf</span>
            PDF
          </button>
          </div>
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: "1rem" }}>
          <div style={{ gridColumn: "1 / -1" }}>
            <label style={S.label}>Prosjektnavn</label>
            <input
              type="text"
              value={prosjekt}
              onChange={(e) => setProsjekt(e.target.value)}
              placeholder="f.eks. Parkeringsplass Sentrum"
              style={S.input}
            />
          </div>
          <div>
            <label style={S.label}>Gjentaksintervall</label>
            <select
              value={gjentaks}
              onChange={(e) => setGjentaks(Number(e.target.value))}
              style={S.input}
            >
              {[2, 5, 10, 20, 50, 100].map((v) => (
                <option key={v} value={v}>{v} år</option>
              ))}
            </select>
          </div>
          <div>
            <label style={S.label}>Klimafaktor</label>
            <input
              type="number"
              step="0.05"
              min={1}
              value={klimafaktor}
              onChange={(e) => setKlimafaktor(parseFloat(e.target.value) || 1)}
              style={S.input}
            />
          </div>
          <div>
            <label style={S.label}>Nedbørintensitet</label>
            <div style={{
              padding: "0.4375rem 0.625rem",
              border: "1.5px solid #e2e8f0",
              borderRadius: "0.5rem",
              backgroundColor: "#f8fafc",
              fontSize: "0.875rem",
              color: "#005147",
              fontWeight: 700,
            }}>
              <span style={{ color: "#64748b", fontWeight: 400 }}>I = {I_base} × {klimafaktor} = </span>
              {I_design.toFixed(1)} l/(s·ha)
            </div>
          </div>
        </div>
      </div>

      {/* ── Nedbørsfelt table ── */}
      <div style={S.card}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "0.875rem" }}>
          <p style={{ ...S.label, margin: 0 }}>Nedbørsfelt</p>
          <button
            onClick={addSurface}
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
            Legg til flate
          </button>
        </div>

        <div style={{ overflowX: "auto" }}>
          <table style={{ width: "100%", borderCollapse: "collapse", minWidth: "480px" }}>
            <thead>
              <tr>
                <th style={{ ...S.thCell, width: "30%" }}>Flate-type</th>
                <th style={{ ...S.thCell, width: "15%" }}>C [-]</th>
                <th style={{ ...S.thCell, width: "25%" }}>Areal (m²)</th>
                <th style={{ ...S.thCell, width: "22%" }}>Bidrag Q (l/s)</th>
                <th style={{ ...S.thCell, width: "8%" }}></th>
              </tr>
            </thead>
            <tbody>
              {surfaceContribs.map((s) => (
                <tr key={s.id} style={{ borderBottom: "1px solid #f1f5f9" }}>
                  <td style={S.tdCell}>
                    <select
                      value={s.type}
                      onChange={(e) => updateSurface(s.id, "type", e.target.value)}
                      style={{ ...S.input, paddingRight: "0.25rem" }}
                    >
                      {SURFACE_TYPES.map((st) => (
                        <option key={st.label} value={st.label}>{st.label} (C={st.c})</option>
                      ))}
                    </select>
                  </td>
                  <td style={S.tdCell}>
                    <input
                      type="number"
                      step="0.01"
                      min={0}
                      max={1}
                      value={s.c}
                      onChange={(e) => updateSurface(s.id, "c", parseFloat(e.target.value) || 0)}
                      style={S.input}
                    />
                  </td>
                  <td style={S.tdCell}>
                    <input
                      type="number"
                      step={10}
                      min={0}
                      value={s.areal}
                      onChange={(e) => updateSurface(s.id, "areal", parseFloat(e.target.value) || 0)}
                      style={S.input}
                    />
                  </td>
                  <td style={S.tdCell}>
                    <input readOnly value={s.q.toFixed(2)} style={S.inputReadonly} />
                  </td>
                  <td style={{ ...S.tdCell, textAlign: "center" }}>
                    <button
                      onClick={() => removeSurface(s.id)}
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
                      title="Fjern flate"
                    >
                      <span className="material-symbols-outlined" style={{ fontSize: "16px" }}>delete</span>
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr style={{ borderTop: "2px solid #e2e8f0", backgroundColor: "#f8fafc" }}>
                <td style={{ ...S.tdCell, fontWeight: 700, fontSize: "0.8125rem", color: "#005147", paddingLeft: "0.5rem" }}>
                  Totalt
                </td>
                <td style={{ ...S.tdCell, fontWeight: 700, fontSize: "0.8125rem", color: "#005147" }}>
                  C = {compositeC.toFixed(3)}
                </td>
                <td style={{ ...S.tdCell, fontWeight: 700, fontSize: "0.8125rem", color: "#334155" }}>
                  {totalAreal.toLocaleString("no")} m²
                </td>
                <td style={{ ...S.tdCell }}></td>
                <td></td>
              </tr>
            </tfoot>
          </table>
        </div>
      </div>

      {/* ── Q total result ── */}
      <div style={{ ...S.card, borderLeft: "4px solid #005147" }}>
        <p style={{ ...S.label, marginBottom: "0.5rem" }}>Total avrenning Q</p>
        <p style={{ fontSize: "2.5rem", fontWeight: 800, color: "#005147", margin: 0, letterSpacing: "-0.03em" }}>
          {qTotal.toFixed(2)}{" "}
          <span style={{ fontSize: "1rem", fontWeight: 500, color: "#64748b" }}>l/s</span>
        </p>
        <p style={{ fontSize: "0.8125rem", color: "#64748b", marginTop: "0.375rem" }}>
          C_komp = {compositeC.toFixed(3)} · I = {I_design.toFixed(1)} l/(s·ha) · A = {totalAreal.toLocaleString("no")} m²
        </p>
      </div>

      {/* ── Manning pipe sizing ── */}
      <div style={S.card}>
        <p style={{ ...S.label, marginBottom: "0.875rem" }}>Rørdimensjonering (Manning)</p>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "1rem", marginBottom: "1rem" }}>
          <div>
            <label style={S.label}>Ledningsfall S (‰)</label>
            <input
              type="number"
              step={0.5}
              min={0.1}
              value={ledningsfall}
              onChange={(e) => setLedningsfall(parseFloat(e.target.value) || 1)}
              style={S.input}
            />
          </div>
          <div>
            <label style={S.label}>Rørtype (Manning n)</label>
            <select
              value={pipeType}
              onChange={(e) => setPipeType(e.target.value)}
              style={S.input}
            >
              {PIPE_TYPES.map((p) => (
                <option key={p.label} value={p.label}>{p.label} (n={p.n})</option>
              ))}
            </select>
          </div>
        </div>
        <div style={{ display: "flex", gap: "1.5rem", alignItems: "center", flexWrap: "wrap" }}>
          <div>
            <p style={S.label}>Beregnet D</p>
            <p style={{ fontSize: "1.25rem", fontWeight: 700, color: "#64748b", margin: 0 }}>
              {dCalc.toFixed(1)} mm
            </p>
          </div>
          <div>
            <p style={S.label}>Anbefalt standarddimensjon</p>
            <div style={{
              display: "inline-flex",
              alignItems: "center",
              gap: "0.5rem",
              backgroundColor: "rgba(0,81,71,0.08)",
              borderRadius: "0.625rem",
              padding: "0.5rem 1rem",
            }}>
              <span className="material-symbols-outlined" style={{ fontSize: "18px", color: "#005147" }}>
                radio_button_checked
              </span>
              <span style={{ fontSize: "1.5rem", fontWeight: 800, color: "#005147" }}>
                DN {dStd}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* ── Pie chart ── */}
      {/* ── Tc Kirpich ── */}
      <div style={S.card}>
        <button
          onClick={() => setShowTc((v) => !v)}
          style={{ width: "100%", background: "none", border: "none", cursor: "pointer", display: "flex", justifyContent: "space-between", alignItems: "center", padding: 0, fontFamily: "Manrope, sans-serif" }}
        >
          <span style={{ fontSize: "0.875rem", fontWeight: 700, color: "#005147" }}>
            Konsentrasjonstid T_c (Kirpich)
          </span>
          <span className="material-symbols-outlined" style={{ fontSize: "18px", color: "#005147" }}>
            {showTc ? "expand_less" : "expand_more"}
          </span>
        </button>
        {showTc && (
          <div style={{ marginTop: "1rem" }}>
            <p style={{ fontSize: "0.8125rem", color: "#64748b", marginBottom: "0.875rem" }}>
              Kirpich-formelen gir tid [min] fra nedbørens startpunkt til det hydrauliske målepunktet. Brukes til å velge riktig nedbørintensitet i rationell metode.
            </p>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "1rem", marginBottom: "1rem" }}>
              <div>
                <label style={S.label}>Lengde L (m) — nedbørfeltets lengde</label>
                <input type="number" step={10} min={1} value={tcL}
                  onChange={(e) => setTcL(parseFloat(e.target.value) || 1)}
                  style={S.input} />
              </div>
              <div>
                <label style={S.label}>Høydeforskjell H (m)</label>
                <input type="number" step={0.5} min={0.1} value={tcH}
                  onChange={(e) => setTcH(parseFloat(e.target.value) || 0.1)}
                  style={S.input} />
              </div>
            </div>
            <div style={{ display: "flex", gap: "1.5rem", alignItems: "center", flexWrap: "wrap", marginBottom: "1rem" }}>
              <div>
                <p style={S.label}>Helning S = H/L</p>
                <p style={{ fontSize: "1rem", fontWeight: 700, color: "#005147", margin: 0 }}>{tcS.toFixed(4)}</p>
              </div>
              <div>
                <p style={S.label}>T_c (Kirpich)</p>
                <p style={{ fontSize: "1.75rem", fontWeight: 800, color: "#005147", margin: 0 }}>
                  {tcMin.toFixed(1)} <span style={{ fontSize: "0.875rem", fontWeight: 500, color: "#64748b" }}>min</span>
                </p>
              </div>
            </div>
            <BlockMath math={`T_c = 0{,}0195 \\cdot L^{0.77} \\cdot S^{-0.385} = 0{,}0195 \\cdot ${tcL}^{0.77} \\cdot ${tcS.toFixed(4)}^{-0.385} = ${tcMin.toFixed(2)}\\,\\text{min}`} />
            <p style={{ fontSize: "0.75rem", color: "#94a3b8", marginTop: "0.5rem" }}>
              Kilde: Kirpich (1940) · SVV V110 · Enhet: minutter · S = gjennomsnittshelling [-]
            </p>
          </div>
        )}
      </div>

      {pieData.length > 0 && (
        <div style={S.card}>
          <p style={{ ...S.label, marginBottom: "0.875rem" }}>Arealfordeling etter flatetype</p>
          <ResponsiveContainer width="100%" height={220}>
            <PieChart>
              <Pie
                data={pieData}
                dataKey="value"
                nameKey="name"
                cx="50%"
                cy="50%"
                outerRadius={80}
                labelLine={false}
                // eslint-disable-next-line @typescript-eslint/no-explicit-any
                label={({ name, percent }: any) =>
                  (percent ?? 0) > 0.05 ? `${name ?? ""} ${((percent ?? 0) * 100).toFixed(0)}%` : ""
                }
              >
                {pieData.map((_, i) => (
                  <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />
                ))}
              </Pie>
              <Tooltip
                // eslint-disable-next-line @typescript-eslint/no-explicit-any
                formatter={(val: any) => [`${Number(val ?? 0).toLocaleString("no")} m²`, "Areal"]}
                contentStyle={{ fontFamily: "Manrope, sans-serif", fontSize: "0.8125rem" }}
              />
              <Legend wrapperStyle={{ fontFamily: "Manrope, sans-serif", fontSize: "0.8125rem" }} />
            </PieChart>
          </ResponsiveContainer>
        </div>
      )}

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
            <p style={{
              fontSize: "0.6875rem",
              fontWeight: 700,
              letterSpacing: "0.07em",
              textTransform: "uppercase",
              color: "#64748b",
              marginBottom: "0.5rem",
            }}>
              Steg 1 — Nedbørintensitet
            </p>
            <BlockMath
              math={`i_{design} = I_{${gjentaks}\\text{-år}} \\times k_f = ${I_base} \\times ${klimafaktor} = ${I_design.toFixed(1)}\\,\\text{l/(s·ha)}`}
            />

            <p style={{
              fontSize: "0.6875rem",
              fontWeight: 700,
              letterSpacing: "0.07em",
              textTransform: "uppercase",
              color: "#64748b",
              marginTop: "1rem",
              marginBottom: "0.5rem",
            }}>
              Steg 2 — Sammensatt avrenningskoeffisient
            </p>
            <BlockMath
              math={`C_{komp} = \\frac{\\sum C_i A_i}{\\sum A_i} = \\frac{${surfaces.map((s) => `${s.c} \\times ${s.areal}`).join(" + ")}}{${totalAreal}} = ${compositeC.toFixed(3)}`}
            />

            <p style={{
              fontSize: "0.6875rem",
              fontWeight: 700,
              letterSpacing: "0.07em",
              textTransform: "uppercase",
              color: "#64748b",
              marginTop: "1rem",
              marginBottom: "0.5rem",
            }}>
              Steg 3 — Total avrenning Q
            </p>
            <BlockMath
              math={`Q = \\frac{C_{komp} \\cdot i \\cdot A}{10\\,000} = \\frac{${compositeC.toFixed(3)} \\times ${I_design.toFixed(1)} \\times ${totalAreal}}{10\\,000} = ${qTotal.toFixed(2)}\\,\\text{l/s}`}
            />

            <p style={{
              fontSize: "0.6875rem",
              fontWeight: 700,
              letterSpacing: "0.07em",
              textTransform: "uppercase",
              color: "#64748b",
              marginTop: "1rem",
              marginBottom: "0.5rem",
            }}>
              Steg 4 — Manning rørdimensjonering
            </p>
            <BlockMath
              math={`Q = \\frac{1}{n} \\cdot \\frac{\\pi D^2}{4} \\cdot \\left(\\frac{D}{4}\\right)^{2/3} \\cdot \\sqrt{S}`}
            />
            <BlockMath
              math={`D_{beregnet} = ${dCalc.toFixed(1)}\\,\\text{mm} \\Rightarrow D_{standard} = \\text{DN }${dStd}\\,\\text{mm}`}
            />
          </div>
        )}
      </div>
    </EngineeringLayout>
  );
}
