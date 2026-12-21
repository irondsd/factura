import { cn } from "@/lib/cn";

/** Filter pill used for the vendor tabs on the Bills and Insights screens. The
 * swatch accepts either a tailwind class (`colorClass`, e.g. the `.vbg-*`
 * classes) or a raw color string (`color`). */
export function FilterPill({
  label,
  color,
  colorClass,
  active,
  onClick,
}: {
  label: string;
  color?: string;
  colorClass?: string;
  active: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={cn(
        "inline-flex min-h-8 items-center gap-2 rounded-md border px-2.5 py-1 font-prose text-xs transition-colors",
        active
          ? "border-ink bg-ink text-paper"
          : "border-line bg-card text-ink hover:border-accent",
      )}
    >
      {(color || colorClass) && (
        <span
          className={cn("inline-block size-2 shrink-0 rounded-xs", colorClass)}
          style={color ? { background: color } : undefined}
        />
      )}
      {label}
    </button>
  );
}
