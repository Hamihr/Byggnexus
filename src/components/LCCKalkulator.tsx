"use client";
import { useState, useMemo, useEffect, useCallback } from "react";
import { BlockMath, InlineMath } from "react-katex";
import { generateStandardPDF } from "@/lib/pdfUtils";
import EngineeringLayout, {
  GuideSection,
  GuideFormula,
  GuideExampleButton,
} from "@/components/layout/EngineeringLayout";
import { onAuthStateChanged, type User } from "firebase/auth";
import { auth } from "@/lib/firebase";
import { useFirestoreDraft, type DraftStatus } from "@/hooks/useFirestoreDraft";

// ─── Typer ───────────────────────────────────────────────────────────────────

interface Inputs {
  investering: string;     // I  [kr]
  besparelse: string;      // B  [kr/år]
  rente: string;           // r  [%]
  energiprisvekst: string; // p  [%]
  periode: string;         // n  [år]
  vedlikehold: string;     // V  [kr/år]
  restverdi: string;       // RV [kr]
}

const EKSEMPEL: Inputs = {
  investering: "80000",
  besparelse: "6000",
  rente: "6",
  energiprisvekst: "2",
  periode: "20",
  vedlikehold: "500",
  restverdi: "5000",
};

const TOM: Inputs = {
  investering: "",
  besparelse: "",
  rente: "6",
  energiprisvekst: "2",
  periode: "20",
  vedlikehold: "0",
  restverdi: "0",
};

// ─── Hjelpefunksjoner ─────────────────────────────────────────────────────────

function fmt(v: number, desimaler = 0): string {
  return v.toLocaleString("nb-NO", {
    minimumFractionDigits: desimaler,
    maximumFractionDigits: desimaler,
  });
}

function fmtKr(v: number): string {
  return fmt(v, 0) + " kr";
}

// ─── Beregningskjerne ─────────────────────────────────────────────────────────

interface Resultat {
  rEff: number;
  AF: number;
  NV_B: number;
  NV_V: number;
  NV_RV: number;
  NNV: number;
  tilbakebetalingstid: number | null;
}

function beregn(inp: Inputs): Resultat | null {
  const I  = parseFloat(inp.investering);
  const B  = parseFloat(inp.besparelse);
  const r  = parseFloat(inp.rente) / 100;
  const p  = parseFloat(inp.energiprisvekst) / 100;
  const n  = parseFloat(inp.periode);
  const V  = parseFloat(inp.vedlikehold) || 0;
  const RV = parseFloat(inp.restverdi) || 0;

  if ([I, B, r, n].some(isNaN) || I <= 0 || B < 0 || n <= 0 || r < 0) return null;

  const rEff = Math.max(r - p, 0.001); // minst 0,1 % for å unngå div-0

  // Annuitetsfaktor
  const AF = ((Math.pow(1 + rEff, n) - 1) / (rEff * Math.pow(1 + rEff, n)));

  const NV_B  = B * AF;
  const NV_V  = V * AF;
  const NV_RV = RV / Math.pow(1 + rEff, n);
  const NNV   = NV_B - I - NV_V + NV_RV;

  // Enkel tilbakebetalingstid (nominell, uten diskontering)
  const nettoPerÅr = B - V;
  const tilbakebetalingstid = nettoPerÅr > 0 ? I / nettoPerÅr : null;

  return { rEff, AF, NV_B, NV_V, NV_RV, NNV, tilbakebetalingstid };
}

// ─── Input-felt ───────────────────────────────────────────────────────────────

function InputRad({
  label, enhet, value, onChange, hint,
}: {
  label: string; enhet: string; value: string;
  onChange: (v: string) => void; hint?: string;
}) {
  return (
    <div style={{ marginBottom: "0.75rem" }}>
      <label style={{ display: "block", fontSize: "0.75rem", fontWeight: 700, color: "#334155", marginBottom: "0.25rem" }}>
        {label}
        {hint && <span style={{ fontWeight: 400, color: "#94a3b8", marginLeft: "0.4rem" }}>{hint}</span>}
      </label>
      <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
        <input
          type="number"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          style={{
            flex: 1, padding: "0.5rem 0.625rem",
            borderRadius: "0.5rem", border: "1.5px solid rgba(0,81,71,0.2)",
            fontSize: "0.875rem", fontFamily: "Manrope, sans-serif",
            outline: "none", backgroundColor: "white",
          }}
        />
        <span style={{ fontSize: "0.75rem", color: "#64748b", minWidth: "2.5rem" }}>{enhet}</span>
      </div>
    </div>
  );
}

