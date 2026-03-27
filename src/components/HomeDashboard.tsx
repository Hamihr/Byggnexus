"use client";
import { useState } from "react";
import Link from "next/link";
import dynamic from "next/dynamic";
import PERTCalculator from "./PERTCalculator";
import VisBeregning from "./VisBeregning";

const EVMTrendGraf = dynamic(() => import("./EVMTrendGraf"), {
  ssr: false,
  loading: () => <Skeleton height={480} />,
});

const LOHKalkulator = dynamic(() => import("./LOHKalkulator"), {
  ssr: false,
  loading: () => <Skeleton height={440} />,
});

// ── Lazy-loaded tunge komponenter (grafer og matrise) ─────────────────────────

function Skeleton({ height }: { height: number }) {
  return <div className="bento-skeleton" style={{ height }} />;
}

const SKurveGraf = dynamic(() => import("./SKurveGraf"), {
  ssr: false,
  loading: () => <Skeleton height={340} />,
});

const RisikomatriseInteraktiv = dynamic(() => import("./RisikomatriseInteraktiv"), {
  ssr: false,
  loading: () => <Skeleton height={280} />,
});

// ── Typer ─────────────────────────────────────────────────────────────────────

interface Kategori {
  id: string;
  label: string;
  icon: string;
  description: string;
}

interface Props {
  categories: Kategori[];
  articleCounts: Record<string, number>;
  totalArticles: number;
}

// ── EVM-hjelpefunksjoner ──────────────────────────────────────────────────────

function safePositive(s: string): number | null {
  const n = parseFloat(s.replace(",", "."));
  return isFinite(n) && n > 0 ? n : null;
}

function indexFarge(v: number | null): string {
  if (v === null) return "var(--color-outline)";
  if (v >= 1.05) return "#1b5e20";
  if (v >= 0.95) return "#f57f17";
  return "var(--color-error)";
}

function indexBg(v: number | null): string {
  if (v === null) return "var(--color-surface-low)";
  if (v >= 1.05) return "#c8e6c9";
  if (v >= 0.95) return "#fff9c4";
  return "var(--color-error-container)";
}

function indexStatus(v: number | null): string {
  if (v === null) return "Fyll inn verdier";
  if (v >= 1.05) return "Foran plan";
  if (v >= 0.95) return "Innenfor toleranse";
  return "Bak plan – tiltak vurderes";
}

function fmtNO(n: number): string {
  return n.toLocaleString("nb-NO", { maximumFractionDigits: 2 });
}

// ── EVM KPI-kort (SPI / CPI) ─────────────────────────────────────────────────

