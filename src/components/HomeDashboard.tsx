"use client";
import { useState } from "react";
import Link from "next/link";
import dynamic from "next/dynamic";
import VisBeregning from "./VisBeregning";

function Skeleton({ height }: { height: number }) {
  return <div className="bento-skeleton" style={{ height }} />;
}

const SKurveGraf = dynamic(() => import("./calculators/SKurveGraf"), {
  ssr: false,
  loading: () => <Skeleton height={340} />,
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
            { val: 9, label: "Kalkulatorer" },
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

        {/* ── S-kurve (8 kol) + placeholder (4 kol) ── */}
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

        {/* ── Kalkulatorer-lenke-kort (4 kol) ── */}
        <div className="bento-risiko">
          <Link href="/kalkulatorer" style={{ textDecoration: "none", display: "block", height: "100%" }}>
            <div
              className="card"
              style={{ cursor: "pointer", height: "100%", transition: "box-shadow 200ms", display: "flex", flexDirection: "column", justifyContent: "center", gap: "1rem" }}
              onMouseEnter={(e) => (e.currentTarget.style.boxShadow = "var(--shadow-card-hover)")}
              onMouseLeave={(e) => (e.currentTarget.style.boxShadow = "var(--shadow-card)")}
            >
              <div style={{ width: "2.75rem", height: "2.75rem", borderRadius: "0.875rem", background: "linear-gradient(135deg, var(--color-primary), #4e8f87)", display: "flex", alignItems: "center", justifyContent: "center" }}>
                <span className="material-symbols-outlined" style={{ color: "white", fontSize: "1.375rem" }}>calculate</span>
              </div>
              <div>
                <h3 style={{ fontSize: "1rem", fontWeight: 700, color: "var(--color-on-surface)", letterSpacing: "-0.01em", marginBottom: "0.375rem" }}>
                  Alle kalkulatorer
                </h3>
                <p style={{ fontSize: "0.8125rem", color: "var(--color-on-surface-variant)", lineHeight: 1.6 }}>
                  PERT, EVM, CPM, HMS, U-verdi og LOH — samlet i én hub.
                </p>
                <p style={{ fontSize: "0.75rem", color: "var(--color-primary)", marginTop: "0.625rem", fontWeight: 600 }}>
                  Åpne kalkulator-hub →
                </p>
              </div>
            </div>
          </Link>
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
