import type { Metadata } from "next";
import PERTAvansertSide from "@/components/PERTAvansertSide";

export const metadata: Metadata = {
  title: "Trippelanslag avansert",
  description: "Avansert PERT — P1/P99 og standardavvik for usikkerhetsstyring.",
  alternates: { canonical: "/pert-avansert" },
};

export default function PERTAvansertPage() {
  return <PERTAvansertSide />;
}
