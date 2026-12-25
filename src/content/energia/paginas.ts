// The pages of the atlas, in the order its navigation lists them.
//
// Each one is an article in the CMS section `energia`, written and published on
// its own. Until it is published it is a name and not a link: `slug` is only
// the address it will have, and the front page asks the section which of these
// exist before it points anyone at one.

export const PAGINAS = [
  { id: "termica", slug: "centrales-termicas" },
  { id: "hidro", slug: "centrales-hidroelectricas" },
  { id: "eolica", slug: "parques-eolicos" },
  { id: "nuclear", slug: "centrales-nucleares" },
  { id: "solar", slug: "parques-solares" },
  { id: "consumo", slug: "consumo-por-provincia" },
  { id: "distribuidora", slug: "mi-distribuidora" },
  { id: "huella", slug: "huella-de-carbono" },
  { id: "datos", slug: "datos" },
] as const;

export type PaginaId = (typeof PAGINAS)[number]["id"];

/** The three a household gets something out of, given room on the front page. */
export const DESTACADAS = ["consumo", "huella", "distribuidora"] as const;
export type DestacadaId = (typeof DESTACADAS)[number];
