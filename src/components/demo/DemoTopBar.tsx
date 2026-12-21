"use client";

import Link from "next/link";
import { useSelectedLayoutSegment } from "next/navigation";
import { Wordmark } from "@/components/landing/parts";
import { Button } from "@/components/ui";
import { useLocale, useT } from "@/i18n/I18nProvider";
import { localizedHref } from "@/i18n/routing";
import { cn } from "@/lib/cn";

/** App-style top bar for the public demo: the same chrome as the signed-in
 * header, but the nav points at /demo and the avatar is replaced by a sign-in
 * call to action. No property switcher (the demo has a single property). */
export function DemoTopBar() {
  const segment = useSelectedLayoutSegment();
  const t = useT("nav");
  const locale = useLocale();

  const NAV = [
    { href: "/demo", label: t.overview },
    { href: "/demo/insights", label: t.insights },
    { href: "/demo/bills", label: t.bills },
  ];

  return (
    <header className="sticky top-0 z-50 border-b border-line bg-[color-mix(in_srgb,var(--paper)_94%,transparent)] backdrop-blur-sm">
      <div
        className={cn(
          "fd-app-shell",
          "flex flex-wrap items-center justify-between gap-y-1 py-2 sm:py-3",
        )}
      >
        <Link href={localizedHref("/", locale)} className="no-underline">
          <Wordmark size={28} />
        </Link>

        <nav className="order-last grid w-full grid-cols-3 gap-1 sm:order-none sm:flex sm:w-auto">
          {NAV.map((l) => {
            const href = localizedHref(l.href, locale);
            const active = l.href === (segment ? `/demo/${segment}` : "/demo");
            return (
              <Link
                key={l.href}
                href={href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "fd-nav-link justify-center",
                  active && "fd-nav-link-active",
                )}
              >
                {l.label}
              </Link>
            );
          })}
        </nav>

        <div className="flex items-center">
          <Button
            href={localizedHref("/login", locale)}
            variant="solid"
            size="sm"
          >
            {t.signIn}
          </Button>
        </div>
      </div>
    </header>
  );
}
