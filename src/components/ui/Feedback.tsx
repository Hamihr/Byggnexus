import type { ReactNode } from "react";
import Icon from "./Icon";

type Tone = "neutral" | "navy" | "orange" | "blue" | "ok" | "warn" | "danger";

const BADGE: Record<Tone, string> = {
  neutral: "bg-mist text-steel-700 border-line",
  navy:    "bg-navy-100 text-navy border-transparent",
  orange:  "bg-orange-50 text-orange-ink border-transparent",
  blue:    "bg-blue-50 text-blue border-transparent",
  ok:      "bg-ok-50 text-ok border-transparent",
  warn:    "bg-warn-50 text-warn border-transparent",
  danger:  "bg-danger-50 text-danger border-transparent",
};

export function Badge({
  tone = "neutral",
  icon,
  children,
  mono,
  className = "",
}: {
  tone?: Tone;
  icon?: string;
  children: ReactNode;
  mono?: boolean;
  className?: string;
}) {
  return (
    <span
      className={`inline-flex items-center gap-1 h-6 px-2 rounded-sm border text-[0.6875rem] font-semibold whitespace-nowrap ${mono ? "num" : "tracking-wide"} ${BADGE[tone]} ${className}`}
    >
      {icon && <Icon name={icon} size={13} />}
      {children}
    </span>
  );
}

const ALERT: Record<"info" | "ok" | "warn" | "danger", { box: string; icon: string; iconColor: string }> = {
  info:   { box: "bg-blue-50 border-blue/25",     icon: "info",          iconColor: "text-blue" },
  ok:     { box: "bg-ok-50 border-ok/25",         icon: "check_circle",  iconColor: "text-ok" },
  warn:   { box: "bg-warn-50 border-[#E59400]/30", icon: "warning",       iconColor: "text-warn" },
  danger: { box: "bg-danger-50 border-danger/25", icon: "error",         iconColor: "text-danger" },
};

/** Varsel / valideringsmelding. `danger` og `warn` annonseres for skjermlesere. */
export function Alert({
  tone = "info",
  title,
  children,
  className = "",
  icon,
}: {
  tone?: "info" | "ok" | "warn" | "danger";
  title?: ReactNode;
  children?: ReactNode;
  className?: string;
  icon?: string;
}) {
  const t = ALERT[tone];
  return (
    <div
      role={tone === "danger" || tone === "warn" ? "alert" : "status"}
      className={`flex gap-3 rounded-lg border px-3.5 py-3 text-[0.8125rem] leading-relaxed text-navy ${t.box} ${className}`}
    >
      <Icon name={icon ?? t.icon} size={18} className={`mt-px ${t.iconColor}`} />
      <div className="min-w-0">
        {title && <p className="font-semibold">{title}</p>}
        {children && <div className={title ? "mt-0.5 text-steel-700" : ""}>{children}</div>}
      </div>
    </div>
  );
}

/** Tom tilstand (ingen rader, ingen søketreff osv.). */
export function EmptyState({
  icon = "search_off",
  title,
  children,
  action,
}: {
  icon?: string;
  title: ReactNode;
  children?: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center text-center py-10 px-4">
      <span className="grid place-items-center w-11 h-11 rounded-lg bg-mist border border-line text-steel mb-3">
        <Icon name={icon} size={22} />
      </span>
      <p className="font-semibold text-navy">{title}</p>
      {children && <p className="mt-1 text-[0.8125rem] text-steel max-w-sm">{children}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}
