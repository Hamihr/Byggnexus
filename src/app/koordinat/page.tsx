import KoordinatKalkulator from "@/components/KoordinatKalkulator";

export const metadata = {
  title: "Koordinatkalkulator",
  description: "Polarmåling, koordinattransformasjon og geodetisk kontroll for landmålere og byggteknikere.",
  alternates: { canonical: "/koordinat" },
};

export default function KoordinatPage() {
  return <KoordinatKalkulator />;
}
