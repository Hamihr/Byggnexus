"use client";
import Link from "next/link";
import { useState, useMemo } from "react";

const ALLE_VERKTØY = [
  // HMS & Risiko
  { href: "/ros",           tittel: "ROS-Analyse",              besk: "Risiko og Sårbarhetsanalyse S×K iht. NS 5814:2021 — fargekodede risikotall og PDF",    ikon: "analytics",     kategori: "HMS & Risiko" },
  { href: "/sja",           tittel: "SJA-Generator",            besk: "Sikker Jobb Analyse iht. NS 5814 med trinnvis prosess og PDF-eksport",                  ikon: "verified_user", kategori: "HMS & Risiko" },
  { href: "/bowtie",        tittel: "Bow Tie-Analyse",          besk: "Sløyfemodell med SVG-piler — årsaker, barrierer og konsekvenser rundt én topphendelse",  ikon: "hub",           kategori: "HMS & Risiko" },
  { href: "/eta",           tittel: "ETA Hendelsestre",         besk: "Barriere-analyse og kumulativ sviktsannsynlighet gjennom et hendelsestre",               ikon: "lan",           kategori: "HMS & Risiko" },
  { href: "/skaderisiko",   tittel: "Risikovurdering",          besk: "5×5-risikomatrise S×K iht. NS 5815:2006 med for/etter-tiltak, ansvarlig, frist og PDF",  ikon: "warning",       kategori: "HMS & Risiko" },
  { href: "/tg",            tittel: "TG-Bibliotek",             besk: "SINTEF Tilstandsgrader TG0–TG3 og Uldal 20550 U-verdi vurdering iht. NS 3424",          ikon: "assignment",    kategori: "HMS & Risiko" },
  // Prosjektstyring
  { href: "/wbs",           tittel: "WBS-Kalkulator",           besk: "Interaktiv Work Breakdown Structure med budsjett-roll-up, WBS-koder og PDF-eksport",     ikon: "device_hub",    kategori: "Prosjekt" },
  { href: "/evm",           tittel: "S-kurve: Kum. kostnad",    besk: "EVM Dashboard — S-kurve med SPI og CPI i sanntid (bygger på WBS)",                      ikon: "area_chart",    kategori: "Prosjekt" },
  { href: "/pert-standard", tittel: "Trippelanslag",            besk: "Forventet varighet te = (a + 4m + b) / 6 — PERT-metoden for usikkerhetsstyring",         ikon: "bar_chart",     kategori: "Prosjekt" },
  { href: "/pert-avansert", tittel: "Trippelanslag Avansert",   besk: "P1/P99 og standardavvik for usikkerhetsstyring og Monte Carlo-simulering",               ikon: "query_stats",   kategori: "Prosjekt" },
  { href: "/cpm",           tittel: "CPM: Kritisk vei",         besk: "Kritisk linjeanalyse med Total Float og nettverksdiagram for fremdriftsplan",             ikon: "timeline",      kategori: "Prosjekt" },
  { href: "/kalkyle-risiko",tittel: "Kalkyle & Risiko",         besk: "Suksessiv kalkulasjon — P50/P85 kostnadsestimat og Tornado-diagram iht. NS 3453",        ikon: "calculate",     kategori: "Prosjekt" },
  // Tekniske beregninger
  { href: "/u-verdi",       tittel: "U-verdi",                  besk: "Lag-for-lag varmegjennomgang U = 1/Rtot iht. NS-EN ISO 6946",                            ikon: "layers",        kategori: "Teknisk" },
  { href: "/lcc",           tittel: "LCC-Kalkulator",           besk: "Livssykluskostnad — nåverdi, annuitetsfaktor og lønnsomhet iht. NS-EN 15459",            ikon: "savings",       kategori: "Teknisk" },
  { href: "/overvann",      tittel: "Overvann",                 besk: "Rasjonell metode Q = C·I·A·kf + rørdimensjonering og fordrøyningsvolum",                 ikon: "water_drop",    kategori: "Teknisk" },
  { href: "/koordinat",    tittel: "Koordinatkalkulator",      besk: "Polarmåling, pol/rekt-transformasjon og geodetisk kontroll — Gon, Grad og Rad",            ikon: "my_location",   kategori: "Teknisk" },
  { href: "/varmetap",     tittel: "Varmetap & Energibehov",   besk: "NS 3031 gradtallsmetode — transmisjon, kuldebroer, infiltrasjon, ventilasjon og TEK17 §14-sjekk", ikon: "thermostat",    kategori: "Teknisk" },
  // HMS (ekstra)
  { href: "/sha-plan",    tittel: "SHA-Plan Generator",       besk: "Generer komplett SHA-plan iht. Byggherreforskriften 2009 — prosjektinfo, risikoer, tiltak og PDF", ikon: "gavel",         kategori: "HMS & Risiko" },
] as const;

