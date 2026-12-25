import type { Metadata } from "next";
import { CategoryHub } from "@/components/categories/CategoryHub";
import {
  categoryBySlug,
  nonEmptyContentCategories,
} from "@/content-system/repository/categories";
import { contentCategoryMetadata } from "@/i18n/metadata";
import { spanishOnly } from "@/i18n/routing";

export const dynamicParams = true;

export function generateStaticParams() {
  return spanishOnly(async () =>
    (await nonEmptyContentCategories("energia")).map((category) => ({
      categoria: category.slug,
    })),
  );
}

type Props = { params: Promise<{ categoria: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { categoria } = await params;
  const category = await categoryBySlug("energia", categoria);
  return category
    ? contentCategoryMetadata({
        section: "energia",
        slug: category.slug,
        title: category.title,
        description: category.description,
      })
    : {};
}

export default async function EnergiaCategoryPage({ params }: Props) {
  const { categoria } = await params;
  return <CategoryHub section="energia" slug={categoria} />;
}
