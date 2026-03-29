import type { Metadata } from "next";
import UVerdiKalkulator from "@/components/UVerdiKalkulator";

export const metadata: Metadata = {
  title: "U-verdi Kalkulator · ByggNexus",
  description: "Lag-for-lag beregning av varmegjennomgangskoeffisient U iht. NS-EN ISO 6946.",
};

export default function UVerdiPage() {
  return <UVerdiKalkulator />;
}
