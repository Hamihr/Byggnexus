import type { Metadata } from "next";
import PERTStandardSide from "@/components/PERTStandardSide";

export const metadata: Metadata = {
  title: "PERT Standard · ByggNexus",
  description: "Standard PERT — forventet varighet tₑ = (to + 4tm + tp) / 6 med Beta-distribusjon.",
};

export default function PERTStandardPage() {
  return <PERTStandardSide />;
}
