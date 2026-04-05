"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, useMemo, useEffect } from "react";
import type { Article } from "@/lib/content";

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
  comingSoon?: true;   // ikke-klikkbar, grå
}

interface Gruppe {
  id: string;
  tittel: string;
  ikon: string;
  verktøy: Verktøy[];
}

const GRUPPER: Gruppe[] = [
  {
    id: "hms",
    tittel: "HMS & Risikostyring",
    ikon: "shield",
    verktøy: [
      { href: "/ros",        ikon: "analytics",     label: "ROS – Risikoanalyse" },
      { href: "/sja",        ikon: "verified_user", label: "SJA – Sikker Jobb Analyse" },
      { href: "/bowtie",     ikon: "hub",           label: "Bow Tie – Sløyfemodell" },
      { href: "/eta",        ikon: "lan",           label: "ETA – Hendelsestre" },
      { href: "/skaderisiko",ikon: "warning",       label: "Risikovurdering – NS 5814" },
      { href: "/tg",         ikon: "assignment",    label: "TG – SINTEF Tilstand" },
      { href: "/sha",        ikon: "gavel",         label: "SHA-Plan",    comingSoon: true },
      { href: "/ruh",        ikon: "report",        label: "RUH-Skjema",  comingSoon: true },
    ],
  },
  {
    id: "prosjekt",
    tittel: "Prosjektstyring",
    ikon: "account_tree",
    verktøy: [
      { href: "/wbs",           ikon: "device_hub",     label: "WBS – Struktur" },
      { href: "/evm",           ikon: "area_chart",     label: "S-kurve: Kumulativ kostnad", subItem: true },
      { href: "/cpm",           ikon: "timeline",       label: "CPM – Kritisk vei" },
      { href: "/pert-standard", ikon: "bar_chart",      label: "PERT – Trippelanslag" },
      { href: "/pert-avansert", ikon: "analytics",      label: "PERT Avansert P1/P99" },
      { href: "/kalkyle-risiko",ikon: "calculate",      label: "Kalkyle & Risiko" },
      { href: "/fremdrift",     ikon: "gantt_chart",    label: "Fremdriftsplan", comingSoon: true },
      { href: "/logistikk",     ikon: "local_shipping", label: "Logistikkanalyse", comingSoon: true },
    ],
  },
  {
    id: "ressurser",
    tittel: "Ressurser & Dokumentasjon",
    ikon: "folder_open",
    verktøy: [
      { href: "/hms-handbok",   ikon: "menu_book",      label: "HMS-Håndbok",   comingSoon: true },
      { href: "/kvalitet",      ikon: "fact_check",     label: "Kvalitetsplan", comingSoon: true },
      { href: "/avvik",         ikon: "report_problem", label: "Avviksmelding", comingSoon: true },
      { href: "/maler",         ikon: "inventory_2",    label: "Mal-Arkiv",     comingSoon: true },
    ],
  },
];

function alleVerktøyHrefs() {
  return GRUPPER.flatMap((g) => g.verktøy.filter((v) => !v.comingSoon).map((v) => v.href));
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
    return aktiveGruppe ? new Set([aktiveGruppe]) : new Set(["hms"]);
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
        <Link href="/" style={{ display: "flex", alignItems: "center", gap: "0.625rem", textDecoration: "none" }}>
          <div style={{
            width: "2rem", height: "2rem", borderRadius: "0.625rem",
            background: "linear-gradient(135deg, var(--color-primary), var(--color-primary-container))",
            display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0,
          }}>
            <span style={{ color: "white", fontSize: "0.7rem", fontWeight: 800, letterSpacing: "-0.02em" }}>BN</span>
          </div>
          <span style={{ fontSize: "1.125rem", fontWeight: 800, letterSpacing: "-0.025em", color: "var(--color-on-surface)" }}>
            ByggNexus
          </span>
        </Link>
        <p style={{ fontSize: "0.7rem", color: "var(--color-outline)", marginTop: "0.25rem", paddingLeft: "2.625rem" }}>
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
            <Link href="/kalkulatorer" style={{
              fontSize: "0.625rem", fontWeight: 600, color: "#005147",
              textDecoration: "none", letterSpacing: "0.04em",
            }}>
              Se alle →
            </Link>
          </div>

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

                      if (v.comingSoon) {
                        return (
                          <div key={v.href} style={{
                            display: "flex", alignItems: "center", gap: "0.5rem",
                            padding: "0.35rem 0.75rem", borderRadius: "0.625rem",
                            opacity: 0.45, cursor: "not-allowed",
                            ...(v.subItem ? { paddingLeft: "1.625rem" } : {}),
                          }}>
                            {v.subItem && (
                              <span style={{ fontSize: "0.65rem", color: "#94a3b8", lineHeight: 1, flexShrink: 0 }}>↳</span>
                            )}
                            <span className="material-symbols-outlined" style={{ fontSize: "13px", color: "#94a3b8" }}>{v.ikon}</span>
                            <span style={{ fontSize: "0.75rem", color: "#94a3b8", lineHeight: 1.3 }}>{v.label}</span>
                            <span style={{ marginLeft: "auto", fontSize: "0.55rem", fontWeight: 700, color: "#94a3b8", letterSpacing: "0.04em", textTransform: "uppercase" as const }}>Snart</span>
                          </div>
                        );
                      }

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
