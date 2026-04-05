import type { Metadata } from "next";
import LCCKalkulator from "@/components/LCCKalkulator";

export const metadata: Metadata = {
  title: "LCC-Kalkulator · ByggNexus",
  description: "Lønnsomhetsvurdering av energitiltak med nåverdimetoden — annuitetsfaktor, effektiv kalkulasjonsrente og netto nåverdi.",
};

export default function LCCPage() {
  return <LCCKalkulator />;
}
