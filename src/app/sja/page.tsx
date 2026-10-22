import type { Metadata } from "next";
import SJAGenerator from "@/components/SJAGenerator";

export const metadata: Metadata = {
  title: "SJA-generator",
  description: "Sikker Jobb Analyse iht. NS 5814 — risikovurdering per arbeidsoperasjon med PDF-eksport.",
  alternates: { canonical: "/sja" },
};

export default function SJAPage() {
  return <SJAGenerator />;
}
