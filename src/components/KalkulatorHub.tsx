"use client";
import { useState, useEffect } from "react";
import { useSearchParams, useRouter, usePathname } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import { InlineMath, BlockMath } from "react-katex";
import dynamic from "next/dynamic";

import StandardPERTKalkulator from "./calculators/StandardPERTKalkulator";
import AvansertPERTKalkulator from "./calculators/AvansertPERTKalkulator";
import EVMKalkulator from "./calculators/EVMKalkulator";
import KostnadstabellHMS from "./calculators/KostnadstabellHMS";
import UverdiKalkulator from "./calculators/UverdiKalkulator";

function Skeleton({ height }: { height: number }) {
  return <div className="bento-skeleton" style={{ height }} />;
}

const CPMKalkulator = dynamic(() => import("./calculators/CPMKalkulator"), {
  ssr: false,
  loading: () => <Skeleton height={500} />,
});
const EventTreeCalculator = dynamic(() => import("./calculators/EventTreeCalculator"), {
  ssr: false,
  loading: () => <Skeleton height={400} />,
});
const SKurveGraf = dynamic(() => import("./calculators/SKurveGraf"), {
  ssr: false,
  loading: () => <Skeleton height={380} />,
});
const LOHKalkulator = dynamic(() => import("./calculators/LOHKalkulator"), {
  ssr: false,
  loading: () => <Skeleton height={400} />,
});

// ── Faner ─────────────────────────────────────────────────────────────────────
const TABS = [
  { id: "prosjekt",    label: "Prosjektstyring",    icon: "business_center" },
  { id: "hms",         label: "HMS & Risiko",        icon: "shield" },
  { id: "byggteknikk", label: "Byggteknikk & ENØK",  icon: "foundation" },
] as const;

type TabId = typeof TABS[number]["id"];

// ── Info-panel (teori per kalkulator) ────────────────────────────────────────
function InfoPanel({ open, onClose, title, children }: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: React.ReactNode;
}) {
  if (!open) return null;
  return (
    <div
      style={{
        position: "fixed", inset: 0, zIndex: 999,
        display: "flex", alignItems: "flex-end", justifyContent: "center",
        backgroundColor: "rgba(0,0,0,0.35)",
        padding: "1rem",
      }}
      onClick={onClose}
    >
      <motion.div
        initial={{ y: 40, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        exit={{ y: 40, opacity: 0 }}
        transition={{ type: "spring", stiffness: 400, damping: 30 }}
        onClick={(e) => e.stopPropagation()}
        style={{
          backgroundColor: "var(--color-surface-lowest)",
          borderRadius: "1.5rem 1.5rem 0 0",
          padding: "1.5rem",
          width: "100%",
          maxWidth: "48rem",
          maxHeight: "70vh",
          overflowY: "auto",
          boxShadow: "0 -8px 40px rgba(23,28,31,0.15)",
        }}
      >
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "1rem" }}>
          <h3 style={{ fontSize: "1rem", fontWeight: 800, color: "var(--color-on-surface)", letterSpacing: "-0.01em" }}>
            {title}
          </h3>
          <button
            onClick={onClose}
            style={{ background: "none", border: "none", cursor: "pointer", padding: "0.25rem", display: "flex", color: "var(--color-outline)" }}
          >
            <span className="material-symbols-outlined" style={{ fontSize: "1.25rem" }}>close</span>
          </button>
        </div>
        <div style={{ fontSize: "0.8125rem", color: "var(--color-on-surface-variant)", lineHeight: 1.8 }}>
          {children}
        </div>
      </motion.div>
    </div>
  );
}

