"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, useMemo, useEffect } from "react";
import type { Article } from "@/lib/content";

const SIST_BRUKT_KEY = "byggnexus-sist-brukt-v1";
const MAX_SIST = 3;

interface Category {
  id: string;
  label: string;
  icon: string;
  description: string;
}

/* ─── Ingeniørverktøy grupper ────────────────────────────────────────── */

interface Verktøy {
  href: string;
  ikon: string;
  label: string;
  subItem?: true;      // vises med ↳ innrykk (S-kurve under WBS)
}

interface Gruppe {
  id: string;
  tittel: string;
  ikon: string;
  verktøy: Verktøy[];
}

const GRUPPER: Gruppe[] = [
  {
    id: "hmsKost",
    tittel: "HMS, Risiko & Kostnadsstyring",
    ikon: "shield",
    verktøy: [
      { href: "/ros",           ikon: "analytics",     label: "ROS – Risikoanalyse" },
      { href: "/sja",           ikon: "verified_user", label: "SJA – Sikker Jobb Analyse" },
      { href: "/sha-plan",      ikon: "gavel",         label: "SHA-Plan Generator" },
      { href: "/wbs",           ikon: "device_hub",    label: "WBS – Struktur" },
      { href: "/evm",           ikon: "area_chart",    label: "S-kurve: Kumulativ kostnad", subItem: true },
      { href: "/pert-standard", ikon: "bar_chart",     label: "Trippelanslag" },
      { href: "/kalkyle-risiko",ikon: "calculate",     label: "Kalkyle & Risiko" },
      { href: "/koordinat",     ikon: "my_location",   label: "Koordinatkalkulator" },
      { href: "/varmetap",      ikon: "thermostat",    label: "Varmetap & Energibehov" },
    ],
  },
];

/* ─── Komplett verktøyliste (brukes av sist-brukt og command palette) ─── */
export const ALLE_VERKTØY: Verktøy[] = [
  { href: "/ros",           ikon: "analytics",     label: "ROS – Risikoanalyse" },
  { href: "/sja",           ikon: "verified_user", label: "SJA – Sikker Jobb Analyse" },
  { href: "/bowtie",        ikon: "hub",           label: "Bow Tie-Analyse" },
  { href: "/eta",           ikon: "lan",           label: "ETA Hendelsestre" },
  { href: "/skaderisiko",   ikon: "warning",       label: "Risikovurdering (5×5)" },
  { href: "/tg",            ikon: "assignment",    label: "TG-Bibliotek (NS 3424)" },
  { href: "/wbs",           ikon: "device_hub",    label: "WBS – Struktur" },
  { href: "/evm",           ikon: "area_chart",    label: "S-kurve: Kumulativ kostnad" },
  { href: "/pert-standard", ikon: "bar_chart",     label: "Trippelanslag (PERT)" },
  { href: "/pert-avansert", ikon: "query_stats",   label: "Trippelanslag Avansert" },
  { href: "/cpm",           ikon: "timeline",      label: "CPM – Kritisk vei" },
  { href: "/kalkyle-risiko",ikon: "calculate",     label: "Kalkyle & Risiko" },
  { href: "/u-verdi",       ikon: "layers",        label: "U-verdi Kalkulator" },
  { href: "/lcc",           ikon: "savings",       label: "LCC-Kalkulator" },
  { href: "/overvann",      ikon: "water_drop",    label: "Overvannskalkulator" },
  { href: "/koordinat",     ikon: "my_location",   label: "Koordinatkalkulator" },
  { href: "/varmetap",      ikon: "thermostat",    label: "Varmetap & Energibehov" },
  { href: "/sha-plan",      ikon: "gavel",         label: "SHA-Plan Generator" },
];

function alleVerktøyHrefs() {
  return GRUPPER.flatMap((g) => g.verktøy.map((v) => v.href));
}

function leseSistBrukt(): Verktøy[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(SIST_BRUKT_KEY);
    if (!raw) return [];
    const hrefs: string[] = JSON.parse(raw);
    return hrefs.map(h => ALLE_VERKTØY.find(v => v.href === h)).filter(Boolean) as Verktøy[];
  } catch { return []; }
}

