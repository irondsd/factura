"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/cn";

type NavItem = {
  label: string;
  href: string;
  active?: boolean;
};

export function MobileMenu({
  links,
  openLabel,
  closeLabel,
}: {
  links: NavItem[];
  openLabel: string;
  closeLabel: string;
}) {
  const [open, setOpen] = useState(false);

  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        trigger.current?.focus();
      }
    };
    const dismiss = (e: Event) => {
      if (!root.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", dismiss);
    document.addEventListener("focusin", dismiss);
    window.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", dismiss);
      document.removeEventListener("focusin", dismiss);
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div ref={root} className="min-[960px]:hidden">
      <button
        ref={trigger}
        type="button"
        aria-label={open ? closeLabel : openLabel}
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        className="flex h-11 w-11 -mr-2 flex-col items-center justify-center gap-[5px] cursor-pointer border-none bg-transparent"
      >
        <span
          className={cn(
            "block h-px w-5 bg-ink transition-transform",
            open && "translate-y-[6px] rotate-45",
          )}
        />
        <span
          className={cn(
            "block h-px w-5 bg-ink transition-opacity",
            open && "opacity-0",
          )}
        />
        <span
          className={cn(
            "block h-px w-5 bg-ink transition-transform",
            open && "-translate-y-[6px] -rotate-45",
          )}
        />
      </button>

      {open && (
        <nav className="absolute inset-x-0 top-full max-h-[calc(100dvh-69px)] overflow-y-auto overscroll-contain border-y border-line bg-card px-5 py-2 shadow-pop sm:px-8">
          {links.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              aria-current={link.active ? "page" : undefined}
              onClick={() => setOpen(false)}
              className={cn(
                "flex min-h-12 items-center justify-between border-b border-line font-prose text-base no-underline last:border-0 hover:text-accent-text",
                link.active ? "font-medium text-accent-text" : "text-ink",
              )}
            >
              {link.label}
              {link.active && (
                <span aria-hidden className="size-2 rounded-full bg-accent" />
              )}
            </Link>
          ))}
        </nav>
      )}
    </div>
  );
}
