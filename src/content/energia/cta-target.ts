import "server-only";
import { sectionRepository } from "@/content-system/repository/sections";
import type { Locale } from "@/i18n/config";
import { localizedHref } from "@/i18n/routing";
import { PAGINAS, type PaginaId } from "./paginas";

const atlas = sectionRepository("energia")!;

export async function atlasCtaTarget(id: PaginaId, locale: Locale) {
  const { slug } = PAGINAS.find((page) => page.id === id)!;
  const document = await atlas.getByPath(slug);
  const published = document?.status === "published";

  return {
    published,
    href: published ? `/energia/${slug}` : localizedHref("/energia", locale),
  };
}
