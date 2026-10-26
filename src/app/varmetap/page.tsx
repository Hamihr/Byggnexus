import VarmetapsKalkulator from "@/components/VarmetapsKalkulator";

export const metadata = {
  title: "Varmetap og energibehov",
  description: "Varmetap og energibehov for enebolig: transmisjon, kuldebroer, infiltrasjon og ventilasjon, med referanse til NS 3031 og TEK17 § 14.",
  alternates: { canonical: "/varmetap" },
};

export default function VarmetapPage() {
  return <VarmetapsKalkulator />;
}