// ── Kalkulator-kort ───────────────────────────────────────────────────────────
function KalkKort({
  icon, title, infoTitle, infoContent, children, fullWidth = false,
}: {
  icon: string;
  title: string;
  infoTitle: string;
  infoContent: React.ReactNode;
  children: React.ReactNode;
  fullWidth?: boolean;
}) {
  const [infoOpen, setInfoOpen] = useState(false);

  return (
    <>
      <div
        className="card"
        style={{
          gridColumn: fullWidth ? "1 / -1" : undefined,
          position: "relative",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: "0.5rem", marginBottom: "1.25rem" }}>
          <span className="material-symbols-outlined" style={{ color: "var(--color-primary)", fontSize: "1.125rem" }}>
            {icon}
          </span>
          <p className="section-label" style={{ flex: 1 }}>{title}</p>
          <button
            onClick={() => setInfoOpen(true)}
            title="Teori og forklaring"
            style={{
              background: "none", border: "none", cursor: "pointer", padding: "0.25rem",
              borderRadius: "0.5rem", display: "flex", alignItems: "center",
              color: "var(--color-outline)",
              transition: "color 120ms",
            }}
            onMouseEnter={(e) => (e.currentTarget.style.color = "var(--color-primary)")}
            onMouseLeave={(e) => (e.currentTarget.style.color = "var(--color-outline)")}
            aria-label={`Teori: ${title}`}
          >
            <span className="material-symbols-outlined" style={{ fontSize: "1.125rem" }}>info</span>
          </button>
        </div>
        {children}
      </div>

      <AnimatePresence>
        {infoOpen && (
          <InfoPanel open={infoOpen} onClose={() => setInfoOpen(false)} title={infoTitle}>
            {infoContent}
          </InfoPanel>
        )}
      </AnimatePresence>
    </>
  );
}

