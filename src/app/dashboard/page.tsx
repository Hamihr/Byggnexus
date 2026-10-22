import type { Metadata } from "next";
import HomeDashboard from "@/components/HomeDashboard";

export const metadata: Metadata = {
  title: "Dashboard · ByggNexus",
  description: "Ditt personlige dashboard i ByggNexus — oversikt over lagrede kalkyler, prosjekter og aktivitet.",
  alternates: { canonical: "/dashboard" },
};

export default function DashboardPage() {
  return <HomeDashboard />;
}
