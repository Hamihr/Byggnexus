import type { Metadata } from "next";
import LastKalkulator from "@/components/laster/LastKalkulator";

export const metadata: Metadata = {
  title: "Laster og lastkombinasjoner",
  description: "Snølast på mark og tak, egenlast og vindlast på tak, og dimensjonerende lastkombinasjoner i bruddgrense (B1/B2) og bruksgrense etter NS-EN 1990 med nasjonalt tillegg. Trinnvis eller som hurtigberegning, med PDF.",
  alternates: { canonical: "/laster" },
};

export default function LasterPage() {
  return <LastKalkulator />;
}
