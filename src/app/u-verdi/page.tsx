import type { Metadata } from "next";
import UVerdiKalkulator from "@/components/UVerdiKalkulator";

export const metadata: Metadata = {
  title: "U-verdi",
  description: "U-verdi lag for lag etter beregningsmetoden i NS-EN ISO 6946, med snitt, kuldebrotillegg og sammenligning med TEK17.",
  alternates: { canonical: "/u-verdi" },
};

export default function UVerdiPage() {
  return <UVerdiKalkulator />;
}
