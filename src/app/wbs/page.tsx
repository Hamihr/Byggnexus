import type { Metadata } from "next";
import WBSVisualisering from "@/components/WBSVisualisering";

export const metadata: Metadata = {
  title: "WBS-Visualisering · ByggNexus",
  description: "Interaktiv Work Breakdown Structure — bygg hierarkisk prosjektplan med SVG-tre og budsjett-roll-up.",
};

export default function WBSPage() {
  return <WBSVisualisering />;
}
