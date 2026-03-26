import type { Metadata } from "next";
import "./globals.css";
import { CATEGORIES } from "@/lib/content";
import Sidebar from "@/components/Sidebar";

export const metadata: Metadata = {
  title: "ByggNexus — Læringsportal for Byggfag",
  description: "Interaktiv læringsportal for ENØK, overvannshåndtering, HMS og kostnadsestimering",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="no">
      <body>
        <div style={{ display: "flex", height: "100vh", overflow: "hidden" }}>
          <Sidebar categories={CATEGORIES} />
          <main style={{ flex: 1, overflowY: "auto", backgroundColor: "var(--color-surface)" }}>
            {children}
          </main>
        </div>
      </body>
    </html>
  );
}
