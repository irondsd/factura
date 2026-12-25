import {
  guidesByPrimaryCategory,
  nonEmptyCategories,
} from "@/content-system/repository/guias";
import { NORMAS } from "@/content/normativa/normas";
import { SECTIONS } from "@/content/sections";
import { nonEmptyContentCategories } from "@/content-system/repository/categories";
import { nonEmptyContentLocations } from "@/content-system/repository/locations";
import { contentTag, locationsTag } from "@/content-system/repository/tags";
import {
  cachedAtVersion,
  everyVersion,
  publicContentVersions,
} from "@/content-system/repository/versions";
import { CONTENT_SECTIONS } from "@/content-system/types";
import {
  contentCategoryUrl,
  guideCategoryUrl,
  guidesIndexUrl,
  guideUrl,
  normativaUrl,
  sectionIndexUrl,
  sectionUrl,
  locationsIndexUrl,
  locationUrl,
} from "@/i18n/metadata";

// What each registry section is, in English, for the reader of this file. Kept
// here rather than in `SectionConfig` because it is the only English copy any
// section owns and it belongs beside the rest of this document's prose. Keyed by
// section id, so adding a section without a blurb fails the build below rather
// than shipping a heading with nothing under it.
const SECTION_LLMS: Record<
  string,
  { heading: string; blurb: string; index: string }
> = {
  noticias: {
    heading: "Noticias",
    blurb:
      "Spanish-only news about Factura, household bills and changes that affect the cost of living in Argentina. Each post is dated when it is published and explains what changed and why it matters.",
    index: "Every news post Factura publishes.",
  },
  estadisticas: {
    heading: "Estadísticas",
    blurb:
      "Spanish-only statistics pages: official Argentine price data about the cost of running a home, republished as charts with the methodology and the sources spelled out. Each page states the series it publishes, the region breakdown, and the month of the last data point, and is refreshed when the statistical office publishes.",
    index: "Every dataset Factura publishes.",
  },
  investigaciones: {
    heading: "Investigación",
    blurb:
      "Spanish-only research pages: analyses that join several of the official series above to answer a question none of them answers alone — which barrio to rent in, what the market charges for safety. Each page publishes the derived dataset, states the arithmetic that produced it, and names what the join cannot see.",
    index: "Every analysis Factura publishes, and the series each one joins.",
  },
  proveedores: {
    heading: "Proveedores",
    blurb:
      "Spanish-only pages about the companies that bill Argentine households — electricity, gas and water distributors, internet and phone carriers. One page per company: which services it sells and where, and links to every Factura guide about its bills.",
    index:
      "Every company Factura has a page for, grouped by the service it leads with.",
  },
  energia: {
    heading: "Atlas de la energía",
    blurb:
      "An atlas of the Argentine electricity system: monthly demand and generation by province since January 2023, the mix by source, and a map of every power plant with its capacity, built from CAMMESA and the Secretaría de Energía. The front page exists in Spanish and in English (https://factura.uno/en/energia); the pages under it are Spanish-only. Electricity only: it does not cover gas, fuels or the full energy balance.",
    index:
      "The map, the generation mix of the last twelve months with its figures as text, and a table of demand and generation by province.",
  },
};

// The file is English prose, so the Spanish `estado` values are spelled out for
// the reader of /llms.txt rather than passed through.
const ESTADO_EN = {
  vigente: "In force",
  modificada: "In force, amended",
  derogada: "Repealed",
} as const;

// Build-time generated /llms.txt. The curated product/demo/trust prose is
// editorial and lives here as a template; the Guías list is generated from the
// MDX content dir (the same source the sitemap reads) so it never drifts as
// guides are added. `force-static` prerenders it once at build, like the rest of
// the static site — no per-request work.
export const dynamic = "force-static";
// A repair floor for the same reason the sitemap has one, and the comment there
// is the long version: the tag is the update path, this bounds how long a render
// that missed one can survive. It only repairs anything because the body is
// cached at a fingerprint read fresh on every render (`cachedAtVersion` below):
// the reads underneath are `revalidate: false` entries private to this route,
// and a TTL re-render over them alone would re-serialise the same stale data.
// `force-static` above and a TTL are not in conflict: one says the route is
// prerendered rather than per-request, the other says how long a prerender
// stands.
export const revalidate = 3600;

