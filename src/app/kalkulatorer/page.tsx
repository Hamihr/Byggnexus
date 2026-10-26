import type { Metadata } from "next";
import { Suspense } from "react";
import KalkulatorHub from "@/components/KalkulatorHub";
import { KALKULATORER, KATEGORIER } from "@/lib/kalkulatorer";

export const metadata: Metadata = {
  title: "Kalkulatorer",
  description: `Alle ${KALKULATORER.length} kalkulatorer for bygg og anlegg: ${KATEGORIER.map((k) => k.navn.toLocaleLowerCase("nb")).join(", ").replace("hms", "HMS")}.`,
  alternates: { canonical: "/kalkulatorer" },
};

export default function KalkulatorerPage() {
  return (
    <Suspense fallback={null}>
      <KalkulatorHub />
    </Suspense>
  );
}
