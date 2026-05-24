import type { Metadata } from "next";
import { Suspense } from "react";
import KalkulatorHub from "@/components/KalkulatorHub";

export const metadata: Metadata = {
  title: "KalkulatorHub · ByggNexus",
  description: "Alle 16 profesjonelle fagverktøy samlet — HMS & Risiko, Prosjektstyring og Tekniske beregninger.",
};

export default function HubPage() {
  return (
    <Suspense fallback={null}>
      <KalkulatorHub />
    </Suspense>
  );
}
