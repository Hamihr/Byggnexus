import type { Metadata } from "next";
import SnolastKalkulator from "@/components/SnolastKalkulator";

export const metadata: Metadata = {
  title: "Snølast på tak og mark",
  description: "Snølast på mark per kommune (tabell 3), snølast på tak med formfaktor etter takvinkel, og egenlast på tak etter Byggforsk 471.041 og 471.031.",
  alternates: { canonical: "/snolast" },
};

export default function SnolastPage() {
  return <SnolastKalkulator />;
}