// ─── Beregningssteg (pedagogisk) ─────────────────────────────────────────────

function BeregningSteg({ steg, formel, resultat, notat }: {
  steg: string; formel: string; resultat: string; notat?: string;
}) {
  return (
    <div style={{
      backgroundColor: "#f8fffe", border: "1px solid rgba(0,81,71,0.1)",
      borderRadius: "0.75rem", padding: "0.875rem 1rem", marginBottom: "0.625rem",
    }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: "0.5rem", flexWrap: "wrap" }}>
        <div style={{ fontSize: "0.7rem", fontWeight: 700, color: "#005147", textTransform: "uppercase", letterSpacing: "0.06em", marginBottom: "0.25rem" }}>
          {steg}
        </div>
        <div style={{ fontWeight: 800, fontSize: "0.875rem", color: "#005147", textAlign: "right" }}>
          {resultat}
        </div>
      </div>
      <div style={{ fontSize: "0.8rem", color: "#475569", overflowX: "auto" }}>
        <BlockMath math={formel} />
      </div>
      {notat && <div style={{ fontSize: "0.7rem", color: "#94a3b8", marginTop: "0.25rem" }}>{notat}</div>}
    </div>
  );
}

// ─── Hoved-komponent ─────────────────────────────────────────────────────────

export default function LCCKalkulator() {
  const [inp, setInp] = useState<Inputs>(TOM);
  const [prosjektnavn, setProsjektnavn] = useState("");
  const [ansvarlig, setAnsvarlig] = useState("");

  function set(key: keyof Inputs) {
    return (v: string) => setInp((prev) => ({ ...prev, [key]: v }));
  }

  const res = useMemo(() => beregn(inp), [inp]);

  const [user, setUser] = useState<User | null>(null);
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, setUser);
    return () => unsub();
  }, []);

  const draftData = useMemo(() => ({ ...inp, prosjektnavn, ansvarlig }), [inp, prosjektnavn, ansvarlig]);
  const handleDraftLoad = useCallback((draft: Partial<Inputs & { prosjektnavn: string; ansvarlig: string }>) => {
    setInp((prev) => ({
      ...prev,
      ...(draft.investering !== undefined ? { investering: draft.investering } : {}),
      ...(draft.besparelse !== undefined ? { besparelse: draft.besparelse } : {}),
      ...(draft.rente !== undefined ? { rente: draft.rente } : {}),
      ...(draft.energiprisvekst !== undefined ? { energiprisvekst: draft.energiprisvekst } : {}),
      ...(draft.periode !== undefined ? { periode: draft.periode } : {}),
      ...(draft.vedlikehold !== undefined ? { vedlikehold: draft.vedlikehold } : {}),
      ...(draft.restverdi !== undefined ? { restverdi: draft.restverdi } : {}),
    }));
    if (typeof draft.prosjektnavn === "string") setProsjektnavn(draft.prosjektnavn);
    if (typeof draft.ansvarlig === "string") setAnsvarlig(draft.ansvarlig);
  }, []);
  const draftStatus: DraftStatus = useFirestoreDraft("lcc", user?.uid ?? null, draftData, handleDraftLoad);

  // ── PDF-eksport ─────────────────────────────────────────────────────────────
  function eksporterPDF() {
    if (!res) return;
    const I  = parseFloat(inp.investering) || 0;
    const B  = parseFloat(inp.besparelse)  || 0;
    const r  = parseFloat(inp.rente)       || 0;
    const p  = parseFloat(inp.energiprisvekst) || 0;
    const n  = parseFloat(inp.periode)     || 0;
    const V  = parseFloat(inp.vedlikehold) || 0;
    const RV = parseFloat(inp.restverdi)   || 0;

    generateStandardPDF({
      title: "LCC-Analyse",
      standard: "NS-EN 15459 · Finansdepartementet",
      prosjekt: prosjektnavn || undefined,
      ansvarlig: ansvarlig || undefined,
      orientation: "portrait",
      keyResults: [
        { label: "Netto nåverdi (NNV)", value: fmtKr(res.NNV) },
        { label: "NV besparelser",       value: fmtKr(res.NV_B) },
        ...(res.tilbakebetalingstid !== null
          ? [{ label: "Tilbakebetaling (nom.)", value: fmt(res.tilbakebetalingstid, 1) + " år" }]
          : []),
      ],
      tables: [
        {
          title: "Inndata",
          columns: ["Parameter", "Verdi"],
          rows: [
            ["Investeringskostnad (I)", fmtKr(I)],
            ["Årlig besparelse (B)", fmtKr(B) + "/år"],
            ["Kalkulasjonsrente (r)", fmt(r, 2) + " %"],
            ["Energiprisvekst (p)", fmt(p, 2) + " %"],
            ["Analyseperiode (n)", fmt(n, 0) + " år"],
            ["Vedlikehold/år (V)", fmtKr(V) + "/år"],
            ["Restverdi (RV)", fmtKr(RV)],
          ],
          columnStyles: {
            0: { halign: "left" as const },
            1: { halign: "right" as const },
          },
        },
        {
          title: "Beregningsresultater",
          columns: ["Størrelse", "Formel", "Verdi"],
          rows: [
            ["Effektiv rente r_eff", `r - p = ${fmt(r,2)}% - ${fmt(p,2)}%`, fmt(res.rEff * 100, 2) + " %"],
            ["Annuitetsfaktor (AF)", `((1+r_eff)^n - 1) / (r_eff × (1+r_eff)^n)`, fmt(res.AF, 3)],
            ["NV besparelser (NV_B)", `B × AF = ${fmtKr(B)} × ${fmt(res.AF,3)}`, fmtKr(res.NV_B)],
            ...(V > 0 ? [["NV vedlikehold (NV_V)", `V × AF = ${fmtKr(V)} × ${fmt(res.AF,3)}`, fmtKr(res.NV_V)]] : []),
            ...(RV > 0 ? [["NV restverdi (NV_RV)", `RV / (1+r_eff)^n`, fmtKr(res.NV_RV)]] : []),
            ["Netto nåverdi (NNV)", `NV_B - I${V > 0 ? " - NV_V" : ""}${RV > 0 ? " + NV_RV" : ""}`, fmtKr(res.NNV)],
          ] as [string, string, string][],
          columnStyles: {
            0: { halign: "left" as const },
            1: { halign: "left" as const },
            2: { halign: "right" as const },
          },
        },
      ],
    });
  }

  const guide = (
    <>
      <GuideSection title="LCC — Livssykluskostnad">
        LCC viser om et tiltak er lønnsomt over hele levetiden, ikke bare i dag.
        Nøkkelen er å sammenligne <strong>nåverdien</strong> av fremtidige besparelser
        med investeringen.
      </GuideSection>

      <GuideSection title="Nåverdi-formel">
        <GuideFormula>
          <BlockMath math={String.raw`NV = B \cdot \frac{(1+r_{eff})^n - 1}{r_{eff} \cdot (1+r_{eff})^n}`} />
        </GuideFormula>
        <p style={{ fontSize: "0.75rem", color: "#64748b", lineHeight: 1.6 }}>
          B = besparelse/år · r<sub>eff</sub> = effektiv rente · n = år
        </p>
      </GuideSection>

      <GuideSection title="Effektiv kalkulasjonsrente">
        <GuideFormula>
          <BlockMath math={String.raw`r_{eff} = r - p`} />
        </GuideFormula>
        Med energiprisvekst p = 2 % og r = 6 % gir r<sub>eff</sub> = 4 %.
        Høyere energiprisvekst = tiltaket ser mer lønnsomt ut.
      </GuideSection>

      <GuideSection title="Lønnsomhetskriterium">
        <GuideFormula>
          <BlockMath math={String.raw`NNV = NV_B - I - NV_V + NV_{RV} > 0`} />
        </GuideFormula>
        Positivt NNV → lønnsomt. Jo høyere NNV, desto bedre.
      </GuideSection>

      <GuideSection title="Typiske kalkulasjonsrenter">
        <table style={{ width: "100%", fontSize: "0.75rem", borderCollapse: "collapse" }}>
          <tbody>
            {[
              ["Offentlige bygg (staten)", "4 %"],
              ["Private prosjekter", "6–10 %"],
              ["ENØK-analyser", "r − p (eff.)"],
            ].map(([k, v]) => (
              <tr key={k} style={{ borderBottom: "1px solid rgba(0,0,0,0.05)" }}>
                <td style={{ padding: "0.25rem 0", color: "#475569" }}>{k}</td>
                <td style={{ padding: "0.25rem 0", fontWeight: 700, textAlign: "right" }}>{v}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </GuideSection>

      <GuideExampleButton onClick={() => setInp(EKSEMPEL)} label="Last inn eksempel (vindu 80 000 kr)" />
    </>
  );

  return (
    <EngineeringLayout
      title="LCC-Kalkulator"
      subtitle="Lønnsomhetsvurdering av energitiltak med nåverdimetoden"
      standard="NS-EN 15459 · Finansdepartementet"
      category="ENØK & Bygningsfysikk"
      categoryHref="/kategori/enok"
      guide={guide}
    >
      {/* ── Inputpanel ── */}
      <div style={{
        backgroundColor: "white", borderRadius: "1rem",
        border: "1.5px solid rgba(0,81,71,0.12)",
        padding: "1.5rem 1.5rem 1rem", marginBottom: "1.25rem",
      }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "1rem" }}>
          <p style={{ fontSize: "0.6875rem", fontWeight: 700, letterSpacing: "0.07em", textTransform: "uppercase", color: "#005147", margin: 0 }}>
            Inndata
          </p>
          {user && draftStatus !== "idle" && (
            <span style={{ fontSize: "0.65rem", color: draftStatus === "saved" ? "#16a34a" : "#94a3b8", display: "flex", alignItems: "center", gap: "0.25rem" }}>
              <span className="material-symbols-outlined" style={{ fontSize: "13px" }}>
                {draftStatus === "saved" ? "cloud_done" : "cloud_sync"}
              </span>
              {draftStatus === "saving" ? "Lagrer kladd…" : "Kladd lagret"}
            </span>
          )}
        </div>

        {/* Metadata */}
        <div style={{ display: "flex", gap: "1.5rem", marginBottom: "1.25rem", flexWrap: "wrap" }}>
          {[
            { label: "Prosjektnavn", value: prosjektnavn, setter: setProsjektnavn, placeholder: "Navn på prosjekt…" },
            { label: "Ansvarlig",    value: ansvarlig,    setter: setAnsvarlig,    placeholder: "Navn på ansvarlig…" },
          ].map(({ label, value, setter, placeholder }) => (
            <div key={label} style={{ flex: 1, minWidth: "180px" }}>
              <label style={{ fontSize: "0.625rem", fontWeight: 700, letterSpacing: "0.07em", textTransform: "uppercase" as const, color: "#64748b", display: "block", marginBottom: "0.25rem" }}>
                {label}
              </label>
              <input
                type="text"
                value={value}
                onChange={(e) => setter(e.target.value)}
                placeholder={placeholder}
                style={{ width: "100%", background: "none", border: "none", borderBottom: "1.5px solid rgba(0,81,71,0.2)", fontSize: "0.875rem", fontFamily: "Manrope, sans-serif", color: "#1e293b", outline: "none", padding: "0.25rem 0", transition: "border-color 150ms" }}
                onFocus={(e) => (e.currentTarget.style.borderBottomColor = "#005147")}
                onBlur={(e)  => (e.currentTarget.style.borderBottomColor = "rgba(0,81,71,0.2)")}
              />
            </div>
          ))}
        </div>

        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "0 1.5rem" }}>
          <div>
            <InputRad label="Investeringskostnad" enhet="kr" value={inp.investering} onChange={set("investering")} hint="(I)" />
            <InputRad label="Årlig besparelse" enhet="kr/år" value={inp.besparelse} onChange={set("besparelse")} hint="(B)" />
            <InputRad label="Kalkulasjonsrente" enhet="%" value={inp.rente} onChange={set("rente")} hint="(r)" />
            <InputRad label="Energiprisvekst" enhet="%" value={inp.energiprisvekst} onChange={set("energiprisvekst")} hint="(p)" />
          </div>
          <div>
            <InputRad label="Analyseperiode" enhet="år" value={inp.periode} onChange={set("periode")} hint="(n)" />
            <InputRad label="Vedlikehold per år" enhet="kr/år" value={inp.vedlikehold} onChange={set("vedlikehold")} hint="(V)" />
            <InputRad label="Restverdi ved levetidsslutt" enhet="kr" value={inp.restverdi} onChange={set("restverdi")} hint="(RV)" />
          </div>
        </div>
      </div>

      {/* ── Resultater ── */}
      {res && (
        <>
          {/* Hovedresultat */}
          <div style={{
            backgroundColor: res.NNV >= 0 ? "#e6f4f0" : "#fff1f2",
            border: `2px solid ${res.NNV >= 0 ? "#005147" : "#f43f5e"}`,
            borderRadius: "1rem", padding: "1.25rem 1.5rem",
            marginBottom: "1.25rem", display: "flex", alignItems: "center", gap: "1.25rem",
          }}>
            <span className="material-symbols-outlined" style={{
              fontSize: "2.5rem", color: res.NNV >= 0 ? "#005147" : "#f43f5e",
            }}>
              {res.NNV >= 0 ? "check_circle" : "cancel"}
            </span>
            <div>
              <div style={{ fontSize: "0.75rem", fontWeight: 700, color: "#64748b", textTransform: "uppercase", letterSpacing: "0.06em" }}>
                Netto nåverdi (NNV)
              </div>
              <div style={{ fontSize: "1.75rem", fontWeight: 800, color: res.NNV >= 0 ? "#005147" : "#f43f5e", letterSpacing: "-0.03em" }}>
                {fmtKr(res.NNV)}
              </div>
              <div style={{ fontSize: "0.8125rem", color: "#64748b", marginTop: "0.125rem" }}>
                {res.NNV >= 0
                  ? "Tiltaket er lønnsomt — besparelsene overstiger investeringen."
                  : "Tiltaket er ikke lønnsomt med disse forutsetningene."}
              </div>
            </div>
          </div>

          {/* Nøkkeltall */}
          <div style={{
            display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(140px, 1fr))",
            gap: "0.625rem", marginBottom: "1.25rem",
          }}>
            {[
              { label: "Effektiv rente", value: fmt(res.rEff * 100, 2) + " %", icon: "percent" },
              { label: "Annuitetsfaktor", value: fmt(res.AF, 3), icon: "functions" },
              { label: "NV besparelser", value: fmtKr(res.NV_B), icon: "savings" },
              { label: "NV vedlikehold", value: fmtKr(res.NV_V), icon: "build" },
              { label: "NV restverdi", value: fmtKr(res.NV_RV), icon: "recycling" },
              ...(res.tilbakebetalingstid !== null
                ? [{ label: "Tilbakebetaling (nom.)", value: fmt(res.tilbakebetalingstid, 1) + " år", icon: "schedule" }]
                : []),
            ].map(({ label, value, icon }) => (
              <div key={label} style={{
                backgroundColor: "white", border: "1.5px solid rgba(0,81,71,0.1)",
                borderRadius: "0.75rem", padding: "0.75rem 0.875rem",
              }}>
                <div style={{ display: "flex", alignItems: "center", gap: "0.375rem", marginBottom: "0.25rem" }}>
                  <span className="material-symbols-outlined" style={{ fontSize: "0.875rem", color: "#005147" }}>{icon}</span>
                  <span style={{ fontSize: "0.65rem", fontWeight: 700, color: "#64748b", textTransform: "uppercase", letterSpacing: "0.05em" }}>{label}</span>
                </div>
                <div style={{ fontWeight: 800, fontSize: "0.9375rem", color: "#1e293b" }}>{value}</div>
              </div>
            ))}
          </div>

          {/* Pedagogisk beregningsgang */}
          <div style={{
            backgroundColor: "white", borderRadius: "1rem",
            border: "1.5px solid rgba(0,81,71,0.12)", padding: "1.25rem 1.5rem",
          }}>
            <p style={{ fontSize: "0.6875rem", fontWeight: 700, letterSpacing: "0.07em", textTransform: "uppercase", color: "#005147", marginBottom: "1rem" }}>
              Beregningsgang — steg for steg
            </p>

            {(() => {
              const I  = parseFloat(inp.investering);
              const B  = parseFloat(inp.besparelse);
              const r  = parseFloat(inp.rente);
              const p  = parseFloat(inp.energiprisvekst);
              const n  = parseFloat(inp.periode);
              const V  = parseFloat(inp.vedlikehold) || 0;
              const RV = parseFloat(inp.restverdi)   || 0;
              const rEff = res.rEff;
              const AF   = res.AF;

              return (
                <>
                  <BeregningSteg
                    steg="Steg 1 — Effektiv kalkulasjonsrente"
                    formel={String.raw`r_{eff} = r - p = ${r}\% - ${p}\% = ${fmt(rEff * 100, 2)}\%`}
                    resultat={fmt(rEff * 100, 2) + " %"}
                    notat="Energiprisvekst reduserer effektiv rente og gjør fremtidige besparelser mer verdt."
                  />
                  <BeregningSteg
                    steg="Steg 2 — Annuitetsfaktor"
                    formel={String.raw`AF = \frac{(1+${fmt(rEff, 4)})^{${n}} - 1}{${fmt(rEff, 4)} \cdot (1+${fmt(rEff, 4)})^{${n}}} = ${fmt(AF, 3)}`}
                    resultat={fmt(AF, 3)}
                    notat="Konverterer jevne fremtidige kontantstrømmer til nåverdi."
                  />
                  <BeregningSteg
                    steg="Steg 3 — Nåverdi av besparelser"
                    formel={String.raw`NV_B = B \cdot AF = ${fmt(B)} \cdot ${fmt(AF, 3)} = ${fmt(res.NV_B, 0)} \text{ kr}`}
                    resultat={fmtKr(res.NV_B)}
                  />
                  {V > 0 && (
                    <BeregningSteg
                      steg="Steg 4 — Nåverdi av vedlikeholdskostnader"
                      formel={String.raw`NV_V = V \cdot AF = ${fmt(V)} \cdot ${fmt(AF, 3)} = ${fmt(res.NV_V, 0)} \text{ kr}`}
                      resultat={fmtKr(res.NV_V)}
                    />
                  )}
                  {RV > 0 && (
                    <BeregningSteg
                      steg={V > 0 ? "Steg 5 — Nåverdi av restverdi" : "Steg 4 — Nåverdi av restverdi"}
                      formel={String.raw`NV_{RV} = \frac{RV}{(1+r_{eff})^n} = \frac{${fmt(RV)}}{(1+${fmt(rEff, 4)})^{${n}}} = ${fmt(res.NV_RV, 0)} \text{ kr}`}
                      resultat={fmtKr(res.NV_RV)}
                    />
                  )}
                  <BeregningSteg
                    steg="Siste steg — Netto nåverdi"
                    formel={String.raw`NNV = NV_B - I${V > 0 ? ` - NV_V` : ""}${RV > 0 ? ` + NV_{RV}` : ""} = ${fmt(res.NV_B, 0)} - ${fmt(I, 0)}${V > 0 ? ` - ${fmt(res.NV_V, 0)}` : ""}${RV > 0 ? ` + ${fmt(res.NV_RV, 0)}` : ""} = ${fmt(res.NNV, 0)} \text{ kr}`}
                    resultat={fmtKr(res.NNV)}
                    notat={res.NNV >= 0 ? "NNV > 0 → Tiltaket er lønnsomt." : "NNV < 0 → Tiltaket er ikke lønnsomt med disse forutsetningene."}
                  />
                </>
              );
            })()}
          </div>
        </>
      )}

      {!res && (
        <div style={{
          textAlign: "center", padding: "3rem 2rem", color: "#94a3b8",
          backgroundColor: "white", borderRadius: "1rem",
          border: "1.5px dashed rgba(0,81,71,0.15)",
        }}>
          <span className="material-symbols-outlined" style={{ fontSize: "3rem", display: "block", marginBottom: "0.75rem" }}>
            calculate
          </span>
          Fyll inn investeringskostnad, besparelse og periode for å starte beregningen.
        </div>
      )}

      {res && (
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
      )}
    </EngineeringLayout>
  );
}
