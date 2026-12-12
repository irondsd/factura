import "server-only";
import type { MDXComponents } from "mdx/types";
import type { Database } from "@/db";
import { markdownComponents } from "@/mdx-components";
import { mediaIdsIn } from "./references";
import { parseMediaPermalink } from "./permalink";
import { resolveMediaRefs } from "./repository";
import { MediaImage } from "./MediaImage";
import { Galeria } from "@/components/article/Galeria";

// Turning `![alt](/media/<id>/name.jpg)` in a stored body into a real image.
//
// The ids are collected from the body and resolved in **one** query before the
// document renders, and the component map then does a synchronous lookup. An
// async `img` component would be simpler to write and would issue a query per
// image — the cost of a page would scale with how illustrated it is, which is
// exactly the wrong way round.

/** Build the media overrides for one body — the `img` binding and the gallery
 * that groups several of them. Call once per rendered document and pass the
 * result into `contentComponents()`.
 *
 * `<Galeria>` is bound here rather than in the manifest for the same reason the
 * query is here: it needs its pictures’ bytes and sizes, and this is where the
 * one resolution of the whole body already lives. */
export async function mediaComponents(
  body: string,
  database?: Database,
): Promise<MDXComponents> {
  const media = await resolveMediaRefs(mediaIdsIn(body), database);
  return {
    Galeria: (props: { title?: string; children?: React.ReactNode }) => (
      <Galeria {...props} media={media} />
    ),
    img: ({ src, alt }) => {
      const url = typeof src === "string" ? src : "";
      const parsed = parseMediaPermalink(url);

      // Not a library permalink. Validation refuses those, so this is a
      // hand-edited body; hand it to the plain renderer rather than guessing at
      // an id.
      if (!parsed) {
        const Legacy = markdownComponents.img as React.ComponentType<{
          src?: string;
          alt?: string;
        }>;
        return <Legacy src={url} alt={alt ?? ""} />;
      }

      const resolved = media.get(parsed.id);
      if (!resolved) {
        // An id that does not resolve is a validation failure that reached the
        // database — a purged asset, or a hand-edited body. The public page
        // shows a quiet gap rather than crashing, and says enough for whoever
        // opens the CMS to find it.
        return (
          <span
            className="my-5 block rounded-md border border-dashed border-line px-4 py-6 text-center font-mono text-[12px] text-muted"
            data-media-unresolved={parsed.id}
          >
            Imagen no disponible
          </span>
        );
      }

      return (
        <MediaImage
          media={resolved}
          alt={alt ?? undefined}
          placement="article"
          className="fd-media my-5 w-full"
        />
      );
    },
  };
}
