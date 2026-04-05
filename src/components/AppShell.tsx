"use client";
import { useState, useEffect } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import Sidebar from "./Sidebar";
import type { Article } from "@/lib/content";

interface Category {
  id: string;
  label: string;
  icon: string;
  description: string;
}

interface Props {
  children: React.ReactNode;
  categories: Category[];
  articles: Article[];
}

export default function AppShell({ children, categories, articles }: Props) {
  const pathname = usePathname();
  const isLanding = pathname === "/";
  const [sidebarOpen, setSidebarOpen] = useState(false);

  // Lås body-scroll mens mobilmenyen er åpen
  useEffect(() => {
    if (sidebarOpen) {
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "";
    }
    return () => {
      document.body.style.overflow = "";
    };
  }, [sidebarOpen]);

  const close = () => setSidebarOpen(false);

  // Landing page: render uten sidebar og navigasjon
  if (isLanding) {
    return <>{children}</>;
  }

  return (
    <>
      {/* ── Glassmeny (kun mobil) ── */}
      <header className="mobile-glass-header">
        <button
          onClick={() => setSidebarOpen(true)}
          aria-label="Åpne meny"
          style={{
            background: "none",
            border: "none",
            cursor: "pointer",
            padding: "0.25rem",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <span
            className="material-symbols-outlined"
            style={{ color: "var(--color-on-surface-variant)", fontSize: "1.5rem" }}
          >
            menu
          </span>
        </button>

        <Link href="/" style={{ textDecoration: "none", display: "flex", alignItems: "center", gap: "0.5rem" }}>
          <div
            style={{
              width: "1.75rem",
              height: "1.75rem",
              borderRadius: "0.5rem",
              background: "linear-gradient(135deg, var(--color-primary), var(--color-primary-container))",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              flexShrink: 0,
            }}
          >
            <span style={{ color: "white", fontSize: "0.6rem", fontWeight: 800 }}>BN</span>
          </div>
          <span
            style={{
              fontSize: "1rem",
              fontWeight: 800,
              letterSpacing: "-0.025em",
              color: "var(--color-on-surface)",
            }}
          >
            ByggNexus
          </span>
        </Link>
      </header>

      {/* ── Mørk overlay (klikk for å lukke) ── */}
      {sidebarOpen && (
        <div
          className="sidebar-overlay"
          onClick={close}
          role="presentation"
        />
      )}

      {/* ── Sidebar-wrapper (fast på desktop, sklir inn på mobil) ── */}
      <div className={`sidebar-wrapper${sidebarOpen ? " sidebar-open" : ""}`}>
        <Sidebar
          categories={categories}
          articles={articles}
          onClose={close}
        />
      </div>

      {/* ── Hovedinnhold ── */}
      <main className="app-main">
        {children}
      </main>
    </>
  );
}
