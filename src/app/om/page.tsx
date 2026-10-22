import type { Metadata } from "next";
import OmSide from "@/components/OmSide";

export const metadata: Metadata = {
  title: { absolute: "Om ByggNexus" },
  description:
    "ByggNexus er en spesialisert digital verktøykasse for byggfag, utviklet av Hamim Ihrari — byggfagstudent ved Fagskolen i Oslo.",
  alternates: {
    canonical: "/om",
  },
};

export default function OmPage() {
  return <OmSide />;
}
