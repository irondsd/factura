import { redirect } from "next/navigation";
import { atlasCtaTarget } from "@/content/energia/cta-target";
import { toLocale } from "@/i18n/config";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const { href } = await atlasCtaTarget(
    "huella",
    toLocale(searchParams.get("lang")),
  );
  redirect(href);
}