// ── Info-innhold per kalkulator ───────────────────────────────────────────────
const INFO = {
  stdPERT: (
    <div>
      <p><strong>Standard PERT — Beta-distribusjon</strong></p>
      <div style={{ margin: "0.75rem 0" }}>
        <BlockMath math="T_e = \frac{L + 4T + H}{6}" />
      </div>
      <p>L = optimistisk estimat (P10), T = mest sannsynlig (modus), H = pessimistisk estimat (P90).</p>
      <p style={{ marginTop: "0.5rem" }}>Standardavvik: <InlineMath math="\sigma = (H - L) / 6" /></p>
      <p style={{ marginTop: "0.5rem" }}>Brukes i prosjektplanlegging etter NS-EN ISO 21500:2021.</p>
    </div>
  ),
  advPERT: (
    <div>
      <p><strong>Avansert PERT — P1/P99-metoden</strong></p>
      <div style={{ margin: "0.75rem 0" }}>
        <BlockMath math="T_e = \frac{P_1 + 2{,}9 \cdot M + P_{99}}{4{,}9}" />
      </div>
      <p><InlineMath math="P_1" /> = 1-persentil (≈ −3σ), <InlineMath math="P_{99}" /> = 99-persentil (≈ +3σ).</p>
      <p style={{ marginTop: "0.5rem" }}>Fanger 98 % av usikkerheten mot standard PERT sine 80 %. Gir mer konservative og realistiske estimater for store prosjekter.</p>
    </div>
  ),
  cpm: (
    <div>
      <p><strong>Critical Path Method (CPM)</strong></p>
      <p style={{ marginTop: "0.5rem" }}>CPM identifiserer den lengste avhengighetssekvensen i et prosjektnettverk — den kritiske linjen.</p>
      <p style={{ marginTop: "0.5rem" }}>
        Float (slack) = <InlineMath math="LS - ES = LF - EF" />
      </p>
      <p style={{ marginTop: "0.5rem" }}>Aktiviteter med float = 0 er på kritisk linje. Forsinkelse her forskyver hele prosjektleveransen.</p>
    </div>
  ),
  evm: (
    <div>
      <p><strong>Earned Value Management (EVM)</strong></p>
      <div style={{ margin: "0.75rem 0" }}>
        <BlockMath math="\text{SPI} = \frac{EV}{PV} \quad \text{CPI} = \frac{EV}{AC}" />
      </div>
      <p>EV = opptjent verdi, PV = planlagt verdi, AC = faktiske kostnader.</p>
      <p style={{ marginTop: "0.5rem" }}>SPI &lt; 1 = bak fremdriftsplan. CPI &lt; 1 = kostnadsoverskridelse.</p>
      <p style={{ marginTop: "0.5rem" }}>Kilde: NS-EN ISO 21508:2018</p>
    </div>
  ),
  eta: (
    <div>
      <p><strong>Hendelsestre-analyse (ETA)</strong></p>
      <p style={{ marginTop: "0.5rem" }}>ETA starter med en initialhendelse og følger mulige konsekvenser gjennom barrierer.</p>
      <div style={{ margin: "0.75rem 0" }}>
        <BlockMath math="P_{utfall} = P_{init} \cdot \prod_{i} P_{barriere_i}" />
      </div>
      <p>Sannsynligheten <InlineMath math="P_{svikt}" /> beregnes som produktet av alle barriere-sannsynligheter og kobles til risikomatrisen.</p>
    </div>
  ),
  risiko: (
    <div>
      <p><strong>Risikomatrise NS 5815</strong></p>
      <div style={{ margin: "0.75rem 0" }}>
        <BlockMath math="R = S \times K" />
      </div>
      <p>S = Sannsynlighet (1–5), K = Konsekvens (1–5).</p>
      <p style={{ marginTop: "0.5rem" }}>R ≤ 4: Lav · R 5–8: Middels · R 9–12: Betydelig · R 13–16: Høy · R 17–25: Kritisk</p>
    </div>
  ),
  kostnad: (
    <div>
      <p><strong>Kostnadsberegning med risikoavsetning</strong></p>
      <p style={{ marginTop: "0.5rem" }}>Tabellen beregner forventet kostnad <InlineMath math="T_e" /> for hvert HMS-tiltak ved hjelp av PERT-formel.</p>
      <div style={{ margin: "0.75rem 0" }}>
        <BlockMath math="\text{Risikoavsetning} = T_e - M" />
      </div>
      <p>Positiv risikoavsetning betyr at den forventede kostnaden er høyere enn mest sannsynlig — reflekterer reell usikkerhet.</p>
    </div>
  ),
  loh: (
    <div>
      <p><strong>Dimensjonerende avrenning — Rasjonell metode</strong></p>
      <div style={{ margin: "0.75rem 0" }}>
        <BlockMath math="Q_{dim} = C \cdot i \cdot A \cdot k_f" />
      </div>
      <p>C = avrenningskoeffisient (0–1), i = regnintensitet (l/s·daa), A = nedbørsfelt (daa), k_f = klimafaktor.</p>
      <p style={{ marginTop: "0.5rem" }}>Brukes for dimensjonering av overvannssystemer etter NVE-veileder og NS-EN 752.</p>
    </div>
  ),
  skurve: (
    <div>
      <p><strong>S-kurve — kumulativ kostnad (Sigmoidmodell)</strong></p>
      <div style={{ margin: "0.75rem 0" }}>
        <BlockMath math="C(t) = \frac{B}{1 + e^{-k(t - t_0)}}" />
      </div>
      <p>B = totalbudsjett, k = stigningsfaktor, t₀ = infleksjonspunkt.</p>
      <p style={{ marginTop: "0.5rem" }}>Modellerer kumulativ kostnad som en S-formet kurve. Brukes i EVM og prosjektøkonomi etter NS-EN ISO 21508:2018.</p>
    </div>
  ),
  uverdi: (
    <div>
      <p><strong>U-verdi (varmetransmisjon) — NS-EN ISO 6946</strong></p>
      <div style={{ margin: "0.75rem 0" }}>
        <BlockMath math="U = \frac{1}{R_{si} + \sum_i \frac{d_i}{\lambda_i} + R_{se}}" />
      </div>
      <p><InlineMath math="d_i" /> = tykkelse (m), <InlineMath math="\lambda_i" /> = varmekonduktivitet (W/mK).</p>
      <p style={{ marginTop: "0.5rem" }}>Standardverdier: <InlineMath math="R_{si} = 0{,}13" /> (innvendig), <InlineMath math="R_{se} = 0{,}04" /> (utvendig) m²K/W.</p>
      <p style={{ marginTop: "0.5rem" }}>TEK17 krav yttervegg: U ≤ 0,22 W/m²K. Tak/gulv: U ≤ 0,18 W/m²K.</p>
    </div>
  ),
};