const KATEGORIER = ["Alle", "HMS & Risiko", "Prosjekt", "Teknisk"] as const;

const KATEGORI_FARGE: Record<string, { bg: string; text: string }> = {
  "HMS & Risiko": { bg: "#ccfbf1", text: "#065f46" },
  Prosjekt:       { bg: "#f1f5f9", text: "#334155" },
  Teknisk:        { bg: "#fef3c7", text: "#92400e" },
};

export default function KalkulatorHub() {
  const [søk, setSøk] = useState("");
  const [aktiveKat, setAktiveKat] = useState<string>("Alle");

  const filtrert = useMemo(() => {
    const q = søk.toLowerCase();
    return ALLE_VERKTØY.filter((v) => {
      const matchKat = aktiveKat === "Alle" || v.kategori === aktiveKat;
      const matchSøk = q === "" || v.tittel.toLowerCase().includes(q) || v.besk.toLowerCase().includes(q);
      return matchKat && matchSøk;
    });
  }, [søk, aktiveKat]);

  return (
    <div style={{ maxWidth: "80rem", margin: "0 auto", padding: "2.5rem 2rem 4rem" }}>

      {/* Hero */}
      <div style={{
        borderRadius: "1.5rem",
        background: "linear-gradient(135deg, #004038 0%, #006b5e 100%)",
        padding: "2.5rem 2.5rem 2.25rem",
        marginBottom: "2.5rem",
        position: "relative", overflow: "hidden",
      }}>
        <div style={{
          position: "absolute", inset: 0, borderRadius: "1.5rem", pointerEvents: "none",
          backgroundImage: "linear-gradient(rgba(255,255,255,0.03) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.03) 1px, transparent 1px)",
          backgroundSize: "48px 48px",
        }} />
        <h1 style={{ fontSize: "clamp(1.375rem, 3.5vw, 2rem)", fontWeight: 800, color: "white", letterSpacing: "-0.025em", marginBottom: "0.625rem", position: "relative" }}>
          Ingeniørverktøy — Oversikt
        </h1>
        <p style={{ fontSize: "0.9rem", color: "rgba(255,255,255,0.82)", maxWidth: "44rem", lineHeight: 1.75, position: "relative" }}>
          18 spesialiserte kalkulatorer og analyseverktøy for byggfag,
          prosjektstyring og HMS — alle basert på Norsk Standard og SINTEF Byggforsk.
        </p>
      </div>

      {/* Søk + filter */}
      <div style={{ display: "flex", gap: "1rem", flexWrap: "wrap", marginBottom: "1.75rem", alignItems: "center" }}>
        <div style={{ position: "relative", flex: "1 1 260px" }}>
          <span className="material-symbols-outlined" style={{ position: "absolute", left: "0.875rem", top: "50%", transform: "translateY(-50%)", fontSize: "18px", color: "#94a3b8" }}>search</span>
          <input value={søk} onChange={(e) => setSøk(e.target.value)}
            placeholder="Søk etter verktøy..."
            style={{
              width: "100%", padding: "0.625rem 0.875rem 0.625rem 2.75rem",
              borderRadius: "0.75rem", border: "1.5px solid rgba(0,81,71,0.18)",
              fontSize: "0.875rem", fontFamily: "Manrope, sans-serif", backgroundColor: "white",
            }} />
        </div>
        <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap" }}>
          {KATEGORIER.map((kat) => (
            <button key={kat} onClick={() => setAktiveKat(kat)} style={{
              padding: "0.4375rem 0.875rem", borderRadius: "999px", cursor: "pointer",
              fontFamily: "Manrope, sans-serif", fontSize: "0.8125rem", fontWeight: 600,
              border: `1.5px solid ${aktiveKat === kat ? "#005147" : "rgba(0,81,71,0.18)"}`,
              backgroundColor: aktiveKat === kat ? "#005147" : "white",
              color: aktiveKat === kat ? "white" : "#005147",
              transition: "all 150ms",
            }}>
              {kat}
            </button>
          ))}
        </div>
      </div>

      {/* Verktøy-grid */}
      {filtrert.length > 0 ? (
        <div style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fill, minmax(min(100%, 270px), 1fr))",
          gap: "1rem",
        }}>
          {filtrert.map((v) => {
            const kf = KATEGORI_FARGE[v.kategori] ?? { bg: "#f1f5f9", text: "#475569" };
            return (
              <Link key={v.href} href={v.href} style={{ textDecoration: "none" }}>
                <div
                  style={{
                    backgroundColor: "white",
                    border: "1.5px solid rgba(0,81,71,0.12)",
                    borderRadius: "1rem", padding: "1.25rem",
                    height: "100%", cursor: "pointer",
                    transition: "box-shadow 200ms, transform 200ms, border-color 200ms",
                    display: "flex", flexDirection: "column",
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.boxShadow = "0 12px 32px rgba(0,81,71,0.12)";
                    e.currentTarget.style.transform = "translateY(-3px)";
                    e.currentTarget.style.borderColor = "#005147";
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.boxShadow = "";
                    e.currentTarget.style.transform = "";
                    e.currentTarget.style.borderColor = "rgba(0,81,71,0.12)";
                  }}
                >
                  <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", marginBottom: "0.875rem" }}>
                    <div style={{ width: "2.5rem", height: "2.5rem", borderRadius: "0.75rem", backgroundColor: "rgba(0,81,71,0.08)", display: "flex", alignItems: "center", justifyContent: "center" }}>
                      <span className="material-symbols-outlined" style={{ fontSize: "1.25rem", color: "#005147" }}>{v.ikon}</span>
                    </div>
                    <span style={{ fontSize: "0.6rem", fontWeight: 700, letterSpacing: "0.06em", textTransform: "uppercase", padding: "0.2rem 0.5rem", borderRadius: "999px", backgroundColor: kf.bg, color: kf.text }}>
                      {v.kategori}
                    </span>
                  </div>
                  <div style={{ fontWeight: 800, fontSize: "0.9375rem", color: "#1e293b", marginBottom: "0.375rem" }}>{v.tittel}</div>
                  <div style={{ fontSize: "0.775rem", color: "#64748b", lineHeight: 1.55, flex: 1 }}>{v.besk}</div>
                  <div style={{ marginTop: "1rem", display: "flex", alignItems: "center", gap: "0.25rem", color: "#005147", fontSize: "0.75rem", fontWeight: 600 }}>
                    Åpne verktøy
                    <span className="material-symbols-outlined" style={{ fontSize: "14px" }}>arrow_forward</span>
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
      ) : (
        <div style={{ textAlign: "center", padding: "3rem 2rem", color: "#94a3b8" }}>
          <span className="material-symbols-outlined" style={{ fontSize: "3rem", display: "block", marginBottom: "0.75rem" }}>search_off</span>
          Ingen verktøy matcher søket
        </div>
      )}

      {/* Footer note */}
      <div style={{
        marginTop: "2.5rem", padding: "1rem 1.25rem",
        backgroundColor: "rgba(0,81,71,0.04)", borderRadius: "0.875rem",
        border: "1px solid rgba(0,81,71,0.1)", fontSize: "0.75rem", color: "#64748b", lineHeight: 1.7,
      }}>
        Alle beregninger er basert på Norsk Standard (NS), SINTEF Byggforsk og Eurocode.
        Bruk som støtteverktøy — kritiske beregninger skal kontrolleres av ansvarlig prosjekterende.
      </div>
    </div>
  );
}
