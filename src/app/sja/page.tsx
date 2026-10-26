import type { Metadata } from "next";
import SJAGenerator from "@/components/SJAGenerator";

export const metadata: Metadata = {
  title: "SJA-generator",
  description: "Sikker jobbanalyse (SJA): farer, tiltak og ansvar per arbeidsoperasjon, med risikomatrise og PDF-eksport. Med referanse til NS 5814.",
  alternates: { canonical: "/sja" },
};

export default function SJAPage() {
  return <SJAGenerator />;
}
