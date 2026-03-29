import type { Metadata } from "next";
import OvervannKalkulator from "@/components/OvervannKalkulator";

export const metadata: Metadata = {
  title: "Overvann · ByggNexus",
  description: "Rasjonell metode Q = C·I·A·kf — dimensjonering av overvannsanlegg.",
};

export default function OvervannPage() {
  return <OvervannKalkulator />;
}
