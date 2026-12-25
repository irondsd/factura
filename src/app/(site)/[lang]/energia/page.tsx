import type { Metadata } from "next";
import { BackToTop } from "@/components/article/BackToTop";
import { Breadcrumbs } from "@/components/article/Breadcrumbs";
import { Faq } from "@/components/article/Faq";
import { AtlasMapa, FuenteDatos } from "@/components/energia/AtlasMapa";
import { AtlasNav, paginasPublicadas } from "@/components/energia/AtlasNav";
import {
  MezclaAtlas,
  TablaMensual,
  TablaProvincias,
} from "@/components/energia/AtlasTablas";
import { Citar } from "@/components/energia/Citar";
import { EnlaceAtlas } from "@/components/energia/EnlaceAtlas";
import { Enlazada } from "@/components/energia/Enlazada";
import { GeneracionMensual } from "@/components/energia/GeneracionMensual";
import { DataFigure } from "@/components/figures/DataFigure";
import { SiteFooter } from "@/components/landing/Footer";
import { SiteHeader } from "@/components/landing/Header";
import { Eyebrow, SHELL } from "@/components/landing/parts";
import { JsonLd } from "@/components/seo/JsonLd";
import { Button } from "@/components/ui";
import { licenseName } from "@/config/urls";
import {
  ATLAS_FETCHED,
  CAMMESA_URL,
  PRIMER_MES,
  ULTIMO_MES,
} from "@/content/energia/atlas";
import { REGISTRO_URL } from "@/content/energia/centrales";
import { DESTACADAS, PAGINAS, type PaginaId } from "@/content/energia/paginas";
import { valoresAtlas } from "@/content/energia/textos";
import { METHODOLOGY_FIELDS } from "@/content-system/types";
import { interpolate, toLocale } from "@/i18n/config";
import { localeUrl, pageMetadata } from "@/i18n/metadata";
import { localizedHref } from "@/i18n/routing";
import { getI18n } from "@/i18n/server";
import { ATLAS_LICENSE, atlasLd, faqPageLd } from "@/i18n/structuredData";

// The front page of the energy atlas, in both languages.
//
// Hand-built rather than a CMS article, unlike the pages under it: it is mostly
// one interactive figure, it exists in English, and every number in its prose
// comes from the data, so a monthly import rewrites the page by itself. The
// copy is in the dictionaries (`atlas`), with placeholders where a figure goes
// (`content/energia/textos.ts` fills them).
//
// Nothing the reader does to the map or the chart touches the URL: a filter is
// not a page, and a crawler should not be handed forty-seven months of them.

