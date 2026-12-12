import Link from "next/link";
import { ArticlePreview } from "@/components/article/ArticlePreview";
import { resolveMediaRefs } from "@/content-system/media/repository";
import type { MediaRef } from "@/content-system/media/repository";
import { formatContentDateShort } from "@/lib/content-date";

export type TeaserCard = {
  key: string;
  href: string;
  title: string;
  summary: string;
  /** Media-library id of the card's 16:9 illustration. Pages without one get
   * the blank paper panel, which keeps the cards in a row the same height. */
  previewMediaId?: string;
  /** Full ISO 8601 publication timestamp — the badge and the visible stamp. */
  published: string;
};

export type TeaserBlock = {
  label: string;
  /** One line under it, on what the section is for. */
  blurb: string;
  /** Most recently published first; the first card gets the `NUEVO` badge. */
  cards: TeaserCard[];
  allHref: string;
  allLabel: string;
};

export async function SectionTeasers({ blocks }: { blocks: TeaserBlock[] }) {
  // Resolve the whole homepage window in one query, just like `/guias` does
  // for its listing rows. Migrated cards no longer have a repository image
  // path, so rendering only `card.preview` would leave them blank.
  const media = await resolveMediaRefs(
    blocks
      .flatMap((block) => block.cards)
      .map((card) => card.previewMediaId)
      .filter((id): id is string => !!id),
  );

  return (
    <div className="grid gap-10 sm:gap-12">
      {blocks.map((block) => (
        <section key={block.allHref} className="border-t border-line pt-6">
          <div className="mb-5 flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
            <div>
              <h3 className="font-display text-[clamp(1.55rem,3vw,2.25rem)] leading-tight font-medium tracking-tight">
                {block.label}
              </h3>
              <p className="mt-1 max-w-[60ch] text-sm leading-relaxed text-ink-secondary">
                {block.blurb}
              </p>
            </div>
            <Link
              href={block.allHref}
              className="text-sm font-semibold text-accent-text underline underline-offset-4 hover:text-ink"
            >
              {block.allLabel}
            </Link>
          </div>

          <div className="grid gap-3 md:grid-cols-3 lg:gap-4">
            {block.cards.map((card, i) => (
              <TeaserLink
                key={card.key}
                card={card}
                media={media.get(card.previewMediaId ?? "")}
                isNew={i === 0}
              />
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}

function TeaserLink({
  card,
  media,
  isNew,
}: {
  card: TeaserCard;
  media?: MediaRef;
  isNew: boolean;
}) {
  // The whole card is clickable, but the anchor is only the headline: a
  // stretched link (the title's `::after` covers the card) rather than an <a>
  // around everything, so the link's text is the title instead of the date,
  // badge, title and summary run together.
  return (
    <article className="fd-panel group relative flex min-w-0 flex-col overflow-hidden transition-colors hover:border-accent focus-within:border-accent">
      {media ? (
        <ArticlePreview
          media={media}
          title={card.title}
          className="rounded-none border-x-0 border-t-0 border-b border-line bg-paper max-md:max-h-48 lg:max-h-[200px]"
        />
      ) : (
        <div
          aria-hidden="true"
          className="paper-grid aspect-video w-full border-b border-line max-md:max-h-48 lg:max-h-[200px]"
        />
      )}
      <div className="flex flex-col gap-2 px-4 pt-3.5 pb-5 lg:px-5">
        <div className="flex items-center gap-2">
          {isNew && (
            <span className="shrink-0 rounded-sm bg-paper-tint px-1.5 py-0.5 font-mono text-micro text-accent-text">
              Nuevo
            </span>
          )}
          <time
            dateTime={card.published}
            className="font-mono text-micro text-ink-secondary"
          >
            {formatContentDateShort(card.published)}
          </time>
        </div>
        <h4 className="m-0 font-display text-xl leading-tight font-medium tracking-tight text-pretty transition-colors group-hover:text-accent-text group-focus-within:text-accent-text">
          <Link
            href={card.href}
            className="text-inherit no-underline after:absolute after:inset-0 after:rounded-panel after:content-[''] focus-visible:underline focus-visible:underline-offset-4"
          >
            {card.title}
          </Link>
        </h4>
        <p className="m-0 text-sm leading-relaxed text-pretty text-ink-secondary">
          {card.summary}
        </p>
      </div>
    </article>
  );
}