function EVMKort({
  kortId,
  tittel,
  nevnerLabel,
  nevnerKey,
  initialEv = "",
  initialNevner = "",
}: {
  kortId: "SPI" | "CPI";
  tittel: string;
  nevnerLabel: string;
  nevnerKey: "PV" | "AC";
  initialEv?: string;
  initialNevner?: string;
}) {
  const [ev, setEv] = useState(initialEv);
  const [nevner, setNevner] = useState(initialNevner);

  const evNum = safePositive(ev);
  const nevnerNum = safePositive(nevner);
  const index = evNum && nevnerNum ? evNum / nevnerNum : null;

  return (
    <div
      style={{
        backgroundColor: "var(--color-surface-lowest)",
        borderRadius: "1.5rem",
        padding: "1.5rem",
        boxShadow: "var(--shadow-card)",
        display: "flex",
        flexDirection: "column",
        gap: "1rem",
        height: "100%",
      }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: "0.75rem" }}>
        <div
          style={{
            width: "2.5rem",
            height: "2.5rem",
            borderRadius: "0.75rem",
            backgroundColor: "var(--color-secondary-container)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            flexShrink: 0,
          }}
        >
          <span
            className="material-symbols-outlined"
            style={{ color: "var(--color-primary)", fontSize: "1.25rem" }}
          >
            {kortId === "SPI" ? "schedule" : "savings"}
          </span>
        </div>
        <div>
          <p className="section-label" style={{ marginBottom: 0 }}>
            {kortId} ({kortId === "SPI" ? "Fremdriftsindeks" : "Kostnadsindeks"})
          </p>
          <h3
            style={{
              fontSize: "0.9375rem",
              fontWeight: 700,
              color: "var(--color-on-surface)",
              letterSpacing: "-0.01em",
            }}
          >
            {tittel}
          </h3>
        </div>
      </div>

      {/* Indeksvisning */}
      <div
        style={{
          padding: "1.25rem 1rem",
          borderRadius: "1rem",
          backgroundColor: indexBg(index),
          textAlign: "center",
        }}
      >
        <p
          style={{
            fontSize: "2.5rem",
            fontWeight: 800,
            color: indexFarge(index),
            lineHeight: 1,
            fontVariantNumeric: "tabular-nums",
          }}
        >
          {index !== null ? index.toFixed(2) : "—"}
        </p>
        <p
          style={{
            fontSize: "0.75rem",
            fontWeight: 600,
            color: indexFarge(index),
            marginTop: "0.375rem",
          }}
        >
          {indexStatus(index)}
        </p>
      </div>

      {/* Inndatafelt */}
      <div style={{ display: "flex", flexDirection: "column", gap: "0.625rem" }}>
        <div>
          <label className="section-label" style={{ display: "block", marginBottom: "0.25rem" }}>
            EV – Opptjent verdi (kr)
          </label>
          <input
            type="number"
            value={ev}
            onChange={(e) => setEv(e.target.value)}
            placeholder="f.eks. 850 000"
            className="input-field"
            min="0"
          />
        </div>
        <div>
          <label className="section-label" style={{ display: "block", marginBottom: "0.25rem" }}>
            {nevnerKey} – {nevnerLabel} (kr)
          </label>
          <input
            type="number"
            value={nevner}
            onChange={(e) => setNevner(e.target.value)}
            placeholder="f.eks. 1 000 000"
            className="input-field"
            min="0"
          />
        </div>
      </div>

      <VisBeregning label="Vis beregning">
        <p>
          <strong>Formel:</strong> {kortId} = EV / {nevnerKey}
        </p>
        {index !== null && evNum && nevnerNum ? (
          <>
            <p>
              {kortId} = {fmtNO(evNum)} / {fmtNO(nevnerNum)}
            </p>
            <p style={{ marginTop: "0.5rem", fontWeight: 700, color: "var(--color-primary)" }}>
              {kortId} = {index.toFixed(3)}
            </p>
            <p style={{ marginTop: "0.5rem" }}>
              {kortId === "SPI"
                ? index >= 1
                  ? "SPI ≥ 1,0 — Prosjektet leverer mer enn planlagt fremdrift."
                  : "SPI < 1,0 — Prosjektet henger etter fremdriftsplan."
                : index >= 1
                ? "CPI ≥ 1,0 — Kostnader er under kontroll."
                : "CPI < 1,0 — Kostnadsoverskridelse registrert. Tiltak anbefales."}
            </p>
          </>
        ) : (
          <p>Fyll inn EV og {nevnerKey} over for å se trinnvis beregning.</p>
        )}
      </VisBeregning>
    </div>
  );
}

// ── Coming Soon-kort ──────────────────────────────────────────────────────────

