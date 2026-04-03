import type { Metadata } from "next";
import { Suspense } from "react";
import BowTieAnalyse from "@/components/BowTieAnalyse";

export const metadata: Metadata = {
  title: "Bow Tie-analyse · ByggNexus",
  description:
    "Sløyfemodell (Bow Tie) for dybdeanalyse av topphendelser — kobler årsaker, forebyggende barrierer, reaktive barrierer og konsekvenser visuelt. Iht. NS 5814:2021.",
  alternates: { canonical: "/bowtie" },
};

export default function BowTiePage() {
  return (
    <Suspense fallback={null}>
      <BowTieAnalyse />
    </Suspense>
  );
}
