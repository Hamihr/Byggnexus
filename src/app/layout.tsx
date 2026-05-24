import type { Metadata } from "next";
import "./globals.css";
import { CATEGORIES, getAllArticles } from "@/lib/content";
import AppShell from "@/components/AppShell";
import MotionProvider from "@/components/MotionProvider";
import { GoogleAnalytics } from "@next/third-parties/google";
import { Analytics } from "@vercel/analytics/react";
import { Toaster } from "react-hot-toast";

export const metadata: Metadata = {
  metadataBase: new URL("https://www.byggnexus.com"),
  title: {
    default: "ByggNexus · 18 fagverktøy for byggingeniører",
    template: "%s · ByggNexus",
  },
  description: "ByggNexus · 18 fagverktøy for byggingeniører. Risikostyring, SHA-plan, WBS, CPM, U-verdi og mer — gratis, uten innlogging.",
  alternates: { canonical: "/" },
  openGraph: {
    title: "ByggNexus · 18 fagverktøy for byggingeniører",
    description: "18 fagverktøy — risikostyring, SHA-plan, WBS, CPM, U-verdi og mer. Gratis, uten innlogging.",
    url: "https://www.byggnexus.com",
    siteName: "ByggNexus",
    images: [
      {
        url: "/og-image.png",
        width: 1200,
        height: 630,
        alt: "ByggNexus — fagverktøy for byggingeniørstudenter",
      },
    ],
    type: "website",
    locale: "nb_NO",
  },
  twitter: {
    card: "summary_large_image",
    title: "ByggNexus · 18 fagverktøy for byggingeniører",
    description: "18 fagverktøy — risikostyring, SHA-plan, WBS, CPM, U-verdi og mer — gratis.",
    images: ["/og-image.png"],
  },
  authors: [{ name: "Hamim Ihrari", url: "https://www.linkedin.com/in/hamim-ihrari-527816390/" }],
  keywords: ["byggingeniør", "risikostyring", "NS 5814", "WBS", "CPM", "U-verdi", "TEK17", "overvann", "HMS", "ByggNexus"],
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
        <Toaster
          position="bottom-right"
          toastOptions={{
            style: { fontFamily: "Manrope, sans-serif", fontSize: "0.875rem" },
            success: { iconTheme: { primary: "#005147", secondary: "#fff" } },
          }}
        />
        <Analytics />
      </body>
      <GoogleAnalytics gaId="G-C9FWZ3MMJF" />
    </html>
  );
}
