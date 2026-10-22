import type { HTMLAttributes, ReactNode } from "react";
import Icon from "./Icon";

/** Hvit flate med diskret ramme. */
export function Card({ className = "", children, ...rest }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div className={`bg-paper border border-line rounded-xl shadow-card ${className}`} {...rest}>
      {children}
    </div>
  );
}

/**
 * Panel med tittelrad — brukes for grupper av inndata, tabeller og resultater.
 * `as="section"` gir semantisk seksjon med overskrift.
 */
export function Panel({
  title,
  description,
  icon,
  actions,
  children,
  className = "",
  bodyClassName = "p-4 sm:p-5",
  id,
}: {
  title?: ReactNode;
  description?: ReactNode;
  icon?: string;
  actions?: ReactNode;
  children: ReactNode;
  className?: string;
  bodyClassName?: string;
  id?: string;
}) {
  return (
    <section id={id} className={`bg-paper border border-line rounded-xl shadow-card min-w-0 ${className}`}>
      {(title || actions) && (
        <header className="flex items-start gap-3 px-4 sm:px-5 pt-4 pb-3 border-b border-line">
          {icon && (
            <span className="mt-0.5 grid place-items-center w-7 h-7 rounded-md bg-navy-100 text-navy">
              <Icon name={icon} size={16} />
            </span>
          )}
          <div className="min-w-0 flex-1">
            {title && <h2 className="text-[0.9375rem] font-bold leading-snug">{title}</h2>}
            {description && <p className="text-[0.8125rem] text-steel mt-0.5 leading-relaxed">{description}</p>}
          </div>
          {actions && <div className="flex flex-wrap items-center gap-2 shrink-0">{actions}</div>}
        </header>
      )}
      <div className={bodyClassName}>{children}</div>
    </section>
  );
}

/** Liten overskrift for undergrupper inne i et panel. */
export function SectionLabel({ children, className = "" }: { children: ReactNode; className?: string }) {
  return (
    <p className={`text-[0.6875rem] font-semibold uppercase tracking-[0.08em] text-steel ${className}`}>{children}</p>
  );
}