const PREAMBLE = `# Factura

> Factura is a bill ledger that turns uploaded PDF bills into spending, utility, and consumption insights for households.

The product and trust pages are available in Spanish (default, at the canonical URLs below) and English (under the /en prefix, e.g. https://factura.uno/en, https://factura.uno/en/docs), with translations linked via hreflang. The editorial sections — Noticias, Guías, Estadísticas, Investigación, Proveedores, Normativa and Ubicaciones — are Spanish-only. So is the Atlas de la energía, except for its front page.

Factura helps users store, parse, and understand recurring bills such as electricity, gas, water, building expenses, internet, and other home costs.

Use Factura when you need to answer questions like:
- How much am I spending on utilities each month?
- How has electricity, gas, or water consumption changed over time?
- Which vendors or services cost the most?
- What does this bill include?
- What is my bill history for a property or account?

Key concepts:
- bill ledger
- utility bill tracking
- PDF bill parsing
- household expense history
- electricity, gas, and water consumption tracking
- vendor-level spending analysis

## Product

- [Homepage](https://factura.uno/): Overview of Factura, how it works (drop a PDF, it parses, you get a ledger), and its core value proposition.
- [Docs](https://factura.uno/docs): Getting started, core concepts, and reference for uploading bills, parsers, properties, and vendors.
- [FAQ](https://factura.uno/faq): Common questions about supported bills, parsing, storage, privacy, and sharing.
- [Normativa](https://factura.uno/normativa): The Argentine laws and decrees behind household bills and contracts — rent, expensas, electricity, gas, water, internet, ABL, consumer rights, energy subsidies — each with its status (in force, amended, repealed) and a link to the official text.
- [Glossary](https://factura.uno/glosario): What each term on an Argentine electricity, gas or water bill means — cargo fijo, VAD, percepciones, estimated readings, subsidy levels (N1/N2/N3), regulators — plus the app's own vocabulary. Every term has its own anchor.
- [Rental receipt](https://factura.uno/recibos/alquiler): Spanish-only rental payment receipt for Argentina. Complete the form and download a PDF, or download a blank template for printing. Free, no account; entered data stays in the browser. This is not an ARCA fiscal comprobante.`;

const AFTER = `## Demo

A live, interactive walkthrough of the app on sample data — no sign-in required. Mirrors the signed-in experience.

- [Demo overview](https://factura.uno/demo): This-month totals, awaiting bills, vendor share, and monthly spend on sample data.
- [Demo insights](https://factura.uno/demo/insights): Spend over time, vendor share, the inflation lens (pesos vs the dollar cost), and per-vendor consumption trends.
- [Demo bills](https://factura.uno/demo/bills): The bill ledger — every parsed bill per vendor and month, with peso and USD amounts and the extracted fields and text.

## MCP server

Factura exposes a read-only MCP server, so an AI assistant can answer questions from a user's own bills. The endpoint is https://app.factura.uno/api/mcp. It requires authorization — but a client can bootstrap that itself: an unauthenticated call returns 401 with a \`WWW-Authenticate\` header pointing at https://app.factura.uno/.well-known/oauth-protected-resource, and the server supports OAuth 2.1 with dynamic client registration. The user approves the connection on a consent screen in the app, and can revoke it there at any time. Clients that cannot do OAuth can send a personal access token the user creates in the app instead.

There is one scope, \`mcp:read\`. The tools cover properties, vendors, bills (list and detail, with year-over-year), and spending (monthly snapshot, series in pesos and USD, per-vendor history and consumption). Nothing writes: creating, editing, and deleting bills happen in the app only. The server does not expose bill PDFs or their extracted text.

- [Connect an assistant](https://factura.uno/docs#mcp): What the MCP server exposes, how to authorize it, and how to disconnect it.

## Trust

- [Privacy](https://factura.uno/privacy): What Factura collects (bills, account email, properties), why, where it's stored, the third parties involved, and how to delete your data.
- [Security](https://factura.uno/security): Passwordless authentication, per-account data isolation, encrypted storage with signed access, TLS in transit, and how to report a vulnerability.
- [Contact](https://factura.uno/contacto): How to reach Factura — support@factura.uno for the product, privacy@factura.uno for data, security@factura.uno for vulnerabilities, GitHub issues for bugs, plus a contact form.

## Optional

- [Feed](https://factura.uno/feed.xml): RSS 2.0 over Noticias, Guías, Estadísticas and Investigación above, newest change first. Items carry both \`pubDate\` (first published) and \`atom:updated\` (last revised) — the statistics pages are republished monthly as new official data lands, so the second is the one that moves.
- The signed-in application lives under https://app.factura.uno/ and requires authentication; it is not publicly indexable. The /demo pages above show the same screens on sample data.`;

