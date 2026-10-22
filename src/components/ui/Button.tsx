import Link from "next/link";
import type { ButtonHTMLAttributes, ReactNode } from "react";
import Icon from "./Icon";

type Variant = "primary" | "secondary" | "ghost" | "navy" | "danger";
type Size = "sm" | "md" | "lg";

const VARIANT: Record<Variant, string> = {
  // Oransje flate + marineblå tekst gir 6.6:1 kontrast (hvit på oransje er bare 2.9:1)
  primary:   "bg-orange text-navy hover:bg-orange-600 border border-transparent",
  secondary: "bg-paper text-navy border border-line-strong hover:border-navy hover:bg-mist",
  ghost:     "bg-transparent text-steel-700 border border-transparent hover:bg-navy-100 hover:text-navy",
  navy:      "bg-navy text-white border border-transparent hover:bg-navy-700",
  danger:    "bg-paper text-danger border border-line-strong hover:border-danger hover:bg-danger-50",
};

const SIZE: Record<Size, string> = {
  sm: "h-8 px-3 text-[0.8125rem] gap-1.5",
  md: "h-10 px-4 text-sm gap-2",
  lg: "h-12 px-5 text-[0.9375rem] gap-2",
};

const ICON_SIZE: Record<Size, number> = { sm: 16, md: 18, lg: 20 };

export function buttonClasses(variant: Variant = "secondary", size: Size = "md", full = false, extra = "") {
  return [
    "inline-flex items-center justify-center rounded-md font-semibold whitespace-nowrap select-none",
    "transition-[background-color,border-color,color,transform] duration-150 active:scale-[0.98]",
    "disabled:opacity-50 disabled:pointer-events-none",
    VARIANT[variant],
    SIZE[size],
    full ? "w-full" : "",
    extra,
  ].join(" ");
}

interface CommonProps {
  variant?: Variant;
  size?: Size;
  icon?: string;
  iconRight?: string;
  full?: boolean;
  className?: string;
  children?: ReactNode;
}

export default function Button({
  variant = "secondary",
  size = "md",
  icon,
  iconRight,
  full,
  className = "",
  children,
  type = "button",
  ...rest
}: CommonProps & ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button type={type} className={buttonClasses(variant, size, full, className)} {...rest}>
      {icon && <Icon name={icon} size={ICON_SIZE[size]} />}
      {children}
      {iconRight && <Icon name={iconRight} size={ICON_SIZE[size]} />}
    </button>
  );
}

export function ButtonLink({
  href,
  variant = "secondary",
  size = "md",
  icon,
  iconRight,
  full,
  className = "",
  children,
  ...rest
}: CommonProps & { href: string; target?: string; rel?: string; "aria-label"?: string }) {
  return (
    <Link href={href} className={buttonClasses(variant, size, full, className)} {...rest}>
      {icon && <Icon name={icon} size={ICON_SIZE[size]} />}
      {children}
      {iconRight && <Icon name={iconRight} size={ICON_SIZE[size]} />}
    </Link>
  );
}
