import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { requireCmsMember } from "@/cms/auth/requireCmsMember";
import { findEditableSection, publicSectionPath } from "@/cms/sections";
import { cmsPageStore } from "@/cms/server/store";
import { ContentArticle } from "@/components/article/ContentArticle";
import { Faq } from "@/components/article/Faq";
import { Fuentes } from "@/components/section/Fuentes";
import { Metodologia } from "@/components/section/Metodologia";
import { SectionList } from "@/components/section/SectionList";
import { energia, estadisticas, investigaciones } from "@/content/sections";
import { dataLicense, licenseName } from "@/config/urls";
import { RelatedGuides } from "@/components/guides/RelatedGuides";
import { JsonLd } from "@/components/seo/JsonLd";
import { cmsCategoryStore } from "@/cms/categories/server/store";
import {
  documentHeadings,
  documentStats,
  relatedDocuments,
} from "@/content-system/document";
import { mediaComponents } from "@/content-system/media/render";
import { resolveMediaRef } from "@/content-system/media/repository";
import { resolveAuthorCredits } from "@/content-system/authors/repository";
import {
  compileContentForPreview,
  ContentGrammarError,
  contentComponents,
} from "@/content-system/render/renderContent";
import { MissingComponent } from "@/cms/components/MissingComponent";
import { StatusChip } from "@/cms/components/StatusChip";
import { faqPageLd, guideLd } from "@/i18n/structuredData";
import { sectionHasMetadataAddon } from "@/content-system/sectionProfiles";
import { locationsByKeys } from "@/content-system/repository/locations";
import { guidesForVendor } from "@/content-system/repository/guias";
import { bindProviderComponents } from "@/components/proveedores/bindProviderComponents";

// The exact private preview (cms.md): the last *saved* working
// copy — or one named stored version — rendered through the same
// `<ContentArticle>` shell, the same component manifest and the same structured
// data as the public page.
//
// This is not the shareable preview. That one is a promoted, immutable snapshot
// served at the page's real public URL; this is behind CMS authentication and
// shows whatever was last saved, which is the whole point of having both.
//
// Deliberately outside `CmsShell` — this is what the page looks like, not what
// the editor looks like around it. It is also why the route is a sibling of the
// editor rather than a child: a child would inherit the editor's layout.
//
// Never cached, at either layer: an editor who saves and previews must see what
// they just saved, not a copy from thirty seconds ago.
export const dynamic = "force-dynamic";
export const revalidate = 0;
export const fetchCache = "force-no-store";

// Never indexable and carrying no canonical: this URL is behind authentication,
// it is not the page's real address, and a canonical here would point crawlers
// at a preview.
export const metadata: Metadata = {
  robots: { index: false, follow: false, nocache: true },
  alternates: {},
};

type Props = {
  params: Promise<{ section: string; id: string }>;
  /** `?revision=` opens one stored version instead of the working copy — how
   * «Vista previa» in the «Historial» tab shows what a publication actually
   * looked like. Any other value is a 404 rather than a silent fallback: an
   * editor asked to see a specific version, and showing them a different one
   * would be worse than showing them nothing. */
  searchParams: Promise<{ revision?: string }>;
};

