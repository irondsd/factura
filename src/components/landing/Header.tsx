import Link from "next/link";
import { WIDE_SHELL, Wordmark } from "@/components/landing/parts";
import { SiteNav } from "@/components/landing/SiteNav";
import type { Locale } from "@/i18n/config";
import { localizedHref } from "@/i18n/routing";
import { cn } from "@/lib/cn";

// Marketing sub-page header (FAQ, Docs, Guías…): a light paper top bar,
// deliberately NOT the signed-in app header. `locale` comes from the `[lang]`
// route so nav links stay in-locale and the dictionary loads statically.
//
// The homepage uses the wider header in SiteNav. Both headers draw their
// links from the same locale-aware list.
export function SiteHeader({
  active,
  locale,
}: {
  active?: string;
  locale: Locale;
}) {
  return (
    <header className="sticky top-0 z-40 border-b border-line bg-[color-mix(in_srgb,var(--paper)_94%,transparent)] backdrop-blur-sm">
      <div
        className={cn(
          // This bar is navigation, not editorial content. Give the complete
          // row its own wider measure so it can stay relaxed on large screens;
          // the page body below keeps the shared, readable content measure.
          WIDE_SHELL,
          "flex min-h-[68px] items-center justify-between gap-3",
        )}
      >
        <Link href={localizedHref("/", locale)} className="no-underline">
          <Wordmark size={30} />
        </Link>

        <SiteNav locale={locale} active={active} />
      </div>
    </header>
  );
}
