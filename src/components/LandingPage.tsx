"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";
import { STAGGER, ITEM } from "@/lib/animations";

// ─────────────────────────────────────────────────────────────────────────────
// KONSTANTER
// ─────────────────────────────────────────────────────────────────────────────

type RiskLevel = "green" | "yellow" | "red";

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

// ── Verktøy-kategorier ────────────────────────────────────────────────────────

// ── Verktøy-type ──────────────────────────────────────────────────────────────
interface ToolEntry {
  icon: string;
  title: string;
  desc: string;
  href?: string;
  comingSoon?: true;
  wbsLinked?: true;   // visuell kobling: "Knyttet til WBS"-tag
}

const TOOL_CATEGORIES = [
  {
    id: "hms",
    label: "HMS & Risikostyring",
    icon: "shield",
    topBorderColor: "#0d9488",
    chipBg: "#ccfbf1",
    chipText: "#065f46",
    chipLabel: "HMS",
    color: "#d1fae5",
    iconColor: "#005147",
    desc: "Analyser, dokumenter og styr risiko etter NS 5814:2021 og byggherreforskriften.",
    tools: [
      { icon: "analytics",       title: "ROS-Analyse",      desc: "Risiko og Sårbarhetsanalyse S×K iht. NS 5814:2021 med fargekodede risikotall og PDF.", href: "/ros" },
      { icon: "verified_user",   title: "SJA-Generator",    desc: "Sikker Jobb Analyse iht. NS 5814 med trinnvis prosess og PDF-eksport.", href: "/sja" },
      { icon: "hub",             title: "Bow Tie-Analyse",  desc: "Sløyfemodell med SVG-piler — årsaker, barrierer og konsekvenser rundt én topphendelse.", href: "/bowtie" },
      { icon: "lan",             title: "ETA Hendelsestre", desc: "Barriere-analyse og kumulativ sviktsannsynlighet gjennom et hendelsestre.", href: "/eta" },
      { icon: "warning",         title: "Skaderisiko",      desc: "Risikoanalyse 5×5-matrise med for/etter-tiltak iht. NS 5814.", href: "/skaderisiko" },
      { icon: "assignment",      title: "TG-Bibliotek",     desc: "SINTEF Tilstandsgrader TG0–TG3 og Uldal 20550 U-verdi vurdering iht. NS 3424.", href: "/tg" },
      { icon: "gavel",           title: "SHA-Plan",         desc: "Sikkerhet-, Helse- og Arbeidsmiljøplan iht. byggherreforskriften §7 med dokumentasjon.", comingSoon: true },
      { icon: "report",          title: "RUH-Skjema",       desc: "Registrering av Uønskede Hendelser — digital rapportering med statistikk og oppfølging.", comingSoon: true },
    ] as ToolEntry[],
  },
  {
    id: "prosjekt",
    label: "Prosjektstyring",
    icon: "account_tree",
    topBorderColor: "#64748b",
    chipBg: "#f1f5f9",
    chipText: "#334155",
    chipLabel: "Prosjekt",
    color: "#e2e8f0",
    iconColor: "#475569",
    desc: "Strukturer, planlegg og kontroller prosjekter fra WBS til S-kurve.",
    tools: [
      { icon: "device_hub",     title: "WBS-Kalkulator",          desc: "Interaktiv Work Breakdown Structure med budsjett-roll-up, WBS-koder og PDF-eksport.", href: "/wbs" },
      { icon: "area_chart",     title: "S-kurve: Kumulativ kostnad", desc: "EVM Dashboard — S-kurve med SPI og CPI for fremdrifts- og kostnadsindeks i sanntid.", href: "/evm", wbsLinked: true },
      { icon: "timeline",       title: "CPM: Kritisk vei",         desc: "Kritisk linjeanalyse med Total Float og nettverksdiagram for fremdriftsplan.", href: "/cpm" },
      { icon: "bar_chart",      title: "PERT: Trippelanslag",       desc: "Forventet varighet te = (a + 4m + b) / 6 med P1/P99 og Monte Carlo-simulering.", href: "/pert-standard" },
      { icon: "analytics",      title: "PERT Avansert P1/P99",     desc: "Avansert usikkerhetsstyring med standardavvik, skjevhet og Monte Carlo-analyse.", href: "/pert-avansert" },
      { icon: "calculate",      title: "Kalkyle & Risiko",          desc: "Suksessiv kalkulasjon — P50/P85 kostnadsestimat og Tornado-diagram iht. NS 3453.", href: "/kalkyle-risiko" },
      { icon: "gantt_chart",    title: "Fremdriftsplan",            desc: "Visuell Gantt-basert fremdriftsplan med milepæler og kritisk linje.", comingSoon: true },
      { icon: "local_shipping", title: "Logistikkanalyse",          desc: "Analyse av flyt og logistikk på byggeplass med kapasitetsberegning.", comingSoon: true },
    ] as ToolEntry[],
  },
  {
    id: "ressurser",
    label: "Ressurser & Dokumentasjon",
    icon: "folder_open",
    topBorderColor: "#d97706",
    chipBg: "#fef3c7",
    chipText: "#92400e",
    chipLabel: "Ressurser",
    color: "#fef3c7",
    iconColor: "#b45309",
    desc: "Ferdige maler, håndbøker og dokumentasjonssystemer for prosjektet.",
    tools: [
      { icon: "menu_book",       title: "HMS-Håndbok",     desc: "Automatisk generering av komplett HMS-håndbok etter byggherreforskriften.", comingSoon: true },
      { icon: "fact_check",      title: "Kvalitetsplan",   desc: "Prosjektspesifikk kvalitetsplan med sjekklister og avvikslogg iht. ISO 9001.", comingSoon: true },
      { icon: "report_problem",  title: "Avviksmelding",   desc: "Digital avvikshåndtering med klassifisering, tiltak og lukking.", comingSoon: true },
      { icon: "inventory_2",     title: "Mal-Arkiv",       desc: "Samling av norske standardmaler for kontrakter, møtereferat og rapporter.", comingSoon: true },
    ] as ToolEntry[],
  },
];

