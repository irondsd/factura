import "server-only";
import { createSection, type ContentSection } from "./section";

// Every registry content section, in the order the site presents them. The one
// list the site-wide surfaces walk — the sitemap, the RSS feed and llms.txt all
// used to name /estadisticas explicitly, which is exactly what goes stale the
// day a second section ships.
//
// Statistics first, and everywhere: it is the older section, it carries more
// pages, and research pages are read *against* it — every one of them joins
// series that live over there.
export const estadisticas = createSection({
  id: "estadisticas",
  label: "Estadísticas",
  backLabel: "← Todas las estadísticas",
  relatedLabel: "Estadística relacionada",
});

export const noticias = createSection({
  id: "noticias",
  label: "Noticias",
  backLabel: "← Todas las noticias",
  relatedLabel: "Noticia relacionada",
});

export const investigaciones = createSection({
  id: "investigaciones",
  label: "Investigación",
  backLabel: "← Todas las investigaciones",
  relatedLabel: "Investigación relacionada",
});

// One page per company that bills a household. Written like a guide and read
// beside the guides: its `vendor` is the one the company's guides carry.
export const proveedores = createSection({
  id: "proveedores",
  label: "Proveedores",
  backLabel: "← Todos los proveedores",
  relatedLabel: "Proveedor relacionado",
});

// The pages under the energy atlas (TASK-61 onwards). Their front page is not a
// list of articles but the map itself, hand-built and bilingual at
// `app/(site)/[lang]/energia/page.tsx`; these are its Spanish-only children.
export const energia = createSection({
  id: "energia",
  label: "Atlas de energía",
  backLabel: "← Volver al mapa del atlas",
  relatedLabel: "Página relacionada del atlas",
});

export const SECTIONS: readonly ContentSection[] = [
  noticias,
  estadisticas,
  investigaciones,
  proveedores,
  energia,
];

/** Resolve a section by its id, for the shared routes and the MDX components
 * that are handed one by name. Throws rather than returning `undefined`: every
 * caller has a literal id and a miss is a typo, not a runtime condition. */
export function sectionById(id: string): ContentSection {
  const section = SECTIONS.find((s) => s.id === id);
  if (!section) {
    throw new Error(
      `unknown content section "${id}" — known: ${SECTIONS.map((s) => s.id).join(", ")}`,
    );
  }
  return section;
}
