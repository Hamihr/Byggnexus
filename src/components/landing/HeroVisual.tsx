"use client";
import dynamic from "next/dynamic";
import { useCallback, useEffect, useState } from "react";
import { BOKSER, FARGE, MAALELINJER, MERKNADER, type Boks } from "./bygningsmodell";

const Hero3D = dynamic(() => import("./Hero3D"), { ssr: false });

// Samme synsvinkel som 3D-kameraet: asimut 45°, høyde ≈ 28°
const SE = Math.sin((28 * Math.PI) / 180), CE = Math.cos((28 * Math.PI) / 180), R2 = Math.SQRT1_2;
const proj = (x: number, y: number, z: number): [number, number] => [(x - z) * R2, -y * CE + (x + z) * R2 * SE];

function flater(b: Boks) {
  const x0 = b.x - b.w / 2, x1 = b.x + b.w / 2, y0 = b.y - b.h / 2, y1 = b.y + b.h / 2, z0 = b.z - b.d / 2, z1 = b.z + b.d / 2;
  const p = (pts: [number, number, number][]) => pts.map(([x, y, z]) => proj(x, y, z).join(",")).join(" ");
  return [
    { pts: p([[x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1]]), skygge: 1 },     // topp
    { pts: p([[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]]), skygge: 0.94 },  // front
    { pts: p([[x1, y0, z0], [x1, y0, z1], [x1, y1, z1], [x1, y1, z0]]), skygge: 0.88 },  // høyre side
  ];
}

/** Statisk reserve (SVG) — vises på mobil, ved redusert bevegelse, uten WebGL og før 3D er klar. */
function ByggSnitt() {
  const sortert = [...BOKSER].sort((a, b) => (a.x + a.z + a.y * 0.3) - (b.x + b.z + b.y * 0.3));
  return (
    <svg viewBox="-6.2 -5.6 11.6 9.4" className="w-full h-full" role="img" aria-label="Aksonometrisk snitt av en bygning med etasjeskillere, søyler, yttervegg i lag og en fremhevet limtrebjelke">
      {sortert.map((b, i) =>
        flater(b).map((f, j) => (
          <polygon key={`${i}-${j}`} points={f.pts} fill={FARGE[b.m]} fillOpacity={f.skygge}
            stroke={b.m === "bjelke" ? "#C44A00" : "#071B33"} strokeOpacity={b.m === "bjelke" ? 0.9 : 0.35} strokeWidth={0.02} strokeLinejoin="round" />
        )),
      )}
      {Array.from({ length: MAALELINJER.length / 2 }, (_, i) => {
        const [a, b] = [proj(...MAALELINJER[2 * i]), proj(...MAALELINJER[2 * i + 1])];
        return <line key={i} x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} stroke="#3563F6" strokeWidth={0.025} />;
      })}
      {MERKNADER.map((m) => {
        const [x, y] = proj(...m.p);
        return (
          <g key={m.tekst} transform={`translate(${x} ${y})`}>
            <rect x={-0.95} y={-0.2} width={1.9} height={0.4} rx={0.06} fill={m.aksent ? "#FF6500" : "#FFFFFF"} stroke={m.aksent ? "#FF6500" : "#DFE6F0"} strokeWidth={0.02} />
            <text textAnchor="middle" dy="0.09" fontSize="0.24" fontWeight="600" fill="#071B33" fontFamily="var(--font-mono)">{m.tekst}</text>
          </g>
        );
      })}
    </svg>
  );
}

function kanBruke3D(): boolean {
  if (typeof window === "undefined") return false;
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return false;
  if (!window.matchMedia("(min-width: 1024px)").matches) return false;
  try {
    const c = document.createElement("canvas");
    return !!(c.getContext("webgl2") || c.getContext("webgl"));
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
    <div className="relative w-full aspect-[4/3]">
      <div className={`absolute inset-0 transition-opacity duration-500 ${klar ? "opacity-0" : "opacity-100"}`}>
        <ByggSnitt />
      </div>
      {bruk3D && (
        <div className={`absolute inset-0 transition-opacity duration-500 ${klar ? "opacity-100" : "opacity-0"}`}>
          <Hero3D onKlar={onKlar} />
        </div>
      )}
    </div>
  );
}
