// The vocabulary the public site and the CMS both speak. This module is shared
// by design (cms.md): the public renderer reads `ContentDocument`s and the
// CMS writes them, so neither owns the shape. Nothing here may import from
// `src/cms/**`, and nothing here does I/O.

/** The content sections. `normativa` is deliberately absent — it is a
 * hand-built registry page, not authored MDX, and it is not migrating. */
export const CONTENT_SECTIONS = [
  "guias",
  "noticias",
  "estadisticas",
  "investigaciones",
  "proveedores",
  "energia",
] as const;

export type ContentSection = (typeof CONTENT_SECTIONS)[number];

export function isContentSection(value: string): value is ContentSection {
  return (CONTENT_SECTIONS as readonly string[]).includes(value);
}

/** Publication state. Mirrors the `cms_page_status` database enum; the table in
 * cms.md is the whole specification:
 *
 * | status      | CMS     | direct public URL   | listings |
 * | ----------- | ------- | ------------------- | -------- |
 * | `draft`     | visible | 404                 | excluded |
 * | `preview`   | visible | renders, `noindex`  | excluded |
 * | `published` | visible | renders normally    | included | */
export const CONTENT_STATUSES = ["draft", "preview", "published"] as const;

export type ContentStatus = (typeof CONTENT_STATUSES)[number];

export function isContentStatus(value: string): value is ContentStatus {
  return (CONTENT_STATUSES as readonly string[]).includes(value);
}

/** Additive metadata available to any CMS-backed article. Data-section
 * validation requires dataset provenance; the storage shape does not fork. */
export type DataSource = { label: string; href: string; note?: string };
export type DatasetMetadata = {
  name: string;
  description: string;
  temporalCoverage: string;
  spatialCoverage: string;
  variableMeasured: string[];
  /** Terms this page's compiled table is offered under, as a licence URL.
   * Optional: pages fall back to the site-wide `dataLicense`, and a page only
   * sets this when its own numbers travel under different terms. */
  license?: string;
};

/** The «Metodología» block: the questions a reader asks before trusting a
 * figure, answered in a line each.
 *
 * Ordered, because the block reads as a sequence — whose numbers, from when,
 * covering what, measuring what, and what they cannot be used for. The order
 * is fixed here rather than in the component so the editor's form, the
 * rendered block and the validator all present the same five in the same
 * sequence.
 *
 * `sources` is *not* `ContentMetadata.sources`. That one is the list of links
 * `<Fuentes />` renders; this one is the sentence naming whose data it is, in
 * the reader's language, where the block reads best. A page usually carries
 * both and they say the same thing at different lengths. */
export const METHODOLOGY_FIELDS = [
  { key: "sources", label: "Fuentes" },
  { key: "period", label: "Período" },
  { key: "coverage", label: "Cobertura" },
  { key: "metrics", label: "Métricas" },
  { key: "limitations", label: "Limitaciones" },
] as const;

export type MethodologyKey = (typeof METHODOLOGY_FIELDS)[number]["key"];

/** Every field optional, and a page says as much of it as it can honestly say:
 * a research page crossing four datasets fills all five, a statistics page
 * reading one series may only have a period and a caveat. All five empty is
 * the one state that means nothing — the block renders nothing, the contents
 * column lists nothing, and the validator says so. */
export type MethodologyMetadata = Partial<Record<MethodologyKey, string>>;

/** The fields a methodology value actually holds, in render order.
 *
 * One implementation, because four places ask the same question and have to
 * agree: the block decides what to draw, `documentHeadings` decides whether the
 * contents column lists it, the validator decides whether to warn, and the CMS
 * field decides whether to open folded. Total, like the `as*` readers in the
 * editor — the JSONB column is whatever was last written to it. */
export function methodologyEntries(
  value: unknown,
): { key: MethodologyKey; label: string; text: string }[] {
  if (!value || typeof value !== "object") return [];
  const record = value as Record<string, unknown>;
  return METHODOLOGY_FIELDS.flatMap(({ key, label }) => {
    const text = record[key];
    if (typeof text !== "string" || text.trim() === "") return [];
    return [{ key, label, text: text.trim() }];
  });
}

/** The company card behind `<ProviderSummary />`, on a /proveedores page.
 *
 * Every text is optional and an empty one is simply not drawn. The company's
 * name is not here: it is `metadata.vendor`, the same value its guides carry,
 * so the card and the guides list cannot name the company two ways. The logo
 * is a media-library id, like the cover image. */
