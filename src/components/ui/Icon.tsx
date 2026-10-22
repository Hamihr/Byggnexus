/** Material Symbols-ikon. Dekorativt (aria-hidden) med mindre `label` er satt. */
export default function Icon({
  name,
  size = 18,
  className = "",
  label,
  filled = false,
}: {
  name: string;
  size?: number;
  className?: string;
  label?: string;
  filled?: boolean;
}) {
  return (
    <span
      className={`material-symbols-outlined shrink-0 ${className}`}
      style={{ fontSize: size, ...(filled ? { fontVariationSettings: "'FILL' 1, 'wght' 400, 'GRAD' 0, 'opsz' 24" } : null) }}
      aria-hidden={label ? undefined : true}
      aria-label={label}
      role={label ? "img" : undefined}
    >
      {name}
    </span>
  );
}
