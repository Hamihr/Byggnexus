import type { Metadata } from "next";
import { Suspense } from "react";
import ROSAnalyse from "@/components/ROSAnalyse";

export const metadata: Metadata = {
  title: "ROS-analyse · ByggNexus",
  description:
    "Risiko- og Sårbarhetsanalyse (ROS) med interaktiv tabell, automatisk risikotall (S×K) og PDF-eksport iht. NS 5814:2021 og ISO 31000.",
  alternates: { canonical: "/ros" },
};

export default function ROSPage() {
  return (
    <Suspense fallback={null}>
      <ROSAnalyse />
    </Suspense>
  );
}
