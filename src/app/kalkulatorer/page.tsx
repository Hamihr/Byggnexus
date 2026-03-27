import type { Metadata } from "next";
import { Suspense } from "react";
import KalkulatorHub from "@/components/KalkulatorHub";

export const metadata: Metadata = {
  title: "Kalkulatorer · ByggNexus",
  description: "Alle verktøy samlet — PERT, EVM, CPM, HMS, U-verdi og LOH",
};

export default function KalkulatorerPage() {
  return (
    <Suspense fallback={null}>
      <KalkulatorHub />
    </Suspense>
  );
}
