"use client";
import type { ReactNode } from "react";
import { Badge, Field, Input } from "@/components/ui";
import { lesTall, STATUS_TEKST, type Status } from "@/lib/beregninger/snolast";

/** Symbol med senket skrift: «s_k,0» → s<sub>k,0</sub>. */
export function Symbol({ s }: { s: string }) {
  const [grunn, ...rest] = s.split("_");
  return (
    <span className="whitespace-nowrap">
      <i>{grunn}</i>
      {rest.length > 0 && <sub className="text-[0.7em]">{rest.join("_")}</sub>}
    </span>
  );
}

/** Tekst der symboler som «s_k,0» og «C_e» vises med senket skrift. */
export function MedSymboler({ tekst }: { tekst: string }) {
  const deler = tekst.split(/([A-Za-zΔμαγ]+_[a-zA-Z0-9γ]+(?:,[a-z0-9]+)?)/g);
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

/** Tallfelt med navn, symbol, enhet og forklaring. Tar tekst slik at komma kan brukes som desimalskille. */
export function Tallfelt({
  navn,
  symbol,
  enhet,
  verdi,
  onChange,
  tip,
  hint,
  feil,
}: {
  navn: string;
  symbol?: string;
  enhet?: string;
  verdi: string;
  onChange: (v: string) => void;
  tip?: ReactNode;
  hint?: ReactNode;
  feil?: string;
}) {
  return (
    <Field
      label={<>{navn}{symbol && <> <span className="text-steel font-normal">(<Symbol s={symbol} />)</span></>}</>}
      tip={tip}
      hint={hint}
      error={feil ?? tallfeil(verdi)}
    >
      <Input inputMode="decimal" autoComplete="off" value={verdi} onChange={(e) => onChange(e.target.value)} unit={enhet} placeholder="—" />
    </Field>
  );
}

/** Verdi fra tabell, vist som et lite faktakort. */
export function Faktor({ symbol, navn, verdi, enhet }: { symbol: string; navn: string; verdi: number | null; enhet?: string }) {
  return (
    <div className="rounded-md border border-line bg-mist/60 px-3 py-2 min-w-0">
      <p className="text-[0.75rem] text-steel-700 truncate"><Symbol s={symbol} /> · {navn}</p>
      <p className="num text-[1rem] font-semibold text-navy">
        {verdi === null ? "–" : verdi.toLocaleString("nb-NO", { minimumFractionDigits: enhet === "m" ? 0 : 1, maximumFractionDigits: enhet === "m" ? 0 : 1 })}
        {verdi !== null && enhet && <span className="ml-1 text-[0.75rem] font-normal text-steel">{enhet}</span>}
      </p>
    </div>
  );
}
