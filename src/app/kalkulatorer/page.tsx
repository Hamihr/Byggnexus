import type { Metadata } from "next";
import KalkulatorHub from "@/components/KalkulatorHub";

export const metadata: Metadata = {
  title: "Kalkulatorer · ByggNexus",
  description: "Alle verktøy samlet — PERT, EVM, CPM, HMS, U-verdi og LOH",
};

export default function KalkulatorerPage() {
  return <KalkulatorHub />;
}
