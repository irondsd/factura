import { redirect } from "next/navigation";
import { paginasPublicadas } from "@/components/energia/AtlasNav";
import { PAGINAS } from "@/content/energia/paginas";
import { toLocale } from "@/i18n/config";
import { localizedHref } from "@/i18n/routing";

const CARBON_SLUG = PAGINAS.find(({ id }) => id === "huella")!.slug;

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const locale = toLocale(searchParams.get("lang"));
  const published = await paginasPublicadas();

  redirect(
    published.has(CARBON_SLUG)
      ? `/energia/${CARBON_SLUG}`
      : localizedHref("/energia", locale),
  );
}