export type ProviderMetadata = {
  logoMediaId?: string;
  /** What it sells, one badge each: «Agua potable», «Cloacas». */
  services?: string[];
  website?: string;
  customers?: string;
  customersNote?: string;
  since?: string;
  sinceNote?: string;
  kind?: string;
  kindNote?: string;
  headquarters?: string;
  headquartersNote?: string;
  cuit?: string;
  legalName?: string;
  regulator?: string;
  /** The issuer's name as the bill prints it — only when it is not
   * `legalName`. */
  billName?: string;
};

/** The card's text fields, in the order the editor shows them. One list for
 * the form, the validator and the "3 / 14 campos" counter. `figure` groups the
 * four big numbers with the line under each. */
export const PROVIDER_TEXT_FIELDS = [
  {
    key: "website",
    label: "Sitio web",
    placeholder: "https://www.empresa.com.ar",
    group: "masthead",
  },
  {
    key: "customers",
    label: "Clientes",
    placeholder: "≈ 189 mil",
    group: "figure",
  },
  {
    key: "customersNote",
    label: "Debajo de clientes",
    placeholder: "hogares",
    group: "figure",
  },
  { key: "since", label: "Desde", placeholder: "1991", group: "figure" },
  {
    key: "sinceNote",
    label: "Debajo de desde",
    placeholder: "1 de septiembre",
    group: "figure",
  },
  { key: "kind", label: "Tipo", placeholder: "Privada", group: "figure" },
  {
    key: "kindNote",
    label: "Debajo de tipo",
    placeholder: "concesión provincial",
    group: "figure",
  },
  {
    key: "headquarters",
    label: "Sede",
    placeholder: "Corrientes",
    group: "figure",
  },
  {
    key: "headquartersNote",
    label: "Debajo de sede",
    placeholder: "Capital",
    group: "figure",
  },
  { key: "cuit", label: "CUIT", placeholder: "30-12345678-9", group: "ids" },
  {
    key: "legalName",
    label: "Razón social",
    placeholder: "Aguas de Corrientes S.A.",
    group: "ids",
  },
  { key: "regulator", label: "Regulador", placeholder: "AOSC", group: "ids" },
  {
    key: "billName",
    label: "Nombre en la factura",
    placeholder: "Solo si difiere de la razón social",
    group: "ids",
  },
] as const;

export type ProviderTextKey = (typeof PROVIDER_TEXT_FIELDS)[number]["key"];

/** How many of the card's fields hold something — logo and services count
 * as one each. Total, like `methodologyEntries`: the JSONB column is whatever
 * was last written to it. */
export function providerFilledCount(value: unknown): number {
  if (!value || typeof value !== "object") return 0;
  const record = value as Record<string, unknown>;
  const text = PROVIDER_TEXT_FIELDS.filter(({ key }) => {
    const entry = record[key];
    return typeof entry === "string" && entry.trim() !== "";
  }).length;
  const logo =
    typeof record.logoMediaId === "string" && record.logoMediaId ? 1 : 0;
  const services =
    Array.isArray(record.services) && record.services.length > 0 ? 1 : 0;
  return text + logo + services;
}

/** Everything the card can hold: the text fields, the logo and the services. */
export const PROVIDER_FIELD_COUNT = PROVIDER_TEXT_FIELDS.length + 2;

/** One platform's public rating of a company, for `<Opiniones />`. */
export type ReviewSource = {
  /** «Google Play», «Trustpilot», «Defensa del Consumidor». */
  name: string;
  /** Out of 5, as the platform shows it. */
  score: number;
  /** How many reviews the score averages, when the platform says. */
  count?: number;
  /** The company's page on that platform. */
  url?: string;
};

/** The ratings block behind `<Opiniones />`, on a /proveedores page. */
export type ReviewsMetadata = {
  /** When the numbers were read off the platforms, `YYYY-MM-DD`. The block
   * prints it: a rating is a snapshot, and the reader should know how old. */
  updated?: string;
  sources: ReviewSource[];
};

