import { sectionCard } from "@/components/section/card";
import { energia } from "@/content/sections";

// /og/energia/<path>/card.png, the social card of a page under the atlas. The
// front page draws its own, with the map on it: `../card.png/route.tsx`.
export const dynamic = "force-dynamic";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ slug: string[] }> },
) {
  const { slug } = await params;
  return sectionCard(energia, slug);
}
