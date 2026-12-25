import "server-only";
import { siteAlternateNames, siteName } from "@/config/meta";
import { socialProfiles } from "@/config/social";
import { dataLicense, siteUrl } from "@/config/urls";
import type { Locale } from "./config";
import {
  contentCategoryUrl,
  guideCardUrl,
  guideCategoryUrl,
  guidesIndexUrl,
  guideUrl,
  localeUrl,
  locationUrl,
  locationsIndexUrl,
  normativaUrl,
  sectionCardUrl,
  sectionIndexUrl,
  sectionUrl,
} from "./metadata";
import type { ContentSection } from "@/content-system/types";
import type { AuthorRef } from "@/content-system/authors/types";
import type { ContentLocation } from "@/content-system/locations/types";

// schema.org structured data (JSON-LD) for the public landing. Builders return
// plain objects rendered through <JsonLd>. Stable @ids let the graphs reference
// one shared Organization node across pages. `description`/`inLanguage` come from
// the per-locale dictionary so the /es and /en pages emit language-matched data.

const ORG_NAME = siteName;
const ORG_ID = `${siteUrl}/#organization`;

/** Who an article credits. Both optional, and an article with neither emits
 * exactly the markup it did before authors existed: `author` is the
 * organization, and there is no WebPage node. */
export type ArticleCredits = {
  author?: AuthorRef | null;
  factChecker?: AuthorRef | null;
};

/** One credited person as a schema.org `Person`.
 *
 * `@id` is set from the slug and `url` deliberately is not. The two are
 * different claims: `@id` is an identifier, which is what lets the author page's
 * own node merge with this one the day it ships, while `url` tells a crawler
 * there is a document to fetch — and until `/autores/<slug>` exists that would
 * be a link to a 404. An author with no slug gets an anonymous node, which is
 * valid and says everything except "here is their page".
 *
 * `worksFor` ties the person to the publisher, which is the whole reason a
 * named byline is worth marking up: it is the difference between a page written
 * by someone and a page written by nobody in particular. */
function personNode(author: AuthorRef) {
  return {
    "@type": "Person" as const,
    ...(author.slug
      ? { "@id": `${siteUrl}/autores/${author.slug}#person` }
      : {}),
    name: author.name,
    ...(author.jobTitle ? { jobTitle: author.jobTitle } : {}),
    ...(author.tagline ? { description: author.tagline } : {}),
    // Only an absolute URL. `publicMediaUrl` returns a bare path when no media
    // origin is configured — true of a local dev box — and a relative image in
    // JSON-LD would resolve against the article's own URL, which is wrong.
    ...(author.image && /^https?:\/\//.test(author.image)
      ? { image: author.image }
      : {}),
    worksFor: { "@id": ORG_ID },
  };
}

/** The `author` value for an article: the named person when there is one, and
 * the organization when there is not. */
const authorNode = (credits: ArticleCredits | undefined) =>
  credits?.author ? personNode(credits.author) : { "@id": ORG_ID };

/** The `WebPage` node carrying `reviewedBy`, or nothing.
 *
 * A separate node because `reviewedBy` is a property of `WebPage`, not of
 * `Article` — putting it on the article would be markup that validates by
 * accident. Emitted only when someone actually checked the page, so an
 * unverified article's graph is one node, exactly as before.
 *
 * `mainEntity` points back at the article, and the article's existing
 * `mainEntityOfPage` already names this URL, so the two nodes agree rather than
 * one of them dangling. */
const reviewNodes = (
  url: string,
  articleId: string,
  credits?: ArticleCredits,
) =>
  credits?.factChecker
    ? [
        {
          "@type": "WebPage" as const,
          "@id": url,
          url,
          mainEntity: { "@id": articleId },
          reviewedBy: personNode(credits.factChecker),
        },
      ]
    : [];

/** One geographic subject shared by article, dataset and location-hub graphs.
 * The hub fragment identifies the place itself; the document without the
 * fragment is the collection page about that place. */
