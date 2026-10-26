import type { Metadata } from "next";
import SkaderisikoKalkulator from "@/components/SkaderisikoKalkulator";

export const metadata: Metadata = {
  title: "Risikovurdering",
  description: "Risikovurdering med 5 × 5-matrise, vurdering før og etter tiltak og PDF-rapport, med referanse til NS 5815.",
  alternates: { canonical: "/skaderisiko" },
};

export default function SkaderisikoPage() {
  return <SkaderisikoKalkulator />;
}
