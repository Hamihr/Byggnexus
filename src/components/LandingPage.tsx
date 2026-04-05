"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { motion, type Variants } from "framer-motion";

// ── Typer ─────────────────────────────────────────────────────────────────────
type RiskLevel = "green" | "yellow" | "red";

// ── NS 5814 risikomatrise (K5 øverst, S1 til venstre) ────────────────────────
const MATRIX_ROWS: RiskLevel[][] = [
  ["yellow", "yellow", "red",    "red",    "red"   ], // K5
  ["green",  "yellow", "yellow", "red",    "red"   ], // K4
  ["green",  "green",  "yellow", "yellow", "red"   ], // K3
  ["green",  "green",  "green",  "yellow", "yellow"], // K2
  ["green",  "green",  "green",  "green",  "yellow"], // K1
];

const RISK_STYLE: Record<RiskLevel, { bg: string; border: string }> = {
  green:  { bg: "#d1fae5", border: "#34d399" },
  yellow: { bg: "#fef3c7", border: "#fbbf24" },
  red:    { bg: "#fee2e2", border: "#f87171" },
};

// ── Verktøy-data ──────────────────────────────────────────────────────────────
const TOOLS = [
  {
    icon: "shield",
    title: "ROS-Analyse",
    desc: "Risikovurdering etter NS 5814 med visuelle varmekart.",
    href: "/ros",
    color: "#d1fae5",
  },
  {
    icon: "account_tree",
    title: "Bow Tie",
    desc: "Barriereanalyse og visualisering av kritiske hendelsesforløp.",
    href: "/bowtie",
    color: "#e0f2fe",
  },
  {
    icon: "share",
    title: "ETA-Kalkulator",
    desc: "Hendelsestre for presis sannsynlighetsberegning.",
    href: "/eta",
    color: "#ede9fe",
  },
  {
    icon: "table_chart",
    title: "WBS-Modul",
    desc: "Hierarkisk prosjektstyring med automatisk budsjett-rollup.",
    href: "/wbs",
    color: "#fef3c7",
  },
  {
    icon: "construction",
    title: "SHA-plan",
    desc: "Automatisk generering av lovpålagt sikkerhetsplan.",
    href: "/hms",
    color: "#fee2e2",
  },
  {
    icon: "verified_user",
    title: "SJA",
    desc: "Praktisk verktøy for Sikker Jobb Analyse ute i felt.",
    href: "/sja",
    color: "#fce7f3",
  },
];

const FEATURES = [
  {
    icon: "picture_as_pdf",
    title: "Profesjonell PDF-eksport",
    desc: "Generer rapporter klare for dokumentasjon og innlevering.",
  },
  {
    icon: "lock",
    title: "Lokal databehandling",
    desc: "All informasjon lagres lokalt i din nettleser – ingen server.",
  },
  {
    icon: "school",
    title: "Faglig fundament",
    desc: "Utviklet i tråd med pensum og gjeldende bransjestandarder.",
  },
];

const STATS = [
  { num: "6",       label: "Fagverktøy" },
  { num: "NS 5814", label: "Gjeldende standard" },
  { num: "100%",    label: "Lokalt i nettleser" },
];

// ── Framer Motion variants ────────────────────────────────────────────────────
const fadeUp: Variants = {
  hidden:  { opacity: 0, y: 28 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.55, ease: "easeOut" as const } },
};

const stagger: Variants = {
  hidden:  {},
  visible: { transition: { staggerChildren: 0.09, delayChildren: 0.05 } },
};

const item: Variants = {
  hidden:  { opacity: 0, y: 22 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.45, ease: "easeOut" as const } },
};

