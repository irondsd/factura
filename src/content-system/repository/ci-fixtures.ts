import type { ContentCategory } from "../categories/types";
import type { ContentLocation } from "../locations/types";
import type { RailCandidate } from "../document";
import type { ContentDocument, ContentSection, ContentSummary } from "../types";
import { type ContentRepository, pathToSlug } from "./contract";

// A tiny, deterministic corpus for CI production builds. This is deliberately
// not a snapshot of editorial data: publishing in the CMS must never create a
// repository change. These documents, one per section, exercise the same public rendering
// and discovery paths as production while remaining code-owned test fixtures.
const DATE = "2026-01-15T12:00:00.000Z";

export const CI_CONTENT_LOCATIONS: readonly ContentLocation[] = [
  {
    id: "00000000-0000-4000-8000-000000000021",
    key: "argentina",
    slug: "argentina",
    label: "Argentina",
    title: "Contenido sobre Argentina",
    description:
      "Guías, noticias, estadísticas e investigaciones de Factura con alcance nacional, en un solo lugar.",
    lockVersion: 1,
    createdBy: null,
    updatedBy: null,
    retiredAt: null,
    createdAt: DATE,
    updatedAt: DATE,
  },
];

/** Location discovery URLs the production SEO audit expects in fixture mode.
 * Hubs are discovery pages, so they belong in sitemap.xml and llms.txt but not
 * in the publication feed. */
export const CI_LOCATION_FIXTURE_PATHS = [
  "/ubicacion",
  ...CI_CONTENT_LOCATIONS.map((location) => `/ubicacion/${location.slug}`),
] as const;

/** One active category per CMS section keeps the category hubs and all of the
 * discovery surfaces on the same no-database fixture path as the pages. The
 * guide key is the real key already used by the guide fixture; the other
 * sections share a deliberately obvious CI-only key. */
export const CI_CONTENT_CATEGORIES: readonly ContentCategory[] = [
  {
    id: "00000000-0000-4000-8000-000000000011",
    section: "guias",
    key: "facturas-y-conceptos",
    slug: "facturas-y-conceptos",
    label: "Facturas y conceptos",
    title: "Facturas y conceptos",
    description:
      "Categoría de ejemplo usada para comprobar las superficies de categorías durante el build de CI.",
    sortOrder: 0,
    lockVersion: 1,
    createdBy: null,
    updatedBy: null,
    retiredAt: null,
    createdAt: DATE,
    updatedAt: DATE,
  },
  {
    id: "00000000-0000-4000-8000-000000000012",
    section: "noticias",
    key: "ci-ejemplo",
    slug: "ci-ejemplo",
    label: "Ejemplo CI",
    title: "Categoría de noticias para CI",
    description:
      "Categoría determinista de noticias usada para comprobar las superficies de categorías durante el build.",
    sortOrder: 0,
    lockVersion: 1,
    createdBy: null,
    updatedBy: null,
    retiredAt: null,
    createdAt: DATE,
    updatedAt: DATE,
  },
  {
    id: "00000000-0000-4000-8000-000000000013",
    section: "estadisticas",
    key: "ci-ejemplo",
    slug: "ci-ejemplo",
    label: "Ejemplo CI",
    title: "Categoría de estadísticas para CI",
    description:
      "Categoría determinista de estadísticas usada para comprobar las superficies de categorías durante el build.",
    sortOrder: 0,
    lockVersion: 1,
    createdBy: null,
    updatedBy: null,
    retiredAt: null,
    createdAt: DATE,
    updatedAt: DATE,
  },
  {
    id: "00000000-0000-4000-8000-000000000014",
    section: "investigaciones",
    key: "ci-ejemplo",
    slug: "ci-ejemplo",
    label: "Ejemplo CI",
    title: "Categoría de investigaciones para CI",
    description:
      "Categoría determinista de investigaciones usada para comprobar las superficies de categorías durante el build.",
    sortOrder: 0,
    lockVersion: 1,
    createdBy: null,
    updatedBy: null,
    retiredAt: null,
    createdAt: DATE,
    updatedAt: DATE,
  },
  {
    id: "00000000-0000-4000-8000-000000000015",
    section: "proveedores",
    key: "ci-ejemplo",
    slug: "ci-ejemplo",
    label: "Ejemplo CI",
    title: "Categoría de proveedores para CI",
    description:
      "Categoría determinista de proveedores usada para comprobar las superficies de categorías durante el build.",
    sortOrder: 0,
    lockVersion: 1,
    createdBy: null,
    updatedBy: null,
    retiredAt: null,
    createdAt: DATE,
    updatedAt: DATE,
  },
  {
    id: "00000000-0000-4000-8000-000000000016",
    section: "energia",
    key: "ci-ejemplo",
    slug: "ci-ejemplo",
    label: "Ejemplo CI",
    title: "Categoría del atlas de energía para CI",
    description:
      "Categoría determinista del atlas de energía usada para comprobar las superficies de categorías durante el build.",
    sortOrder: 0,
    lockVersion: 1,
    createdBy: null,
    updatedBy: null,
    retiredAt: null,
    createdAt: DATE,
    updatedAt: DATE,
  },
];

