import type { Metadata } from "next";
import CPMKalkulator from "@/components/calculators/CPMKalkulator";

export const metadata: Metadata = {
  title: "CPM-kalkulator · ByggNexus",
  description: "Critical Path Method — beregn kritisk sti, float og prosjektlengde for byggeprosjekter",
};

export default function CPMPage() {
  return <CPMKalkulator />;
}
