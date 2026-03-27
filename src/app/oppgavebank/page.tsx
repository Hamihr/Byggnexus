import type { Metadata } from "next";
import OppgavebankVisning from "@/components/OppgavebankVisning";

export const metadata: Metadata = {
  title: "Oppgavebank · ByggNexus",
  description: "Øvingsoppgaver og fasit fra alle fagmoduler i ByggNexus",
};

export default function OppgavebankPage() {
  return <OppgavebankVisning />;
}