export const CI_CONTENT_FIXTURES: readonly ContentDocument[] = [
  {
    id: "00000000-0000-4000-8000-000000000001",
    section: "guias",
    slug: "ci-guia",
    status: "published",
    body: "## Una guía de CI\n\nEste artículo mínimo comprueba que el contenido del CMS compila y se renderiza durante el build.\n",
    title: "Guía de prueba para CI",
    titleTag: null,
    description:
      "Página mínima de prueba que verifica el renderizado de una guía del CMS durante el build de integración continua.",
    summary: "Una guía mínima usada exclusivamente por el build de CI.",
    cta: "Probá Factura con una factura real.",
    canonicalSlug: null,
    parentId: null,
    sortOrder: 0,
    crumb: "Guía CI",
    metadata: {
      keywords: ["facturas", "prueba", "ci"],
      categories: ["facturas-y-conceptos"],
      locations: ["argentina"],
      // Matches the proveedores fixture, so the build renders a company page
      // that lists its guides rather than an empty block.
      vendor: "Proveedor CI",
      sources: [
        {
          label: "Fuente de prueba",
          href: "https://factura.uno",
          note: "Datos y cotizaciones sintéticos de CI, sin valor financiero.",
        },
      ],
    },
    publishedAt: DATE,
    contentUpdatedAt: DATE,
    createdAt: DATE,
    updatedAt: DATE,
    createdBy: null,
    updatedBy: null,
    lockVersion: 1,
  },
  {
    id: "00000000-0000-4000-8000-000000000002",
    section: "noticias",
    slug: "ci-noticia",
    status: "published",
    body: "## Una noticia de CI\n\nEsta página mínima comprueba que una noticia del CMS compila y se renderiza durante el build.\n",
    title: "Noticia de prueba para CI",
    titleTag: null,
    description:
      "Página mínima de prueba que verifica el renderizado de una noticia del CMS durante el build de integración continua.",
    summary: "Una noticia mínima usada exclusivamente por el build de CI.",
    cta: "Conocé Factura.",
    canonicalSlug: null,
    parentId: null,
    sortOrder: 0,
    crumb: "Noticia CI",
    metadata: {
      keywords: ["noticias", "prueba", "ci"],
      categories: ["ci-ejemplo"],
      locations: ["argentina"],
    },
    publishedAt: DATE,
    contentUpdatedAt: DATE,
    createdAt: DATE,
    updatedAt: DATE,
    createdBy: null,
    updatedBy: null,
    lockVersion: 1,
  },
  {
    id: "00000000-0000-4000-8000-000000000004",
    section: "estadisticas",
    slug: "ci-estadistica",
    status: "published",
    body: "## Una estadística de CI\n\nEsta página mínima comprueba que una estadística del CMS compila y se renderiza durante el build.\n\n<PrecioInternetCifras />\n\n<PrecioInternetHistoria />\n\n<PrecioInternetPlanes />\n",
    title: "Estadística de prueba para CI",
    titleTag: null,
    description:
      "Página mínima de prueba que verifica el renderizado de una estadística del CMS durante el build de integración continua.",
    summary: "Una estadística mínima usada exclusivamente por el build de CI.",
    cta: "Seguí tus gastos reales con Factura.",
    canonicalSlug: null,
    parentId: null,
    sortOrder: 0,
    crumb: "Estadística CI",
    metadata: {
      keywords: ["estadísticas", "prueba", "ci"],
      categories: ["ci-ejemplo"],
      locations: ["argentina"],
      ogStat: "CI",
      sources: [{ label: "Fixture de CI", href: "https://factura.uno" }],
      dataset: {
        name: "Dataset de prueba para CI",
        description: "Un dataset mínimo y determinista para el build.",
        temporalCoverage: "2026-01",
        spatialCoverage: "Argentina",
        variableMeasured: ["valor de prueba"],
      },
    },
    publishedAt: DATE,
    contentUpdatedAt: DATE,
    createdAt: DATE,
    updatedAt: DATE,
    createdBy: null,
    updatedBy: null,
    lockVersion: 1,
  },
  {
    id: "00000000-0000-4000-8000-000000000003",
    section: "investigaciones",
    slug: "ci-investigaciones",
    status: "published",
    body: "## Una investigación de CI\n\nEsta página mínima comprueba que una investigación del CMS compila y se renderiza durante el build.\n\n<InternetCifras />\n\n<InternetBuscador />\n\n<InternetMapaProvincias />\n\n<InternetMapaDepartamentos />\n\n<InternetTecnologias />\n\n<SoloCelularMapa />\n\n<SoloCelularCruce />\n\n<DesarrolloCifras />\n\n<DesarrolloHistoria />\n\n<DesarrolloPaises />\n\n<IdhPnudProvincias />\n\n<IdhPnudHistoria />\n\n<IdhPnudDepartamentos />\n\n<DesarrolloMapa />\n\n<DesarrolloTabla />\n\n<EducacionCifras />\n\n<EducacionPorEdad />\n\n<EducacionMapa />\n\n<EducacionBuscador />\n\n<EducacionGeneraciones />\n\n<EducacionCruce />\n\n<EducacionAbandono />\n\n<EducacionMapaProvincias />\n\n<EducacionAlfabetismo />\n",
    title: "Investigación de prueba para CI",
    titleTag: null,
    description:
      "Página mínima de prueba que verifica el renderizado de una investigación del CMS durante el build de integración continua.",
    summary:
      "Una investigación mínima usada exclusivamente por el build de CI.",
    cta: "Convertí tus facturas en información útil.",
    canonicalSlug: null,
    parentId: null,
    sortOrder: 0,
    crumb: "Investigación CI",
    metadata: {
      keywords: ["investigación", "prueba", "ci"],
      categories: ["ci-ejemplo"],
      locations: ["argentina"],
      ogStat: "CI",
      sources: [{ label: "Fixture de CI", href: "https://factura.uno" }],
      dataset: {
        name: "Análisis de prueba para CI",
        description: "Un análisis mínimo y determinista para el build.",
        temporalCoverage: "2026-01",
        spatialCoverage: "Argentina",
        variableMeasured: ["resultado de prueba"],
      },
    },
    publishedAt: DATE,
    contentUpdatedAt: DATE,
    createdAt: DATE,
    updatedAt: DATE,
    createdBy: null,
    updatedBy: null,
    lockVersion: 1,
  },
  {
    id: "00000000-0000-4000-8000-000000000005",
    section: "proveedores",
    slug: "ci-proveedor",
    status: "published",
    body: '<ProviderSummary />\n\n## Un proveedor de CI\n\nEsta página mínima comprueba que un proveedor del CMS compila y se renderiza durante el build, con sus [guías](/guias/ci-guia).\n\n<Opiniones />\n\n<IndicadoresFinancieros />\n\n<Fuentes />\n\n<RelatedGuides />\n\n<ClosingCta title="Tus facturas de Proveedor CI">\n\nFactura guarda el importe y el período de cada boleta.\n\n</ClosingCta>\n',
    title: "Proveedor de prueba para CI",
    titleTag: null,
    description:
      "Página mínima de prueba que verifica el renderizado de un proveedor del CMS durante el build de integración continua.",
    summary: "Un proveedor mínimo usado exclusivamente por el build de CI.",
    cta: "Seguí tus facturas con Factura.",
    canonicalSlug: null,
    parentId: null,
    sortOrder: 0,
    crumb: "Proveedor CI",
    metadata: {
      keywords: ["proveedores", "prueba", "ci"],
      categories: ["ci-ejemplo"],
      locations: ["argentina"],
      vendor: "Proveedor CI",
      sources: [
        {
          label: "Fuente de prueba",
          href: "https://factura.uno",
          note: "Datos y cotizaciones sintéticos de CI, sin valor financiero.",
        },
      ],
      // Every text of the card, and no logo: a CI build has no media library,
      // and a logo id would make the build query one.
      provider: {
        services: ["Agua potable", "Cloacas"],
        website: "https://factura.uno",
        customers: "≈ 189 mil",
        customersNote: "hogares",
        since: "1991",
        sinceNote: "1 de septiembre",
        kind: "Privada",
        kindNote: "concesión provincial",
        headquarters: "Buenos Aires",
        headquartersNote: "Capital",
        cuit: "30-12345678-9",
        legalName: "Proveedor CI S.A.",
        regulator: "AOSC",
        billName: "PROVEEDOR CI SA",
      },
      financials: {
        updated: "2026-11-03",
        usdConversion: {
          basis:
            "Cotizaciones sintéticas de CI, sin valor financiero. Equivalentes al cierre, no crecimiento real.",
          rates: Array.from({ length: 8 }, (_, index) => ({
            year: 2018 + index,
            date: `${2018 + index}-12-31`,
            arsPerUsd: index === 1 ? 200 : 100,
          })),
        },
        charts: [
          {
            title: "Resultado neto de prueba",
            entity: "Proveedor CI S.A. · separado",
            unit: "millones de ARS",
            basis: "Datos sintéticos de CI, sin valor financiero.",
            note: "El ejercicio sin dato queda vacío; los resultados negativos conservan su signo.",
            sources: [
              { label: "Fuente de prueba", href: "https://factura.uno" },
            ],
            points: [
              { year: 2018, value: 1250 },
              { year: 2019, value: -450 },
              { year: 2020, value: null },
              { year: 2021, value: 0 },
              { year: 2022, value: 800 },
              { year: 2023, value: 960 },
              { year: 2024, value: 1200 },
              { year: 2025, value: 1400 },
            ],
          },
        ],
      },
      reviews: {
        updated: "2026-09-26",
        sources: [
          {
            name: "Google Play",
            score: 3.4,
            count: 48210,
            url: "https://play.google.com",
          },
          {
            name: "App Store",
            score: 3.2,
            count: 6120,
            url: "https://apps.apple.com",
          },
          {
            name: "Trustpilot",
            score: 2,
            count: 312,
            url: "https://www.trustpilot.com",
          },
          { name: "Google Maps", score: 2.3, count: 1874 },
          {
            name: "Defensa del Consumidor",
            score: 1.6,
            count: 940,
            url: "https://www.argentina.gob.ar",
          },
        ],
      },
    },
    publishedAt: DATE,
    contentUpdatedAt: DATE,
    createdAt: DATE,
    updatedAt: DATE,
    createdBy: null,
    updatedBy: null,
    lockVersion: 1,
  },
  {
    id: "00000000-0000-4000-8000-000000000006",
    section: "energia",
    slug: "centrales-nucleares",
    status: "published",
    body: '## Una página del atlas de CI\n\nEsta página mínima comprueba que una página del atlas compila, dibuja el mapa y se renderiza durante el build.\n\n<AtlasMapa fuente="nuclear" />\n\n<HuellaFactor />\n\n<HuellaCalculadora />\n\n<HuellaMensual />\n\n<HuellaOrigen />\n\n<HuellaDoceMeses />\n\n<HuellaFactorOficial />\n\n<NuclearCifras />\n\n<NuclearTabla />\n\n<NuclearMensual />\n\n<NuclearPotencia />\n\n<NuclearHogares />\n\n<NuclearFicha central="embalse" />\n\n<ConsumoCifras />\n\n<ConsumoCalculadora />\n\n<ConsumoMapa />\n\n<ConsumoEstacional />\n\n<EolicaCifras />\n\n<EolicaHogares />\n\n<EolicaMensual />\n\n<EolicaPotencia />\n\n<EolicaProvincias />\n\n<EolicaTabla />\n\n<HidroBinacionales />\n\n<HidroCifras />\n\n<HidroHogares />\n\n<HidroMensual />\n\n<HidroPotencia />\n\n<HidroProvincias />\n\n<HidroTabla />\n\n<SolarCifras />\n\n<SolarDistribuida />\n\n<SolarHogares />\n\n<SolarMensual />\n\n<SolarPotencia />\n\n<SolarProvincias />\n\n<SolarTabla />\n\n<TermicaCifras />\n\n<TermicaCombustibles />\n\n<TermicaHogares />\n\n<TermicaMensual />\n\n<TermicaPotencia />\n\n<TermicaProvincias />\n\n<TermicaTabla />\n\n<TermicaTecnologias />\n\n<Fuentes />\n',
    title: "Página del atlas de prueba para CI",
    titleTag: null,
    description:
      "Página mínima de prueba que verifica el renderizado de una página del atlas de energía durante el build de integración continua.",
    summary:
      "Una página mínima del atlas usada exclusivamente por el build de CI.",
    cta: "Seguí tu consumo de luz con Factura.",
    canonicalSlug: null,
    parentId: null,
    sortOrder: 0,
    crumb: "Atlas CI",
    metadata: {
      keywords: ["energía", "prueba", "ci"],
      categories: ["ci-ejemplo"],
      locations: ["argentina"],
      ogStat: "CI",
      sources: [{ label: "Fixture de CI", href: "https://factura.uno" }],
      dataset: {
        name: "Dataset de energía de prueba para CI",
        description: "Un dataset mínimo y determinista para el build.",
        temporalCoverage: "2026-01",
        spatialCoverage: "Argentina",
        variableMeasured: ["valor de prueba"],
      },
    },
    publishedAt: DATE,
    contentUpdatedAt: DATE,
    createdAt: DATE,
    updatedAt: DATE,
    createdBy: null,
    updatedBy: null,
    lockVersion: 1,
  },
];