export default async function CmsPreviewPage({ params, searchParams }: Props) {
  const { section: segment, id } = await params;
  const { revision } = await searchParams;
  await requireCmsMember(`/cms/${segment}/preview/${id}`);

  const section = findEditableSection(segment);
  if (!section) notFound();

  const page = revision
    ? await cmsPageStore.findAtRevision(id, revision)
    : await cmsPageStore.findById(id);
  if (!page || page.section !== section.id) notFound();

  let Content:
    | Awaited<ReturnType<typeof compileContentForPreview>>["Content"]
    | null = null;
  // Components the body calls that do not exist yet. They render as nothing
  // rather than taking the whole preview down with them — see
  // `compileContentForPreview`.
  let missing: string[] = [];
  let grammarError: string | null = null;
  try {
    ({ Content, missing } = await compileContentForPreview(
      page.body,
      page.section,
    ));
  } catch (cause) {
    // A draft may be unfinished, and its grammar errors belong in the
    // Validation tab — so the preview says what is wrong rather than throwing a
    // stack trace into an iframe.
    grammarError =
      cause instanceof ContentGrammarError
        ? cause.diagnostics
            .map((d) => `Línea ${d.line ?? "?"}: ${d.message}`)
            .join("\n")
        : String(cause);
  }

  // Related pages come from the *published* set, which is what the public page
  // will see. A brand-new draft therefore shows the guides from its own
  // location (then nationwide ones) exactly as it would once published — and
  // no block at all when there are none, which is also what the public page
  // will do.
  // A proveedores page lists the company's guides instead, matched on
  // `vendor` — the same read its public page makes.
  const related =
    page.section === "proveedores"
      ? await guidesForVendor(page.metadata.vendor)
      : relatedDocuments(
          page,
          (
            await cmsPageStore.list({
              section: section.id,
              statuses: ["published"],
              // The rail reads categories and locations; the FAQ and sources
              // are most of every candidate's metadata and never leave the
              // database for it.
              withoutLongMetadata: true,
            })
          ).filter((candidate) => candidate.id !== page.id),
        );

  // A hub page's children, for `<Subpaginas />`. Read through the public
  // section registry rather than the CMS store so the preview lists exactly
  // what the public page will — published children only, in the same order,
  // through the same component. `null` for guides and news, which have no hubs
  // and where the manifest does not offer the tag.
  const publicSection =
    page.section === "estadisticas"
      ? estadisticas
      : page.section === "investigaciones"
        ? investigaciones
        : page.section === "energia"
          ? energia
          : null;
  const children = publicSection
    ? await publicSection.children(page.slug.split("/"))
    : [];

  const categoryMap = new Map(
    (await cmsCategoryStore.list(page.section, { includeRetired: true })).map(
      (category) => [category.key, category],
    ),
  );
  const categories = (page.metadata.categories ?? [])
    .map((key) => categoryMap.get(key))
    .filter((category) => category !== undefined);
  const locations = await locationsByKeys(page.metadata.locations ?? []);

  // Bound for every section, like the FAQ: the manifest only offers the tags
  // on /proveedores, and elsewhere they are never reached.
  const providerComponents = await bindProviderComponents(page);
  const { words, minutes } = documentStats(page);
  const headings = documentHeadings(page);
  const faq = page.metadata.faq ?? [];
  // Resolved once and used twice — the header and the structured data — so the
  // preview cannot show one byline and publish another.
  const credits = await resolveAuthorCredits(page.metadata);

  if (grammarError) {
    return (
      <main className="mx-auto w-full max-w-[680px] px-5 py-10">
        <Banner
          status={page.status}
          missing={missing}
          pinned={Boolean(revision)}
        />
        <div className="border border-[var(--vendor-ochre)] px-4 py-4">
          <p className="font-prose text-[13px] leading-[1.6] text-ink mt-0 mb-2">
            Esta versión no se puede mostrar todavía:
          </p>
          <pre className="font-mono text-[12px] leading-[1.6] text-muted whitespace-pre-wrap m-0">
            {grammarError}
          </pre>
        </div>
      </main>
    );
  }

  return (
    <ContentArticle
      title={page.title}
      href={`${publicSectionPath(section.id)}/${page.slug}`}
      published={page.publishedAt}
      updated={page.contentUpdatedAt}
      cta={page.cta}
      previewMedia={await resolveMediaRef(page.metadata.previewMediaId)}
      categories={categories}
      locations={locations}
      credits={credits}
      section={{
        id: page.section,
        label: section.label,
        singular: section.singular,
        href: publicSectionPath(section.id),
        tocLabel: "En esta página",
        backLabel: `← ${section.label}`,
      }}
      headings={headings}
      minutes={minutes}
      banner={
        <Banner
          status={page.status}
          missing={missing}
          pinned={Boolean(revision)}
        />
      }
      structuredData={
        <>
          {/* The same structured data the public page emits, so it can be read
              before publication rather than after. The route is `noindex`, so
              nothing here is a claim to a crawler. */}
          <JsonLd
            data={guideLd({
              slug: page.slug,
              title: page.title,
              description: page.description,
              keywords: page.metadata.keywords ?? [],
              published: page.publishedAt ?? page.contentUpdatedAt,
              updated: page.contentUpdatedAt,
              vendor: page.metadata.vendor,
              canonical: page.canonicalSlug ?? undefined,
              section: categories[0]?.label,
              words,
              minutes,
              credits,
              locations,
            })}
          />
          {faq.length > 0 && <JsonLd data={faqPageLd(faq, "es")} />}
        </>
      }
    >
      {Content && (
        <Content
          components={contentComponents({
            // The preview resolves media exactly as the public page does, or
            // it would be a preview of a different document.
            ...(await mediaComponents(page.body)),
            ProviderSummary: providerComponents.ProviderSummary,
            Opiniones: providerComponents.Opiniones,
            IndicadoresFinancieros: providerComponents.IndicadoresFinancieros,
            RelatedGuides: () => (
              <RelatedGuides
                guides={related.map((candidate) => ({
                  slug: candidate.slug,
                  title: candidate.title,
                }))}
              />
            ),
            Faq: () => <Faq items={faq} />,
            Metodologia: () => (
              <Metodologia value={page.metadata.methodology} />
            ),
            // The preview is the public page or it is not a preview. A data
            // page states its own licence; a guide or a news article publishes
            // no table and gets the list alone.
            Fuentes: () => (
              <Fuentes
                items={page.metadata.sources ?? []}
                license={
                  !sectionHasMetadataAddon(page.section, "dataset")
                    ? undefined
                    : page.metadata.dataset?.license
                      ? {
                          url: page.metadata.dataset.license,
                          name: licenseName(page.metadata.dataset.license),
                        }
                      : dataLicense
                }
              />
            ),
            // The hub's children, exactly as `SectionArticle` places them.
            // Without this the tag fell through to the manifest's no-op and a
            // hub page previewed as if it had no children at all — the one
            // thing this route promises it will never do.
            ...(publicSection
              ? {
                  Subpaginas: () =>
                    children.length > 0 ? (
                      <SectionList
                        section={publicSection}
                        pages={children}
                        titleAs="h3"
                      />
                    ) : null,
                }
              : {}),
            // Last, so a name the manifest does not have resolves to a
            // no-op instead of throwing "Expected component X to be defined"
            // out of the MDX runtime. Whatever props the author wrote on it
            // are dropped with it.
            ...Object.fromEntries(
              missing.map((name) => [
                name,
                () => <MissingComponent name={name} />,
              ]),
            ),
          })}
        />
      )}
    </ContentArticle>
  );
}

