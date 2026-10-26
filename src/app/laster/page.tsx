import type { Metadata } from "next";
import LastKalkulator from "@/components/laster/LastKalkulator";

export const metadata: Metadata = {
  title: "Laster og lastkombinasjoner",
  description: "Snølast, egenlast og vindlast på tak, lastkombinasjoner B1/B2 etter NS-EN 1990 NA, og statikk for bjelke med opplagerreaksjoner, skjærkraft- og momentdiagram (Byggforsk 421.051). Trinnvis eller som hurtigberegning, med PDF.",
  alternates: { canonical: "/laster" },
};

export default function LasterPage() {
  return <LastKalkulator />;
}
