"use client";
import type { ReactNode } from "react";
import { Badge, Field, Input } from "@/components/ui";
import { lesTall, STATUS_TEKST, type Parameter, type Status } from "@/lib/beregninger/snolast";

/** Symbol med senket skrift: «s_k,0» → s<sub>k,0</sub>. */
export function Symbol({ s }: { s: string }) {
  const [grunn, ...rest] = s.split("_");
  return (
    <span className="num whitespace-nowrap">
      <i>{grunn}</i>
      {rest.length > 0 && <sub className="text-[0.7em]">{rest.join("_")}</sub>}
    </span>
  );
}

/** Tekst der symboler som «s_k,0» og «C_e» vises med senket skrift. */
export function MedSymboler({ tekst }: { tekst: string }) {
  const deler = tekst.split(/([A-Za-zΔμαγ]+_[a-z0-9]+(?:,[a-z0-9]+)?)/g);
  return <>{deler.map((d, i) => (i % 2 === 1 ? <Symbol key={i} s={d} /> : d))}</>;
}

const STATUS_TONE = {
  "beregnet": "ok",
  "avventer-grunnlag": "warn",
  "mangler-inndata": "neutral",
  "ugyldig": "danger",
} as const;

const STATUS_IKON: Record<Status, string> = {
  "beregnet": "check_circle",
  "avventer-grunnlag": "hourglass_empty",
  "mangler-inndata": "info",
  "ugyldig": "error",
};

/** Merke som viser beregningsstatus med tekst (ikke bare farge). */
export function StatusMerke({ status }: { status: Status }) {
  return <Badge tone={STATUS_TONE[status]} icon={STATUS_IKON[status]} className="font-sans">{STATUS_TEKST[status]}</Badge>;
}

/** Feilmelding for et tekstfelt som ikke kan tolkes som tall. */
export function tallfeil(tekst: string): string | undefined {
  return tekst.trim() !== "" && lesTall(tekst) === null ? "Skriv et tall, for eksempel 2,5." : undefined;
}

/**
 * Tallfelt for en dokumentert parameter: navn, symbol, enhet, hjelpetekst og kilde.
 * Feltet tar tekst slik at komma kan brukes som desimalskille.
 */
export function ParameterFelt({
  p,
  verdi,
  onChange,
  feil,
  hint,
}: {
  p: Parameter;
  verdi: string;
  onChange: (v: string) => void;
  feil?: string;
  hint?: ReactNode;
}) {
  return (
    <Field
      label={<>{p.navn} <span className="text-steel font-normal">(<Symbol s={p.symbol} />)</span></>}
      tip={<><MedSymboler tekst={p.hjelp} />{p.kilde && <><br /><span className="text-steel">Kilde: {p.kilde}</span></>}</>}
      hint={hint}
      error={feil ?? tallfeil(verdi)}
    >
      <Input inputMode="decimal" autoComplete="off" value={verdi} onChange={(e) => onChange(e.target.value)}
        unit={p.enhet === "–" ? undefined : p.enhet} placeholder="—" />
    </Field>
  );
}

/** Rad i en parameterliste: symbol, navn, enhet og status. Brukes for faktorer som ennå ikke kan fylles inn. */
export function ParameterRad({ p, status }: { p: Parameter; status: Status }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1.5 py-2.5 border-b border-line last:border-b-0">
      <div className="min-w-0">
        <p className="text-[0.875rem] text-navy"><Symbol s={p.symbol} /> — {p.navn}</p>
        <p className="text-[0.75rem] text-steel leading-snug"><MedSymboler tekst={p.hjelp} /></p>
      </div>
      <StatusMerke status={status} />
    </div>
  );
}
