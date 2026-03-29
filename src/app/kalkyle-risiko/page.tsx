import type { Metadata } from "next";
import KalkyleRisiko from "@/components/KalkyleRisiko";

export const metadata: Metadata = {
  title: "Kalkyle & Risikoavsetning · ByggNexus",
  description: "Suksessiv kalkulasjon — P50/P85 og Tornado-diagram iht. Lichtenbergs metode.",
};

export default function KalkyleRisikoPage() {
  return <KalkyleRisiko />;
}
