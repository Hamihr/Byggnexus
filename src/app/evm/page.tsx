import type { Metadata } from "next";
import EVMDashboard from "@/components/EVMDashboard";

export const metadata: Metadata = {
  title: "EVM Dashboard · ByggNexus",
  description: "Earned Value Management — S-kurve med SPI og CPI iht. NS-ISO 21508.",
};

export default function EVMPage() {
  return <EVMDashboard />;
}
