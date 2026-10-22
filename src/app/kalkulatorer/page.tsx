import type { Metadata } from "next";
import { Suspense } from "react";
import KalkulatorHub from "@/components/KalkulatorHub";

export const metadata: Metadata = {
  title: "Kalkulatorer · ByggNexus",
  description: "Alle kalkulatorer for bygg og anlegg — HMS og risiko, prosjektstyring, bygningsfysikk og energi, tilstand, vann og oppmåling.",
  alternates: { canonical: "/kalkulatorer" },
};

export default function KalkulatorerPage() {
  return (
    <Suspense fallback={null}>
      <KalkulatorHub />
    </Suspense>
  );
}
