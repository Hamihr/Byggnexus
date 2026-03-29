import type { Metadata } from "next";
import PERTAvansertSide from "@/components/PERTAvansertSide";

export const metadata: Metadata = {
  title: "PERT Avansert · ByggNexus",
  description: "Avansert PERT — P1/P99 og standardavvik for usikkerhetsstyring.",
};

export default function PERTAvansertPage() {
  return <PERTAvansertSide />;
}
