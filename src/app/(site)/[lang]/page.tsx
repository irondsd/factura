import type { Metadata } from "next";
import { AtlasCta } from "@/components/energia/AtlasCta";
import { HomepageInsights } from "@/components/insights/Insights";
import { SiteFooter } from "@/components/landing/Footer";
import { LedgerPeek, LedgerSummary } from "@/components/landing/LedgerPeek";
import { WIDE_SHELL } from "@/components/landing/parts";
import {
  SectionTeasers,
  type TeaserBlock,
  type TeaserCard,
} from "@/components/landing/SectionTeasers";
import { SiteNav } from "@/components/landing/SiteNav";
import { TrustBlock } from "@/components/landing/TrustBlock";
import { JsonLd } from "@/components/seo/JsonLd";
import { Button } from "@/components/ui";
import { publishedGuides } from "@/content-system/repository/guias";
import { estadisticas, investigaciones, proveedores } from "@/content/sections";
import type { ContentSection, SectionPage } from "@/content/section";
import { interpolate, toLocale } from "@/i18n/config";
import { pageMetadata } from "@/i18n/metadata";
import { localizedHref } from "@/i18n/routing";
import { getI18n } from "@/i18n/server";
import { softwareApplicationLd } from "@/i18n/structuredData";
import { cn } from "@/lib/cn";
import { demoOverview } from "@/lib/demo/fixtures";
import { formatMoney, formatMonth } from "@/lib/format";

const SECTION = cn(WIDE_SHELL, "py-10 sm:py-12 lg:py-16");
const SECTION_HEADING =
  "font-display text-[clamp(1.7rem,3.5vw,2.8rem)] leading-[1.1] font-medium tracking-[-0.035em] text-balance";