// ── Animert risikomatrise ─────────────────────────────────────────────────────
function AnimertRisikoMatrise() {
  return (
    <div
      style={{
        position: "relative",
        padding: "1.75rem",
        borderRadius: "1.5rem",
        background: "#ffffff",
        boxShadow: "0 24px 64px rgba(0,81,71,0.10), 0 4px 16px rgba(0,81,71,0.05)",
        border: "1px solid rgba(226,232,240,0.8)",
      }}
    >
      {/* Y-akse label */}
      <div
        style={{
          position: "absolute",
          left: "-2.25rem",
          top: "50%",
          transform: "translateY(-50%) rotate(-90deg)",
          fontSize: "0.65rem",
          fontWeight: 700,
          color: "#94a3b8",
          textTransform: "uppercase",
          letterSpacing: "0.08em",
          whiteSpace: "nowrap",
        }}
      >
        Konsekvens ↑
      </div>

      {/* Grid med rad-labels */}
      <div style={{ display: "flex", flexDirection: "column", gap: "0.3rem" }}>
        {MATRIX_ROWS.map((row, ri) => (
          <div key={ri} style={{ display: "flex", alignItems: "center", gap: "0.3rem" }}>
            {/* Rad-label */}
            <span
              style={{
                width: "1.5rem",
                textAlign: "right",
                fontSize: "0.6rem",
                fontWeight: 700,
                color: "#94a3b8",
                flexShrink: 0,
              }}
            >
              K{5 - ri}
            </span>
            {row.map((zone, ci) => {
              const idx = ri * 5 + ci;
              const s = RISK_STYLE[zone];
              return (
                <motion.div
                  key={ci}
                  style={{
                    width: "2.75rem",
                    height: "2.75rem",
                    borderRadius: "0.5rem",
                    border: `2px solid ${s.border}`,
                    backgroundColor: s.bg,
                    flexShrink: 0,
                  }}
                  initial={{ opacity: 0, scale: 0.5 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={{
                    delay: 0.5 + idx * 0.04,
                    duration: 0.3,
                    ease: "backOut",
                  }}
                  whileHover={{ scale: 1.18, zIndex: 10 }}
                />
              );
            })}
          </div>
        ))}
      </div>

      {/* Kolonne-labels */}
      <div style={{ display: "flex", gap: "0.3rem", marginTop: "0.4rem", marginLeft: "1.8rem" }}>
        {["S1", "S2", "S3", "S4", "S5"].map((s) => (
          <span
            key={s}
            style={{
              width: "2.75rem",
              textAlign: "center",
              fontSize: "0.6rem",
              fontWeight: 700,
              color: "#94a3b8",
            }}
          >
            {s}
          </span>
        ))}
      </div>

      {/* X-akse label */}
      <div
        style={{
          textAlign: "center",
          marginTop: "0.3rem",
          fontSize: "0.65rem",
          fontWeight: 700,
          color: "#94a3b8",
          textTransform: "uppercase",
          letterSpacing: "0.08em",
          marginLeft: "1.8rem",
        }}
      >
        Sannsynlighet →
      </div>

      {/* Legend */}
      <div
        style={{
          display: "flex",
          gap: "1rem",
          marginTop: "1rem",
          justifyContent: "center",
        }}
      >
        {(["green", "yellow", "red"] as RiskLevel[]).map((zone) => (
          <div
            key={zone}
            style={{ display: "flex", alignItems: "center", gap: "0.375rem" }}
          >
            <div
              style={{
                width: "0.625rem",
                height: "0.625rem",
                borderRadius: "0.2rem",
                backgroundColor: RISK_STYLE[zone].bg,
                border: `1.5px solid ${RISK_STYLE[zone].border}`,
              }}
            />
            <span style={{ fontSize: "0.65rem", color: "#94a3b8", fontWeight: 600 }}>
              {zone === "green" ? "Lav" : zone === "yellow" ? "Moderat" : "Høy"}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

// ── LandingPage ───────────────────────────────────────────────────────────────
export default function LandingPage() {
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const handler = () => setScrolled(window.scrollY > 30);
    window.addEventListener("scroll", handler, { passive: true });
    return () => window.removeEventListener("scroll", handler);
  }, []);

  return (
    <div style={{ minHeight: "100vh", background: "#ffffff", fontFamily: "var(--font-sans)" }}>

      {/* ── Sticky navbar ─────────────────────────────────────────────────── */}
      <header
        style={{
          position: "fixed",
          top: 0,
          left: 0,
          right: 0,
          zIndex: 50,
          transition: "all 300ms ease",
          background: scrolled ? "rgba(255,255,255,0.96)" : "transparent",
          borderBottom: scrolled ? "1px solid rgba(226,232,240,0.8)" : "1px solid transparent",
          backdropFilter: scrolled ? "blur(12px)" : "none",
          boxShadow: scrolled ? "0 1px 20px rgba(0,0,0,0.06)" : "none",
        }}
      >
        <div
          style={{
            maxWidth: "72rem",
            margin: "0 auto",
            padding: "1rem 1.5rem",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
          }}
        >
          {/* Logo */}
          <Link href="/" style={{ textDecoration: "none", display: "flex", alignItems: "center", gap: "0.625rem" }}>
            <div
              style={{
                width: "2.25rem",
                height: "2.25rem",
                borderRadius: "0.625rem",
                background: "linear-gradient(135deg, #005147, #0d9488)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                flexShrink: 0,
              }}
            >
              <span style={{ color: "white", fontSize: "0.625rem", fontWeight: 900, letterSpacing: "0.04em" }}>BN</span>
            </div>
            <span
              style={{
                fontWeight: 800,
                fontSize: "1.125rem",
                letterSpacing: "-0.03em",
                color: "#1e293b",
              }}
            >
              ByggNexus
            </span>
          </Link>

          {/* Nav-lenker (kun desktop) */}
          <nav style={{ display: "flex", alignItems: "center", gap: "2rem" }} className="hidden md:flex">
            {[
              ["#verktoy", "Verktøy"],
              ["#om",      "Om prosjektet"],
            ].map(([href, label]) => (
              <a
                key={href}
                href={href}
                style={{
                  fontSize: "0.875rem",
                  fontWeight: 500,
                  color: "#64748b",
                  textDecoration: "none",
                  transition: "color 150ms",
                }}
                onMouseEnter={(e) => (e.currentTarget.style.color = "#005147")}
                onMouseLeave={(e) => (e.currentTarget.style.color = "#64748b")}
              >
                {label}
              </a>
            ))}
          </nav>

          {/* CTA */}
          <Link
            href="/kalkulatorer"
            className="btn-primary"
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: "0.375rem",
              fontSize: "0.875rem",
              padding: "0.5rem 1.25rem",
              textDecoration: "none",
            }}
          >
            Åpne verktøykassen
            <span className="material-symbols-outlined" style={{ fontSize: "16px" }}>
              arrow_forward
            </span>
          </Link>
        </div>
      </header>

      {/* ── Hero (split) ───────────────────────────────────────────────────── */}
      <section
        className="landing-hero-grid"
        style={{
          maxWidth: "72rem",
          margin: "0 auto",
          padding: "0 1.5rem",
          minHeight: "100vh",
        }}
      >
        {/* ── Venstre: tekst ── */}
        <motion.div
          style={{ paddingTop: "5rem", paddingBottom: "4rem" }}
          initial="hidden"
          animate="visible"
          variants={{ hidden: {}, visible: { transition: { staggerChildren: 0.12 } } }}
        >
          <motion.div
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: "0.5rem",
              background: "#d1fae5",
              color: "#005147",
              padding: "0.375rem 0.875rem",
              borderRadius: "9999px",
              fontSize: "0.7rem",
              fontWeight: 700,
              textTransform: "uppercase",
              letterSpacing: "0.08em",
              marginBottom: "1.5rem",
            }}
            variants={item}
          >
            <span className="material-symbols-outlined" style={{ fontSize: "14px" }}>
              verified_user
            </span>
            Studentverktøy · HMS · Risikostyring
          </motion.div>

          <motion.h1
            style={{
              fontSize: "clamp(2rem, 5vw, 3.25rem)",
              fontWeight: 900,
              letterSpacing: "-0.04em",
              lineHeight: 1.08,
              color: "#1e293b",
              marginBottom: "1.5rem",
            }}
            variants={item}
          >
            ByggNexus: Digital risikostyring og prosjektplanlegging.
          </motion.h1>

          <motion.p
            style={{
              fontSize: "1.1rem",
              lineHeight: 1.7,
              color: "#64748b",
              maxWidth: "30rem",
              marginBottom: "2.25rem",
            }}
            variants={item}
          >
            Som byggstudent har jeg sett behovet for verktøy som faktisk følger pensum,
            regner riktig og ser profesjonelt ut. ByggNexus er mitt bidrag til en mer
            digital hverdag for oss som studerer byggfag.
          </motion.p>

          <motion.div
            style={{ display: "flex", gap: "0.75rem", flexWrap: "wrap" }}
            variants={item}
          >
            <Link
              href="/kalkulatorer"
              className="btn-primary"
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: "0.5rem",
                fontSize: "0.9375rem",
                padding: "0.8125rem 1.625rem",
                textDecoration: "none",
              }}
            >
              Åpne verktøykassen
              <span className="material-symbols-outlined" style={{ fontSize: "18px" }}>
                arrow_forward
              </span>
            </Link>
            <a
              href="#verktoy"
              className="btn-secondary"
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: "0.5rem",
                fontSize: "0.9375rem",
                padding: "0.8125rem 1.625rem",
                textDecoration: "none",
              }}
            >
              Se alle verktøy
            </a>
          </motion.div>
        </motion.div>

        {/* ── Høyre: animert risikomatrise (kun desktop) ── */}
        <motion.div
          className="landing-hero-right"
          initial={{ opacity: 0, x: 48 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.85, delay: 0.3, ease: "easeOut" }}
        >
          <AnimertRisikoMatrise />
        </motion.div>
      </section>

      {/* ── Om prosjektet ──────────────────────────────────────────────────── */}
      <section id="om" style={{ background: "#f8fafc", padding: "6rem 1.5rem" }}>
        <div style={{ maxWidth: "48rem", margin: "0 auto", textAlign: "center" }}>
          <motion.div
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true, margin: "-80px" }}
            variants={{ hidden: {}, visible: { transition: { staggerChildren: 0.12 } } }}
          >
            <motion.div
              style={{
                display: "inline-block",
                background: "#e0f2fe",
                color: "#0369a1",
                padding: "0.375rem 0.875rem",
                borderRadius: "9999px",
                fontSize: "0.7rem",
                fontWeight: 700,
                textTransform: "uppercase",
                letterSpacing: "0.08em",
                marginBottom: "1.25rem",
              }}
              variants={item}
            >
              Fra en student til en annen
            </motion.div>

            <motion.h2
              style={{
                fontSize: "clamp(1.75rem, 4vw, 2.5rem)",
                fontWeight: 900,
                letterSpacing: "-0.04em",
                color: "#1e293b",
                marginBottom: "1.5rem",
                lineHeight: 1.12,
              }}
              variants={item}
            >
              Bakgrunnen for ByggNexus
            </motion.h2>

            <motion.p
              style={{
                fontSize: "1.0625rem",
                lineHeight: 1.75,
                color: "#64748b",
              }}
              variants={item}
            >
              ByggNexus startet som et personlig prosjekt for å forenkle egne innleveringer
              og tekniske analyser. Her finner du verktøy for ROS, Bow Tie og WBS – bygget på
              gjeldende standarder og utviklet av én person for å hjelpe fellesskapet.
            </motion.p>
          </motion.div>

          {/* Statistikk-rader */}
          <motion.div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(3, 1fr)",
              gap: "1.25rem",
              marginTop: "3rem",
            }}
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true, margin: "-60px" }}
            variants={stagger}
          >
            {STATS.map(({ num, label }) => (
              <motion.div
                key={label}
                className="card"
                style={{ textAlign: "center", padding: "1.25rem" }}
                variants={item}
              >
                <div
                  style={{
                    fontSize: "1.375rem",
                    fontWeight: 900,
                    color: "#005147",
                    letterSpacing: "-0.03em",
                    marginBottom: "0.25rem",
                  }}
                >
                  {num}
                </div>
                <div
                  style={{
                    fontSize: "0.7rem",
                    fontWeight: 700,
                    textTransform: "uppercase",
                    letterSpacing: "0.07em",
                    color: "#94a3b8",
                  }}
                >
                  {label}
                </div>
              </motion.div>
            ))}
          </motion.div>
        </div>
      </section>

      {/* ── Verktøy-grid ───────────────────────────────────────────────────── */}
      <section id="verktoy" style={{ padding: "6rem 1.5rem", maxWidth: "72rem", margin: "0 auto" }}>
        <motion.div
          style={{ textAlign: "center", marginBottom: "3.5rem" }}
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true, margin: "-80px" }}
          variants={{ hidden: {}, visible: { transition: { staggerChildren: 0.1 } } }}
        >
          <motion.h2
            style={{
              fontSize: "clamp(1.75rem, 4vw, 2.5rem)",
              fontWeight: 900,
              letterSpacing: "-0.04em",
              color: "#1e293b",
              marginBottom: "0.875rem",
              lineHeight: 1.12,
            }}
            variants={item}
          >
            Alle verktøyene på ett sted
          </motion.h2>
          <motion.p
            style={{ fontSize: "1.0625rem", color: "#64748b" }}
            variants={item}
          >
            Velg et verktøy og kom i gang – ingen innlogging, ingen ventetid.
          </motion.p>
        </motion.div>

        <motion.div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fill, minmax(18rem, 1fr))",
            gap: "1.25rem",
          }}
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true, margin: "-60px" }}
          variants={stagger}
        >
          {TOOLS.map((tool) => (
            <motion.div key={tool.title} variants={item}>
              <Link href={tool.href} style={{ textDecoration: "none", display: "block", height: "100%" }}>
                <motion.div
                  className="card"
                  style={{ height: "100%", cursor: "pointer" }}
                  whileHover={{
                    y: -5,
                    boxShadow: "0 20px 48px rgba(0,81,71,0.10), 0 4px 16px rgba(0,81,71,0.05)",
                  }}
                  transition={{ duration: 0.2 }}
                >
                  {/* Ikon-boks */}
                  <div
                    style={{
                      width: "2.75rem",
                      height: "2.75rem",
                      borderRadius: "0.75rem",
                      background: tool.color,
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      marginBottom: "1rem",
                    }}
                  >
                    <span
                      className="material-symbols-outlined"
                      style={{ fontSize: "22px", color: "#005147" }}
                    >
                      {tool.icon}
                    </span>
                  </div>

                  <h3
                    style={{
                      fontWeight: 700,
                      fontSize: "1rem",
                      color: "#1e293b",
                      marginBottom: "0.5rem",
                    }}
                  >
                    {tool.title}
                  </h3>

                  <p
                    style={{
                      fontSize: "0.875rem",
                      color: "#64748b",
                      lineHeight: 1.6,
                      marginBottom: "1.25rem",
                    }}
                  >
                    {tool.desc}
                  </p>

                  <div
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      gap: "0.25rem",
                      fontSize: "0.8125rem",
                      fontWeight: 700,
                      color: "#005147",
                      marginTop: "auto",
                    }}
                  >
                    Åpne verktøy
                    <span className="material-symbols-outlined" style={{ fontSize: "15px" }}>
                      arrow_forward
                    </span>
                  </div>
                </motion.div>
              </Link>
            </motion.div>
          ))}
        </motion.div>
      </section>

      {/* ── Egenskaper (mørk seksjon) ──────────────────────────────────────── */}
      <section style={{ background: "#005147", padding: "5rem 1.5rem" }}>
        <div style={{ maxWidth: "64rem", margin: "0 auto" }}>
          <motion.div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(14rem, 1fr))",
              gap: "2.5rem",
            }}
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true, margin: "-60px" }}
            variants={stagger}
          >
            {FEATURES.map((f) => (
              <motion.div
                key={f.title}
                style={{ textAlign: "center" }}
                variants={item}
              >
                <div
                  style={{
                    width: "3.5rem",
                    height: "3.5rem",
                    borderRadius: "1rem",
                    background: "rgba(255,255,255,0.12)",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    margin: "0 auto 1rem",
                  }}
                >
                  <span
                    className="material-symbols-outlined"
                    style={{ fontSize: "26px", color: "#a7f3d0" }}
                  >
                    {f.icon}
                  </span>
                </div>
                <h3
                  style={{
                    fontWeight: 700,
                    color: "#ffffff",
                    marginBottom: "0.5rem",
                    fontSize: "0.9375rem",
                  }}
                >
                  {f.title}
                </h3>
                <p
                  style={{
                    fontSize: "0.875rem",
                    lineHeight: 1.65,
                    color: "rgba(255,255,255,0.62)",
                  }}
                >
                  {f.desc}
                </p>
              </motion.div>
            ))}
          </motion.div>
        </div>
      </section>

      {/* ── CTA-banner ─────────────────────────────────────────────────────── */}
      <section style={{ padding: "6rem 1.5rem", textAlign: "center" }}>
        <motion.div
          style={{ maxWidth: "40rem", margin: "0 auto" }}
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true }}
          variants={{ hidden: {}, visible: { transition: { staggerChildren: 0.12 } } }}
        >
          <motion.h2
            style={{
              fontSize: "clamp(1.75rem, 4vw, 2.5rem)",
              fontWeight: 900,
              letterSpacing: "-0.04em",
              color: "#1e293b",
              marginBottom: "2rem",
              lineHeight: 1.15,
            }}
            variants={item}
          >
            Klar til å levere bedre analyser?
          </motion.h2>
          <motion.div variants={item}>
            <Link
              href="/kalkulatorer"
              className="btn-primary"
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: "0.5rem",
                fontSize: "1rem",
                padding: "0.9375rem 2.25rem",
                textDecoration: "none",
              }}
            >
              Gå til verktøykassen
              <span className="material-symbols-outlined" style={{ fontSize: "20px" }}>
                arrow_forward
              </span>
            </Link>
          </motion.div>
        </motion.div>
      </section>

      {/* ── Footer ─────────────────────────────────────────────────────────── */}
      <footer
        style={{
          background: "#f8fafc",
          borderTop: "1px solid #e2e8f0",
          padding: "2.25rem 1.5rem",
          textAlign: "center",
        }}
      >
        <p style={{ fontSize: "0.875rem", color: "#94a3b8", lineHeight: 1.75 }}>
          <span style={{ fontWeight: 700, color: "#005147" }}>ByggNexus</span>{" "}
          – Utviklet av én student som har sittet i samme båt, for alle oss andre som vil levere bedre.
        </p>
      </footer>
    </div>
  );
}