function ComingSoonKort({
  icon,
  tittel,
  beskrivelse,
  accent,
}: {
  icon: string;
  tittel: string;
  beskrivelse: string;
  accent: string;
}) {
  return (
    <div
      style={{
        backgroundColor: "var(--color-surface-lowest)",
        borderRadius: "1.5rem",
        padding: "1.75rem",
        boxShadow: "var(--shadow-card)",
        opacity: 0.72,
        position: "relative",
        overflow: "hidden",
      }}
    >
      {/* Dekorativ gradient-bue i hjørnet */}
      <div
        style={{
          position: "absolute",
          top: "-1.5rem",
          right: "-1.5rem",
          width: "6rem",
          height: "6rem",
          borderRadius: "9999px",
          background: `radial-gradient(circle, ${accent}22 0%, transparent 70%)`,
        }}
      />

      <div style={{ display: "flex", alignItems: "flex-start", gap: "1rem" }}>
        <div
          style={{
            width: "2.75rem",
            height: "2.75rem",
            borderRadius: "0.875rem",
            backgroundColor: `${accent}18`,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            flexShrink: 0,
          }}
        >
          <span
            className="material-symbols-outlined"
            style={{ color: accent, fontSize: "1.375rem" }}
          >
            {icon}
          </span>
        </div>
        <div style={{ flex: 1 }}>
          <div
            style={{ display: "flex", alignItems: "center", gap: "0.625rem", marginBottom: "0.5rem" }}
          >
            <h3
              style={{
                fontSize: "1rem",
                fontWeight: 700,
                color: "var(--color-on-surface)",
                letterSpacing: "-0.01em",
              }}
            >
              {tittel}
            </h3>
            <span
              style={{
                fontSize: "0.6rem",
                fontWeight: 700,
                padding: "0.2rem 0.5rem",
                borderRadius: "9999px",
                backgroundColor: "var(--color-surface-container)",
                color: "var(--color-outline)",
                textTransform: "uppercase",
                letterSpacing: "0.06em",
              }}
            >
              Kommer snart
            </span>
          </div>
          <p
            style={{
              fontSize: "0.8125rem",
              color: "var(--color-on-surface-variant)",
              lineHeight: 1.6,
            }}
          >
            {beskrivelse}
          </p>
        </div>
      </div>
    </div>
  );
}

// ── Hoveddashboard ────────────────────────────────────────────────────────────