const locationNodes = (
  locations: readonly Pick<ContentLocation, "label" | "slug">[] | undefined,
) =>
  locations?.map((location) => ({
    "@type": "Place" as const,
    "@id": `${locationUrl(location.slug)}#place`,
    name: location.label,
    url: locationUrl(location.slug),
  }));

/** Organization + WebSite: brand-level identity that's true on every marketing
 * page. Rendered once from the (site) layout so all landing routes carry it. */
export function siteLd(locale: Locale) {
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Organization",
        "@id": ORG_ID,
        name: ORG_NAME,
        alternateName: siteAlternateNames,
        url: siteUrl,
        // The app icon is only 32px. Google's Organization guidance requires
        // at least 112x112; this public brand mark has a 512x512 viewBox.
        logo: `${siteUrl}/logo.svg`,
        sameAs: socialProfiles.map((profile) => profile.url),
      },
      {
        "@type": "WebSite",
        "@id": `${siteUrl}/#website`,
        name: ORG_NAME,
        alternateName: siteAlternateNames,
        url: siteUrl,
        inLanguage: locale,
        publisher: { "@id": ORG_ID },
      },
    ],
  };
}

/** SoftwareApplication: describes Factura as the product. Belongs ONLY on the
 * landing page — the one page that's about the app itself. */
export function softwareApplicationLd({
  locale,
  description,
}: {
  locale: Locale;
  description: string;
}) {
  return {
    "@context": "https://schema.org",
    "@type": "SoftwareApplication",
    "@id": `${siteUrl}/#app`,
    name: ORG_NAME,
    url: localeUrl("/", locale),
    applicationCategory: "FinanceApplication",
    operatingSystem: "Web",
    description,
    inLanguage: locale,
    image: `${siteUrl}/opengraph-image.png`,
    isAccessibleForFree: true,
    offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
    publisher: { "@id": ORG_ID },
  };
}

/** FAQPage: lets the FAQ earn expandable rich results. Built from the same
 * dictionary entries the page renders so markup and visible Q&A never drift.
 * Answers keep their inline HTML (links/code) — Google permits it. */
export function faqPageLd(items: { q: string; a: string }[], locale: Locale) {
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    inLanguage: locale,
    mainEntity: items.map(({ q, a }) => ({
      "@type": "Question",
      name: q,
      acceptedAnswer: { "@type": "Answer", text: a },
    })),
  };
}

/** DefinedTermSet for the glossary: the one page whose content maps exactly onto
 * a schema.org type. Each entry keeps the anchor it has on the page as its `@id`,
 * so a term cited from elsewhere resolves to the paragraph that defines it.
 *
 * Descriptions arrive as the same small HTML strings the page renders, so the
 * tags come out here — structured data is for the text, not for the markup. */
export function glossaryLd({
  locale,
  name,
  description,
  terms,
}: {
  locale: Locale;
  name: string;
  description: string;
  terms: { id: string; term: string; def: string }[];
}) {
  const url = localeUrl("/glosario", locale);
  const setId = `${url}#glossary`;
  return {
    "@context": "https://schema.org",
    "@type": "DefinedTermSet",
    "@id": setId,
    name,
    description,
    url,
    inLanguage: locale,
    publisher: { "@id": ORG_ID },
    hasDefinedTerm: terms.map((t) => ({
      "@type": "DefinedTerm",
      "@id": `${url}#${t.id}`,
      name: t.term,
      description: t.def
        .replace(/<[^>]+>/g, " ")
        .replace(/\s+/g, " ")
        .trim(),
      inDefinedTermSet: { "@id": setId },
    })),
  };
}

/** ContactPage: marks the contact page as the one that says how to reach the
 * organization, and hangs the published addresses off the shared Organization
 * node rather than inventing a second identity for it. */
export function contactPageLd({
  locale,
  name,
  description,
  emails,
}: {
  locale: Locale;
  name: string;
  description: string;
  emails: { email: string; label: string }[];
}) {
  const url = localeUrl("/contacto", locale);
  return {
    "@context": "https://schema.org",
    "@type": "ContactPage",
    "@id": `${url}#contact`,
    url,
    name,
    description,
    inLanguage: locale,
    mainEntity: {
      "@id": ORG_ID,
      "@type": "Organization",
      contactPoint: emails.map((e) => ({
        "@type": "ContactPoint",
        email: e.email,
        contactType: e.label,
        availableLanguage: ["es", "en"],
      })),
    },
  };
}

