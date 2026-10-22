"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import Sidebar from "./Sidebar";
import CommandPalette from "./CommandPalette";
import Logo from "@/components/Logo";
import {
  SIDEBAR_OPEN,
  SIDEBAR_CLOSE,
  SIDEBAR_TRANSITION,
  OVERLAY_SHOW,
  OVERLAY_HIDE,
  OVERLAY_TRANSITION,
} from "@/lib/animations";

interface Props {
  children: React.ReactNode;
}

export default function AppShell({ children }: Props) {
  const pathname = usePathname();
  const isLanding = pathname === "/";

  const [sidebarOpen, setSidebarOpen]   = useState(false);
  const [isMobile, setIsMobile]         = useState(false);

  /* ── Mobildeteksjon ── */
  useEffect(() => {
    const check = () => setIsMobile(window.innerWidth < 768);
    check();
    window.addEventListener("resize", check, { passive: true });
    return () => window.removeEventListener("resize", check);
  }, []);

  /* ── Body-scroll lock ── */
  useEffect(() => {
    document.body.style.overflow = sidebarOpen && isMobile ? "hidden" : "";
    return () => { document.body.style.overflow = ""; };
  }, [sidebarOpen, isMobile]);

  const close = () => setSidebarOpen(false);

  /* ── Landing page: render uten shell ── */
  if (isLanding) return <>{children}</>;

  return (
    <>
      {/* ── Glassmeny (mobil topbar) ── */}
      <header className="mobile-glass-header">
        <motion.button
          onClick={() => setSidebarOpen(true)}
          aria-label="Åpne meny"
          whileHover={{ scale: 1.08 }}
          whileTap={{ scale: 0.92 }}
          style={{
            background: "none", border: "none", cursor: "pointer",
            padding: "0.25rem", display: "flex", alignItems: "center", justifyContent: "center",
          }}
        >
          <span className="material-symbols-outlined" style={{ color: "var(--color-on-surface-variant)", fontSize: "1.5rem" }}>
            menu
          </span>
        </motion.button>

        <Link href="/" aria-label="ByggNexus – til forsiden" style={{ textDecoration: "none", display: "flex", alignItems: "center" }}>
          <Logo height="2rem" />
        </Link>
      </header>

      {/* ── Dimmet overlay (mobil) ── */}
      <AnimatePresence>
        {sidebarOpen && isMobile && (
          <motion.div
            key="sidebar-overlay"
            initial={OVERLAY_HIDE}
            animate={OVERLAY_SHOW}
            exit={OVERLAY_HIDE}
            transition={OVERLAY_TRANSITION}
            onClick={close}
            style={{
              position: "fixed", inset: 0, zIndex: 49,
              background: "rgba(23,28,31,0.42)",
              backdropFilter: "blur(3px)",
              WebkitBackdropFilter: "blur(3px)",
            }}
          />
        )}
      </AnimatePresence>

      {/* ── Sidebar (Framer Motion spring på mobil, alltid synlig på desktop) ── */}
      <motion.div
        style={{
          position: "fixed", top: 0, left: 0,
          height: "100%", width: "16rem", zIndex: 50,
        }}
        animate={isMobile ? (sidebarOpen ? SIDEBAR_OPEN : SIDEBAR_CLOSE) : SIDEBAR_OPEN}
        initial={false}
        transition={SIDEBAR_TRANSITION}
      >
        <Sidebar onClose={close} />
      </motion.div>

      {/* ── Hovedinnhold ── */}
      <main className="app-main">
        {children}
      </main>

      {/* ── Command Palette (Cmd+K / Ctrl+K) ── */}
      <CommandPalette />
    </>
  );
}
