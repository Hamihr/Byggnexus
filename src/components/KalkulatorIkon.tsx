import {
  Shield, ClipboardCheck, Workflow, Grid3x3, ScanSearch, HardHat, Hourglass, Activity, Network,
  Layers, CloudRain, Thermometer, PiggyBank, Crosshair, Snowflake, Calculator, type LucideIcon,
} from "lucide-react";

/** Felles Lucide-ikon per kalkulator (samme som i megamenyen). Brukes overalt på nettsiden. */
export const KALKULATOR_IKONER: Record<string, LucideIcon> = {
  "/ros": Shield,
  "/sja": ClipboardCheck,
  "/bowtie": Workflow,
  "/skaderisiko": Grid3x3,
  "/tg": ScanSearch,
  "/sha-plan": HardHat,
  "/pert-standard": Hourglass,
  "/pert-avansert": Activity,
  "/wbs": Network,
  "/u-verdi": Layers,
  "/overvann": CloudRain,
  "/varmetap": Thermometer,
  "/lcc": PiggyBank,
  "/koordinat": Crosshair,
  "/snolast": Snowflake,
};

export default function KalkulatorIkon({ href, size = 20, strokeWidth = 1.75, className }: { href: string; size?: number; strokeWidth?: number; className?: string }) {
  const Ikon = KALKULATOR_IKONER[href] ?? Calculator;
  return <Ikon size={size} strokeWidth={strokeWidth} className={className} aria-hidden />;
}
