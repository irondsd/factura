import type { MDXComponents } from "mdx/types";
import Link from "next/link";
import {
  ClosingCta,
  CtaButton,
  CtaRow,
  DemoCta,
  ProbarCta,
  SignupCta,
} from "@/components/guides/cta";
import { HeadingLink } from "@/components/article/HeadingLink";
import { Resumen } from "@/components/article/Resumen";
import { PaginaRelacionada } from "@/components/section/PaginaRelacionada";
import { TrustBlock } from "@/components/landing/TrustBlock";
import { cn } from "@/lib/cn";

// Global MDX component map — REQUIRED by `@next/mdx` in the App Router. Maps the
// HTML that markdown compiles to onto the site's paper aesthetic (font-display
// headings, sans-serif body, accent links and mono code) so guides need no `prose` plugin.
// Shared article furniture (CTAs, related links, sources) is exposed here so
// every MDX page can use it without an import. Data figures are deliberately
// imported by the pages that render them: putting charts in this global map
// makes unrelated content routes load their client-side chart code.

// Internal links use next/link for client nav; external open in a new tab.
function Anchor({ href = "", children }: React.ComponentProps<"a">) {
  const cls =
    "text-accent-text underline decoration-line underline-offset-4 hover:decoration-current";
  if (href.startsWith("/")) {
    return (
      <Link href={href} className={cls}>
        {children}
      </Link>
    );
  }
  return (
    <a href={href} className={cls} target="_blank" rel="noopener noreferrer">
      {children}
    </a>
  );
}

const components: MDXComponents = {
  h2: ({ children, ...p }) => (
    <h2
      {...p}
      className="group font-display font-medium text-[28px] sm:text-[32px] tracking-[-0.02em] leading-[1.15] mt-12 mb-4 scroll-mt-24"
    >
      {children}
      {/* rehype-slug gives every h2 its id; these are the table of contents'
          entries, so each one can hand out a link to itself. */}
      {p.id && <HeadingLink id={p.id} />}
    </h2>
  ),
  h3: ({ children, ...p }) => (
    <h3
      {...p}
      className="font-display font-medium text-[21px] sm:text-[23px] tracking-[-0.015em] mt-9 mb-3 scroll-mt-24"
    >
      {children}
    </h3>
  ),
  h4: ({ children, ...p }) => (
    <h4
      {...p}
      className="mt-8 mb-2 scroll-mt-24 font-prose text-base font-semibold text-ink"
    >
      {children}
    </h4>
  ),
  p: ({ children }) => <p className="fd-prose my-5">{children}</p>,
  a: Anchor,
  ul: ({ children }) => (
    <ul className="fd-prose my-5 pl-5 list-disc marker:text-accent space-y-2">
      {children}
    </ul>
  ),
  ol: ({ children }) => (
    <ol className="fd-prose my-5 pl-5 list-decimal marker:text-muted space-y-2">
      {children}
    </ol>
  ),
  li: ({ children }) => <li className="pl-1">{children}</li>,
  strong: ({ children }) => (
    <strong className="font-semibold text-ink">{children}</strong>
  ),
  em: ({ children }) => <em className="italic">{children}</em>,
  blockquote: ({ children }) => (
    <blockquote className="my-6 rounded-r-md border-l-2 border-accent bg-paper-tint py-2 pr-4 pl-5 font-prose text-base leading-relaxed text-muted [&_p]:my-2">
      {children}
    </blockquote>
  ),
  code: ({ children, className }) => (
    // Inline code only; fenced blocks arrive wrapped in <pre> (see below).
    <code
      className={cn(
        "rounded-sm border border-line bg-paper-tint font-mono text-[0.9em] px-[5px] py-px text-ink",
        className,
      )}
    >
      {children}
    </code>
  ),
  pre: ({ children }) => (
    <pre className="fd-panel my-6 overflow-x-auto p-4 font-mono text-[13px] leading-relaxed [&_code]:bg-transparent [&_code]:border-0 [&_code]:p-0">
      {children}
    </pre>
  ),
  hr: () => <hr className="border-0 border-t border-line my-10" />,
  table: ({ children }) => (
    <div className="fd-panel my-6 overflow-x-auto">
      <table className="w-full border-collapse font-prose text-sm">
        {children}
      </table>
    </div>
  ),
  th: ({ children }) => (
    <th className="border-b border-line bg-paper-tint px-3 py-2 text-left text-xs font-medium text-muted">
      {children}
    </th>
  ),
  td: ({ children }) => (
    <td className="border-b border-line/60 px-3 py-2 align-top text-ink/90">
      {children}
    </td>
  ),
  img: ({ src, alt }) => (
    // Guide imagery is author-supplied static assets; plain <img> keeps MDX
    // simple (no width/height plumbing) and these are below the fold.
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={typeof src === "string" ? src : ""}
      alt={alt ?? ""}
      className="my-6 w-full rounded-panel border border-line"
    />
  ),
  // Custom components available unqualified inside guide MDX:
  ClosingCta,
  CtaButton,
  CtaRow,
  DemoCta,
  // The one component in this map that takes a prop: which page to point at.
  // See the note in the component for why it's an href and not the copy — and
  // why it is the one figure-adjacent component that is not per-section: the
  // card works in both directions between /estadisticas and /investigaciones.
  PaginaRelacionada,
  ProbarCta,
  // The page summary block. No props and no article context: it is the
  // author's own prose, wrapped, so it renders the same from a .mdx file as it
  // does from the database.
  Resumen,
  SignupCta,
  // The landing page's trust block, unchanged — it sizes itself off its own box,
  // so an article column gets the ledger-row form and the landing band gets the
  // five-column strip from the same component. Bound here only to carry the
  // article's vertical rhythm, the way `my-*` is baked into the other MDX
  // blocks; the .mdx writes a bare <TrustBlock />.
  TrustBlock: () => <TrustBlock className="my-10" />,
  // <RelatedGuides />, <Faq />, <Fuentes /> and <Subpaginas /> need to know
  // which article they're in, and `useMDXComponents` takes no arguments — so the
  // article routes override these entries with bound ones via the `components`
  // prop. These no-ops are the fallback for any other renderer: no article
  // context, so nothing to show.
  RelatedGuides: () => null,
  Faq: () => null,
  Fuentes: () => null,
  Subpaginas: () => null,
};

export function useMDXComponents(): MDXComponents {
  return components;
}

/** The same map, as a plain value.
 *
 * `useMDXComponents` is the name `@next/mdx` requires, and its `use` prefix
 * makes every linter treat it as a React hook — which it is not; it returns a
 * module constant. Database-backed rendering (`src/content-system/render`) needs
 * this map outside a component, so it reads it under a name that does not lie
 * about what it is. */
export const markdownComponents: MDXComponents = components;
