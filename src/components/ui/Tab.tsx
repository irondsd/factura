import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

/** Shared appearance for tab buttons and custom tab triggers. Use
 * directly when you need a custom button (key, title, etc.); otherwise <Tab>. */
export function tabClass(active: boolean): string {
  return cn(
    "rounded-md border px-2.5 py-1.5 font-prose text-xs transition-colors",
    active
      ? "border-line bg-paper-tint font-medium text-ink"
      : "border-line bg-card text-muted hover:border-accent",
  );
}

export function Tab({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={tabClass(active)}
    >
      {children}
    </button>
  );
}
