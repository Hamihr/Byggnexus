"use client";
import { useState, type InputHTMLAttributes, type ReactNode } from "react";
import { Input } from "./Field";
import { lesTall, tallTilTekst } from "@/lib/tall";

/**
 * Tallfelt som godtar både komma og punktum («2,5» og «2.5»), også på mobil.
 * Erstatter <input type="number">, som håndterer desimalkomma ulikt i nettlesere.
 *
 * - `value`: gjeldende tall (eller tallstreng) fra komponentens tilstand
 * - `onVerdi(tall, normalisert)`: tolket tall (null hvis tomt/ugyldig) og teksten med punktum som desimalskille
 * - `raw`: rendrer et rent <input> med kun `className` (for tabellceller)
 * Mens feltet redigeres vises teksten slik brukeren skrev den; ellers vises verdien med komma.
 */
export default function TallInput({
  value,
  onVerdi,
  unit,
  raw = false,
  className = "",
  onFocus,
  onBlur,
  ...rest
}: Omit<InputHTMLAttributes<HTMLInputElement>, "value" | "onChange" | "type"> & {
  value: number | string | null | undefined;
  onVerdi: (tall: number | null, normalisert: string) => void;
  unit?: ReactNode;
  raw?: boolean;
}) {
  const [tekst, setTekst] = useState<string | null>(null);
  const vis = tekst ?? tallTilTekst(value);
  const ugyldig = vis.trim() !== "" && lesTall(vis) === null;

  const felles = {
    ...rest,
    type: "text" as const,
    inputMode: "decimal" as const,
    autoComplete: "off",
    value: vis,
    "aria-invalid": rest["aria-invalid"] ?? (ugyldig || undefined),
    onFocus: (e: React.FocusEvent<HTMLInputElement>) => { setTekst(tallTilTekst(value)); onFocus?.(e); },
    onBlur: (e: React.FocusEvent<HTMLInputElement>) => { setTekst(null); onBlur?.(e); },
    onChange: (e: React.ChangeEvent<HTMLInputElement>) => {
      setTekst(e.target.value);
      onVerdi(lesTall(e.target.value), e.target.value.trim().replace(/\s/g, "").replace(",", "."));
    },
  };
  if (raw) return <input {...felles} className={className} />;
  return <Input {...felles} unit={unit} className={`num ${className}`} />;
}
