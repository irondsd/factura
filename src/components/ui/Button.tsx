import Link from "next/link";
import type {
  AnchorHTMLAttributes,
  ButtonHTMLAttributes,
  ReactNode,
} from "react";
import { cn } from "@/lib/cn";

const BTN_BASE =
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-md border font-prose font-medium leading-none cursor-pointer transition-colors disabled:cursor-not-allowed disabled:opacity-50";

/**
 * The base for the variants that aren't a box. `border-none` undoes the border
 * the browser puts on every <button>; a bare variant that wants a rule under
 * its label uses `underline` rather than a border, so it can't collide with
 * this the way two border utilities would.
 *
 * The bare variant sets its own size and padding.
 */
const BARE_BASE =
  "inline-flex items-center justify-center gap-1.5 bg-transparent border-none font-prose cursor-pointer transition-colors disabled:cursor-not-allowed disabled:opacity-50";

const BTN_SIZES = {
  sm: "min-h-8 px-3 py-1.5 text-xs",
  md: "min-h-10 px-3 py-1.5 text-[13px]",
  lg: "min-h-11 px-3.5 py-2 text-[13px] sm:min-h-10",
  xl: "min-h-11 px-4 py-2 text-sm",
} as const;

export type ButtonSize = keyof typeof BTN_SIZES;

const BTN_VARIANTS = {
  // Fills with the accent on hover — the same move `danger` makes. A primary
  // action with no hover state at all reads as one that isn't listening.
  solid:
    "bg-ink text-paper border-ink hover:bg-accent-text hover:border-accent-text",
  // `solid` with the two fills swapped: accent at rest, ink on hover. For the
  // one CTA on a page that has to be found before it's read — inside a bordered
  // block, where an ink fill is just another dark rectangle. Everywhere a
  // primary action sits on open page, `solid` is still the one.
  accent:
    "bg-accent-text text-paper border-accent-text hover:bg-ink hover:border-ink",
  outline:
    "bg-transparent text-ink border-line hover:border-accent hover:text-accent-text",
  // `solid`'s outlined twin: a full-strength ink rule rather than the hairline
  // `outline` wears, filling with ink on hover. Reads as a second CTA beside a
  // solid one, which is more weight than `outline` can carry on a wide page.
  invert:
    "bg-transparent text-ink border-ink hover:bg-ink hover:text-paper hover:border-ink",
  ghost: "bg-transparent text-muted border-transparent hover:text-accent-text",
  // Wears the accent at rest and fills with it on hover.
  danger:
    "bg-transparent text-accent-text border-accent-text hover:bg-accent-text hover:text-paper",

  // ── bare ──────────────────────────────────────────────────────────────────
  // A label with no box for secondary actions.
  quiet: "p-0 text-sm leading-none text-muted hover:text-accent-text",
  // A low-key text action — "view the text", "report this", "try a sample" —
  // either standing in a row of its own or sitting inside a sentence, where an
  // uppercase label would break the line's rhythm. Borrows a link's dotted rule
  // instead of a box, and stays at one size rather than inheriting, so the two
  // placements don't drift half a pixel apart.
  link: "p-0 text-sm text-accent-text underline decoration-dotted underline-offset-4 hover:text-ink hover:decoration-ink",
  // A single glyph: the ✕ that closes a dialog, drawer, toast or row. Scale and
  // tap target come from ICON_SIZES rather than from here, because the ✕ on a
  // dialog and the ✕ on a builder row are the same control at two densities.
  icon: "leading-none text-muted hover:text-accent-text",
} as const;

export type ButtonVariant = keyof typeof BTN_VARIANTS;

/**
 * `size` for the glyph variant. Type and padding move together: a bigger ✕ is a
 * bigger target, not a bigger glyph in the same box.
 *
 * This is a separate table because the boxed sizes are padding-only, and a
 * caller can't fix the mismatch from `className` — two font-size utilities on
 * one element are settled by stylesheet order, not by which was written last.
 */
const ICON_SIZES: Record<ButtonSize, string> = {
  sm: "p-0.5 text-xs",
  md: "p-1 text-base",
  lg: "p-1.5 text-lg",
  xl: "p-2 text-xl",
};

function buttonClass(variant: ButtonVariant, size: ButtonSize): string {
  if (variant === "icon")
    return cn(BARE_BASE, ICON_SIZES[size], BTN_VARIANTS.icon);
  if (variant === "quiet" || variant === "link")
    return cn(BARE_BASE, BTN_VARIANTS[variant]);
  return cn(BTN_BASE, BTN_SIZES[size], BTN_VARIANTS[variant]);
}

type Common = {
  variant?: ButtonVariant;
  /** Ignored by the quiet and link variants. */
  size?: ButtonSize;
  className?: string;
  children?: ReactNode;
  /**
   * A disabled Button is always a real `<button disabled>`, even when an `href`
   * was passed: the platform has no disabled link, and an <a> stripped of its
   * href still sits in the tab order announcing itself as one.
   */
  disabled?: boolean;
};

export type ButtonProps = Common &
  Omit<ButtonHTMLAttributes<HTMLButtonElement>, keyof Common> & {
    href?: undefined;
  };

export type ButtonLinkProps = Common &
  Omit<AnchorHTMLAttributes<HTMLAnchorElement>, keyof Common> & {
    /** Renders a `next/link` instead of a `<button>`. Absolute URLs and
     * `target="_blank"` pass straight through. */
    href: string;
  };

export function Button({
  variant = "outline",
  size = "md",
  className,
  children,
  disabled,
  ...rest
}: ButtonProps | ButtonLinkProps) {
  const cls = cn(buttonClass(variant, size), className);

  if (rest.href !== undefined && !disabled) {
    const { href, ...anchor } = rest;
    return (
      <Link href={href} className={cls} {...anchor}>
        {children}
      </Link>
    );
  }

  const { href, ...button } = rest as {
    href?: string;
  } & ButtonHTMLAttributes<HTMLButtonElement>;
  void href;
  return (
    <button {...button} disabled={disabled} className={cls}>
      {children}
    </button>
  );
}
