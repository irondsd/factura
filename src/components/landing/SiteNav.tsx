import Link from "next/link";
import { MobileMenu } from "@/components/landing/MobileMenu";
import { NAV_LINK } from "@/components/landing/parts";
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

const ACTIVE_LINK = "fd-nav-link-active";

export async function SiteNav({
  locale,
  active,
}: {
  locale: Locale;
  active?: string;
}) {
  const { t } = await getI18n(locale);
  const { links, signIn } = siteNavLinks(t, locale);
  return (
    <>
      <nav className="hidden items-center gap-1 min-[960px]:flex min-[1150px]:gap-3">
        {links.map((link) => (
          <Link
            key={link.href}
            href={localizedHref(link.href, locale)}
            aria-current={link.href === active ? "page" : undefined}
            className={cn(NAV_LINK, link.href === active && ACTIVE_LINK)}
          >
            {link.label}
          </Link>
        ))}
      </nav>
      <div className="flex items-center gap-2">
        <Button href={localizedHref(signIn.href, locale)} size="md">
          {signIn.label}
        </Button>
        <MobileMenu
          openLabel={t.app.menuOpen}
          closeLabel={t.app.menuClose}
          links={links.map((link) => ({
            label: link.label,
            href: localizedHref(link.href, locale),
            active: link.href === active,
          }))}
        />
      </div>
    </>
  );
}
