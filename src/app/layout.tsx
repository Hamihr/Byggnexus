import type { Metadata } from "next";
import "./globals.css";
import { CATEGORIES, getAllArticles } from "@/lib/content";
import AppShell from "@/components/AppShell";
import MotionProvider from "@/components/MotionProvider";

export const metadata: Metadata = {
  metadataBase: new URL("https://www.byggnexus.com"),
  title: "ByggNexus · Læringsportal for Byggfag",
  description: "Interaktiv læringsportal for ENØK, overvannshåndtering, HMS og kostnadsestimering",
  alternates: {
    canonical: "/",
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  const articles = getAllArticles();
  return (
    <html lang="no">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Manrope:wght@300;400;500;600;700;800&display=swap"
          rel="stylesheet"
        />
        <link
          href="https://fonts.googleapis.com/css2?family=Material+Symbols+Outlined:opsz,wght,FILL,GRAD@20..48,100..700,0..1,-50..200&display=block"
          rel="stylesheet"
        />
      </head>
      <body>
        <MotionProvider>
          <AppShell categories={CATEGORIES} articles={articles}>
            {children}
          </AppShell>
        </MotionProvider>
      </body>
    </html>
  );
}