type Props = { params: Promise<{ lang: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const locale = toLocale((await params).lang);
  const { t } = await getI18n(locale);
  return pageMetadata({
    path: "/",
    locale,
    title: t.meta.home.title,
    description: t.meta.home.description,
  });
}

export default async function LandingPage({ params }: Props) {
  const locale = toLocale((await params).lang);
  const { t } = await getI18n(locale);
  const l = t.landing;
  const overview = demoOverview();

  // The editorial landing sections are published in Spanish only.
  const blocks = locale === "es" ? await teaserBlocks() : [];
  const peekCaption = interpolate(l.peekCaption, {
    property: overview.property.nickname,
    month: formatMonth(overview.month, locale),
    bills: interpolate(t.overview.billsIn, {
      in: overview.billsIn,
      expected: overview.billsExpected,
    }),
    usd: `≈ ${formatMoney(overview.thisMonthUsd, "USD")}`,
  });

  return (
    <div className="bg-paper">
      <JsonLd
        data={softwareApplicationLd({
          locale,
          description: t.meta.home.description,
        })}
      />
      <SiteNav locale={locale} variant="home" />

      <main className="font-prose">
        <section
          className={cn(
            WIDE_SHELL,
            "grid items-center gap-8 py-12 md:grid-cols-[0.93fr_1.07fr] md:gap-10 lg:gap-16 lg:py-[clamp(56px,5vw,76px)]",
          )}
        >
          <div className="min-w-0">
            <p className="mb-4 font-prose text-xs text-accent-text">
              {l.hero.eyebrow}
            </p>
            <h1 className="max-w-[11ch] font-display text-[clamp(2.65rem,5.75vw,5.1rem)] leading-[0.99] font-medium tracking-[-0.055em] text-balance">
              {l.hero.title}
            </h1>
            <p className="mt-5 max-w-[39ch] text-[clamp(1rem,1.4vw,1.125rem)] leading-relaxed text-pretty text-ink-secondary">
              {l.hero.body}
            </p>
            <div className="mt-7 flex flex-wrap items-center gap-2.5">
              <StartButton>{l.hero.cta}</StartButton>
              <Button href="#como-funciona" size="lg">
                {l.hero.ctaSecondary}
              </Button>
            </div>
            <p className="mt-4 font-mono text-micro text-ink-secondary">
              {l.hero.trust}
            </p>
          </div>
          <LedgerSummary overview={overview} locale={locale} t={t} />
        </section>

        <div className="border-y border-line bg-paper-tint">
          <ul
            className={cn(
              WIDE_SHELL,
              "m-0 flex list-none flex-wrap gap-x-6 gap-y-2 py-4 text-sm lg:justify-between",
            )}
          >
            {l.promises.map((promise) => (
              <li key={promise} className="flex gap-2">
                <span aria-hidden="true" className="font-mono text-accent-text">
                  ✓
                </span>
                {promise}
              </li>
            ))}
          </ul>
        </div>

        <section id="como-funciona" className={cn(SECTION, "scroll-mt-5")}>
          <h2 className={SECTION_HEADING}>{l.howItWorks}</h2>
          <ol className="mt-7 grid list-none gap-3 p-0 sm:grid-cols-3">
            {l.steps.map((step, index) => (
              <li
                key={step.title}
                className="fd-panel px-5 py-5 lg:px-7 lg:py-6"
              >
                <span
                  aria-hidden="true"
                  className="font-mono text-sm text-accent-text"
                >
                  {String(index + 1).padStart(2, "0")}
                </span>
                <h3 className="mt-2 font-display text-xl leading-tight font-medium lg:mt-3 lg:text-2xl">
                  {step.title}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-pretty text-ink-secondary">
                  {step.body}
                </p>
              </li>
            ))}
          </ol>
        </section>

        <div className={cn(WIDE_SHELL, "mb-10 sm:mb-12 lg:mb-16")}>
          <AtlasCta locale={locale} placement="homepage" />
        </div>

        <TrustBlock
          locale={locale}
          className={cn(WIDE_SHELL, "mb-10 sm:mb-12 lg:mb-16")}
        />

        <div className="border-y border-line bg-paper-tint">
          <section id="peek" className={cn(SECTION, "scroll-mt-5")}>
            <h2 className={SECTION_HEADING}>{l.peekInside}</h2>
            <div className="mt-6">
              <LedgerPeek overview={overview} locale={locale} t={t} />
              <p className="mt-3 font-prose text-xs text-ink-secondary">
                {peekCaption}
                {!overview.closed && ` · ${t.peek.awaiting}`}
              </p>
            </div>
            <div className="fd-panel mt-6 flex flex-col items-start gap-4 px-5 py-5 sm:flex-row sm:items-center sm:justify-between sm:gap-6 lg:px-7">
              <div>
                <p className="font-prose text-xs text-accent-text">
                  {l.demo.eyebrow}
                </p>
                <h3 className="mt-2 font-display text-xl leading-tight font-medium sm:text-2xl">
                  {l.demo.title}
                </h3>
                <p className="mt-2 text-sm text-pretty text-ink-secondary">
                  {l.demo.body}
                </p>
                <p className="mt-2 font-mono text-micro text-ink-secondary">
                  {l.demo.note}
                </p>
              </div>
              <Button
                href={localizedHref("/demo", locale)}
                variant="solid"
                size="lg"
                className="shrink-0"
              >
                {l.demo.cta}
              </Button>
            </div>
          </section>
        </div>

        <section className={SECTION}>
          <div className="flex flex-wrap items-end justify-between gap-5">
            <div>
              <h2 className={SECTION_HEADING}>{l.drivers.label}</h2>
              <ul className="mt-5 flex list-none flex-wrap gap-2 p-0">
                {l.drivers.items.map((item) => (
                  <li
                    key={item}
                    className="rounded-md border border-line bg-card px-3 py-1.5 font-mono text-xs"
                  >
                    {item}
                  </li>
                ))}
              </ul>
            </div>
            <StartButton>{l.hero.cta}</StartButton>
          </div>
        </section>

        {locale === "es" && (
          <HomepageInsights
            title="Datos clave de Factura Uno | 2026"
            className={cn(WIDE_SHELL, "pb-12 sm:pb-16")}
          />
        )}

        {blocks.length > 0 && (
          <div className="border-y border-line bg-paper-tint">
            <section className={SECTION} aria-labelledby="homepage-editorial">
              <h2 id="homepage-editorial" className={SECTION_HEADING}>
                {l.editorial.title}
              </h2>
              <p className="mt-3 mb-9 max-w-[58ch] text-base leading-relaxed text-pretty text-ink-secondary">
                {l.editorial.body}
              </p>
              <SectionTeasers blocks={blocks} />
            </section>
          </div>
        )}

        <div className={SECTION}>
          <section className="fd-panel flex flex-wrap items-center justify-between gap-x-6 gap-y-5 bg-paper-stage px-6 py-8 sm:px-10 sm:py-10">
            <h2 className={SECTION_HEADING}>{l.closingTitle}</h2>
            <StartButton>{l.hero.cta}</StartButton>
          </section>
        </div>
      </main>

      <SiteFooter locale={locale} />
    </div>
  );
}

function StartButton({ children }: { children: React.ReactNode }) {
  return (
    <Button href="/login" variant="solid" size="lg">
      {children}
    </Button>
  );
}

// ── The editorial blocks ─────────────────────────────────────────────────────
// Estadísticas first, then Investigaciones, then Guías. That is the order they
// deserve the homepage's attention in, and it is the reverse of how much of the
// Argentine web already covers them: the statistics are series nobody else
// publishes, the research is arithmetic only this site does, and the guides are
// the part anyone could write. Proveedores comes after the guides it indexes.

/** How many cards a block shows. Three, so a block is one grid row. */
const PER_BLOCK = 3;

/** Most recently published first. Registry order is editorial, not
 * chronological, so every block sorts before it slices. Publication, not the
 * monthly data refresh: the homepage window is the newest pages, and the first
 * of them wears `NUEVO`. */
const newest = (pages: SectionPage[]): SectionPage[] =>
  [...pages]
    .sort((a, b) => Date.parse(b.meta.published) - Date.parse(a.meta.published))
    .slice(0, PER_BLOCK);

const sectionCards = (
  section: ContentSection,
  pages: SectionPage[],
): TeaserCard[] =>
  pages.map((page) => ({
    key: page.slug.join("/"),
    href: section.href(page.slug),
    title: page.meta.title,
    summary: page.meta.summary,
    previewMediaId: page.meta.previewMediaId,
    published: page.meta.published,
  }));

async function teaserBlocks(): Promise<TeaserBlock[]> {
  // `estadisticas.children([])` rather than `.listed()`: the latter includes the
  // six regional pages nested under Inflación de vivienda, and a homepage teaser
  // listing "GBA", "Cuyo", "Patagonia" as peers of the sections they belong to
  // reads as a sitemap. This is the top level only — one card per subject.
  // Research has no hierarchy yet, so its own `listed()` is already that.
  const [stats, research, guides, companies] = await Promise.all([
    estadisticas.children([]),
    investigaciones.listed(),
    publishedGuides(),
    proveedores.children([]),
  ]);

  return [
    {
      label: "Estadísticas",
      blurb:
        "Precios, alquileres y servicios en Argentina, con datos oficiales y actualizados cada mes.",
      cards: sectionCards(estadisticas, newest(stats)),
      allHref: "/estadisticas",
      allLabel: "Ver todas las estadísticas",
    },
    {
      label: "Investigaciones",
      blurb:
        "Informes propios a partir de datos públicos y de facturas reales.",
      cards: sectionCards(investigaciones, newest(research)),
      allHref: "/investigaciones",
      allLabel: "Ver todas las investigaciones",
    },
    {
      // `publishedGuides()` comes back most recently *updated* first, so this
      // block re-sorts by publication like the other two.
      label: "Guías",
      blurb:
        "Aprende a leer tus facturas y a entender qué pagas en cada servicio.",
      cards: [...guides]
        .sort(
          (a, b) =>
            Date.parse(b.publishedAt ?? b.contentUpdatedAt) -
            Date.parse(a.publishedAt ?? a.contentUpdatedAt),
        )
        .slice(0, PER_BLOCK)
        .map((guide) => ({
          key: guide.slug,
          href: `/guias/${guide.slug}`,
          title: guide.title,
          summary: guide.summary,
          previewMediaId: guide.metadata.previewMediaId,
          published: guide.publishedAt ?? guide.contentUpdatedAt,
        })),
      allHref: "/guias",
      allLabel: "Ver todas las guías",
    },
    {
      // Last: a directory of companies is the reference shelf behind the
      // guides, not news. Top level only, like the statistics block, so a
      // future /proveedores/edesur/reclamos never shows up as a peer of Edesur.
      label: "Proveedores",
      blurb:
        "Qué ofrece cada empresa de servicios, dónde presta el servicio y cómo leer sus facturas.",
      cards: sectionCards(proveedores, newest(companies)),
      allHref: "/proveedores",
      allLabel: "Ver todos los proveedores",
    },
  ].filter((block) => block.cards.length > 0);
}