// ── Hoved-komponent ───────────────────────────────────────────────────────────
export default function KalkulatorHub() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();

  const tabFromUrl = searchParams.get("tab") as TabId | null;
  const validTab = TABS.find((t) => t.id === tabFromUrl) ? tabFromUrl! : "prosjekt";
  const [activeTab, setActiveTab] = useState<TabId>(validTab);

  // Sync if URL changes externally (back/forward)
  useEffect(() => {
    if (validTab !== activeTab) setActiveTab(validTab);
  }, [validTab]); // eslint-disable-line

  function handleTabChange(tabId: TabId) {
    setActiveTab(tabId);
    router.replace(`${pathname}?tab=${tabId}`, { scroll: false });
  }

  return (
    <div style={{ padding: "1.5rem", maxWidth: "1400px", margin: "0 auto" }}>

      {/* Side-header */}
      <div style={{ marginBottom: "2rem" }}>
        <div style={{ display: "flex", alignItems: "center", gap: "0.75rem", marginBottom: "0.375rem" }}>
          <div style={{
            width: "2.5rem", height: "2.5rem", borderRadius: "0.875rem",
            background: "linear-gradient(135deg, #005147, #4e8f87)",
            display: "flex", alignItems: "center", justifyContent: "center",
            boxShadow: "0 4px 12px rgba(0,81,71,0.25)", flexShrink: 0,
          }}>
            <span className="material-symbols-outlined" style={{ color: "white", fontSize: "1.25rem" }}>calculate</span>
          </div>
          <h1 style={{ fontSize: "1.75rem", fontWeight: 800, letterSpacing: "-0.03em", color: "var(--color-on-surface)", lineHeight: 1 }}>
            Kalkulatorer
          </h1>
        </div>
        <p style={{ fontSize: "0.875rem", color: "var(--color-on-surface-variant)", paddingLeft: "3.25rem" }}>
          Alle verktøy samlet — trykk ℹ for teori og formelgjennomgang
        </p>
      </div>

      {/* Tab-switcher */}
      <div style={{
        display: "flex", gap: "0.25rem",
        backgroundColor: "var(--color-surface-low)",
        borderRadius: "1rem",
        padding: "0.3rem",
        marginBottom: "2rem",
        width: "fit-content",
        flexWrap: "wrap",
      }}>
        {TABS.map((tab) => (
          <button
            key={tab.id}
            onClick={() => handleTabChange(tab.id)}
            style={{
              position: "relative",
              padding: "0.5rem 1rem",
              borderRadius: "0.75rem",
              border: "none",
              background: "none",
              cursor: "pointer",
              fontFamily: "Manrope, sans-serif",
              fontSize: "0.875rem",
              fontWeight: 600,
              color: activeTab === tab.id ? "var(--color-primary)" : "var(--color-on-surface-variant)",
              transition: "color 200ms",
              display: "flex",
              alignItems: "center",
              gap: "0.375rem",
              zIndex: 1,
            }}
          >
            {activeTab === tab.id && (
              <motion.div
                layoutId="tab-pill"
                style={{
                  position: "absolute", inset: 0,
                  backgroundColor: "var(--color-surface-lowest)",
                  borderRadius: "0.75rem",
                  boxShadow: "0 2px 8px rgba(0,81,71,0.12)",
                  zIndex: -1,
                }}
                transition={{ type: "spring", stiffness: 500, damping: 35 }}
              />
            )}
            <span className="material-symbols-outlined" style={{ fontSize: "1rem" }}>{tab.icon}</span>
            {tab.label}
          </button>
        ))}
      </div>

      {/* Tab-innhold */}
      <AnimatePresence mode="wait">
        <motion.div
          key={activeTab}
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -8 }}
          transition={{ type: "spring", stiffness: 400, damping: 30 }}
        >
          {activeTab === "prosjekt" && (
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 28rem), 1fr))", gap: "1.5rem" }}>
              <KalkKort icon="bar_chart" title="Standard PERT" infoTitle="Standard PERT — Beta-distribusjon" infoContent={INFO.stdPERT}>
                <StandardPERTKalkulator />
              </KalkKort>

              <KalkKort icon="stacked_line_chart" title="Avansert PERT (P₁/P₉₉)" infoTitle="Avansert PERT — P1/P99-metoden" infoContent={INFO.advPERT}>
                <AvansertPERTKalkulator />
              </KalkKort>

              <KalkKort icon="schedule" title="EVM — SPI (Fremdriftsindeks)" infoTitle="EVM — Earned Value Management" infoContent={INFO.evm}>
                <EVMKalkulator kortId="SPI" />
              </KalkKort>

              <KalkKort icon="savings" title="EVM — CPI (Kostnadsindeks)" infoTitle="EVM — Earned Value Management" infoContent={INFO.evm}>
                <EVMKalkulator kortId="CPI" />
              </KalkKort>

              <KalkKort icon="account_tree" title="CPM — Kritisk linje" infoTitle="Critical Path Method (CPM)" infoContent={INFO.cpm} fullWidth>
                <CPMKalkulator />
              </KalkKort>

              <KalkKort icon="show_chart" title="S-kurve: kumulativ kostnad" infoTitle="S-kurve — Sigmoidmodell" infoContent={INFO.skurve} fullWidth>
                <SKurveGraf />
              </KalkKort>
            </div>
          )}

          {activeTab === "hms" && (
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 28rem), 1fr))", gap: "1.5rem" }}>
              <KalkKort icon="account_tree" title="Hendelsestre-kalkulator (ETA)" infoTitle="Hendelsestre-analyse (ETA)" infoContent={INFO.eta} fullWidth>
                <EventTreeCalculator />
              </KalkKort>

              <KalkKort icon="grid_on" title="Risikomatrise (S × K)" infoTitle="Risikomatrise NS 5815" infoContent={INFO.risiko}>
                <RisikomatriseStandalone />
              </KalkKort>

              <KalkKort icon="calculate" title="Kostnadsberegning & risikoavsetning" infoTitle="HMS-kostnader med PERT-formel" infoContent={INFO.kostnad} fullWidth>
                <KostnadstabellHMS />
              </KalkKort>
            </div>
          )}

          {activeTab === "byggteknikk" && (
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 28rem), 1fr))", gap: "1.5rem" }}>
              <KalkKort icon="water_drop" title="LOH — Dimensjonerende avrenning (Q_dim)" infoTitle="Rasjonell metode (LOH)" infoContent={INFO.loh}>
                <LOHKalkulator />
              </KalkKort>

              <KalkKort icon="layers" title="U-verdi (lag-for-lag)" infoTitle="U-verdi beregning (NS-EN ISO 6946)" infoContent={INFO.uverdi}>
                <UverdiKalkulator />
              </KalkKort>
            </div>
          )}
        </motion.div>
      </AnimatePresence>
    </div>
  );
}

