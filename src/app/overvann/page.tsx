import type { Metadata } from "next";
import OvervannKalkulator from "@/components/OvervannKalkulator";

export const metadata: Metadata = {
  title: "Overvann",
  description: "Rasjonell metode Q = C·I·A·kf — dimensjonering av overvannsanlegg.",
  alternates: { canonical: "/overvann" },
};

export default function OvervannPage() {
  return <OvervannKalkulator />;
}
