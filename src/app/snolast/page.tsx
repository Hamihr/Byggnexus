import type { Metadata } from "next";
import SnolastKalkulator from "@/components/SnolastKalkulator";

export const metadata: Metadata = {
  title: "Snølast på tak og mark",
  description: "Under utvikling: takgeometri, egenlast og struktur for snølast på mark og tak. Snølastberegningen legges til når det faglige grunnlaget er verifisert.",
  alternates: { canonical: "/snolast" },
};

export default function SnolastPage() {
  return <SnolastKalkulator />;
}
