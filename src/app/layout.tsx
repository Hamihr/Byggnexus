import type { Metadata } from "next";
import "./globals.css";
import AppShell from "@/components/AppShell";
import MotionProvider from "@/components/MotionProvider";
import { GoogleAnalytics } from "@next/third-parties/google";
import { Analytics } from "@vercel/analytics/react";
import { Toaster } from "react-hot-toast";
import { KALKULATORER } from "@/lib/kalkulatorer";
import { Inter, Manrope, IBM_Plex_Mono } from "next/font/google";

const inter = Inter({ subsets: ["latin"], display: "swap", variable: "--font-inter" });
const manrope = Manrope({ subsets: ["latin"], display: "swap", variable: "--font-manrope" });
const plexMono = IBM_Plex_Mono({ subsets: ["latin"], weight: ["400", "500", "600"], display: "swap", variable: "--font-plex-mono" });

const ANTALL = KALKULATORER.length;
const TITTEL = `ByggNexus · ${ANTALL} fagverktøy for bygg og anlegg`;
const BESKRIVELSE =
  `ByggNexus samler ${ANTALL} gratis fagverktøy for bygg og anlegg: U-verdi, varmetap, LCC, overvann, ` +
  "ROS-analyse, SJA, SHA-plan, WBS, trippelanslag og mer — med ryddige PDF-rapporter.";

export const metadata: Metadata = {
  metadataBase: new URL("https://www.byggnexus.com"),
  title: {
    default: TITTEL,
    template: "%s · ByggNexus",
  },
  description: BESKRIVELSE,
  applicationName: "ByggNexus",
  openGraph: {
    title: TITTEL,
    description: BESKRIVELSE,
    url: "https://www.byggnexus.com",
    siteName: "ByggNexus",
    images: [
      {
        url: "/og-image.png",
        width: 1200,
        height: 630,
        alt: `ByggNexus — ${ANTALL} fagverktøy for bygg og anlegg`,
      },
    ],
    type: "website",
    locale: "nb_NO",
  },
  twitter: {
    card: "summary_large_image",
    title: TITTEL,
    description: BESKRIVELSE,
    images: ["/og-image.png"],
  },
  authors: [{ name: "Hamim Ihrari", url: "https://www.linkedin.com/in/hamim-ihrari-527816390/" }],
  keywords: ["byggingeniør", "risikostyring", "NS 5814", "WBS", "U-verdi", "TEK17", "overvann", "HMS", "ByggNexus"],
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="nb" className={`${inter.variable} ${manrope.variable} ${plexMono.variable}`}>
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
