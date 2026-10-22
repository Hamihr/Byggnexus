"use client";
import dynamic from "next/dynamic";
import { useCallback, useEffect, useState } from "react";
import Image from "next/image";

const Hero3D = dynamic(() => import("./Hero3D"), { ssr: false });

function kanBruke3D(): boolean {
  if (typeof window === "undefined") return false;
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return false;
  if (!window.matchMedia("(min-width: 1024px)").matches) return false;
  try {
    const c = document.createElement("canvas");
    const gl = c.getContext("webgl2") || c.getContext("webgl");
    gl?.getExtension("WEBGL_lose_context")?.loseContext(); // frigjør test-konteksten
    return !!gl;
  } catch {
    return false;
  }
}

export default function HeroVisual() {
  const [bruk3D, setBruk3D] = useState(false);
  const [klar, setKlar] = useState(false);
  // 3D lastes litt etter første visning, slik at innholdet blir brukbart før modellen
  useEffect(() => {
    if (!kanBruke3D()) return;
    const id = window.setTimeout(() => setBruk3D(true), 400);
    return () => clearTimeout(id);
  }, []);
  const onKlar = useCallback(() => setKlar(true), []);

  return (
    <div data-hero-visual className="relative w-full aspect-[4/3]">
      <div className={`absolute inset-0 transition-opacity duration-500 ${klar ? "opacity-0" : "opacity-100"}`}>
        {/* Stillbilde av samme 3D-scene (scripts/render-hero.cjs) — mobil, redusert bevegelse, uten WebGL og før 3D er klar */}
        <Image
          src="/hero-bygg.png"
          alt="Aksonometrisk snitt av et bygningshjørne: yttervegg i bindingsverk lag for lag med gips, dampsperre, mineralull, vindsperre, lekter og trekledning, isolert tak og gulv på grunn"
          fill
          priority
          sizes="(min-width: 1024px) 640px, 100vw"
          className="object-contain"
        />
      </div>
      {bruk3D && (
        <div className={`absolute inset-0 transition-opacity duration-500 ${klar ? "opacity-100" : "opacity-0"}`}>
          <Hero3D onKlar={onKlar} />
        </div>
      )}
    </div>
  );
}