export type ContentMetadata = {
  keywords: string[];
  categories: string[];
  /** Immutable keys from the global geographic registry. Unlike categories
   * there is no primary member, so the stored order carries no meaning and is
   * sorted on parse — that is what makes a reorder-only save a no-op. Anything
   * displaying them resolves through the registry and shows registry order. */
  locations: string[];
  faq?: { q: string; a: string }[];
  ogTitle?: string;
  ogDescription?: string;
  ogImage?: { eyebrow?: string; stat?: string };
  ogStat?: string;
  vendor?: string;
  /** Media-library id of the preview image. */
  previewMediaId?: string;
  /** `cms_author` id of the byline. */
  authorId?: string;
  /** `cms_author` id of whoever verified the page's numbers. */
  factCheckerId?: string;
  /** Primary sources, rendered wherever the body places `<Fuentes />`. */
  sources?: DataSource[];
  /** How the page's numbers were put together, rendered wherever the body
   * places `<Metodologia />`. */
  methodology?: MethodologyMetadata;
  dataset?: DatasetMetadata;
  /** The company card a /proveedores page places with `<ProviderSummary />`. */
  provider?: ProviderMetadata;
  /** The platform ratings a /proveedores page places with `<Opiniones />`. */
  reviews?: ReviewsMetadata;
  /** Annual charts and tables, edited through the CMS. */
  financials?: import("./metadata/financials").FinancialsMetadata;
};

/** A complete page: everything needed to render it and everything needed to
 * edit it. The CMS and the public renderer read the same object — a preview
 * that went through a different shape would not be a preview (cms.md). */
export type ContentDocument = {
  id: string;
  section: ContentSection;
  slug: string;
  status: ContentStatus;
  /** The restricted-MDX source. Never contains `export const meta` — metadata
   * is columns and JSONB, not part of the body (cms.md). */
  body: string;
  title: string;
  titleTag: string | null;
  description: string;
  summary: string;
  cta: string;
  /** Slug this page's canonical points at, when it is not its own. */
  canonicalSlug: string | null;
  /** The editorial tree, uniform across sections — null is a top-level page.
   * See `src/content-system/hierarchy.ts` for the invariant that keeps this and
   * `slug` in agreement. */
  parentId: string | null;
  /** Explicit order among siblings. */
  sortOrder: number;
  /** Short breadcrumb/index label; falls back to `title` when null. */
  crumb: string | null;
  metadata: ContentMetadata;
  /** Set only on a CMS read of a row whose stored metadata does not match its
   * section's schema — a hand-edited row, or a schema change without a
   * backfill. `metadata` is then empty, and this says what was wrong with what
   * was there.
   *
   * Never set on a public read: those refuse the row outright rather than
   * render it with its metadata missing. See `MetadataFailureMode`. */
  metadataError?: string;
  /** Null until the page has been published once. */
  publishedAt: string | null;
  /** The editorial "last updated", which is what the page displays. */
  contentUpdatedAt: string;
  createdAt: string;
  updatedAt: string;
  createdBy: string | null;
  updatedBy: string | null;
  /** The version an editor must echo back to save. See `cms_page.lock_version`. */
  lockVersion: number;
};

/** The listing projection: what an index, a category hub, a related-guides
 * block or the CMS list needs, without the body. Kept deliberately small — the
 * point of a summary is not loading 43 MDX bodies to render a list of links. */
export type ContentSummary = Omit<ContentDocument, "body">;

// ── diagnostics ─────────────────────────────────────────────────────────────

export type DiagnosticSeverity = "error" | "warning";

/** One validation finding. Carries a stable machine-readable `code` alongside
 * the human message so the editor can map it to a lint marker, the MCP can
 * return it structurally, and a message can be reworded without breaking either
 * (cms.md).
 *
 * `line`/`column` are 1-based and point into the MDX body when the finding is
 * about the body; `field` names the metadata field when it is about metadata.
 * A finding has one or the other, never both.
 *
 * `component` names the JSX element a finding is about, so a caller can act on
 * it without parsing the message — the CMS preview uses it to stub out
 * components that do not exist yet. */
export type Diagnostic = {
  code: string;
  severity: DiagnosticSeverity;
  message: string;
  line?: number;
  column?: number;
  field?: string;
  component?: string;
};

/** The result of validating something. `ok` is "no errors" — warnings never
 * block, they are shown and carried (cms.md). */
export type ValidationResult = {
  ok: boolean;
  diagnostics: Diagnostic[];
};

export const hasErrors = (diagnostics: Diagnostic[]): boolean =>
  diagnostics.some((d) => d.severity === "error");

export function validationResult(diagnostics: Diagnostic[]): ValidationResult {
  return { ok: !hasErrors(diagnostics), diagnostics };
}
