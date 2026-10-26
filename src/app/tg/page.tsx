import type { Metadata } from "next";
import TGBibliotek from "@/components/TGBibliotek";

export const metadata: Metadata = {
  title: "TG-bibliotek",
  description: "Tilstandsgrader TG0–TG3 for vinduer, fasade, tak og grunnmur med referanse til NS 3424, og U-verdi for vindu etter NS-EN ISO 10077-1.",
  alternates: { canonical: "/tg" },
};

export default function TGPage() {
  return <TGBibliotek />;
}
