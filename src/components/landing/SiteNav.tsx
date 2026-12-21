import Link from "next/link";
import { MobileMenu } from "@/components/landing/MobileMenu";
import { HOME_SHELL, NAV_LINK, Wordmark } from "@/components/landing/parts";
import { Button } from "@/components/ui";
import type { Dictionary, Locale } from "@/i18n/config";
import { localizedHref } from "@/i18n/routing";
import { getI18n } from "@/i18n/server";
import { cn } from "@/lib/cn";

export type NavLink = { label: string; href: string };

// Single source of truth for the marketing nav: which links exist, in what
// order, and the one piece of locale logic — Estadísticas and Guías are
// Spanish-only, because those two sections themselves only exist in Spanish.
//
// Estadísticas leads Guías in this row. The guides are
// commodity explainers that forty better-linked sites have also written; the
// statistics are the one thing here nobody else publishes — a monthly-updated
// series nobody can copy without redoing the work. The section that earns the
// links gets the higher slot.
//
// `signIn` is returned separately because the header treats it differently: it
// stays visible on mobile in the bar while the rest collapse behind the burger.
// (The footer has its own map — see `siteFooterColumns` below.)
//
// hrefs are canonical (unlocalized) so `active` matching works; <SiteNav/> and
// callers localize them at render time via `localizedHref`.
export function siteNavLinks(
  t: Dictionary,
  locale: Locale,
): { links: NavLink[]; signIn: NavLink } {
  return {
    links: [
      { label: t.nav.try, href: "/probar" },
      { label: t.nav.docs, href: "/docs" },
      { label: t.nav.faq, href: "/faq" },
      { label: t.nav.demo, href: "/demo" },
      ...(locale === "es"
        ? [
            { label: t.nav.stats, href: "/estadisticas" },
            { label: t.nav.research, href: "/investigaciones" },
            { label: t.nav.guides, href: "/guias" },
          ]
        : []),
    ],
    signIn: { label: t.nav.signIn, href: "/login" },
  };
}

// The footer's own map of the site. The top nav is one row of the product's
// main pages; the footer is the full index, which by now is more links than a
// single wrapped row can present — hence three titled columns.
//
// The headings are labels, not links: a column head that navigates somewhere
// competes with the links under it, and two of these three groups have no page
// of their own to point at anyway.
//
// Order follows the footer design: Ingresar last in Producto; Aprender is drawn
// as a two-column list that fills row by row, so its pairs read across
// (Guías · Estadísticas, Normativa · Investigaciones, …). Adding a link grows a
// column downwards — keep Producto at seven links or fewer and Factura at five.
//
// Same locale rule as the top nav: Guías and Estadísticas exist only in Spanish.
// hrefs stay canonical (unlocalized); the footer localizes them at render time.
export function siteFooterColumns(
  t: Dictionary,
  locale: Locale,
): { key: "product" | "learn" | "company"; label: string; links: NavLink[] }[] {
  const es = locale === "es";
  return [
    {
      key: "product",
      label: t.siteChrome.footerProduct,
      links: [
        { label: t.nav.try, href: "/probar" },
        { label: t.nav.demo, href: "/demo" },
        { label: t.nav.docs, href: "/docs" },
        ...(es
          ? [
              { label: "Contrato de vivienda", href: "/contratos/vivienda" },
              { label: "Contrato comercial", href: "/contratos/comercial" },
            ]
          : []),
        { label: t.nav.signIn, href: "/login" },
      ],
    },
    {
      key: "learn",
      label: t.siteChrome.footerLearn,
      // Guías, Estadísticas, Normativa, Investigaciones and Proveedores are
      // Spanish-only sections, so the English footer skips them. Investigaciones
      // and Normativa live here and not in the top bar — that row already
      // carries six links plus Ingresar, and a seventh uppercase tracked label
      // pushes it into the wordmark. Proveedores (the companies the guides are
      // about) is footer and homepage only for the same reason.
      //
      // Ubicaciones is Spanish-only too, but deliberately visible in both
      // footers: the English URL redirects to the canonical bare path, like
      // every language entry into a Spanish-only discovery section.
      links: [
        ...(es
          ? [
              { label: t.nav.guides, href: "/guias" },
              { label: t.nav.stats, href: "/estadisticas" },
              { label: t.nav.regulations, href: "/normativa" },
              { label: t.nav.research, href: "/investigaciones" },
            ]
          : []),
        { label: t.nav.glossary, href: "/glosario" },
        ...(es ? [{ label: t.nav.providers, href: "/proveedores" }] : []),
        { label: t.nav.faq, href: "/faq" },
        { label: "Ubicaciones", href: "/ubicacion" },
        ...(es ? [{ label: t.nav.noticias, href: "/noticias" }] : []),
      ],
    },
    {
      key: "company",
      label: t.siteChrome.footerCompany,
      links: [
        { label: t.nav.contact, href: "/contacto" },
        { label: t.nav.security, href: "/security" },
        { label: t.nav.privacy, href: "/privacy" },
        { label: t.nav.terms, href: "/terms" },
      ],
    },
  ];
}