// ── Guides (Spanish-only) ─────────────────────────────────────────────────

/** BreadcrumbList from an ordered list of {name, url} crumbs (Home → … → page). */
export function breadcrumbLd(items: { name: string; url: string }[]) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name: item.name,
      item: item.url,
    })),
  };
}

/** BlogPosting for a single guide. Always Spanish (`inLanguage: "es"`), authored
 * and published by the existing Organization node.
 *
 * `canonical` (a slug) follows the meta tag: a guide that canonicalizes to
 * another one describes *that* URL here too, right down to sharing its `@id`.
 * Two URLs claiming one article is exactly what a canonical means, and markup
 * that kept pointing at the non-canonical copy would contradict it. */
export function guideLd({
  slug,
  title,
  description,
  keywords,
  published,
  updated,
  canonical,
  vendor,
  section,
  words,
  minutes,
  credits,
  locations,
}: {
  slug: string;
  title: string;
  description: string;
  keywords: string[];
  published: string;
  updated: string;
  canonical?: string;
  vendor?: string;
  /** Label of the guide's primary category, for `articleSection`. */
  section?: string;
  /** Prose length and reading time, from `guideStats`. */
  words: number;
  minutes: number;
  credits?: ArticleCredits;
  locations?: readonly Pick<ContentLocation, "label" | "slug">[];
}) {
  const url = guideUrl(canonical ?? slug);
  const articleId = `${url}#article`;
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "BlogPosting",
        "@id": articleId,
        headline: title,
        description,
        inLanguage: "es",
        datePublished: published,
        dateModified: updated,
        mainEntityOfPage: url,
        // The guide's own card, the same one `og:image` names.
        image: guideCardUrl(slug, updated),
        keywords: keywords.join(", "),
        ...(section ? { articleSection: section } : {}),
        // What the article is *about*, as opposed to what it mentions. Only set
        // when the guide is about one company's bill, which is the case the
        // distinction is worth drawing for.
        ...(vendor ? { about: { "@type": "Organization", name: vendor } } : {}),
        wordCount: words,
        // ISO 8601 duration. Same number the page prints in its dateline, which is
        // the point: the markup shouldn't claim a different article than the one on
        // screen.
        timeRequired: `PT${minutes}M`,
        author: authorNode(credits),
        ...(locations?.length
          ? { spatialCoverage: locationNodes(locations) }
          : {}),
        publisher: { "@id": ORG_ID },
      },
      ...reviewNodes(url, articleId, credits),
    ],
  };
}

/** Blog node for the /guias index, listing each guide as a post. */
export function guideListLd(
  guides: { slug: string; title: string; description: string }[],
) {
  return {
    "@context": "https://schema.org",
    "@type": "Blog",
    "@id": `${guidesIndexUrl}#blog`,
    url: guidesIndexUrl,
    inLanguage: "es",
    publisher: { "@id": ORG_ID },
    blogPost: guides.map((g) => ({
      "@type": "BlogPosting",
      headline: g.title,
      description: g.description,
      url: guideUrl(g.slug),
    })),
  };
}

/** Article markup for an editorial registry that shares the guide reading
 * experience but has its own canonical URL and social card. */
