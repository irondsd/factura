import { SHELL } from "@/components/landing/parts";
import { PAGINAS } from "@/content/energia/paginas";
import { energia } from "@/content/sections";
import type { Locale } from "@/i18n/config";
import { localizedHref } from "@/i18n/routing";
import { getI18n } from "@/i18n/server";
import { cn } from "@/lib/cn";
import { EnlaceAtlas } from "./EnlaceAtlas";

/** The published pages of the atlas, by slug. */
export async function paginasPublicadas(): Promise<Set<string>> {
  return new Set((await energia.listed()).map((page) => page.slug.join("/")));
}

/** The atlas's own navigation, under the site's: the map and every published
 * page beside it. One row that scrolls sideways on a phone.
 *
 * It lists what a reader can open and nothing else, so with no page published
 * there is no row: a menu whose only entry is the page you are on is noise. */
export async function AtlasNav({
  locale,
  activa,
}: {
  locale: Locale;
  /** The current page's slug; absent on the front page. */
  activa?: string;
}) {
  const [{ t }, publicadas] = await Promise.all([
    getI18n(locale),
    paginasPublicadas(),
  ]);
  const p = t.atlas.page;
  const paginas = PAGINAS.filter((pagina) => publicadas.has(pagina.slug));
  if (paginas.length === 0) return null;

  const enlaces = [
    {
      id: "mapa",
      nombre: p.mapName,
      href: localizedHref("/energia", locale),
      actual: activa === undefined,
    },
    // Bare paths in both languages: these pages exist in Spanish only.
    ...paginas.map((pagina) => ({
      id: pagina.id,
      nombre: p.names[pagina.id],
      href: `/energia/${pagina.slug}`,
      actual: activa === pagina.slug,
    })),
  ];

  return (
    <nav aria-label={p.navLabel} className="border-b border-line">
      <ul
        className={cn(
          SHELL,
          "flex list-none gap-1 overflow-x-auto py-2 [scrollbar-width:none]",
        )}
      >
        {enlaces.map((enlace) => (
          <li key={enlace.id} className="shrink-0">
            <EnlaceAtlas
              href={enlace.href}
              destino={enlace.id}
              lugar="nav"
              hrefLang={
                locale !== "es" && enlace.id !== "mapa" ? "es" : undefined
              }
              aria-current={enlace.actual ? "page" : undefined}
              className={cn(
                "fd-nav-link whitespace-nowrap",
                enlace.actual && "fd-nav-link-active",
              )}
            >
              {enlace.nombre}
            </EnlaceAtlas>
          </li>
        ))}
      </ul>
    </nav>
  );
}