const ACTIVE_LINK =
  "text-accent underline decoration-dotted underline-offset-[5px]";

// Glyph markers for the mobile burger menu, keyed by canonical href.
//
// The product ships no icon set — its iconography is typographic, the same
// mono glyphs the ledger and the section labels already use — so the menu
// marks its rows with characters rather than importing a line-icon library
// that would read as a different, more conventional app.
//
// Mobile only. The desktop row is seven tracked uppercase labels with 26px
// between them; hanging a glyph off each one turns a quiet line of type into a
// toolbar, which is exactly what that row is not.
//
// Every glyph here must exist in the *latin subset* of IBM Plex Mono, which is
// all `src/config/fonts.ts` loads. A character outside it (▸, ∑ — the obvious
// picks for Demo and Estadísticas) silently falls through to a system font and
// lands in the row at the wrong weight, width and size, which is worse than a
// plainer glyph that belongs. Test any replacement before using it.
const NAV_GLYPH: Record<string, string> = {
  "/probar": "\u2193", // ↓ drop a bill in
  "/docs": "\u00a7", // § section mark
  "/faq": "?",
  "/demo": "\u00bb", // » run it
  "/estadisticas": "%", // rates and variations
  "/investigaciones": "*", // footnote star
  "/guias": "\u00b6", // ¶ prose
};

// The marketing nav links, in two dresses:
//
// - `bar` (inside <SiteHeader/> on sub-pages): a full nav row only once its
//   labels and wordmark have breathing room. Below 900px Sign in stays visible
//   while the rest collapse behind the burger.
// - `inline` (the landing page, which has no header on purpose): one quiet
//   centered row of micro links, every link visible at every width — no bar, no
//   burger, nothing to compete with the hero.
export async function SiteNav({
  locale,
  active,
  variant = "bar",
}: {
  locale: Locale;
  active?: string;
  variant?: "bar" | "home";
}) {
  const { t } = await getI18n(locale);
  const { links, signIn } = siteNavLinks(t, locale);
  if (variant === "home") {
    return (
      <header className="border-b border-line">
        <nav
          className={cn(
            HOME_SHELL,
            "grid grid-cols-[1fr_auto] items-center gap-x-4 pt-3.5 font-prose min-[960px]:min-h-[76px] min-[960px]:grid-cols-[auto_1fr_auto] min-[960px]:gap-x-7 min-[960px]:py-0",
          )}
        >
          <Link
            href={localizedHref("/", locale)}
            className="col-start-1 row-start-1 w-fit no-underline"
          >
            <Wordmark size={32} />
          </Link>
          <ul className="col-span-full row-start-2 m-0 flex list-none flex-wrap gap-x-4 gap-y-0.5 p-0 py-2.5 text-sm min-[960px]:col-span-1 min-[960px]:col-start-2 min-[960px]:row-start-1 min-[960px]:justify-center min-[1150px]:gap-x-6">
            {links.map((link) => (
              <li key={link.href}>
                <Link
                  href={localizedHref(link.href, locale)}
                  className="flex min-h-8 items-center text-ink-secondary no-underline hover:text-accent-text hover:underline hover:underline-offset-4"
                >
                  {link.label}
                </Link>
              </li>
            ))}
          </ul>
          <Button
            href={localizedHref(signIn.href, locale)}
            size="md"
            presentation="prose"
            className="col-start-2 row-start-1 min-[960px]:col-start-3"
          >
            {signIn.label}
          </Button>
        </nav>
      </header>
    );
  }

  const all = [...links, signIn];

  return (
    <>
      {/* Desktop: full nav row. */}
      <nav className="hidden items-center gap-[26px] min-[900px]:flex">
        {all.map((link) => (
          <Link
            key={link.href}
            href={localizedHref(link.href, locale)}
            className={cn(NAV_LINK, link.href === active && ACTIVE_LINK)}
          >
            {link.label}
          </Link>
        ))}
      </nav>

      {/* Mobile: Sign in stays, everything else behind the burger. */}
      <div className="flex items-center gap-4 min-[900px]:hidden">
        <Link href={localizedHref(signIn.href, locale)} className={NAV_LINK}>
          {signIn.label}
        </Link>
        <MobileMenu
          links={links.map((link) => ({
            label: link.label,
            href: localizedHref(link.href, locale),
            glyph: NAV_GLYPH[link.href],
            active: link.href === active,
          }))}
        />
      </div>
    </>
  );
}