// ── Læringsmoduler ────────────────────────────────────────────────────────────

const LEARNING_MODULES = [
  {
    id: "enok",
    label: "ENØK & Bygningsfysikk",
    icon: "energy_savings_leaf",
    color: "#dcfce7",
    iconColor: "#15803d",
    articles: 9,
    topics: ["U-verdier og klimaskall", "NS3031 og TEK17", "Graddagstall og energiberegning", "Kuldebroer og LCC"],
    href: "/kategori/enok",
  },
  {
    id: "loh",
    label: "Lokal Overvannshåndtering",
    icon: "water",
    color: "#e0f2fe",
    iconColor: "#0369a1",
    articles: 7,
    topics: ["Den rasjonelle formel", "Tre-trinns strategi", "Fordrøyning og magasinering", "IVF-kurver og NEVINA"],
    href: "/kategori/loh",
  },
  {
    id: "hms",
    label: "HMS & Risikostyring",
    icon: "health_and_safety",
    color: "#fee2e2",
    iconColor: "#b91c1c",
    articles: 2,
    topics: ["Risikobegrepet og matrisen", "NS 5814 og NS 5815", "Risikovurdering nivåer"],
    href: "/kategori/hms",
  },
  {
    id: "kost",
    label: "Kostnadsestimering",
    icon: "payments",
    color: "#fef9c3",
    iconColor: "#a16207",
    articles: 3,
    topics: ["Trippelanslag og forventningsverdi", "Risikoavsetning og budsjett", "WBS og dynamisk Excel"],
    href: "/kategori/kost",
  },
];

// ── Statistikk-banner ─────────────────────────────────────────────────────────

const STATS = [
  { num: "14", label: "Fagverktøy", icon: "build" },
  { num: "22", label: "Læringsartikler", icon: "menu_book" },
  { num: "4",  label: "Fagkategorier", icon: "category" },
  { num: "100%", label: "Lokalt i nettleser", icon: "lock" },
];

// Animasjons-varianter importeres fra @/lib/animations (STAGGER, ITEM)
// — én enkelt kilde til sannhet for hele portalen.

// ─────────────────────────────────────────────────────────────────────────────
// SUB-KOMPONENTER
// ─────────────────────────────────────────────────────────────────────────────