// ── Standalone risikomatrise (uten ETA-kobling) ────────────────────────────────
const COLS = [1, 2, 3, 4, 5];
const ROWS = [5, 4, 3, 2, 1];
function riskColor(r: number) {
  if (r <= 4) return "#c8e6c9";
  if (r <= 8) return "#fff9c4";
  if (r <= 12) return "#ffe0b2";
  if (r <= 16) return "#ffccbc";
  return "#ef9a9a";
}
function riskTextColor(r: number) {
  if (r <= 4) return "#1b5e20";
  if (r <= 8) return "#f57f17";
  if (r <= 12) return "#e65100";
  if (r <= 16) return "#bf360c";
  return "#b71c1c";
}
function riskLabel(r: number) {
  if (r <= 4) return "Lav";
  if (r <= 8) return "Middels";
  if (r <= 12) return "Betydelig";
  if (r <= 16) return "Høy";
  return "Kritisk";
}

function RisikomatriseStandalone() {
  const [S, setS] = useState<number | null>(null);
  const [K, setK] = useState<number | null>(null);
  const r = S && K ? S * K : null;
  return (
    <div>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "0.75rem", marginBottom: "1rem" }}>
        {([["S", "Sannsynlighet", S, setS], ["K", "Konsekvens", K, setK]] as const).map(([sym, label, val, set]) => (
          <div key={sym}>
            <p className="section-label" style={{ marginBottom: "0.375rem" }}>{label} ({sym})</p>
            <div style={{ display: "flex", gap: "0.25rem" }}>
              {COLS.map((v) => (
                <button key={v} onClick={() => (set as (n: number | null) => void)(val === v ? null : v)}
                  style={{ flex: 1, padding: "0.5rem 0.25rem", borderRadius: "0.5rem", border: "none", cursor: "pointer", fontFamily: "Manrope, sans-serif", fontWeight: 800, fontSize: "0.875rem", backgroundColor: val === v ? "var(--color-primary)" : "var(--color-secondary-container)", color: val === v ? "white" : "var(--color-on-surface-variant)", transition: "all 120ms" }}>
                  {v}
                </button>
              ))}
            </div>
          </div>
        ))}
      </div>
      <div style={{ overflowX: "auto", marginBottom: "1rem" }}>
        <table style={{ borderCollapse: "separate", borderSpacing: "3px", width: "100%", tableLayout: "fixed" }}>
          <thead>
            <tr>
              <th style={{ fontSize: "0.6rem", color: "var(--color-outline)", textAlign: "right", width: "36px", padding: "0.2rem" }}>S↓/K→</th>
              {COLS.map((k) => <th key={k} style={{ fontSize: "0.65rem", fontWeight: 700, color: K === k ? "var(--color-primary)" : "var(--color-on-surface-variant)", textAlign: "center" }}>K{k}</th>)}
            </tr>
          </thead>
          <tbody>
            {ROWS.map((s) => (
              <tr key={s}>
                <td style={{ fontSize: "0.65rem", fontWeight: S === s ? 800 : 700, color: S === s ? "var(--color-primary)" : "var(--color-on-surface-variant)", textAlign: "right", paddingRight: "0.375rem" }}>S{s}</td>
                {COLS.map((k) => {
                  const risk = s * k;
                  const hl = S === s && K === k;
                  return (
                    <td key={k} style={{ backgroundColor: riskColor(risk), borderRadius: "0.375rem", textAlign: "center", padding: "0.375rem 0.125rem", fontWeight: 800, fontSize: "0.75rem", color: riskTextColor(risk), outline: hl ? `3px solid ${riskTextColor(risk)}` : S === s ? "1px solid rgba(0,81,71,0.3)" : "none", transform: hl ? "scale(1.1)" : "scale(1)", transition: "all 150ms", opacity: S === s ? 1 : 0.75 }}>
                      {risk}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {r !== null && S && K && (
        <div style={{ padding: "0.875rem 1rem", backgroundColor: riskColor(r), borderRadius: "0.75rem", borderLeft: `4px solid ${riskTextColor(r)}` }}>
          <BlockMath math={`R = ${S} \\times ${K} = ${r}`} />
          <p style={{ fontSize: "0.875rem", fontWeight: 700, color: riskTextColor(r) }}>{riskLabel(r)} risiko</p>
        </div>
      )}
      {!S && !K && (
        <p style={{ fontSize: "0.8125rem", color: "var(--color-outline)", textAlign: "center", padding: "0.5rem 0" }}>Velg S og K for å beregne R</p>
      )}
      <p style={{ fontSize: "0.65rem", color: "var(--color-outline)", marginTop: "0.625rem" }}>NS 5815:2006 · R = S × K</p>
    </div>
  );
}
