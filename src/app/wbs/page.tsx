import type { Metadata } from "next";
import WBSVisualisering from "@/components/WBSVisualisering";

export const metadata: Metadata = {
  title: "WBS-kalkulator",
  description: "Interaktiv Work Breakdown Structure — bygg hierarkisk prosjektplan med SVG-tre og budsjett-roll-up.",
  alternates: { canonical: "/wbs" },
};

export default function WBSPage() {
  return <WBSVisualisering />;
}
