import type { Metadata } from "next";
import { Suspense } from "react";
import ROSAnalyse from "@/components/ROSAnalyse";

export const metadata: Metadata = {
  title: "ROS-analyse",
  description:
    "Risiko- og sårbarhetsanalyse (ROS) med risikotall S × K, tiltak, restrisiko og PDF-eksport, med referanse til NS 5814:2021.",
  alternates: { canonical: "/ros" },
};

export default function ROSPage() {
  return (
    <Suspense fallback={null}>
      <ROSAnalyse />
    </Suspense>
  );
}
