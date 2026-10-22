import Image from "next/image";

// Hovedlogo: ikon + «ByggNexus» i merkevarefargene. height styrer hele logoen.
export default function Logo({ height = "2rem" }: { height?: string }) {
  return (
    <span style={{ display: "inline-flex", alignItems: "center", gap: `calc(${height} * 0.25)` }}>
      <Image src="/logo-ikon.png" alt="" width={411} height={351} priority style={{ height, width: "auto", aspectRatio: "411 / 351" }} />
      <span className="font-display" style={{ fontSize: `calc(${height} * 0.6)`, fontWeight: 800, letterSpacing: "-0.03em", lineHeight: 1 }}>
        <span style={{ color: "#071B33" }}>Bygg</span>
        <span style={{ color: "#FF6500" }}>Nexus</span>
      </span>
    </span>
  );
}