type Props = { params: Promise<{ lang: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const locale = toLocale((await params).lang);
  const { t } = await getI18n(locale);
  const p = t.atlas.page;
  return pageMetadata({
    path: "/energia",
    locale,
    title: p.metaTitle,
    titleAbsolute: true,
    description: interpolate(p.metaDescription, valoresAtlas(locale)),
    images: [
      {
        url: `${localeUrl("/og/energia", "es")}/${locale === "en" ? "en" : "card"}.png?v=${ATLAS_FETCHED.replace(/-/g, "")}`,
        width: 1200,
        height: 630,
        alt: p.title,
      },
    ],
  });
}

const H2 =
  "font-display font-medium text-[25px] sm:text-[29px] tracking-[-0.02em] leading-[1.15] m-0 scroll-mt-24";
const TEXTO = "fd-prose m-0 mt-4 max-w-[70ch] text-pretty";
const ENLACE =
  "text-accent-text underline decoration-dotted underline-offset-[3px] hover:decoration-solid";

export default async function EnergiaPage({ params }: Props) {
  const locale = toLocale((await params).lang);
  const [{ t }, publicadas] = await Promise.all([
    getI18n(locale),
    paginasPublicadas(),
  ]);
  const p = t.atlas.page;
  const valores = valoresAtlas(locale);
  const con = (texto: string) => interpolate(texto, valores);
  const faq = p.faq.map(({ q, a }) => ({ q, a: con(a) }));
  const url = localeUrl("/energia", locale);

  const existe = (id: PaginaId) =>
    publicadas.has(PAGINAS.find((pagina) => pagina.id === id)?.slug ?? "");
  const destacadas = DESTACADAS.filter(existe);
  const otras = PAGINAS.filter(
    ({ id }) => existe(id) && !(DESTACADAS as readonly string[]).includes(id),
  );
  const pendientes = PAGINAS.filter(({ id }) => !existe(id));
  const slugDe = (id: PaginaId) =>
    PAGINAS.find((pagina) => pagina.id === id)?.slug;
  const idioma = locale === "es" ? undefined : "es";

  const fuentes = [
    {
      label: p.sourceList.cammesa,
      note: p.sourceList.cammesaNote,
      href: CAMMESA_URL,
    },
    {
      label: p.sourceList.registro,
      note: p.sourceList.registroNote,
      href: REGISTRO_URL,
    },
    {
      label: p.sourceList.indec,
      note: p.sourceList.indecNote,
      href: "https://www.indec.gob.ar/indec/web/Nivel4-Tema-2-41-165",
    },
    {
      label: p.sourceList.ley,
      note: p.sourceList.leyNote,
      href: "https://servicios.infoleg.gob.ar/infolegInternet/anexos/250000-254999/253626/norma.htm",
    },
  ];

  return (
    <>
      <JsonLd
        data={atlasLd({
          locale,
          title: p.title,
          description: con(p.metaDescription),
          updated: ATLAS_FETCHED,
          temporalCoverage: `${PRIMER_MES}/${ULTIMO_MES}`,
          creators: [
            { name: "CAMMESA", url: CAMMESA_URL },
            { name: p.sourceRegistry, url: REGISTRO_URL },
          ],
          variables: [p.table.demand, p.table.generation, p.mixTable.capacity],
        })}
      />
      <JsonLd data={faqPageLd(faq, locale)} />

      <SiteHeader active="/energia" locale={locale} />
      <AtlasNav locale={locale} />

      <main className={`${SHELL} pb-14`}>
        <header className="max-w-[760px] pt-8">
          <Breadcrumbs
            className="mb-7"
            label={p.breadcrumbs}
            items={[
              { name: p.home, href: localizedHref("/", locale) },
              { name: p.eyebrow, href: localizedHref("/energia", locale) },
            ]}
          />
          <h1 className="m-0 fd-content-title">{p.title}</h1>
          <p className="m-0 mt-5 fd-lede text-ink/90">{con(p.lede)}</p>
          <p className="m-0 mt-3 font-prose text-[13px] text-muted">
            <time dateTime={ATLAS_FETCHED}>{con(p.updated)}</time>
          </p>
        </header>

        <section aria-labelledby="mapa" className="mt-8">
          <h2 id="mapa" className={H2}>
            {p.mapTitle}
          </h2>
          <AtlasMapa locale={locale} />
          <p className={TEXTO}>{con(p.mapIntro)}</p>
          <p className={TEXTO}>{con(p.mapNote)}</p>
          <details className="fd-card group mt-6 px-4 py-3">
            <summary className="cursor-pointer font-prose text-sm font-medium text-ink">
              {p.tableSummary}
            </summary>
            <p className="m-0 mt-3 mb-3 font-prose text-xs text-muted">
              {con(p.table.caption)}
            </p>
            <div className="overflow-x-auto">
              <TablaProvincias copy={t.atlas} locale={locale} />
            </div>
          </details>
        </section>

        <section aria-labelledby="matriz" className="mt-16">
          <h2 id="matriz" className={H2}>
            {p.mixTitle}
          </h2>
          <p className={TEXTO}>{con(p.mixIntro)}</p>
          <DataFigure
            className="fd-card my-7 px-4 pt-5 pb-3.5"
            caption={con(p.mixTable.caption)}
            note={<FuenteDatos locale={locale} />}
          >
            <MezclaAtlas copy={t.atlas} locale={locale} />
          </DataFigure>
          <h3 className="m-0 mt-10 font-display text-xl font-medium text-ink">
            {p.renewTitle}
          </h3>
          <p className={TEXTO}>{con(p.renewBody)}</p>
        </section>

        <section aria-labelledby="mensual" className="mt-16">
          <h2 id="mensual" className={H2}>
            {p.monthlyTitle}
          </h2>
          <p className={TEXTO}>{con(p.monthlyIntro)}</p>
          <DataFigure
            className="fd-card my-7 px-4 pt-5 pb-3.5"
            note={<FuenteDatos locale={locale} />}
          >
            <GeneracionMensual
              copy={p.chart}
              fuentes={t.atlas.fuentes}
              locale={locale}
            />
            <details className="mt-4 border-t border-line pt-3">
              <summary className="cursor-pointer font-prose text-[13px] text-ink">
                {p.chart.table}
              </summary>
              <div className="mt-3 max-h-[420px] overflow-auto">
                <TablaMensual copy={t.atlas} locale={locale} />
              </div>
            </details>
          </DataFigure>
        </section>

        <section aria-labelledby="paginas" className="mt-16">
          <h2 id="paginas" className={H2}>
            {p.moreTitle}
          </h2>
          {destacadas.length + otras.length > 0 && p.spanishOnly && (
            <p className="m-0 mt-3 font-prose text-[13px] text-muted">
              {p.spanishOnly}
            </p>
          )}
          {destacadas.length > 0 && (
            <ul className="m-0 mt-5 grid list-none gap-3 p-0 sm:grid-cols-3">
              {destacadas.map((id) => (
                <li key={id}>
                  <EnlaceAtlas
                    href={`/energia/${slugDe(id)}`}
                    hrefLang={idioma}
                    destino={id}
                    lugar="card"
                    className="fd-card block h-full p-4 no-underline transition-colors hover:border-accent"
                  >
                    <span className="block font-display text-lg font-medium text-ink">
                      {p.featured[id]}
                    </span>
                    <span className="mt-1.5 block font-prose text-[13.5px] leading-[1.6] text-muted">
                      {p.pages[id]}
                    </span>
                  </EnlaceAtlas>
                </li>
              ))}
            </ul>
          )}
          {otras.length > 0 && (
            <ul className="m-0 mt-5 grid list-none gap-x-8 gap-y-4 p-0 sm:grid-cols-2">
              {otras.map(({ id, slug }) => (
                <li key={id} className="fd-prose">
                  <EnlaceAtlas
                    href={`/energia/${slug}`}
                    hrefLang={idioma}
                    destino={id}
                    lugar="list"
                    className={ENLACE}
                  >
                    {p.names[id]}
                  </EnlaceAtlas>
                  <span className="block text-[13.5px] text-muted">
                    {p.pages[id]}
                  </span>
                </li>
              ))}
            </ul>
          )}
          {pendientes.length > 0 && (
            <p className="m-0 mt-4 fd-prose text-muted">
              {interpolate(p.preparing, {
                lista: pendientes.map(({ id }) => p.names[id]).join(", "),
              })}
            </p>
          )}

          <div className="fd-panel mt-8 px-5 py-5 sm:px-6">
            <h3 className="m-0 font-display text-[22px] leading-[1.15] font-medium tracking-[-0.02em]">
              {p.ctaTitle}
            </h3>
            <p className="m-0 mt-2 max-w-[62ch] fd-prose">{p.ctaBody}</p>
            <Button
              href={localizedHref("/probar", locale)}
              variant="solid"
              size="xl"
              className="mt-4"
            >
              {p.ctaButton}
            </Button>
          </div>
        </section>

        <div className="max-w-[760px]">
          <Faq items={faq} title={p.faqTitle} />

          <section aria-labelledby="metodologia" className="my-12">
            <h2 id="metodologia" className={H2}>
              {p.methodTitle}
            </h2>
            <dl className="m-0 mt-4 flex flex-col gap-px overflow-hidden rounded-panel border border-line bg-line">
              {METHODOLOGY_FIELDS.map(({ key: campo }) => (
                <div key={campo} className="bg-card px-4 py-3">
                  <dt className="font-prose text-xs font-medium text-muted">
                    {p.methodLabels[campo]}
                  </dt>
                  <dd className="m-0 mt-1 font-prose text-[14px] leading-[1.65] text-ink/90">
                    {con(p.methodology[campo])}
                  </dd>
                </div>
              ))}
            </dl>
          </section>

          <section aria-labelledby="fuentes" className="my-12">
            <Eyebrow>
              <span id="fuentes">{p.sourcesTitle}</span>
            </Eyebrow>
            <ul className="m-0 mt-4 flex list-none flex-col gap-2.5 p-0">
              {fuentes.map(({ label, note, href }) => (
                <li key={href} className="font-prose text-[14px] leading-[1.6]">
                  <a
                    href={href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={ENLACE}
                  >
                    {label}
                  </a>
                  <span className="text-muted">: {note}.</span>
                </li>
              ))}
            </ul>
            <p className="m-0 mt-5 font-prose text-[13px] leading-[1.7] text-muted">
              <Enlazada
                texto={p.license}
                partes={{
                  licencia: {
                    texto: licenseName(ATLAS_LICENSE) ?? ATLAS_LICENSE,
                    href: ATLAS_LICENSE,
                  },
                }}
              />
            </p>
            <h3 className="mt-8 mb-3 font-prose text-sm font-medium text-ink">
              {p.citeTitle}
            </h3>
            <Citar
              texto={interpolate(p.cite, { ...valores, url })}
              copiar={p.copy}
              copiado={p.copied}
            />
          </section>
        </div>
      </main>

      <SiteFooter locale={locale} />
      {locale === "es" && <BackToTop />}
    </>
  );
}
