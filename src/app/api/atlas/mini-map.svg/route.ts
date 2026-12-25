import {
  CTA_MAP_VIEWBOX,
  CTA_PLANTS,
  CTA_PROVINCES,
} from "@/content/energia/cta-map";

export const dynamic = "force-static";

export function GET() {
  const outline = CTA_PROVINCES.map(({ path }) => `<path d="${path}"/>`).join(
    "",
  );
  const plants = CTA_PLANTS.flatMap(({ plants }) =>
    plants.slice(0, 2).map(({ x, y }) => `<circle cx="${x}" cy="${y}" r="5"/>`),
  ).join("");

  return new Response(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${CTA_MAP_VIEWBOX}"><g fill="#33514f" stroke="#a4b8ac" stroke-width="2">${outline}</g><g fill="#ffb37b">${plants}</g></svg>`,
    { headers: { "Content-Type": "image/svg+xml; charset=utf-8" } },
  );
}