function withoutBody(document: ContentDocument): ContentSummary {
  const { body, ...summary } = document;
  void body;
  return summary;
}

const freshestFirst = (pages: ContentSummary[]): ContentSummary[] =>
  pages.sort(
    (a, b) =>
      Date.parse(b.contentUpdatedAt) - Date.parse(a.contentUpdatedAt) ||
      a.slug.localeCompare(b.slug),
  );

export class CiFixtureContentRepository implements ContentRepository {
  async getByPath(
    section: ContentSection,
    slug: string[],
  ): Promise<ContentDocument | null> {
    return (
      CI_CONTENT_FIXTURES.find(
        (document) =>
          document.section === section &&
          document.slug === pathToSlug(slug) &&
          document.status !== "draft",
      ) ?? null
    );
  }

  async listRailCandidates(section: ContentSection): Promise<RailCandidate[]> {
    return (await this.listPublished(section))
      .map(({ slug, title, metadata }) => ({
        slug,
        title,
        metadata: {
          categories: metadata.categories,
          locations: metadata.locations,
        },
      }))
      .sort((a, b) => a.slug.localeCompare(b.slug));
  }

  async listPublished(section: ContentSection): Promise<ContentSummary[]> {
    return freshestFirst(
      CI_CONTENT_FIXTURES.filter(
        (document) =>
          document.section === section && document.status === "published",
      ).map(withoutBody),
    );
  }

  async listPubliclyRenderable(
    section: ContentSection,
  ): Promise<ContentSummary[]> {
    return freshestFirst(
      CI_CONTENT_FIXTURES.filter(
        (document) =>
          document.section === section && document.status !== "draft",
      ).map(withoutBody),
    );
  }

  /** No fixture has ever been renamed, so nothing redirects. The method exists
   * because the contract has it: a CI build must exercise the same code path
   * the live site takes, including the miss. */
  async redirectFor(): Promise<string[] | null> {
    return null;
  }
}

export const ciFixtureContentRepository = new CiFixtureContentRepository();

export const CI_CONTENT_FIXTURE_PATHS = [
  "/guias/ci-guia",
  "/noticias/ci-noticia",
  "/estadisticas/ci-estadistica",
  "/investigaciones/ci-investigaciones",
  "/proveedores/ci-proveedor",
  "/energia/centrales-nucleares",
] as const;
