import type { Metadata } from "next";
import SkaderisikoKalkulator from "@/components/SkaderisikoKalkulator";

export const metadata: Metadata = {
  title: "Risikovurdering",
  description: "Fullstendig risikoanalyse med 5×5-matrise, før/etter-tiltak og PDF-rapport iht. NS 5815.",
  alternates: { canonical: "/skaderisiko" },
};

export default function SkaderisikoPage() {
  return <SkaderisikoKalkulator />;
}
