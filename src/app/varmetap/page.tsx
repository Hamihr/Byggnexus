import VarmetapsKalkulator from "@/components/VarmetapsKalkulator";

export const metadata = {
  title: "Varmetap og energibehov",
  description: "Beregn netto varmebehov og varmetap for enebolig iht. NS 3031 og TEK17 §14. Transmisjon, kuldebroer, infiltrasjon og ventilasjon.",
  alternates: { canonical: "/varmetap" },
};

export default function VarmetapPage() {
  return <VarmetapsKalkulator />;
}
