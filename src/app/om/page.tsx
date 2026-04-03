import type { Metadata } from "next";
import OmSide from "@/components/OmSide";

export const metadata: Metadata = {
  title: "Om ByggNexus · Digital Presisjon i Byggfag",
  description:
    "ByggNexus er en spesialisert digital verktøykasse for byggfag, utviklet av Hamim Ihrari — byggfagstudent ved Fagskolen i Oslo.",
  alternates: {
    canonical: "/om",
  },
};

export default function OmPage() {
  return <OmSide />;
}
