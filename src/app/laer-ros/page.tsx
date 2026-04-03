import type { Metadata } from "next";
import LaerROS from "@/components/LaerROS";

export const metadata: Metadata = {
  title: "ROS-analyse — Teori og metode · ByggNexus",
  description:
    "Lær om Risiko- og Sårbarhetsanalyse (ROS) iht. NS 5814:2021 og ISO 31000. De fire fasene, 5×5 risikomatrise, ALARP-prinsippet og korrekt tabellstruktur med Ansvarlig og Frist.",
  alternates: { canonical: "/laer-ros" },
};

export default function LaerROSPage() {
  return <LaerROS />;
}