export function editorialPageLd({
  id,
  slug,
  title,
  description,
  keywords,
  published,
  updated,
  words,
  minutes,
  credits,
  locations,
  type = "NewsArticle",
  vendor,
  section,
}: {
  id: string;
  slug: string[];
  title: string;
  description: string;
  keywords: string[];
  published: string;
  updated: string;
  words: number;
  minutes: number;
  credits?: ArticleCredits;
  locations?: readonly Pick<ContentLocation, "label" | "slug">[];
  /** `NewsArticle` for Noticias. A proveedores page is not news — it is an
   * evergreen page about one company — so it passes `Article`. */
  type?: "NewsArticle" | "Article";
  /** The company the page is about, as the guides' `about` node names it. */
  vendor?: string;
  /** Label of the primary category, for `articleSection`. */
  section?: string;
}) {
  const url = sectionUrl(id, slug);
  const articleId = `${url}#article`;
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": type,
        "@id": articleId,
        headline: title,
        description,
        inLanguage: "es",
        datePublished: published,
        dateModified: updated,
        mainEntityOfPage: url,
        image: sectionCardUrl(id, slug, updated),
        keywords: keywords.join(", "),
        ...(section ? { articleSection: section } : {}),
        ...(vendor ? { about: { "@type": "Organization", name: vendor } } : {}),
        wordCount: words,
        timeRequired: `PT${minutes}M`,
        author: authorNode(credits),
        ...(locations?.length
          ? { spatialCoverage: locationNodes(locations) }
          : {}),
        publisher: { "@id": ORG_ID },
      },
      ...reviewNodes(url, articleId, credits),
    ],
  };
}

// ── The energy atlas front page (bilingual) ─────────────────────────────────

/** ShareAlike, unlike the site's default: demand per inhabitant is derived from
 * INDEC's census, and INDEC publishes under that condition. */
export const ATLAS_LICENSE = "https://creativecommons.org/licenses/by-sa/4.0/";

/** `/energia`: a page about a dataset, the same pair `sectionPageLd` emits for
 * a statistics article. A `WebPage` and not an `Article`, because what is there
 * is a map and its tables rather than a signed piece of writing. */
export function atlasLd({
  locale,
  title,
  description,
  updated,
  temporalCoverage,
  creators,
  variables,
}: {
  locale: Locale;
  title: string;
  description: string;
  updated: string;
  temporalCoverage: string;
  creators: { name: string; url: string }[];
  variables: string[];
}) {
  const url = localeUrl("/energia", locale);
  // One dataset in two languages: the same `@id` on both pages.
  const datasetId = `${localeUrl("/energia", "es")}#dataset`;
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebPage",
        "@id": url,
        url,
        name: title,
        description,
        inLanguage: locale,
        dateModified: updated,
        about: { "@id": datasetId },
        publisher: { "@id": ORG_ID },
      },
      {
        "@type": "Dataset",
        "@id": datasetId,
        name: title,
        description,
        url,
        inLanguage: locale,
        license: ATLAS_LICENSE,
        isAccessibleForFree: true,
        temporalCoverage,
        spatialCoverage: { "@type": "Country", name: "Argentina" },
        variableMeasured: variables,
        dateModified: updated,
        creator: creators.map((creator) => ({
          "@type": "Organization",
          ...creator,
        })),
        publisher: { "@id": ORG_ID },
      },
    ],
  };
}

// ── Registry sections: /estadisticas, /investigaciones (Spanish-only) ────────

/** An `Article` describing the page plus the `Dataset` it publishes.
 *
 * Two nodes, deliberately. The prose (the introduction, the methodology, the
 * reading of each chart) is an article and is what a normal search result shows.
 * The numbers underneath are a dataset, and `Dataset` is the markup Google
 * Dataset Search and the LLM crawlers look for — a statistics page that only
 * claimed to be an article would be invisible to exactly the surfaces it's
 * written for. The article `about`s the dataset so the two are linked rather
 * than competing.
 *
 * A research page emits the same pair. Its dataset is derived rather than
 * republished — the join of two official series is still a table of numbers
 * with a coverage and a set of measured variables, and `creator` still names
 * the agencies whose figures went in, because the observations are theirs. */
