import type { Metadata } from "next";
import HMSTeoriSide from "@/components/HMSTeoriSide";

export const metadata: Metadata = {
  title: "HMS & Sikkerhet · ByggNexus",
  description: "Teorigrunnlag for systematisk risikovurdering etter NS 5814:2021 — barriereteori, hendelsestre og ALARP-prinsippet.",
};

export default function HMSPage() {
  return <HMSTeoriSide />;
}
