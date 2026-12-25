import { ContentChrome } from "@/components/article/ContentChrome";
import { energia } from "@/content/sections";

// The atlas's Spanish-only half: the CMS pages and their category hubs. In a
// route group because the front page beside it is bilingual and must not pass
// through a chrome that refuses English.
export default async function EnergiaPaginasLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ lang: string }>;
}) {
  const { lang } = await params;
  return (
    <ContentChrome active={energia.base} lang={lang}>
      {children}
    </ContentChrome>
  );
}
