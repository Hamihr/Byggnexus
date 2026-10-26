"use client";
import Icon from "./Icon";
import InfoTip from "./InfoTip";
import {
  Children,
  cloneElement,
  isValidElement,
  useId,
  type InputHTMLAttributes,
  type ReactElement,
  type ReactNode,
  type SelectHTMLAttributes,
  type TextareaHTMLAttributes,
} from "react";

const CONTROL =
  "w-full bg-paper text-navy text-sm rounded-md border border-field px-3 h-9 " +
  "transition-[border-color,box-shadow] duration-150 outline-none " +
  "hover:border-steel focus:border-blue focus:ring-[3px] focus:ring-blue/15 " +
  "placeholder:text-placeholder disabled:bg-mist disabled:text-steel " +
  "aria-[invalid=true]:border-danger aria-[invalid=true]:focus:ring-danger/15";

/**
 * Felt med etikett, hjelpetekst og feilmelding. Kobler automatisk `id`,
 * `aria-describedby` og `aria-invalid` til første kontroll i `children`.
 */
export function Field({
  label,
  hint,
  error,
  children,
  className = "",
  optional,
  tip,
}: {
  label: ReactNode;
  hint?: ReactNode;
  /** Forklaring bak en ⓘ-knapp ved etiketten (holder skjemaet kompakt). */
  tip?: ReactNode;
  error?: ReactNode;
  children: ReactNode;
  className?: string;
  optional?: boolean;
}) {
  const id = useId();
  const hintId = hint ? `${id}-hint` : undefined;
  const errId = error ? `${id}-err` : undefined;
  const describedBy = [hintId, errId].filter(Boolean).join(" ") || undefined;

  const first = Children.toArray(children)[0];
  const controlId = (isValidElement(first) && (first.props as { id?: string }).id) || id;
  const enhanced = Children.map(children, (child, i) => {
    if (i !== 0 || !isValidElement(child)) return child;
    const el = child as ReactElement<{ id?: string; "aria-describedby"?: string; "aria-invalid"?: boolean }>;
    return cloneElement(el, {
      id: controlId,
      "aria-describedby": [el.props["aria-describedby"], describedBy].filter(Boolean).join(" ") || undefined,
      "aria-invalid": error ? true : el.props["aria-invalid"],
    });
  });

  return (
    <div className={`min-w-0 ${className}`}>
      <div className="flex items-center justify-between gap-2 mb-1.5">
        <div className="flex items-center gap-1 min-w-0">
          <label htmlFor={controlId} className="text-[0.8125rem] font-medium text-navy">{label}</label>
          {tip && <InfoTip label={`Om ${typeof label === "string" ? label : "feltet"}`}>{tip}</InfoTip>}
        </div>
        {optional && <span className="text-[0.75rem] font-normal text-steel">Valgfritt</span>}
      </div>
      {enhanced}
      {hint && !error && (
        <p id={hintId} className="mt-1.5 text-[0.75rem] leading-snug text-steel">{hint}</p>
      )}
      {error && (
        <p id={errId} role="alert" className="mt-1.5 flex items-start gap-1 text-[0.75rem] leading-snug text-danger">
          <Icon name="error" size={14} className="mt-px" />
          {error}
        </p>
      )}
    </div>
  );
}

/** Tekst-/tallfelt med valgfri måleenhet til høyre. */
export function Input({
  unit,
  className = "",
  ...rest
}: InputHTMLAttributes<HTMLInputElement> & { unit?: ReactNode }) {
  if (!unit) return <input className={`${CONTROL} ${className}`} {...rest} />;
  return (
    <div className="relative">
      <input className={`${CONTROL} pr-14 ${rest.type === "number" ? "num" : ""} ${className}`} {...rest} />
      <span className="pointer-events-none absolute inset-y-0 right-0 flex items-center pr-3 text-[0.75rem] text-steel num">
        {unit}
      </span>
    </div>
  );
}

export function Select({ className = "", children, ...rest }: SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <div className="relative">
      <select className={`${CONTROL} appearance-none pr-9 cursor-pointer ${className}`} {...rest}>
        {children}
      </select>
      <Icon name="expand_more" size={16} className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-steel" />
    </div>
  );
}

export function Textarea({ className = "", ...rest }: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea className={`${CONTROL} h-auto min-h-[5rem] py-2 leading-relaxed ${className}`} {...rest} />;
}

/** Klasse for kompakte kontroller i tabeller (samme uttrykk, mindre høyde). */
export const TABLE_CONTROL =
  "w-full bg-paper text-navy text-[0.8125rem] rounded-md border border-field px-2 h-8 outline-none placeholder:text-placeholder " +
  "transition-[border-color,box-shadow] duration-150 hover:border-steel focus:border-blue focus:ring-[3px] focus:ring-blue/15";

/** Rutenett for felter: 1 kolonne på mobil, 2 (eller flere) fra sm. */
export function FieldGrid({ children, cols = 2, className = "" }: { children: ReactNode; cols?: 2 | 3 | 4; className?: string }) {
  const c = cols === 2 ? "sm:grid-cols-2" : cols === 3 ? "sm:grid-cols-2 lg:grid-cols-3" : "sm:grid-cols-2 lg:grid-cols-4";
  return <div className={`grid grid-cols-1 ${c} gap-x-4 gap-y-4 ${className}`}>{children}</div>;
}
