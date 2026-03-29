import type { Metadata } from "next";
import WBSVisualisering from "@/components/WBSVisualisering";

export const metadata: Metadata = {
  title: "WBS-Visualisering · ByggNexus",
  description: "Interaktiv Work Breakdown Structure — bygg hierarkisk prosjektplan med SVG-tre, budsjett-roll-up og eksport til CPM.",
};

export default function WBSPage() {
  return <WBSVisualisering />;
}