function lagreSistBrukt(href: string) {
  if (typeof window === "undefined") return;
  try {
    const existing: string[] = JSON.parse(localStorage.getItem(SIST_BRUKT_KEY) ?? "[]");
    const oppdatert = [href, ...existing.filter(h => h !== href)].slice(0, MAX_SIST);
    localStorage.setItem(SIST_BRUKT_KEY, JSON.stringify(oppdatert));
  } catch { /* ignore */ }
}

export default function Sidebar({
  categories,
  articles,
  onClose,
}: {
  categories: Category[];
  articles: Article[];
  onClose?: () => void;
}) {
  const pathname = usePathname();
  const [query, setQuery] = useState("");
  const [sistBrukt, setSistBrukt] = useState<Verktøy[]>([]);

  // Spor besøkte verktøy
  useEffect(() => {
    const erVerktøy = ALLE_VERKTØY.some(v => v.href === pathname);
    if (erVerktøy) {
      lagreSistBrukt(pathname);
      setSistBrukt(leseSistBrukt());
    }
  }, [pathname]);

  // Last sist-brukt ved mount
  useEffect(() => { setSistBrukt(leseSistBrukt()); }, []);
  const [emnerOpen, setEmnerOpen] = useState(true);
  const [hmsKostOpen, setHmsKostOpen] = useState(() =>
    typeof window !== "undefined" && (
      window.location.pathname === "/hms" ||
      window.location.pathname.startsWith("/laer-") ||
      window.location.pathname.startsWith("/kategori/hms") ||
      window.location.pathname.startsWith("/kategori/kost")
    )
  );

  // Finn hvilken gruppe er aktiv basert på pathname
  const aktiveGruppe = useMemo(() => {
    return GRUPPER.find((g) => g.verktøy.some((v) => pathname === v.href))?.id ?? null;
  }, [pathname]);

  const [åpneGrupper, setÅpneGrupper] = useState<Set<string>>(() => {
    return aktiveGruppe ? new Set([aktiveGruppe]) : new Set(["hmsKost"]);
  });

  // Åpne gruppen som inneholder aktiv rute automatisk
  useEffect(() => {
    if (aktiveGruppe) {
      setÅpneGrupper((prev) => new Set([...prev, aktiveGruppe]));
    }
  }, [aktiveGruppe]);

  const toggleGruppe = (id: string) => {
    setÅpneGrupper((prev) => {
      const neste = new Set(prev);
      if (neste.has(id)) neste.delete(id);
      else neste.add(id);
      return neste;
    });
  };

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return [];
    return articles
      .filter((a) => a.title.toLowerCase().includes(q) || a.slug.toLowerCase().includes(q))
      .slice(0, 8);
  }, [query, articles]);

  const erIngeniørRute = alleVerktøyHrefs().includes(pathname as never);

  return (
    <aside style={{
      width: "16rem", flexShrink: 0,
      display: "flex", flexDirection: "column",
      height: "100%", overflowY: "auto",
      backgroundColor: "var(--color-surface-lowest)",
      boxShadow: "var(--shadow-card)",
    }}>
      {/* Lukkeknapp mobil */}
      {onClose && (
        <div style={{ display: "flex", justifyContent: "flex-end", padding: "0.75rem 0.75rem 0" }}>
          <button onClick={onClose} aria-label="Lukk meny"
            style={{ background: "none", border: "none", cursor: "pointer", padding: "0.375rem", borderRadius: "0.5rem", display: "flex", alignItems: "center" }}
            onMouseEnter={(e) => (e.currentTarget.style.backgroundColor = "var(--color-surface-low)")}
            onMouseLeave={(e) => (e.currentTarget.style.backgroundColor = "transparent")}
          >
            <span className="material-symbols-outlined" style={{ fontSize: "1.25rem", color: "var(--color-on-surface-variant)" }}>close</span>
          </button>
        </div>
      )}

      {/* Logo */}
      <div style={{ padding: "1.5rem 1.5rem 1rem" }}>
        <Link href="/" style={{ display: "flex", alignItems: "center", textDecoration: "none" }}>
          <img src="/logo.svg" alt="ByggNexus" style={{ height: "2.25rem", width: "auto" }} />
        </Link>
        <p style={{ fontSize: "0.7rem", color: "var(--color-outline)", marginTop: "0.25rem" }}>
          Læringsportal for byggfag
        </p>
      </div>

      {/* Søk */}
      <div style={{ padding: "0 0.75rem 0.75rem", position: "relative" }}>
        <div style={{ position: "relative" }}>
          <span className="material-symbols-outlined" style={{ position: "absolute", left: "0.75rem", top: "50%", transform: "translateY(-50%)", fontSize: "1rem", color: "var(--color-outline)", pointerEvents: "none" }}>search</span>
          <input type="search" value={query} onChange={(e) => setQuery(e.target.value)}
            placeholder="Søk i artikler…" className="input-field"
            style={{ paddingLeft: "2.25rem", fontSize: "0.8125rem" }} />
        </div>
        {results.length > 0 && (
          <div style={{ marginTop: "0.375rem", backgroundColor: "var(--color-surface-lowest)", borderRadius: "0.625rem", boxShadow: "0 8px 24px rgba(23,28,31,0.10)", overflow: "hidden" }}>
            {results.map((a) => (
              <Link key={a.slug} href={`/kategori/${a.category}/${a.slug}`} onClick={() => setQuery("")} style={{ display: "block", textDecoration: "none" }}>
                <div style={{ padding: "0.5rem 0.875rem", fontSize: "0.8125rem", color: "var(--color-on-surface)", transition: "background 120ms" }}
                  onMouseEnter={(e) => (e.currentTarget.style.backgroundColor = "var(--color-surface-low)")}
                  onMouseLeave={(e) => (e.currentTarget.style.backgroundColor = "")}>
                  <span style={{ fontWeight: 500 }}>{a.title}</span>
                  <span style={{ fontSize: "0.7rem", color: "var(--color-outline)", marginLeft: "0.5rem" }}>{a.categoryLabel}</span>
                </div>
              </Link>
            ))}
          </div>
        )}
      </div>

      {/* Nav */}
      <nav style={{ flex: 1, padding: "0 0.75rem", overflowY: "auto" }}>
        <div style={{ display: "flex", flexDirection: "column", gap: "0.25rem" }}>

          {/* ── Sist brukt ── */}
          {sistBrukt.length > 0 && (
            <div style={{ marginBottom: "0.375rem" }}>
              <p style={{ fontSize: "0.575rem", fontWeight: 700, letterSpacing: "0.1em", color: "var(--color-outline)", textTransform: "uppercase", padding: "0 0.75rem", marginBottom: "0.25rem" }}>
                Sist brukt
              </p>
              <div style={{ display: "flex", flexDirection: "column", gap: "0.0625rem", background: "rgba(0,81,71,0.04)", borderRadius: "0.75rem", padding: "0.25rem 0" }}>
                {sistBrukt.map((v) => (
                  <Link key={v.href} href={v.href}
                    className={`nav-link${pathname === v.href ? " nav-link-active" : ""}`}
                    style={{ fontSize: "0.775rem", paddingTop: "0.3rem", paddingBottom: "0.3rem" }}
                  >
                    <span className="material-symbols-outlined" style={{ fontSize: "14px" }}>{v.ikon}</span>
                    <span style={{ fontSize: "0.775rem" }}>{v.label}</span>
                  </Link>
                ))}
              </div>
            </div>
          )}

          {/* Hjem */}
          <Link href="/" className={`nav-link${pathname === "/" ? " nav-link-active" : ""}`}>
            <span className="material-symbols-outlined" style={{ fontSize: "18px" }}>home</span>
            <span style={{ fontSize: "0.8125rem" }}>Hjem</span>
          </Link>

          {/* Emner */}
          <div>
            <button onClick={() => setEmnerOpen((v) => !v)} style={{
              width: "100%", display: "flex", alignItems: "center", gap: "0.625rem",
              padding: "0.5rem 0.75rem", borderRadius: "0.75rem", border: "none",
              background: "none", cursor: "pointer", fontFamily: "Manrope, sans-serif",
              color: "var(--color-on-surface-variant)", transition: "background 120ms",
            }}
              onMouseEnter={(e) => (e.currentTarget.style.backgroundColor = "var(--color-surface-low)")}
              onMouseLeave={(e) => (e.currentTarget.style.backgroundColor = "transparent")}
            >
              <span className="material-symbols-outlined" style={{ fontSize: "18px" }}>book</span>
              <span style={{ fontSize: "0.8125rem", fontWeight: 500, flex: 1, textAlign: "left" }}>Emner</span>
              <span className="material-symbols-outlined" style={{ fontSize: "14px", transition: "transform 200ms", transform: emnerOpen ? "rotate(180deg)" : "rotate(0deg)" }}>expand_more</span>
            </button>
            {emnerOpen && (
              <div style={{ paddingLeft: "0.875rem", display: "flex", flexDirection: "column", gap: "0.125rem", marginTop: "0.125rem" }}>

                {/* ENØK og LOH — enkle lenker (uendret) */}
                {categories.filter((c) => c.id === "enok" || c.id === "loh").map((cat) => {
                  const isActive = pathname.startsWith(`/kategori/${cat.id}`);
                  return (
                    <Link key={cat.id} href={`/kategori/${cat.id}`} className={`nav-link${isActive ? " nav-link-active" : ""}`} style={{ fontSize: "0.8125rem" }}>
                      <span className="material-symbols-outlined" style={{ fontSize: "16px" }}>{cat.icon}</span>
                      <span style={{ fontSize: "0.8125rem" }}>{cat.label}</span>
                    </Link>
                  );
                })}

                {/* HMS, Risiko & Kostnadsstyring — kombinert ekspanderbar gruppe */}
                {(() => {
                  const hmsKostAktiv =
                    pathname === "/hms" ||
                    pathname.startsWith("/laer-") ||
                    pathname.startsWith("/kategori/hms") ||
                    pathname.startsWith("/kategori/kost");
                  return (
                    <div>
                      <button
                        onClick={() => setHmsKostOpen((v) => !v)}
                        style={{
                          width: "100%", display: "flex", alignItems: "center", gap: "0.5rem",
                          padding: "0.4rem 0.75rem", borderRadius: "0.625rem", border: "none",
                          background: hmsKostAktiv && !hmsKostOpen ? "rgba(0,81,71,0.07)" : "none",
                          cursor: "pointer", fontFamily: "Manrope, sans-serif",
                          color: hmsKostAktiv ? "var(--color-primary)" : "var(--color-on-surface-variant)",
                          transition: "background 120ms",
                        }}
                        onMouseEnter={(e) => (e.currentTarget.style.backgroundColor = "var(--color-surface-low)")}
                        onMouseLeave={(e) => (e.currentTarget.style.backgroundColor =
                          hmsKostAktiv && !hmsKostOpen ? "rgba(0,81,71,0.07)" : "transparent"
                        )}
                      >
                        <span className="material-symbols-outlined" style={{ fontSize: "16px" }}>shield</span>
                        <span style={{ fontSize: "0.8125rem", fontWeight: hmsKostAktiv ? 700 : 500, flex: 1, textAlign: "left" }}>
                          HMS, Risiko & Kostnadsstyring
                        </span>
                        <span className="material-symbols-outlined" style={{ fontSize: "13px", transition: "transform 200ms", transform: hmsKostOpen ? "rotate(180deg)" : "rotate(0deg)" }}>
                          expand_more
                        </span>
                      </button>
                      {hmsKostOpen && (
                        <div style={{
                          paddingLeft: "1.5rem",
                          borderLeft: "1.5px solid rgba(0,81,71,0.15)",
                          marginLeft: "1.1rem",
                          display: "flex", flexDirection: "column", gap: "0.0625rem",
                          marginBottom: "0.125rem",
                        }}>
                          <Link href="/hms" className={`nav-link${pathname === "/hms" ? " nav-link-active" : ""}`} style={{ fontSize: "0.775rem", paddingTop: "0.3rem", paddingBottom: "0.3rem" }}>
                            <span className="material-symbols-outlined" style={{ fontSize: "14px" }}>home_health</span>
                            <span>Teori & Oversikt</span>
                          </Link>
                          <Link href="/laer-ros" className={`nav-link${pathname === "/laer-ros" ? " nav-link-active" : ""}`} style={{ fontSize: "0.775rem", paddingTop: "0.3rem", paddingBottom: "0.3rem" }}>
                            <span className="material-symbols-outlined" style={{ fontSize: "14px" }}>analytics</span>
                            <span>ROS – Metode</span>
                          </Link>
                          <Link href="/laer-bowtie" className={`nav-link${pathname === "/laer-bowtie" ? " nav-link-active" : ""}`} style={{ fontSize: "0.775rem", paddingTop: "0.3rem", paddingBottom: "0.3rem" }}>
                            <span className="material-symbols-outlined" style={{ fontSize: "14px" }}>hub</span>
                            <span>Bow Tie – Metode</span>
                          </Link>
                          <Link href="/kategori/hms" className={`nav-link${pathname.startsWith("/kategori/hms") ? " nav-link-active" : ""}`} style={{ fontSize: "0.775rem", paddingTop: "0.3rem", paddingBottom: "0.3rem" }}>
                            <span className="material-symbols-outlined" style={{ fontSize: "14px" }}>health_and_safety</span>
                            <span>HMS & Risikostyring</span>
                          </Link>
                          <Link href="/kategori/kost" className={`nav-link${pathname.startsWith("/kategori/kost") ? " nav-link-active" : ""}`} style={{ fontSize: "0.775rem", paddingTop: "0.3rem", paddingBottom: "0.3rem" }}>
                            <span className="material-symbols-outlined" style={{ fontSize: "14px" }}>calculate</span>
                            <span>Trippelanslag & Kostnadsestimering</span>
                          </Link>
                        </div>
                      )}
                    </div>
                  );
                })()}

              </div>
            )}
          </div>

          {/* Oppgavebank */}
          <Link href="/oppgavebank" className={`nav-link${pathname === "/oppgavebank" ? " nav-link-active" : ""}`}>
            <span className="material-symbols-outlined" style={{ fontSize: "18px" }}>quiz</span>
            <span style={{ fontSize: "0.8125rem" }}>Oppgavebank</span>
          </Link>
        </div>

        {/* ── INGENIØRVERKTØY ── */}
        <div style={{ marginTop: "1rem", paddingTop: "0.875rem", borderTop: "1px solid rgba(188,201,198,0.18)" }}>

          {/* Alle verktøy – launchpad */}
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "0 0.75rem", marginBottom: "0.625rem" }}>
            <p style={{ fontSize: "0.625rem", fontWeight: 700, letterSpacing: "0.1em", color: "var(--color-outline)", textTransform: "uppercase" }}>
              Ingeniørverktøy
            </p>
            <Link href="/hub" style={{
              fontSize: "0.625rem", fontWeight: 600, color: "#005147",
              textDecoration: "none", letterSpacing: "0.04em",
            }}>
              Se alle →
            </Link>
          </div>

          {/* Enkeltgruppe */}
          {GRUPPER.map((gruppe) => {
            const erÅpen = åpneGrupper.has(gruppe.id);
            const harAktiv = gruppe.verktøy.some((v) => pathname === v.href);
            return (
              <div key={gruppe.id} style={{ marginBottom: "0.125rem" }}>
                {/* Gruppe-header */}
                <button
                  onClick={() => toggleGruppe(gruppe.id)}
                  style={{
                    width: "100%", display: "flex", alignItems: "center", gap: "0.5rem",
                    padding: "0.4rem 0.75rem", borderRadius: "0.625rem", border: "none",
                    background: harAktiv && !erÅpen ? "rgba(0,81,71,0.07)" : "none",
                    cursor: "pointer", fontFamily: "Manrope, sans-serif",
                    color: harAktiv ? "var(--color-primary)" : "var(--color-on-surface-variant)",
                    transition: "background 120ms",
                  }}
                  onMouseEnter={(e) => (e.currentTarget.style.backgroundColor = "var(--color-surface-low)")}
                  onMouseLeave={(e) => (e.currentTarget.style.backgroundColor = harAktiv && !erÅpen ? "rgba(0,81,71,0.07)" : "transparent")}
                >
                  <span className="material-symbols-outlined" style={{ fontSize: "15px" }}>{gruppe.ikon}</span>
                  <span style={{ fontSize: "0.75rem", fontWeight: harAktiv ? 700 : 600, flex: 1, textAlign: "left" }}>
                    {gruppe.tittel}
                  </span>
                  <span className="material-symbols-outlined" style={{
                    fontSize: "13px", transition: "transform 200ms",
                    transform: erÅpen ? "rotate(180deg)" : "rotate(0deg)",
                  }}>
                    expand_more
                  </span>
                </button>

                {/* Verktøy-lenker */}
                {erÅpen && (
                  <div style={{
                    paddingLeft: "1.5rem",
                    borderLeft: "1.5px solid rgba(0,81,71,0.15)",
                    marginLeft: "1.1rem",
                    display: "flex", flexDirection: "column", gap: "0.0625rem",
                    marginBottom: "0.25rem",
                  }}>
                    {gruppe.verktøy.map((v) => {
                      const aktiv = pathname === v.href;

                      if (v.subItem) {
                        return (
                          <Link key={v.href} href={v.href}
                            className={`nav-link${aktiv ? " nav-link-active" : ""}`}
                            style={{ fontSize: "0.75rem", paddingTop: "0.3rem", paddingBottom: "0.3rem", paddingLeft: "1.625rem" }}
                          >
                            <span style={{ fontSize: "0.65rem", color: "#94a3b8", lineHeight: 1, flexShrink: 0 }}>↳</span>
                            <span className="material-symbols-outlined" style={{ fontSize: "13px" }}>{v.ikon}</span>
                            <span style={{ fontSize: "0.75rem", lineHeight: 1.3 }}>{v.label}</span>
                          </Link>
                        );
                      }

                      return (
                        <Link key={v.href} href={v.href}
                          className={`nav-link${aktiv ? " nav-link-active" : ""}`}
                          style={{ fontSize: "0.775rem", paddingTop: "0.35rem", paddingBottom: "0.35rem" }}
                        >
                          <span className="material-symbols-outlined" style={{ fontSize: "14px" }}>{v.ikon}</span>
                          <span style={{ fontSize: "0.775rem", lineHeight: 1.3 }}>{v.label}</span>
                        </Link>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}

          {/* Vis alle verktøy */}
          <Link href="/hub" style={{
            display: "flex", alignItems: "center", gap: "0.375rem",
            padding: "0.4rem 0.75rem", borderRadius: "0.625rem",
            fontSize: "0.75rem", fontWeight: 600, color: "#005147",
            textDecoration: "none", marginTop: "0.25rem",
            transition: "background 120ms",
          }}
            onMouseEnter={(e) => (e.currentTarget.style.backgroundColor = "var(--color-surface-low)")}
            onMouseLeave={(e) => (e.currentTarget.style.backgroundColor = "transparent")}
          >
            <span className="material-symbols-outlined" style={{ fontSize: "14px" }}>apps</span>
            Vis alle 18 verktøy...
          </Link>
        </div>
      </nav>

      {/* Footer */}
      <div style={{ padding: "1rem 1.5rem 1.25rem", borderTop: "1px solid rgba(188,201,198,0.12)", marginTop: "0.5rem" }}>
        <p style={{ fontSize: "0.65rem", color: "var(--color-outline)", lineHeight: 1.5 }}>
          ByggNexus v3 &nbsp;·&nbsp; Hamim Ihrari
        </p>
        <Link
          href="/om"
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: "0.3rem",
            marginTop: "0.4rem",
            fontSize: "0.65rem",
            fontWeight: 600,
            color: pathname === "/om" ? "var(--color-primary)" : "var(--color-outline)",
            textDecoration: "none",
            letterSpacing: "0.01em",
          }}
        >
          <span className="material-symbols-outlined" style={{ fontSize: "12px" }}>info</span>
          Om ByggNexus
        </Link>
      </div>
    </aside>
  );
}
