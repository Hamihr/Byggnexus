import type { Metadata } from "next";
import LaerBowTie from "@/components/LaerBowTie";

export const metadata: Metadata = {
  title: "Bow Tie-analyse — Sløyfemodellen · ByggNexus",
  description:
    "Lær om Bow Tie-metoden for dybdeanalyse av topphendelser. Tekniske vs. administrative barrierer, barrierehierarki (SINTEF/HSE), statisk SVG-illustrasjon og kobling til ROS-analyse.",
  alternates: { canonical: "/laer-bowtie" },
};

export default function LaerBowTiePage() {
  return <LaerBowTie />;
}