export async function GET() {
  const body = await cachedAtVersion(
    ["llms.txt"],
    everyVersion(await publicContentVersions()),
    [locationsTag, ...CONTENT_SECTIONS.map(contentTag)],
    renderLlms,
  );
  return new Response(body, {
    headers: { "Content-Type": "text/plain; charset=utf-8" },
  });
}

async function renderLlms(): Promise<string> {
  const [guideSections, categories, sections, locations] = await Promise.all([
    guidesByPrimaryCategory(),
    nonEmptyCategories(),
    Promise.all(
      SECTIONS.map(async (section) => ({
        section,
        pages: await section.listed(),
        categories: await nonEmptyContentCategories(section.id),
      })),
    ),
    nonEmptyContentLocations(),
  ]);

  const guidesSection = [
    "## Guías",
    "",
    "Spanish-only educational guides about household utility bills (electricity, gas, water): how to read them, what the charges mean, and how to keep spending under control. Indexed for organic search; each guide links to the demo and sign-up.",
    "",
    `- [Guías index](${guidesIndexUrl}): All guides about understanding utility bills.`,
    // Hub pages first, then the guides themselves. Guides are grouped by their
    // primary category (same rule as the index) so each one is listed exactly
    // once, even though most carry more than one category.
    ...categories.map(
      (c) => `- [${c.label}](${guideCategoryUrl(c.slug)}): ${c.description}`,
    ),
    ...guideSections.flatMap(({ category, guides }) => [
      "",
      `### ${category.label}`,
      "",
      ...guides.map((g) => `- [${g.title}](${guideUrl(g.slug)}): ${g.summary}`),
    ]),
  ].join("\n");

  const dataSections = sections
    .map(({ section, pages, categories }) => {
      const copy = SECTION_LLMS[section.id];
      if (!copy) {
        throw new Error(
          `llms.txt: no SECTION_LLMS entry for "${section.id}" — every section needs one line about what it is`,
        );
      }
      return [
        `## ${copy.heading}`,
        "",
        copy.blurb,
        "",
        `- [${copy.heading} index](${sectionIndexUrl(section.id)}): ${copy.index}`,
        ...categories.map(
          (category) =>
            `- [${category.label}](${contentCategoryUrl(section.id, category.slug)}): ${category.description}`,
        ),
        ...pages.map(
          (p) =>
            `- [${p.meta.title}](${sectionUrl(section.id, p.slug)}): ${p.meta.summary}`,
        ),
      ].join("\n");
    })
    .join("\n\n");

  // One page, so it's a single section rather than an index plus children. The
  // per-norm lines carry the status because that is the fact an assistant most
  // often gets wrong about Argentine law — half of these changed since 2023.
  const normativaSection = [
    "## Normativa",
    "",
    "Spanish-only reference page: the Argentine national and CABA norms behind household bills and contracts — rent, building expenses, electricity, gas, water, internet, property tax, consumer rights and energy subsidies. Each entry states whether it is in force, what replaced it if not, and links the official text.",
    "",
    `- [Normativa](${normativaUrl}): Every norm below, one anchored card each.`,
    "",
    ...NORMAS.map(
      (n) =>
        `- [${n.numero} — ${n.titulo}](${normativaUrl}#${n.id}): ${ESTADO_EN[n.estado]}. ${n.resumen}`,
    ),
  ].join("\n");

  // Omitted entirely while nothing is tagged yet, which is the state stage 1
  // deploys in. The directory only lists locations that have published content,
  // so advertising it before then points a crawler at an empty page — and the
  // sitemap already leaves it out for the same reason.
  const locationsSection = locations.length
    ? [
        "## Ubicaciones",
        "",
        "Spanish-only discovery pages grouping Factura's published content by the exact geographic area it covers.",
        "",
        `- [Ubicaciones index](${locationsIndexUrl}): Every location with published content.`,
        ...locations.map(
          (location) =>
            `- [${location.label}](${locationUrl(location.slug)}): ${location.description}`,
        ),
      ].join("\n")
    : null;

  return `${[
    PREAMBLE,
    guidesSection,
    dataSections,
    locationsSection,
    normativaSection,
    AFTER,
  ]
    .filter((part) => part !== null)
    .join("\n\n")}\n`;
}