function ComingSoonCard({ tool, cat }: { tool: ToolEntry; cat: typeof TOOL_CATEGORIES[0] }) {
  const [showTooltip, setShowTooltip] = useState(false);
  return (
    <motion.div
      variants={ITEM}
      style={{ position: "relative" }}
      onHoverStart={() => setShowTooltip(true)}
      onHoverEnd={() => setShowTooltip(false)}
    >
      <div
        className="card"
        style={{
          cursor: "not-allowed",
          padding: "1.25rem",
          borderTop: `4px solid ${cat.topBorderColor}`,
          opacity: 0.58,
          position: "relative",
        }}
      >
        {/* Kategori-chip */}
        <div style={{ position: "absolute", top: "0.75rem", right: "0.75rem", background: cat.chipBg, color: cat.chipText, fontSize: "0.6rem", fontWeight: 700, padding: "0.2rem 0.5rem", borderRadius: "9999px", letterSpacing: "0.05em", textTransform: "uppercase" as const }}>
          {cat.chipLabel}
        </div>
        <div style={{ display: "flex", alignItems: "flex-start", gap: "0.875rem" }}>
          <div style={{ width: "2.25rem", height: "2.25rem", borderRadius: "0.625rem", background: cat.color, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0, marginTop: "0.1rem" }}>
            <span className="material-symbols-outlined" style={{ fontSize: "18px", color: cat.iconColor }}>{tool.icon}</span>
          </div>
          <div style={{ flex: 1, minWidth: 0 }}>
            <h4 style={{ fontWeight: 700, fontSize: "0.9375rem", color: "#1e293b", margin: "0 0 0.3rem", letterSpacing: "-0.015em" }}>{tool.title}</h4>
            <p style={{ fontSize: "0.8125rem", color: "#64748b", margin: 0, lineHeight: 1.55 }}>{tool.desc}</p>
          </div>
        </div>
        <div style={{ marginTop: "0.875rem", display: "flex", alignItems: "center", gap: "0.375rem", fontSize: "0.8rem", fontWeight: 700, color: "#94a3b8" }}>
          <span className="material-symbols-outlined" style={{ fontSize: "14px" }}>schedule</span>
          Kommer snart
        </div>
      </div>

      {/* Tooltip */}
      <AnimatePresence>
        {showTooltip && (
          <motion.div
            initial={{ opacity: 0, y: 8, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 4, scale: 0.97 }}
            transition={{ duration: 0.15 }}
            style={{
              position: "absolute",
              bottom: "calc(100% + 0.5rem)",
              left: "50%",
              transform: "translateX(-50%)",
              background: "#1e293b",
              color: "#ffffff",
              fontSize: "0.75rem",
              fontWeight: 500,
              padding: "0.5rem 0.875rem",
              borderRadius: "0.5rem",
              whiteSpace: "nowrap" as const,
              zIndex: 10,
              pointerEvents: "none" as const,
              boxShadow: "0 4px 16px rgba(0,0,0,0.25)",
            }}
          >
            Under utvikling — kommer snart!
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}

function AnimertRisikoMatrise() {
  return (
    <div
      style={{
        position: "relative",
        padding: "2rem",
        borderRadius: "1.5rem",
        background: "#ffffff",
        boxShadow: "0 24px 64px rgba(0,81,71,0.10), 0 4px 16px rgba(0,81,71,0.05)",
        border: "1px solid rgba(226,232,240,0.8)",
      }}
    >
      {/* Y-label */}
      <div style={{ position: "absolute", left: "-2.5rem", top: "50%", transform: "translateY(-50%) rotate(-90deg)", fontSize: "0.6rem", fontWeight: 700, color: "#94a3b8", textTransform: "uppercase", letterSpacing: "0.1em", whiteSpace: "nowrap" }}>
        Konsekvens ↑
      </div>

      {/* Grid */}
      <div style={{ display: "flex", flexDirection: "column", gap: "0.3rem" }}>
        {MATRIX_ROWS.map((row, ri) => (
          <div key={ri} style={{ display: "flex", alignItems: "center", gap: "0.3rem" }}>
            <span style={{ width: "1.5rem", textAlign: "right", fontSize: "0.6rem", fontWeight: 700, color: "#94a3b8", flexShrink: 0 }}>
              K{5 - ri}
            </span>
            {row.map((zone, ci) => {
              const s = RISK_STYLE[zone];
              return (
                <motion.div
                  key={ci}
                  style={{ width: "2.75rem", height: "2.75rem", borderRadius: "0.5rem", border: `2px solid ${s.border}`, backgroundColor: s.bg, flexShrink: 0 }}
                  initial={{ opacity: 0, scale: 0.4 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={{ delay: 0.5 + (ri * 5 + ci) * 0.04, duration: 0.28, ease: "backOut" as const }}
                  whileHover={{ scale: 1.2 }}
                />
              );
            })}
          </div>
        ))}
      </div>

      {/* Kolonnelabels */}
      <div style={{ display: "flex", gap: "0.3rem", marginTop: "0.4rem", marginLeft: "1.8rem" }}>
        {["S1","S2","S3","S4","S5"].map((s) => (
          <span key={s} style={{ width: "2.75rem", textAlign: "center", fontSize: "0.6rem", fontWeight: 700, color: "#94a3b8" }}>{s}</span>
        ))}
      </div>

      {/* X-label */}
      <div style={{ textAlign: "center", marginTop: "0.3rem", fontSize: "0.6rem", fontWeight: 700, color: "#94a3b8", textTransform: "uppercase", letterSpacing: "0.1em", marginLeft: "1.8rem" }}>
        Sannsynlighet →
      </div>

      {/* Legend */}
      <div style={{ display: "flex", gap: "1rem", marginTop: "1rem", justifyContent: "center" }}>
        {(["green","yellow","red"] as RiskLevel[]).map((z) => (
          <div key={z} style={{ display: "flex", alignItems: "center", gap: "0.35rem" }}>
            <div style={{ width: "0.6rem", height: "0.6rem", borderRadius: "0.2rem", backgroundColor: RISK_STYLE[z].bg, border: `1.5px solid ${RISK_STYLE[z].border}` }} />
            <span style={{ fontSize: "0.6rem", color: "#94a3b8", fontWeight: 600 }}>{z === "green" ? "Lav" : z === "yellow" ? "Moderat" : "Høy"}</span>
          </div>
        ))}
      </div>

      {/* NS 5814 badge */}
      <div style={{ position: "absolute", top: "1rem", right: "1rem", background: "#d1fae5", color: "#005147", fontSize: "0.6rem", fontWeight: 700, padding: "0.25rem 0.625rem", borderRadius: "9999px", letterSpacing: "0.06em" }}>
        NS 5814
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// HOVED-KOMPONENT
// ─────────────────────────────────────────────────────────────────────────────

export default function LandingPage() {
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const handler = () => setScrolled(window.scrollY > 30);
    window.addEventListener("scroll", handler, { passive: true });
    return () => window.removeEventListener("scroll", handler);
  }, []);

  return (
    <div style={{ minHeight: "100vh", background: "#ffffff", fontFamily: "var(--font-sans)" }}>

      {/* ════════════════════════════════════════════════════════════════════
          NAVBAR
      ════════════════════════════════════════════════════════════════════ */}
      <header
        style={{
          position: "fixed", top: 0, left: 0, right: 0, zIndex: 50,
          transition: "all 300ms ease",
          background: scrolled ? "rgba(255,255,255,0.96)" : "transparent",
          borderBottom: scrolled ? "1px solid rgba(226,232,240,0.8)" : "1px solid transparent",
          backdropFilter: scrolled ? "blur(14px)" : "none",
          boxShadow: scrolled ? "0 1px 24px rgba(0,0,0,0.06)" : "none",
        }}
      >
        <div style={{ maxWidth: "75rem", margin: "0 auto", padding: "1rem 1.5rem", display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          {/* Logo */}
          <Link href="/" style={{ textDecoration: "none", display: "flex", alignItems: "center", gap: "0.625rem" }}>
            <div style={{ width: "2.25rem", height: "2.25rem", borderRadius: "0.625rem", background: "linear-gradient(135deg, #005147, #0d9488)", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
              <span style={{ color: "white", fontSize: "0.6rem", fontWeight: 900, letterSpacing: "0.04em" }}>BN</span>
            </div>
            <span style={{ fontWeight: 800, fontSize: "1.125rem", letterSpacing: "-0.03em", color: "#1e293b" }}>ByggNexus</span>
          </Link>

          {/* Nav-lenker */}
          <nav className="hidden md:flex" style={{ alignItems: "center", gap: "2rem" }}>
            {[["#fagverktoy","Fagverktøy"],["#laer","Læremner"],["#om","Om prosjektet"]].map(([href, label]) => (
              <a
                key={href} href={href}
                style={{ fontSize: "0.875rem", fontWeight: 500, color: "#64748b", textDecoration: "none", transition: "color 150ms" }}
                onMouseEnter={(e) => (e.currentTarget.style.color = "#005147")}
                onMouseLeave={(e) => (e.currentTarget.style.color = "#64748b")}
              >
                {label}
              </a>
            ))}
          </nav>

          {/* CTA */}
          <Link
            href="/dashboard"
            className="btn-primary"
            style={{ display: "inline-flex", alignItems: "center", gap: "0.375rem", fontSize: "0.875rem", padding: "0.5rem 1.25rem", textDecoration: "none" }}
          >
            Åpne app
            <span className="material-symbols-outlined" style={{ fontSize: "16px" }}>arrow_forward</span>
          </Link>
        </div>
      </header>

      {/* ════════════════════════════════════════════════════════════════════
          HERO — Split layout
      ════════════════════════════════════════════════════════════════════ */}
      <section
        className="landing-hero-grid"
        style={{ maxWidth: "75rem", margin: "0 auto", padding: "0 1.5rem", minHeight: "100vh" }}
      >
        {/* Venstre: tekst */}
        <motion.div
          style={{ paddingTop: "6rem", paddingBottom: "4rem" }}
          initial="hidden"
          animate="visible"
          variants={{ hidden: {}, visible: { transition: { staggerChildren: 0.11 } } }}
        >
          <motion.div
            variants={ITEM}
            style={{ display: "inline-flex", alignItems: "center", gap: "0.5rem", background: "#d1fae5", color: "#005147", padding: "0.375rem 0.875rem", borderRadius: "9999px", fontSize: "0.7rem", fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.08em", marginBottom: "1.5rem" }}
          >
            <span className="material-symbols-outlined" style={{ fontSize: "14px" }}>verified_user</span>
            14 fagverktøy · 22 læringsartikler
          </motion.div>

          <motion.h1
            variants={ITEM}
            style={{ fontSize: "clamp(2rem, 5vw, 3.375rem)", fontWeight: 900, letterSpacing: "-0.04em", lineHeight: 1.08, color: "#1e293b", marginBottom: "1.5rem" }}
          >
            ByggNexus: Din komplette portal for byggfaglig digitalisering.
          </motion.h1>

          <motion.p
            variants={ITEM}
            style={{ fontSize: "1.0625rem", lineHeight: 1.72, color: "#64748b", maxWidth: "30rem", marginBottom: "2.25rem" }}
          >
            Ett hode, 14 verktøy. Utviklet av byggstudent Hamim Ihrari for å bringe ingeniørfaget inn i den digitale tidsalderen.
          </motion.p>

          <motion.div variants={ITEM} style={{ display: "flex", gap: "0.75rem", flexWrap: "wrap" }}>
            <Link
              href="/dashboard"
              className="btn-primary"
              style={{ display: "inline-flex", alignItems: "center", gap: "0.5rem", fontSize: "0.9375rem", padding: "0.8125rem 1.625rem", textDecoration: "none" }}
            >
              Åpne app
              <span className="material-symbols-outlined" style={{ fontSize: "18px" }}>arrow_forward</span>
            </Link>
            <a
              href="#fagverktoy"
              className="btn-secondary"
              style={{ display: "inline-flex", alignItems: "center", gap: "0.5rem", fontSize: "0.9375rem", padding: "0.8125rem 1.625rem", textDecoration: "none" }}
            >
              Se verktøyene
            </a>
          </motion.div>
        </motion.div>

        {/* Høyre: risikomatrise */}
        <motion.div
          className="landing-hero-right"
          initial={{ opacity: 0, x: 48 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.85, delay: 0.3, ease: "easeOut" as const }}
        >
          <AnimertRisikoMatrise />
        </motion.div>
      </section>

      {/* ════════════════════════════════════════════════════════════════════
          Z-INFO — Kategori-chips venstre, tekst + stats høyre
      ════════════════════════════════════════════════════════════════════ */}
      <section style={{ background: "#f8fafc", borderTop: "1px solid #e2e8f0", borderBottom: "1px solid #e2e8f0", padding: "5rem 1.5rem" }}>
        <div style={{ maxWidth: "75rem", margin: "0 auto", display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(18rem, 1fr))", gap: "4rem", alignItems: "center" }}>

          {/* Venstre: animerte kategori-chip-kort */}
          <motion.div
            style={{ display: "flex", flexDirection: "column", gap: "0.875rem" }}
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true, margin: "-60px" }}
            variants={{ hidden: {}, visible: { transition: { staggerChildren: 0.13, delayChildren: 0.05 } } }}
          >
            {[
              { label: "HMS & Risikostyring",       icon: "shield",       bg: "#ccfbf1", color: "#065f46", border: "#5eead4", count: "8 verktøy" },
              { label: "Prosjektstyring",            icon: "account_tree", bg: "#f1f5f9", color: "#334155", border: "#94a3b8", count: "8 verktøy" },
              { label: "Ressurser & Dokumentasjon", icon: "folder_open",  bg: "#fef3c7", color: "#92400e", border: "#fcd34d", count: "4 maler" },
            ].map(({ label, icon, bg, color, border, count }) => (
              <motion.div
                key={label}
                variants={ITEM}
                style={{ display: "flex", alignItems: "center", gap: "1rem", background: bg, border: `1.5px solid ${border}`, borderRadius: "1rem", padding: "1rem 1.25rem" }}
                whileHover={{ x: 6, transition: { type: "spring" as const, stiffness: 300, damping: 25 } }}
              >
                <span className="material-symbols-outlined" style={{ fontSize: "22px", color }}>{icon}</span>
                <div>
                  <div style={{ fontWeight: 700, fontSize: "0.9375rem", color: "#1e293b" }}>{label}</div>
                  <div style={{ fontSize: "0.75rem", color: "#64748b", marginTop: "0.125rem" }}>{count}</div>
                </div>
              </motion.div>
            ))}
          </motion.div>

          {/* Høyre: tekst og stats */}
          <motion.div
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true, margin: "-60px" }}
            variants={{ hidden: {}, visible: { transition: { staggerChildren: 0.1 } } }}
          >
            <motion.div
              variants={ITEM}
              style={{ display: "inline-block", background: "#d1fae5", color: "#005147", padding: "0.375rem 0.875rem", borderRadius: "9999px", fontSize: "0.7rem", fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.08em", marginBottom: "1.25rem" }}
            >
              Bygget for presisjon
            </motion.div>
            <motion.h2
              variants={ITEM}
              style={{ fontSize: "clamp(1.5rem, 3.5vw, 2.25rem)", fontWeight: 900, letterSpacing: "-0.04em", color: "#1e293b", marginBottom: "1rem", lineHeight: 1.12 }}
            >
              14 verktøy. Én plattform. Null kompromiss.
            </motion.h2>
            <motion.p
              variants={ITEM}
              style={{ fontSize: "1rem", color: "#64748b", lineHeight: 1.72, marginBottom: "1.75rem" }}
            >
              Hvert verktøy er bygget på norske standarder — NS 5814, NS-EN ISO 6946, NS 3453 og TEK17. Ingen estimater, ingen snarveier. Utviklet av <strong style={{ color: "#005147" }}>Hamim Ihrari</strong> for å gjøre faglig presisjon tilgjengelig for alle.
            </motion.p>
            <motion.div
              variants={ITEM}
              style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "1rem" }}
            >
              {STATS.map(({ num, label, icon }) => (
                <div key={label} style={{ display: "flex", alignItems: "center", gap: "0.75rem" }}>
                  <div style={{ width: "2.25rem", height: "2.25rem", borderRadius: "0.625rem", background: "#d1fae5", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                    <span className="material-symbols-outlined" style={{ fontSize: "16px", color: "#005147" }}>{icon}</span>
                  </div>
                  <div>
                    <div style={{ fontWeight: 900, fontSize: "1.125rem", color: "#1e293b", letterSpacing: "-0.03em", lineHeight: 1 }}>{num}</div>
                    <div style={{ fontSize: "0.7rem", color: "#64748b", fontWeight: 500, marginTop: "0.1rem" }}>{label}</div>
                  </div>
                </div>
              ))}
            </motion.div>
          </motion.div>

        </div>
      </section>

      {/* ════════════════════════════════════════════════════════════════════
          FAGVERKTØY — Kategorisert grid
      ════════════════════════════════════════════════════════════════════ */}
      <section id="fagverktoy" style={{ padding: "6rem 1.5rem" }}>
        <div style={{ maxWidth: "75rem", margin: "0 auto" }}>

          {/* Seksjon-header */}
          <motion.div
            style={{ marginBottom: "4rem" }}
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true, margin: "-80px" }}
            variants={{ hidden: {}, visible: { transition: { staggerChildren: 0.1 } } }}
          >
            <motion.div
              variants={ITEM}
              style={{ display: "inline-block", background: "#e0f2fe", color: "#0369a1", padding: "0.375rem 0.875rem", borderRadius: "9999px", fontSize: "0.7rem", fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.08em", marginBottom: "1rem" }}
            >
              Fagverktøy
            </motion.div>
            <motion.h2
              variants={ITEM}
              style={{ fontSize: "clamp(1.75rem, 4vw, 2.625rem)", fontWeight: 900, letterSpacing: "-0.04em", color: "#1e293b", marginBottom: "0.875rem", lineHeight: 1.1 }}
            >
              Spesialisert innen HMS, Prosjektstyring og Dokumentasjon.
            </motion.h2>
            <motion.p variants={ITEM} style={{ fontSize: "1.0625rem", color: "#64748b", maxWidth: "36rem" }}>
              Alle verktøy er bygget på gjeldende standarder — ingen innlogging, ingen ventetid.
            </motion.p>
          </motion.div>

          {/* Kategorier */}
          {TOOL_CATEGORIES.map((cat, catIdx) => (
            <motion.div
              key={cat.id}
              style={{ marginBottom: "4rem" }}
              initial="hidden"
              whileInView="visible"
              viewport={{ once: true, margin: "-60px" }}
              variants={{ hidden: {}, visible: { transition: { staggerChildren: 0.06, delayChildren: 0.05 } } }}
            >
              {/* Kategori-header */}
              <motion.div
                variants={ITEM}
                style={{ display: "flex", alignItems: "center", gap: "0.875rem", marginBottom: "1.5rem", paddingBottom: "1rem", borderBottom: "2px solid #f1f5f9" }}
              >
                <div style={{ width: "2.75rem", height: "2.75rem", borderRadius: "0.75rem", background: cat.color, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                  <span className="material-symbols-outlined" style={{ fontSize: "22px", color: cat.iconColor }}>{cat.icon}</span>
                </div>
                <div>
                  <h3 style={{ fontWeight: 800, fontSize: "1.125rem", color: "#1e293b", margin: 0, letterSpacing: "-0.025em" }}>{cat.label}</h3>
                  <p style={{ fontSize: "0.8125rem", color: "#64748b", margin: 0, marginTop: "0.125rem" }}>{cat.desc}</p>
                </div>
                <span style={{ marginLeft: "auto", background: "#f1f5f9", color: "#64748b", fontSize: "0.7rem", fontWeight: 700, padding: "0.25rem 0.625rem", borderRadius: "9999px" }}>
                  {cat.tools.length} verktøy
                </span>
              </motion.div>

              {/* Verktøy-grid */}
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(17rem, 1fr))", gap: "1rem" }}>
                {cat.tools.map((tool) =>
                  tool.comingSoon ? (
                    <ComingSoonCard key={tool.title} tool={tool} cat={cat} />
                  ) : (
                    <motion.div key={tool.title} variants={ITEM}>
                      <Link href={tool.href!} style={{ textDecoration: "none", display: "block" }}>
                        <motion.div
                          className="card"
                          style={{ cursor: "pointer", padding: "1.25rem", borderTop: `4px solid ${cat.topBorderColor}`, position: "relative" }}
                          whileHover={{ y: -4, boxShadow: "0 20px 48px rgba(0,81,71,0.09), 0 4px 16px rgba(0,81,71,0.05)" }}
                          transition={{ duration: 0.18 }}
                        >
                          {/* Kategori-chip + evt. WBS-tag */}
                          <div style={{ position: "absolute", top: "0.75rem", right: "0.75rem", display: "flex", flexDirection: "column", alignItems: "flex-end", gap: "0.3rem" }}>
                            <span style={{ background: cat.chipBg, color: cat.chipText, fontSize: "0.6rem", fontWeight: 700, padding: "0.2rem 0.5rem", borderRadius: "9999px", letterSpacing: "0.05em", textTransform: "uppercase" as const }}>
                              {cat.chipLabel}
                            </span>
                            {tool.wbsLinked && (
                              <motion.span
                                initial={{ opacity: 0 }}
                                animate={{ opacity: 1 }}
                                transition={{ delay: 0.2, duration: 0.35 }}
                                style={{ display: "inline-flex", alignItems: "center", gap: "0.2rem", background: "#f1f5f9", border: "1px solid #cbd5e1", color: "#475569", fontSize: "0.6rem", fontWeight: 700, padding: "0.2rem 0.45rem", borderRadius: "0.375rem", letterSpacing: "0.04em", textTransform: "uppercase" as const, whiteSpace: "nowrap" as const }}
                              >
                                <span className="material-symbols-outlined" style={{ fontSize: "10px" }}>link</span>
                                Knyttet til WBS
                              </motion.span>
                            )}
                          </div>
                          <div style={{ display: "flex", alignItems: "flex-start", gap: "0.875rem" }}>
                            <div style={{ width: "2.25rem", height: "2.25rem", borderRadius: "0.625rem", background: cat.color, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0, marginTop: "0.1rem" }}>
                              <span className="material-symbols-outlined" style={{ fontSize: "18px", color: cat.iconColor }}>{tool.icon}</span>
                            </div>
                            <div style={{ flex: 1, minWidth: 0, paddingRight: "3.5rem" }}>
                              <h4 style={{ fontWeight: 700, fontSize: "0.9375rem", color: "#1e293b", margin: "0 0 0.3rem", letterSpacing: "-0.015em" }}>{tool.title}</h4>
                              <p style={{ fontSize: "0.8125rem", color: "#64748b", margin: 0, lineHeight: 1.55 }}>{tool.desc}</p>
                            </div>
                          </div>
                          <div style={{ marginTop: "0.875rem", display: "flex", alignItems: "center", gap: "0.25rem", fontSize: "0.8rem", fontWeight: 700, color: "#005147" }}>
                            Åpne verktøy
                            <span className="material-symbols-outlined" style={{ fontSize: "14px" }}>arrow_forward</span>
                          </div>
                        </motion.div>
                      </Link>
                    </motion.div>
                  )
                )}
              </div>
            </motion.div>
          ))}
        </div>
      </section>

      {/* ════════════════════════════════════════════════════════════════════
          LÆRINGSSENTER
      ════════════════════════════════════════════════════════════════════ */}
      <section id="laer" style={{ background: "#f1f5f9", padding: "6rem 1.5rem" }}>
        <div style={{ maxWidth: "75rem", margin: "0 auto" }}>

          {/* Seksjon-header */}
          <motion.div
            style={{ marginBottom: "3.5rem" }}
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true, margin: "-80px" }}
            variants={{ hidden: {}, visible: { transition: { staggerChildren: 0.1 } } }}
          >
            <motion.div
              variants={ITEM}
              style={{ display: "inline-block", background: "#fef9c3", color: "#a16207", padding: "0.375rem 0.875rem", borderRadius: "9999px", fontSize: "0.7rem", fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.08em", marginBottom: "1rem" }}
            >
              Læringssenter
            </motion.div>
            <motion.h2
              variants={ITEM}
              style={{ fontSize: "clamp(1.75rem, 4vw, 2.625rem)", fontWeight: 900, letterSpacing: "-0.04em", color: "#1e293b", marginBottom: "0.875rem", lineHeight: 1.1 }}
            >
              Forstå teorien bak verktøyene.
            </motion.h2>
            <motion.p variants={ITEM} style={{ fontSize: "1.0625rem", color: "#64748b", maxWidth: "38rem" }}>
              Dypdykk i NS 5814, barrierestyring og byggherreforskriften. 22 fagartikler fordelt på 4 kategorier.
            </motion.p>
          </motion.div>

          {/* Læringsmodul-grid */}
          <motion.div
            style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(20rem, 1fr))", gap: "1.25rem" }}
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true, margin: "-60px" }}
            variants={STAGGER}
          >
            {LEARNING_MODULES.map((mod) => (
              <motion.div key={mod.id} variants={ITEM}>
                <Link href={mod.href} style={{ textDecoration: "none", display: "block", height: "100%" }}>
                  <motion.div
                    className="card"
                    style={{ height: "100%", cursor: "pointer", padding: "1.5rem" }}
                    whileHover={{ y: -4, boxShadow: "0 20px 48px rgba(0,0,0,0.07), 0 4px 16px rgba(0,0,0,0.04)" }}
                    transition={{ duration: 0.18 }}
                  >
                    {/* Header */}
                    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "1rem" }}>
                      <div style={{ width: "2.75rem", height: "2.75rem", borderRadius: "0.75rem", background: mod.color, display: "flex", alignItems: "center", justifyContent: "center" }}>
                        <span className="material-symbols-outlined" style={{ fontSize: "22px", color: mod.iconColor }}>{mod.icon}</span>
                      </div>
                      <div style={{ display: "flex", alignItems: "center", gap: "0.375rem", background: "#f1f5f9", padding: "0.25rem 0.625rem", borderRadius: "9999px" }}>
                        <span className="material-symbols-outlined" style={{ fontSize: "13px", color: "#64748b" }}>menu_book</span>
                        <span style={{ fontSize: "0.7rem", fontWeight: 700, color: "#64748b" }}>{mod.articles} artikler</span>
                      </div>
                    </div>

                    <h3 style={{ fontWeight: 800, fontSize: "1rem", color: "#1e293b", margin: "0 0 0.75rem", letterSpacing: "-0.02em" }}>
                      {mod.label}
                    </h3>

                    {/* Emne-liste */}
                    <ul style={{ listStyle: "none", padding: 0, margin: "0 0 1.25rem", display: "flex", flexDirection: "column", gap: "0.375rem" }}>
                      {mod.topics.map((topic) => (
                        <li key={topic} style={{ display: "flex", alignItems: "center", gap: "0.5rem", fontSize: "0.8125rem", color: "#64748b" }}>
                          <span className="material-symbols-outlined" style={{ fontSize: "13px", color: "#94a3b8", flexShrink: 0 }}>check_circle</span>
                          {topic}
                        </li>
                      ))}
                    </ul>

                    <div style={{ display: "inline-flex", alignItems: "center", gap: "0.25rem", fontSize: "0.8rem", fontWeight: 700, color: "#005147" }}>
                      Les artiklene
                      <span className="material-symbols-outlined" style={{ fontSize: "14px" }}>arrow_forward</span>
                    </div>
                  </motion.div>
                </Link>
              </motion.div>
            ))}
          </motion.div>
        </div>
      </section>

      {/* ════════════════════════════════════════════════════════════════════
          PERSONLIG BAKGRUNN
      ════════════════════════════════════════════════════════════════════ */}
      <section id="om" style={{ padding: "6rem 1.5rem" }}>
        <div style={{ maxWidth: "52rem", margin: "0 auto" }}>
          <motion.div
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true, margin: "-80px" }}
            variants={{ hidden: {}, visible: { transition: { staggerChildren: 0.12 } } }}
          >
            <motion.div
              variants={ITEM}
              style={{ display: "inline-block", background: "#e0f2fe", color: "#0369a1", padding: "0.375rem 0.875rem", borderRadius: "9999px", fontSize: "0.7rem", fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.08em", marginBottom: "1rem" }}
            >
              Bakgrunnen
            </motion.div>

            <motion.h2
              variants={ITEM}
              style={{ fontSize: "clamp(1.75rem, 4vw, 2.5rem)", fontWeight: 900, letterSpacing: "-0.04em", color: "#1e293b", marginBottom: "1.5rem", lineHeight: 1.12 }}
            >
              Ett hode. 14 verktøy.
            </motion.h2>

            {/* Sitat-boks */}
            <motion.blockquote
              variants={ITEM}
              style={{
                margin: "0 0 2rem",
                padding: "1.75rem 2rem",
                borderLeft: "4px solid #0d9488",
                borderRadius: "0 1rem 1rem 0",
                background: "#f8fafc",
                fontSize: "1.0625rem",
                lineHeight: 1.75,
                color: "#475569",
                fontStyle: "normal",
              }}
            >
              ByggNexus er broen mellom tunge standarder og moderne digitalisering, egenhendig utviklet av{" "}
              <strong style={{ color: "#005147" }}>Hamim Ihrari</strong>. Som byggstudent så Hamim behovet for et system som ikke bare regner riktig, men som også forklarer logikken bak. Resultatet er 14 egenkodede moduler som setter en ny standard for digitalt ingeniørarbeid.
            </motion.blockquote>

            <motion.div
              variants={ITEM}
              style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(12rem, 1fr))", gap: "1rem" }}
            >
              {[
                { icon: "person",  label: "Utviklet av", value: "Hamim Ihrari" },
                { icon: "build",   label: "Verktøy",     value: "14 moduler" },
                { icon: "gavel",   label: "Standard",    value: "NS 5814:2021" },
              ].map(({ icon, label, value }) => (
                <div key={label} className="card" style={{ padding: "1rem 1.25rem", display: "flex", alignItems: "center", gap: "0.875rem" }}>
                  <span className="material-symbols-outlined" style={{ fontSize: "20px", color: "#0d9488" }}>{icon}</span>
                  <div>
                    <div style={{ fontSize: "0.7rem", fontWeight: 700, color: "#94a3b8", textTransform: "uppercase", letterSpacing: "0.06em" }}>{label}</div>
                    <div style={{ fontSize: "0.9375rem", fontWeight: 700, color: "#1e293b" }}>{value}</div>
                  </div>
                </div>
              ))}
            </motion.div>
          </motion.div>
        </div>
      </section>

      {/* ════════════════════════════════════════════════════════════════════
          CTA-BANNER
      ════════════════════════════════════════════════════════════════════ */}
      <section style={{ background: "#005147", padding: "5rem 1.5rem", textAlign: "center" }}>
        <motion.div
          style={{ maxWidth: "44rem", margin: "0 auto" }}
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true }}
          variants={{ hidden: {}, visible: { transition: { staggerChildren: 0.12 } } }}
        >
          <motion.h2
            variants={ITEM}
            style={{ fontSize: "clamp(1.75rem, 4vw, 2.5rem)", fontWeight: 900, letterSpacing: "-0.04em", color: "#ffffff", marginBottom: "1rem", lineHeight: 1.12 }}
          >
            Klar til å levere bedre analyser?
          </motion.h2>
          <motion.p
            variants={ITEM}
            style={{ fontSize: "1.0625rem", color: "rgba(255,255,255,0.65)", marginBottom: "2.25rem" }}
          >
            Alle 14 verktøy venter. Ingen konto, ingen ventetid.
          </motion.p>
          <motion.div variants={ITEM} style={{ display: "flex", gap: "0.875rem", justifyContent: "center", flexWrap: "wrap" }}>
            <Link
              href="/dashboard"
              style={{ display: "inline-flex", alignItems: "center", gap: "0.5rem", background: "#ffffff", color: "#005147", fontWeight: 700, fontSize: "0.9375rem", padding: "0.875rem 2rem", borderRadius: "0.75rem", textDecoration: "none", transition: "opacity 150ms" }}
              onMouseEnter={(e) => (e.currentTarget.style.opacity = "0.92")}
              onMouseLeave={(e) => (e.currentTarget.style.opacity = "1")}
            >
              Åpne app
              <span className="material-symbols-outlined" style={{ fontSize: "18px" }}>arrow_forward</span>
            </Link>
            <a
              href="#laer"
              style={{ display: "inline-flex", alignItems: "center", gap: "0.5rem", background: "rgba(255,255,255,0.12)", color: "#ffffff", fontWeight: 600, fontSize: "0.9375rem", padding: "0.875rem 2rem", borderRadius: "0.75rem", textDecoration: "none", border: "1px solid rgba(255,255,255,0.2)", transition: "background 150ms" }}
              onMouseEnter={(e) => (e.currentTarget.style.background = "rgba(255,255,255,0.18)")}
              onMouseLeave={(e) => (e.currentTarget.style.background = "rgba(255,255,255,0.12)")}
            >
              Utforsk læremner
            </a>
          </motion.div>
        </motion.div>
      </section>

      {/* ════════════════════════════════════════════════════════════════════
          FOOTER
      ════════════════════════════════════════════════════════════════════ */}
      <footer style={{ background: "#f8fafc", borderTop: "1px solid #e2e8f0", padding: "2.5rem 1.5rem" }}>
        <div style={{ maxWidth: "75rem", margin: "0 auto", display: "flex", flexDirection: "column", alignItems: "center", gap: "1rem" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "0.625rem" }}>
            <div style={{ width: "1.875rem", height: "1.875rem", borderRadius: "0.5rem", background: "linear-gradient(135deg, #005147, #0d9488)", display: "flex", alignItems: "center", justifyContent: "center" }}>
              <span style={{ color: "white", fontSize: "0.55rem", fontWeight: 900 }}>BN</span>
            </div>
            <span style={{ fontWeight: 800, fontSize: "1rem", letterSpacing: "-0.025em", color: "#1e293b" }}>ByggNexus</span>
          </div>
          <p style={{ fontSize: "0.875rem", color: "#94a3b8", textAlign: "center", maxWidth: "36rem", lineHeight: 1.75, margin: 0 }}>
            Utviklet av én student som har sittet i samme båt, for alle oss andre som vil levere bedre.
          </p>
          <div style={{ display: "flex", alignItems: "center", gap: "1rem", flexWrap: "wrap", justifyContent: "center" }}>
            <p style={{ fontSize: "0.75rem", color: "#cbd5e1", margin: 0 }}>
              Developed by <span style={{ fontWeight: 700, color: "#94a3b8" }}>Hamim Ihrari</span> · © 2026
            </p>
            <a
              href="https://www.linkedin.com/in/hamim-ihrari-527816390/"
              target="_blank"
              rel="noopener noreferrer"
              style={{ display: "inline-flex", alignItems: "center", gap: "0.375rem", fontSize: "0.75rem", fontWeight: 600, color: "#64748b", textDecoration: "none", padding: "0.25rem 0.625rem", borderRadius: "9999px", border: "1px solid #e2e8f0", transition: "all 150ms" }}
              onMouseEnter={(e) => { e.currentTarget.style.color = "#0a66c2"; e.currentTarget.style.borderColor = "#0a66c2"; }}
              onMouseLeave={(e) => { e.currentTarget.style.color = "#64748b"; e.currentTarget.style.borderColor = "#e2e8f0"; }}
            >
              <svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor" style={{ flexShrink: 0 }}>
                <path d="M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433a2.062 2.062 0 0 1-2.063-2.065 2.064 2.064 0 1 1 2.063 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z"/>
              </svg>
              LinkedIn
            </a>
          </div>
        </div>
      </footer>

    </div>
  );
}