export function sectionPageLd({
  id,
  slug,
  title,
  description,
  keywords,
  published,
  updated,
  sources,
  dataset,
  words,
  minutes,
  credits,
  locations,
}: {
  id: string;
  slug: string[];
  title: string;
  description: string;
  keywords: string[];
  published: string;
  updated: string;
  sources: { label: string; href: string }[];
  dataset: {
    name: string;
    description: string;
    temporalCoverage: string;
    spatialCoverage: string;
    variableMeasured: string[];
    /** Overrides the site-wide `dataLicense`. */
    license?: string;
  };
  words: number;
  minutes: number;
  credits?: ArticleCredits;
  locations?: readonly Pick<ContentLocation, "label" | "slug">[];
}) {
  const url = sectionUrl(id, slug);
  const datasetId = `${url}#dataset`;
  const articleId = `${url}#article`;

  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Article",
        "@id": articleId,
        headline: title,
        description,
        inLanguage: "es",
        datePublished: published,
        dateModified: updated,
        mainEntityOfPage: url,
        image: sectionCardUrl(id, slug, updated),
        keywords: keywords.join(", "),
        wordCount: words,
        timeRequired: `PT${minutes}M`,
        about: { "@id": datasetId },
        author: authorNode(credits),
        ...(locations?.length
          ? { spatialCoverage: locationNodes(locations) }
          : {}),
        publisher: { "@id": ORG_ID },
      },
      ...reviewNodes(url, articleId, credits),
      {
        "@type": "Dataset",
        "@id": datasetId,
        name: dataset.name,
        description: dataset.description,
        url,
        inLanguage: "es",
        // The licence covers what this node describes: the table Factura
        // compiles at this URL — converted, joined, ranked — not the official
        // series it draws on. Those are facts, they stay their producers', and
        // `creator` below names them. A page whose numbers travel under terms
        // of their own overrides the default with `dataset.license`.
        license: dataset.license ?? dataLicense.url,
        isAccessibleForFree: true,
        temporalCoverage: dataset.temporalCoverage,
        // Location tags are the normalized geographic vocabulary and link to
        // public hubs. Keep the authored text as a compatibility fallback for
        // older documents and previews that have no resolved location.
        spatialCoverage: locations?.length
          ? locationNodes(locations)
          : dataset.spatialCoverage,
        variableMeasured: dataset.variableMeasured,
        dateModified: updated,
        // Factura republishes these numbers; it doesn't produce them. `creator`
        // is the statistical office, `publisher` is this site — conflating the
        // two would claim authorship of official statistics.
        creator: sources.map((s) => ({
          "@type": "Organization",
          name: s.label,
          url: s.href,
        })),
        publisher: { "@id": ORG_ID },
      },
    ],
  };
}

/** CollectionPage for a section index, listing each page as a member. */
export function sectionIndexLd({
  id,
  title,
  description,
  pages,
}: {
  id: string;
  title: string;
  description: string;
  pages: { slug: string[]; title: string }[];
}) {
  const url = sectionIndexUrl(id);
  return {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    "@id": `${url}#collection`,
    url,
    name: title,
    description,
    inLanguage: "es",
    publisher: { "@id": ORG_ID },
    mainEntity: {
      "@type": "ItemList",
      numberOfItems: pages.length,
      itemListElement: pages.map((p, i) => ({
        "@type": "ListItem",
        position: i + 1,
        name: p.title,
        url: sectionUrl(id, p.slug),
      })),
    },
  };
}

/** CollectionPage for /normativa, carrying one `Legislation` node per norm.
 *
 * `Legislation` is the schema.org type built for exactly this (it came from the
 * EU's ELI vocabulary), and it's the only one that can say the two things this
 * page is actually about: `legislationIdentifier` — the number a reader
 * searches for — and `legislationJurisdiction`. `sameAs` points at the official
 * text rather than `url`, because the norm's own page is the government's, not
 * ours; `url` stays on our anchor, which is what a search result should open.
 *
 * Every `@id` is the on-page anchor, so a citation of `#ley-24240` resolves to
 * the same card a reader lands on — the same contract `glossaryLd` keeps. */