/** Says what is being looked at. A preview of a draft looks exactly like the
 * live page — which is the point, and also why it needs a label. */
function Banner({
  status,
  missing,
  pinned,
}: {
  status: Parameters<typeof StatusChip>[0]["status"];
  missing?: string[];
  /** True when a specific stored version was asked for, rather than whatever
   * the working copy currently holds. */
  pinned?: boolean;
}) {
  return (
    <div className="border-b border-line py-3">
      <div className="flex flex-wrap items-center gap-3">
        <span className="font-mono text-micro uppercase tracking-label-wide text-muted">
          {pinned
            ? "Vista previa · versión guardada del historial"
            : "Vista previa · borrador guardado"}
        </span>
        <StatusChip status={status} />
      </div>
      {/* Named here rather than in the article, because a gap in the page is
          invisible: this is the preview's own chrome saying why the page below
          is missing something. */}
      {missing && missing.length > 0 && (
        <p className="font-prose text-[12px] leading-[1.6] text-muted mt-2 mb-0">
          Sin renderizar,{" "}
          {missing.length === 1 ? "el componente" : "los componentes"}{" "}
          {missing.map((name) => `<${name}>`).join(", ")}{" "}
          {missing.length === 1 ? "no existe" : "no existen"} todavía.
        </p>
      )}
    </div>
  );
}
