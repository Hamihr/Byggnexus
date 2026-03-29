import type { Metadata } from "next";
import TGBibliotek from "@/components/TGBibliotek";

export const metadata: Metadata = {
  title: "TG-Bibliotek · ByggNexus",
  description: "SINTEF Tilstandsgrader (TG0–TG3) for bygningsdeler — interaktiv vurdering iht. NS 3424 med Uldal 20550 U-verdi kalkulator.",
};

export default function TGPage() {
  return <TGBibliotek />;
}
