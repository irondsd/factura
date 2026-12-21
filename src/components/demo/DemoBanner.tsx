import { localizedHref } from "@/i18n/routing";
import Link from "next/link";
import type { Locale } from "@/i18n/config";
import { getI18n } from "@/i18n/server";

/** A thin strip under the demo top bar making clear this is sample data and
 * pointing at sign-up. Static — safe to server-render for indexing. */
export async function DemoBanner({ locale }: { locale: Locale }) {
  const { t } = await getI18n(locale);
  return (
    <div className="border-b border-line bg-[var(--accent-soft)]">
      <div className="fd-app-shell flex flex-wrap items-center justify-between gap-x-4 gap-y-1 py-2">
        <p className="font-prose text-xs text-muted">
          <span className="font-medium text-accent-text">
            {t.demo.liveDemo}
          </span>{" "}
          {t.demo.bannerText}
        </p>
        <Link
          href={localizedHref("/login", locale)}
          className="font-prose text-xs font-medium text-accent-text underline underline-offset-4 hover:text-ink"
        >
          {t.demo.trackOwn}
        </Link>
      </div>
    </div>
  );
}
