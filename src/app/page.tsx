import type { Metadata } from "next";
import LandingPage from "@/components/LandingPage";
import { KALKULATORER } from "@/lib/kalkulatorer";

export const metadata: Metadata = {
  alternates: { canonical: "/" },
};

// Strukturerte data: forteller søkemotorer hva nettstedet heter og hvilke verktøy det har
const strukturerteData = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "WebSite",
      "@id": "https://www.byggnexus.com/#nettsted",
      name: "ByggNexus",
      url: "https://www.byggnexus.com/",
      inLanguage: "nb-NO",
      description: `${KALKULATORER.length} gratis fagverktøy for bygg og anlegg.`,
    },
    {
      "@type": "ItemList",
      name: "Fagverktøy i ByggNexus",
      itemListElement: KALKULATORER.map((k, i) => ({
        "@type": "ListItem",
        position: i + 1,
        name: k.navn,
        url: `https://www.byggnexus.com${k.href}`,
      })),
    },
  ],
};

export default function HomePage() {
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(strukturerteData) }} />
      <LandingPage />
    </>
  );
}
