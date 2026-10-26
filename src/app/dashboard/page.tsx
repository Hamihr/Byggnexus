import type { Metadata } from "next";
import HomeDashboard from "@/components/HomeDashboard";

export const metadata: Metadata = {
  title: "Dashbord",
  description: "Ditt dashbord i ByggNexus: sist brukte og mest brukte verktøy, og lagrede beregninger når du er logget inn.",
  alternates: { canonical: "/dashboard" },
};

export default function DashboardPage() {
  return <HomeDashboard />;
}
