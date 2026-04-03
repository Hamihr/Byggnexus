import type { Metadata } from "next";
import SkaderisikoKalkulator from "@/components/SkaderisikoKalkulator";

export const metadata: Metadata = {
  title: "Risikovurdering – NS 5814 · ByggNexus",
  description: "Fullstendig risikoanalyse med 5×5-matrise, før/etter-tiltak og PDF-rapport iht. NS 5814:2021.",
};

export default function SkaderisikoPage() {
  return <SkaderisikoKalkulator />;
}
