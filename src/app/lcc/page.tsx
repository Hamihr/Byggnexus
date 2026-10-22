import type { Metadata } from "next";
import LCCKalkulator from "@/components/LCCKalkulator";

export const metadata: Metadata = {
  title: "LCC-kalkulator",
  description: "Lønnsomhetsvurdering av energitiltak med nåverdimetoden — annuitetsfaktor, effektiv kalkulasjonsrente og netto nåverdi.",
};

export default function LCCPage() {
  return <LCCKalkulator />;
}
