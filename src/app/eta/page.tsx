import type { Metadata } from "next";
import ETASide from "@/components/ETASide";

export const metadata: Metadata = {
  title: "ETA – Hendelsestre · ByggNexus",
  description: "Event Tree Analysis — barriere-analyse og kumulativ sviktsannsynlighet iht. NS 5814.",
};

export default function ETAPage() {
  return <ETASide />;
}
