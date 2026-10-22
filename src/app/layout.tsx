import type { Metadata } from "next";
import "./globals.css";
import AppShell from "@/components/AppShell";
import MotionProvider from "@/components/MotionProvider";
import { GoogleAnalytics } from "@next/third-parties/google";
import { Analytics } from "@vercel/analytics/react";
import { Toaster } from "react-hot-toast";
import { Inter, Manrope, IBM_Plex_Mono } from "next/font/google";

const inter = Inter({ subsets: ["latin"], display: "swap", variable: "--font-inter" });
const manrope = Manrope({ subsets: ["latin"], display: "swap", variable: "--font-manrope" });
const plexMono = IBM_Plex_Mono({ subsets: ["latin"], weight: ["400", "500", "600"], display: "swap", variable: "--font-plex-mono" });

export const metadata: Metadata = {
  metadataBase: new URL("https://www.byggnexus.com"),
  title: {
    default: "ByggNexus · 14 fagverktøy for byggingeniører",
    template: "%s · ByggNexus",
  },
  description: "ByggNexus · 14 fagverktøy for byggingeniører. Risikostyring, SHA-plan, WBS, U-verdi og mer — gratis, uten innlogging.",
  alternates: { canonical: "/" },
  openGraph: {
    title: "ByggNexus · 14 fagverktøy for byggingeniører",
    description: "14 fagverktøy — risikostyring, SHA-plan, WBS, U-verdi og mer. Gratis, uten innlogging.",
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
    title: "ByggNexus · 14 fagverktøy for byggingeniører",
    description: "14 fagverktøy — risikostyring, SHA-plan, WBS, U-verdi og mer — gratis.",
    images: ["/og-image.png"],
  },
  authors: [{ name: "Hamim Ihrari", url: "https://www.linkedin.com/in/hamim-ihrari-527816390/" }],
  keywords: ["byggingeniør", "risikostyring", "NS 5814", "WBS", "U-verdi", "TEK17", "overvann", "HMS", "ByggNexus"],
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="nb" className={`${inter.variable} ${manrope.variable} ${plexMono.variable}`}>
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        {/* Material Symbols er en ikonfont som next/font ikke støtter godt; display=block hindrer at ikonnavn vises som tekst før fonten er lastet. */}
        {/* eslint-disable-next-line @next/next/google-font-display, @next/next/no-page-custom-font */}
        <link
          href="https://fonts.googleapis.com/css2?family=Material+Symbols+Outlined:opsz,wght,FILL,GRAD@20..48,100..700,0..1,-50..200&display=block"
          rel="stylesheet"
        />
      </head>
      <body>
        <MotionProvider>
          <AppShell>
            {children}
          </AppShell>
        </MotionProvider>
        <Toaster
          position="bottom-right"
          toastOptions={{
            style: { fontFamily: "var(--font-sans)", fontSize: "0.875rem", color: "#071B33", border: "1px solid #DFE6F0" },
            success: { iconTheme: { primary: "#0F7B4F", secondary: "#fff" } },
          }}
        />
        <Analytics />
      </body>
      <GoogleAnalytics gaId="G-C9FWZ3MMJF" />
    </html>
  );
}
