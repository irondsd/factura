import type { MDXComponents } from "mdx/types";
import { markdownComponents } from "@/mdx-components";
import { CONTENT_COMPONENTS } from "../components/manifest";

// The components half of rendering a body. Compiling lives in `./compile`,
// which does not know the manifest; import that one directly from anything an
// index page can reach.

export * from "./compile";

/** The components a rendered database page resolves against: the site's
 * markdown element map (headings, tables, links, images — the paper aesthetic
 * guides are written for) plus the manifest's components.
 *
 * `overrides` is how the article route binds the components that need to know
 * which page they are on — `<Faq />` and `<RelatedGuides />` take no props from
 * the author and get their data from the page. Same mechanism the filesystem
 * article route already uses. */
export function contentComponents(
  overrides: MDXComponents = {},
): MDXComponents {
  const manifest = Object.fromEntries(
    Object.entries(CONTENT_COMPONENTS).map(([name, definition]) => [
      name,
      definition.component,
    ]),
  ) as MDXComponents;

  return { ...markdownComponents, ...manifest, ...overrides };
}