export function normativaLd({
  title,
  description,
  normas,
}: {
  title: string;
  description: string;
  normas: {
    id: string;
    numero: string;
    titulo: string;
    resumen: string;
    jurisdiccion: "nacional" | "caba";
    fuente: { href: string };
  }[];
}) {
  return {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    "@id": `${normativaUrl}#collection`,
    url: normativaUrl,
    name: title,
    description,
    inLanguage: "es",
    publisher: { "@id": ORG_ID },
    mainEntity: {
      "@type": "ItemList",
      numberOfItems: normas.length,
      itemListElement: normas.map((n, i) => ({
        "@type": "ListItem",
        position: i + 1,
        item: {
          "@type": "Legislation",
          "@id": `${normativaUrl}#${n.id}`,
          url: `${normativaUrl}#${n.id}`,
          name: `${n.numero} — ${n.titulo}`,
          legislationIdentifier: n.numero,
          description: n.resumen,
          inLanguage: "es",
          legislationJurisdiction:
            n.jurisdiccion === "caba"
              ? "Ciudad Autónoma de Buenos Aires, Argentina"
              : "Argentina",
          sameAs: n.fuente.href,
        },
      })),
    },
  };
}

/** CollectionPage for a category hub. Not a `Blog` — that node belongs to the
 * /guias index, and two Blog nodes for the same set of posts would compete.
 * The ordered ItemList tells Google these are the members of the collection. */
export function guideCategoryLd({
  id,
  title,
  description,
  guides,
}: {
  id: string;
  title: string;
  description: string;
  guides: { slug: string; title: string }[];
}) {
  const url = guideCategoryUrl(id);
  return {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    "@id": `${url}#collection`,
    url,
    name: title,
    description,
    inLanguage: "es",
    isPartOf: { "@id": `${guidesIndexUrl}#blog` },
    publisher: { "@id": ORG_ID },
    mainEntity: {
      "@type": "ItemList",
      numberOfItems: guides.length,
      itemListElement: guides.map((g, i) => ({
        "@type": "ListItem",
        position: i + 1,
        name: g.title,
        url: guideUrl(g.slug),
      })),
    },
  };
}

/** CollectionPage for a section-scoped category hub. */
export function contentCategoryLd({
  section,
  slug,
  title,
  description,
  pages,
}: {
  section: ContentSection;
  slug: string;
  title: string;
  description: string;
  pages: { slug: string; title: string }[];
}) {
  const url = contentCategoryUrl(section, slug);
  return {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    "@id": `${url}#collection`,
    url,
    name: title,
    description,
    inLanguage: "es",
    isPartOf: { "@id": `${sectionIndexUrl(section)}#collection` },
    publisher: { "@id": ORG_ID },
    mainEntity: {
      "@type": "ItemList",
      numberOfItems: pages.length,
      itemListElement: pages.map((page, index) => ({
        "@type": "ListItem",
        position: index + 1,
        name: page.title,
        url: `${sectionIndexUrl(section)}/${page.slug}`,
      })),
    },
  };
}

export function locationsIndexLd(
  locations: readonly Pick<ContentLocation, "slug" | "label" | "description">[],
) {
  return {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    "@id": `${locationsIndexUrl}#collection`,
    url: locationsIndexUrl,
    name: "Ubicaciones",
    description: "Contenido de Factura organizado por ubicación geográfica.",
    inLanguage: "es",
    publisher: { "@id": ORG_ID },
    mainEntity: {
      "@type": "ItemList",
      numberOfItems: locations.length,
      itemListElement: locations.map((location, index) => ({
        "@type": "ListItem",
        position: index + 1,
        name: location.label,
        description: location.description,
        url: locationUrl(location.slug),
      })),
    },
  };
}

export function locationHubLd({
  location,
  pages,
}: {
  location: Pick<ContentLocation, "slug" | "label" | "title" | "description">;
  pages: readonly { section: ContentSection; slug: string; title: string }[];
}) {
  const url = locationUrl(location.slug);
  return {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    "@id": `${url}#collection`,
    url,
    name: location.title,
    description: location.description,
    inLanguage: "es",
    isPartOf: { "@id": `${locationsIndexUrl}#collection` },
    about: locationNodes([location])?.[0],
    publisher: { "@id": ORG_ID },
    mainEntity: {
      "@type": "ItemList",
      numberOfItems: pages.length,
      itemListElement: pages.map((page, index) => ({
        "@type": "ListItem",
        position: index + 1,
        name: page.title,
        url: sectionUrl(page.section, page.slug.split("/")),
      })),
    },
  };
}
