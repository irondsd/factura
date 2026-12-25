import type { Metadata } from "next";
import { AtlasNav } from "@/components/energia/AtlasNav";
import { SectionArticle } from "@/components/section/SectionArticle";
import { energia } from "@/content/sections";
import { sectionMetadata } from "@/i18n/metadata";
import { spanishOnly } from "@/i18n/routing";

// One page of the atlas: /energia/parques-eolicos, /energia/mi-distribuidora.
// An article from the CMS under the atlas's own navigation. The map on the front
// page is not one of these; see `../../page.tsx`.
export const dynamicParams = true;

export function generateStaticParams() {
  return spanishOnly(async () =>
    (await energia.slugs()).map((slug) => ({ slug })),
  );
}

type Props = { params: Promise<{ slug: string[] }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const page = await energia.load(slug);
  if (!page) return {};
  return sectionMetadata({ id: energia.id, slug, ...page.meta });
}

export default async function EnergiaPage({ params }: Props) {
  const { slug } = await params;
  return (
    <>
      <AtlasNav locale="es" activa={slug.join("/")} />
      <SectionArticle section={energia} slug={slug} />
    </>
  );
}
