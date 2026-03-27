import type { Metadata } from "next";
import HMSModul from "@/components/HMSModul";

export const metadata: Metadata = {
  title: "HMS & Sikkerhet · ByggNexus",
  description: "Systematisk risikovurdering etter NS 5815:2006 — hendelsestre-kalkulator, risikomatrise og NS 5815-prosesstracker.",
};

export default function HMSPage() {
  return <HMSModul />;
}
