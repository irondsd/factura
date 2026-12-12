import Link from "next/link";
import { WIDE_SHELL, Wordmark } from "@/components/landing/parts";
import { SiteNav } from "@/components/landing/SiteNav";
import type { Locale } from "@/i18n/config";
import { localizedHref } from "@/i18n/routing";
import { cn } from "@/lib/cn";

export function SiteHeader({
  home = false,
  active,
  locale,
}: {
  home?: boolean;
  active?: string;
  locale: Locale;
}) {
  return (
    <header
      className={cn(
        "top-0 z-40 border-b border-line bg-paper",
        home ? "relative" : "sticky",
      )}
    >
      <div
        className={cn(
          // This bar is navigation, not editorial content. Give the complete
          // row its own wider measure so it can stay relaxed on large screens;
          // the page body below keeps the shared, readable content measure.
          WIDE_SHELL,
          "flex min-h-[68px] items-center justify-between gap-3 min-[960px]:min-h-[76px]",
        )}
      >
        <Link href={localizedHref("/", locale)} className="no-underline">
          <Wordmark size={32} />
        </Link>

        <SiteNav locale={locale} active={active} />
      </div>
    </header>
  );
}