export default function HomeDashboard({
  categories,
  articleCounts,
  totalArticles,
}: Props) {
  return (
    <div style={{ maxWidth: "80rem", margin: "0 auto", padding: "2.5rem 2rem 4rem" }}>

      {/* ── Hero ── */}
      <div style={{ marginBottom: "2.5rem" }}>
        <h1
          style={{
            fontSize: "2.5rem",
            fontWeight: 800,
            letterSpacing: "-0.025em",
            color: "var(--color-on-surface)",
            marginBottom: "0.5rem",
          }}
        >
          ByggNexus
        </h1>
        <p
          style={{
            fontSize: "1.0625rem",
            color: "var(--color-on-surface-variant)",
            maxWidth: "40rem",
            lineHeight: 1.6,
          }}
        >
          Interaktiv læringsportal for bygningsfysikk, overvannshåndtering, HMS og
          kostnadsestimering.
        </p>

        {/* Hurtigstatistikk */}
        <div
          style={{
            display: "flex",
            gap: "2rem",
            marginTop: "1.25rem",
            padding: "1.25rem 1.75rem",
            backgroundColor: "var(--color-surface-lowest)",
            borderRadius: "1rem",
            boxShadow: "var(--shadow-card)",
            width: "fit-content",
          }}
        >
          {[
            { val: totalArticles, label: "Artikler" },
            { val: categories.length, label: "Emner" },
            { val: 6, label: "Kalkulatorer" },
          ].map(({ val, label }) => (
            <div key={label}>
              <p
                style={{
                  fontSize: "1.75rem",
                  fontWeight: 800,
                  color: "var(--color-primary)",
                  lineHeight: 1,
                }}
              >
                {val}
              </p>
              <p style={{ fontSize: "0.75rem", color: "var(--color-outline)", marginTop: "0.25rem" }}>
                {label}
              </p>
            </div>
          ))}
        </div>
      </div>

      {/* ── Bento-grid ── */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(12, 1fr)",
          gap: "1.5rem",
          alignItems: "start",
        }}
      >
        {/* ── Rad 1: Kategori-kort (3 kol × 4) ── */}
        {categories.map((cat) => (
          <Link
            key={cat.id}
            href={`/kategori/${cat.id}`}
            className="bento-col-3"
            style={{ textDecoration: "none" }}
          >
            <div
              className="card"
              style={{ cursor: "pointer", height: "100%", transition: "box-shadow 200ms" }}
              onMouseEnter={(e) =>
                (e.currentTarget.style.boxShadow = "var(--shadow-card-hover)")
              }
              onMouseLeave={(e) =>
                (e.currentTarget.style.boxShadow = "var(--shadow-card)")
              }
            >
              <div
                style={{
                  width: "2.5rem",
                  height: "2.5rem",
                  borderRadius: "0.75rem",
                  backgroundColor: "var(--color-secondary-container)",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  marginBottom: "0.875rem",
                }}
              >
                <span
                  className="material-symbols-outlined"
                  style={{ color: "var(--color-primary)", fontSize: "1.25rem" }}
                >
                  {cat.icon}
                </span>
              </div>
              <h2
                style={{
                  fontSize: "0.9375rem",
                  fontWeight: 700,
                  color: "var(--color-on-surface)",
                  letterSpacing: "-0.01em",
                  marginBottom: "0.375rem",
                }}
              >
                {cat.label}
              </h2>
              <p
                style={{
                  fontSize: "0.8125rem",
                  color: "var(--color-on-surface-variant)",
                  lineHeight: 1.5,
                }}
              >
                {cat.description}
              </p>
              <p style={{ fontSize: "0.75rem", color: "var(--color-outline)", marginTop: "0.75rem" }}>
                {articleCounts[cat.id] ?? 0} artikler
              </p>
            </div>
          </Link>
        ))}

        {/* ── Rad 2: PERT-teori (4 kol) + Høyreskjev (8 kol) ── */}
        <div
          className="bento-col-4"
          style={{
            backgroundColor: "var(--color-surface-lowest)",
            borderRadius: "1.5rem",
            padding: "1.5rem",
            boxShadow: "var(--shadow-card)",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "0.75rem", marginBottom: "1rem" }}>
            <div
              style={{
                width: "2.5rem",
                height: "2.5rem",
                borderRadius: "0.75rem",
                backgroundColor: "var(--color-secondary-container)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <span
                className="material-symbols-outlined"
                style={{ color: "var(--color-primary)", fontSize: "1.25rem" }}
              >
                functions
              </span>
            </div>
            <h2
              style={{
                fontSize: "1rem",
                fontWeight: 700,
                color: "var(--color-on-surface)",
                letterSpacing: "-0.01em",
              }}
            >
              Teori: PERT-metodikk
            </h2>
          </div>
          <p
            style={{
              fontSize: "0.8125rem",
              color: "var(--color-on-surface-variant)",
              marginBottom: "1rem",
              lineHeight: 1.6,
            }}
          >
            Program Evaluation and Review Technique brukes for å beregne forventningsverdi
            under usikkerhet i byggeprosjekter.
          </p>
          <div
            style={{
              backgroundColor: "var(--color-surface-low)",
              borderRadius: "0.75rem",
              padding: "1.25rem",
              textAlign: "center",
            }}
          >
            <span
              style={{
                fontSize: "1.25rem",
                fontWeight: 800,
                color: "var(--color-primary)",
                fontFamily: "monospace",
                letterSpacing: "0.04em",
              }}
            >
              E = (L + 4T + H) / 6
            </span>
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(3, 1fr)",
                gap: "0.5rem",
                marginTop: "0.875rem",
              }}
            >
              {[
                ["L", "Lavt (P10)"],
                ["T", "Typisk"],
                ["H", "Høyt (P90)"],
              ].map(([sym, desc]) => (
                <div key={sym} style={{ textAlign: "center" }}>
                  <p style={{ fontSize: "0.875rem", fontWeight: 800, color: "var(--color-primary)" }}>
                    {sym}
                  </p>
                  <p style={{ fontSize: "0.7rem", color: "var(--color-outline)", marginTop: "0.125rem" }}>
                    {desc}
                  </p>
                </div>
              ))}
            </div>
          </div>
          <p style={{ fontSize: "0.65rem", color: "var(--color-outline)", marginTop: "0.875rem", borderTop: "1px solid rgba(188,201,198,0.15)", paddingTop: "0.5rem" }}>
            PERT/Beta-distribusjon · NS-EN ISO 21500:2021
          </p>
        </div>

        <div
          className="bento-col-8"
          style={{
            backgroundColor: "var(--color-surface-lowest)",
            borderRadius: "1.5rem",
            padding: "1.5rem",
            boxShadow: "var(--shadow-card)",
            display: "flex",
            gap: "2rem",
            alignItems: "center",
          }}
        >
          <div style={{ flex: 1 }}>
            <div style={{ display: "flex", alignItems: "center", gap: "0.75rem", marginBottom: "1rem" }}>
              <div
                style={{
                  width: "2.5rem",
                  height: "2.5rem",
                  borderRadius: "0.75rem",
                  backgroundColor: "rgba(146, 70, 40, 0.1)",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  flexShrink: 0,
                }}
              >
                <span
                  className="material-symbols-outlined"
                  style={{ color: "var(--color-tertiary)", fontSize: "1.25rem" }}
                >
                  analytics
                </span>
              </div>
              <h2
                style={{
                  fontSize: "1rem",
                  fontWeight: 700,
                  color: "var(--color-on-surface)",
                  letterSpacing: "-0.01em",
                }}
              >
                Viktig konsept: Høyreskjev fordeling
              </h2>
            </div>
            <p
              style={{
                fontSize: "0.8125rem",
                color: "var(--color-on-surface-variant)",
                lineHeight: 1.65,
              }}
            >
              I byggeprosjekter er risikoen for overskridelser <strong>større</strong> enn
              potensialet for besparelser. Dette gir en høyreskjev Beta-fordeling — den
              statistiske forventningsverdien E ligger alltid{" "}
              <strong>over typisk anslag T</strong>. Differansen (E − T) er prosjektets
              nødvendige risikoavsetning.
            </p>
          </div>
          {/* Symbolsk histogram */}
          <div
            style={{
              width: "9rem",
              flexShrink: 0,
              backgroundColor: "var(--color-surface-low)",
              borderRadius: "0.75rem",
              padding: "1rem 0.75rem 0.75rem",
              display: "flex",
              alignItems: "flex-end",
              gap: "0.3rem",
              height: "7rem",
            }}
          >
            {[22, 78, 55, 36, 22, 14].map((h, i) => (
              <div
                key={i}
                style={{
                  flex: 1,
                  height: `${h}%`,
                  backgroundColor: i === 1 ? "var(--color-primary)" : "var(--color-outline-variant)",
                  borderRadius: "0.2rem 0.2rem 0 0",
                  opacity: i === 1 ? 1 : 0.45,
                }}
              />
            ))}
          </div>
        </div>

        {/* ── Rad 3: SPI (6 kol) + CPI (6 kol) ── */}
        <div className="bento-col-6">
          <EVMKort
            kortId="SPI"
            tittel="Fremdriftsindeks"
            nevnerLabel="Planlagt verdi"
            nevnerKey="PV"
            initialEv="1040000"
            initialNevner="1000000"
          />
        </div>
        <div className="bento-col-6">
          <EVMKort
            kortId="CPI"
            tittel="Kostnadsindeks"
            nevnerLabel="Faktiske kostnader"
            nevnerKey="AC"
            initialEv="1040000"
            initialNevner="1130000"
          />
        </div>

        {/* ── Rad 3b: EVM Trend Graf (full bredde) ── */}
        <div className="bento-col-12 bento-tech-grid" style={{ backgroundColor: "var(--color-surface-lowest)", borderRadius: "1.5rem", padding: "1.5rem", boxShadow: "var(--shadow-card)" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: "1.25rem", flexWrap: "wrap", gap: "0.5rem" }}>
            <div>
              <h2 style={{ fontSize: "1.125rem", fontWeight: 800, letterSpacing: "-0.015em", color: "var(--color-on-surface)" }}>
                EVM-trend: S-kurve over tid
              </h2>
              <p style={{ fontSize: "0.8125rem", color: "var(--color-on-surface-variant)", marginTop: "0.25rem" }}>
                EV, PV og AC over 10 perioder — med SPI- og CPI-trendlinjer
              </p>
            </div>
            <span style={{ backgroundColor: "var(--color-secondary-container)", color: "var(--color-primary)", fontSize: "0.625rem", fontWeight: 700, padding: "0.25rem 0.625rem", borderRadius: "9999px", textTransform: "uppercase", letterSpacing: "0.08em" }}>
              Demo-data
            </span>
          </div>
          <EVMTrendGraf />
          <p style={{ fontSize: "0.65rem", color: "var(--color-outline)", marginTop: "0.875rem", borderTop: "1px solid rgba(188,201,198,0.15)", paddingTop: "0.5rem" }}>
            NS-EN ISO 21508:2018 · Earned Value Management i porteføljestyring
          </p>
        </div>

        {/* ── Rad 4: PERT-kalkulator (full bredde) ── */}
        <div className="bento-col-12">
          <div
            style={{
              backgroundColor: "var(--color-surface-lowest)",
              borderRadius: "1.5rem",
              padding: "1.5rem",
              boxShadow: "var(--shadow-card)",
            }}
          >
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                marginBottom: "1.25rem",
              }}
            >
              <h2
                style={{
                  fontSize: "1.125rem",
                  fontWeight: 800,
                  letterSpacing: "-0.015em",
                  color: "var(--color-on-surface)",
                }}
              >
                Trippelanslagskalkulator
              </h2>
              <span
                style={{
                  backgroundColor: "var(--color-primary)",
                  color: "white",
                  fontSize: "0.625rem",
                  fontWeight: 700,
                  padding: "0.25rem 0.625rem",
                  borderRadius: "9999px",
                  textTransform: "uppercase",
                  letterSpacing: "0.08em",
                }}
              >
                Verktøy
              </span>
            </div>
            <PERTCalculator />
          </div>
        </div>

        {/* ── Rad 5: S-kurve (8 kol) + Risikomatrise (4 kol) ── */}
        <div className="bento-skurve">
          <div
            style={{
              backgroundColor: "var(--color-surface-lowest)",
              borderRadius: "1.5rem",
              padding: "1.5rem",
              boxShadow: "var(--shadow-card)",
            }}
          >
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "flex-start",
                marginBottom: "1.25rem",
                flexWrap: "wrap",
                gap: "0.5rem",
              }}
            >
              <div>
                <h2
                  style={{
                    fontSize: "1.125rem",
                    fontWeight: 800,
                    letterSpacing: "-0.015em",
                    color: "var(--color-on-surface)",
                  }}
                >
                  S-kurve: kumulativ kostnad
                </h2>
                <p
                  style={{
                    fontSize: "0.8125rem",
                    color: "var(--color-on-surface-variant)",
                    marginTop: "0.25rem",
                  }}
                >
                  Interaktiv modell — juster budsjett, varighet og prosjekttype
                </p>
              </div>
              <span
                style={{
                  backgroundColor: "var(--color-primary)",
                  color: "white",
                  fontSize: "0.625rem",
                  fontWeight: 700,
                  padding: "0.25rem 0.625rem",
                  borderRadius: "9999px",
                  textTransform: "uppercase",
                  letterSpacing: "0.08em",
                }}
              >
                Interaktiv
              </span>
            </div>

            {/* S-kurve med horisontal scroll på mobil */}
            <div style={{ overflowX: "auto" }}>
              <SKurveGraf />
            </div>

            <VisBeregning label="Vis beregning (S-kurve)">
              <p>
                <strong>Kumulativ kostnadskurve — Sigmoidmodell:</strong>
              </p>
              <p style={{ marginTop: "0.375rem" }}>
                C(t) = Budget / (1 + e<sup>−k(t − t₀)</sup>)
              </p>
              <p style={{ marginTop: "0.5rem" }}>
                <strong>Parametere per prosjekttype:</strong>
              </p>
              <p>• Nybygg: k = 8, t₀ = 0,45</p>
              <p>• Rehabilitering: k = 10, t₀ = 0,35</p>
              <p>• Infrastruktur: k = 7, t₀ = 0,55</p>
              <p style={{ marginTop: "0.5rem" }}>
                <strong>Rigg og drift</strong> modelleres separat med k = 18, t₀ = 0,08
                for å gjenspeile høy innledende kostnad i oppstartsfasen.
              </p>
            </VisBeregning>
            <p style={{ fontSize: "0.65rem", color: "var(--color-outline)", marginTop: "0.875rem", borderTop: "1px solid rgba(188,201,198,0.15)", paddingTop: "0.5rem" }}>
              Sigmoidmodell · NS-EN ISO 21508:2018 · Prosjektøkonomi i bygg og anlegg
            </p>
          </div>
        </div>

        <div className="bento-risiko">
          <div
            style={{
              backgroundColor: "var(--color-surface-lowest)",
              borderRadius: "1.5rem",
              padding: "1.5rem",
              boxShadow: "var(--shadow-card)",
            }}
          >
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "flex-start",
                marginBottom: "1.25rem",
                flexWrap: "wrap",
                gap: "0.5rem",
              }}
            >
              <div>
                <h2
                  style={{
                    fontSize: "1.125rem",
                    fontWeight: 800,
                    letterSpacing: "-0.015em",
                    color: "var(--color-on-surface)",
                  }}
                >
                  HMS: Risikomatrise (5 × 5)
                </h2>
                <p
                  style={{
                    fontSize: "0.8125rem",
                    color: "var(--color-on-surface-variant)",
                    marginTop: "0.25rem",
                  }}
                >
                  Farger fra S × K — klikk celle for tiltak
                </p>
              </div>
              <span
                style={{
                  backgroundColor: "var(--color-secondary-container)",
                  color: "var(--color-primary)",
                  fontSize: "0.625rem",
                  fontWeight: 700,
                  padding: "0.25rem 0.625rem",
                  borderRadius: "9999px",
                  textTransform: "uppercase",
                  letterSpacing: "0.08em",
                }}
              >
                NS 5815
              </span>
            </div>

            <RisikomatriseInteraktiv />

            <VisBeregning label="Vis beregning (Risiko)">
              <p>
                <strong>Formel (NS 5815):</strong> R = S × K
              </p>
              <p style={{ marginTop: "0.375rem" }}>
                <strong>S</strong> = Sannsynlighet (1–5) · <strong>K</strong> = Konsekvens (1–5)
              </p>
              <p style={{ marginTop: "0.625rem" }}>
                <strong>Klassifikasjon (dynamisk fargelogikk):</strong>
              </p>
              <p>• R 1–4: Lav &nbsp;· R 5–8: Middels &nbsp;· R 9–12: Betydelig</p>
              <p>• R 13–16: Høy &nbsp;· R 17–25: Kritisk — stopp arbeid, SJA påkrevd</p>
            </VisBeregning>
            <p style={{ fontSize: "0.65rem", color: "var(--color-outline)", marginTop: "0.875rem", borderTop: "1px solid rgba(188,201,198,0.15)", paddingTop: "0.5rem" }}>
              NS 5815:2020 · Risikostyring i bygg og anlegg · AML § 3-1
            </p>
          </div>
        </div>

        {/* ── Rad 6: CPM (6 kol) + SJA Coming Soon (6 kol) ── */}
        <div className="bento-col-6">
          <Link href="/cpm" style={{ textDecoration: "none" }}>
            <div
              className="card"
              style={{ cursor: "pointer", height: "100%", transition: "box-shadow 200ms" }}
              onMouseEnter={(e) => (e.currentTarget.style.boxShadow = "var(--shadow-card-hover)")}
              onMouseLeave={(e) => (e.currentTarget.style.boxShadow = "var(--shadow-card)")}
            >
              <div style={{ display: "flex", alignItems: "flex-start", gap: "1rem" }}>
                <div style={{ width: "2.75rem", height: "2.75rem", borderRadius: "0.875rem", background: "linear-gradient(135deg, var(--color-primary), var(--color-primary-container))", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                  <span className="material-symbols-outlined" style={{ color: "white", fontSize: "1.375rem" }}>account_tree</span>
                </div>
                <div>
                  <div style={{ display: "flex", alignItems: "center", gap: "0.5rem", marginBottom: "0.375rem" }}>
                    <h3 style={{ fontSize: "1rem", fontWeight: 700, color: "var(--color-on-surface)", letterSpacing: "-0.01em" }}>CPM-kalkulator</h3>
                    <span style={{ fontSize: "0.6rem", fontWeight: 700, padding: "0.2rem 0.5rem", borderRadius: "9999px", backgroundColor: "var(--color-secondary-container)", color: "var(--color-primary)", textTransform: "uppercase", letterSpacing: "0.06em" }}>Nytt</span>
                  </div>
                  <p style={{ fontSize: "0.8125rem", color: "var(--color-on-surface-variant)", lineHeight: 1.6 }}>
                    Beregn kritisk sti, float og prosjektlengde. Gantt-diagram inkludert.
                  </p>
                  <p style={{ fontSize: "0.75rem", color: "var(--color-primary)", marginTop: "0.625rem", fontWeight: 600 }}>
                    Åpne kalkulator →
                  </p>
                </div>
              </div>
            </div>
          </Link>
        </div>
        <div className="bento-col-6">
          <ComingSoonKort
            icon="verified_user"
            tittel="SJA-generator"
            beskrivelse="Opprett, tiltaksvurder og eksporter formelle SJA-dokumenter som PDF."
            accent="var(--color-tertiary)"
          />
        </div>

        {/* ── Rad 7: LOH / Overvannskalkulator (full bredde) ── */}
        <div className="bento-col-12" style={{ backgroundColor: "#fdfcfb", borderRadius: "1.5rem", padding: "1.5rem", boxShadow: "var(--shadow-card)" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: "1.25rem", flexWrap: "wrap", gap: "0.5rem" }}>
            <div>
              <h2 style={{ fontSize: "1.125rem", fontWeight: 800, letterSpacing: "-0.015em", color: "var(--color-on-surface)" }}>
                Overvannskalkulator (LOH)
              </h2>
              <p style={{ fontSize: "0.8125rem", color: "var(--color-on-surface-variant)", marginTop: "0.25rem" }}>
                Dimensjonerende avrenning med den rasjonelle metoden — for overvannshåndtering i byggeprosjekter
              </p>
            </div>
            <span style={{ backgroundColor: "var(--color-secondary-container)", color: "var(--color-primary)", fontSize: "0.625rem", fontWeight: 700, padding: "0.25rem 0.625rem", borderRadius: "9999px", textTransform: "uppercase", letterSpacing: "0.08em" }}>
              NVE-metode
            </span>
          </div>
          <LOHKalkulator />
        </div>
      </div>

      {/* ── Ansvarsfraskrivelse ── */}
      <div
        style={{
          marginTop: "3rem",
          padding: "1rem 1.25rem",
          backgroundColor: "var(--color-surface-low)",
          borderRadius: "0.875rem",
          borderLeft: "3px solid var(--color-outline-variant)",
        }}
      >
        <p style={{ fontSize: "0.75rem", color: "var(--color-outline)", lineHeight: 1.7 }}>
          <strong style={{ color: "var(--color-on-surface-variant)" }}>Merk:</strong>{" "}
          Dette er et pedagogisk verktøy for studenter. Alle kritiske beregninger i reelle
          prosjekter må kontrolleres mot gjeldende standarder og utføres av ansvarlig
          prosjekterende.
        </p>
      </div>

      {/* ── Footer (kun startsiden) ── */}
      <footer
        style={{
          marginTop: "2rem",
          paddingTop: "1.5rem",
          borderTop: "1px solid rgba(188, 201, 198, 0.2)",
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          flexWrap: "wrap",
          gap: "1rem",
        }}
      >
        <p style={{ fontSize: "0.75rem", color: "var(--color-outline)", letterSpacing: "0.02em" }}>
          Hamim Ihrari &nbsp;·&nbsp; hamimihrari@gmail.com &nbsp;·&nbsp; Student ·
          Fagskolen Oslo · Bygg og anlegg
        </p>
        <p style={{ fontSize: "0.75rem", color: "var(--color-outline)" }}>
          © 2026 ByggNexus
        </p>
      </footer>
    </div>
  );
}
