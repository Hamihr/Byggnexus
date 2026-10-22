import type { Metadata } from "next";
import TGBibliotek from "@/components/TGBibliotek";

export const metadata: Metadata = {
  title: "TG-bibliotek",
  description: "SINTEF Tilstandsgrader (TG0–TG3) for bygningsdeler — interaktiv vurdering iht. NS 3424 med Uldal 20550 U-verdi kalkulator.",
  alternates: { canonical: "/tg" },
};

export default function TGPage() {
  return <TGBibliotek />;
}
