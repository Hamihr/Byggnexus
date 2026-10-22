"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import TopNav from "./TopNav";
import SiteFooter from "./SiteFooter";
import CommandPalette from "./CommandPalette";
import Snarveier from "./Snarveier";
import { registrerBesok } from "@/lib/sistBrukt";

export default function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();

  // «Sist brukt» (lokalt i nettleseren)
  useEffect(() => { registrerBesok(pathname); }, [pathname]);

  return (
    <div className="min-h-screen flex flex-col">
      <a
        href="#innhold"
        className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-[100] focus:px-4 focus:py-2 focus:rounded-md focus:bg-navy focus:text-white"
      >
        Hopp til innhold
      </a>
      <TopNav />
      <main id="innhold" className="flex-1 min-w-0">
        {children}
      </main>
      <SiteFooter />
      <CommandPalette />
      <Snarveier />
    </div>
  );
}
