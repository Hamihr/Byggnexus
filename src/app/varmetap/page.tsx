import VarmetapsKalkulator from "@/components/VarmetapsKalkulator";

export const metadata = {
  title: "Varmetap & Energibehov — ByggNexus",
  description: "Beregn netto varmebehov og varmetap for enebolig iht. NS 3031 og TEK17 §14. Transmisjon, kuldebroer, infiltrasjon og ventilasjon.",
};

export default function VarmetapPage() {
  return <VarmetapsKalkulator />;
}
