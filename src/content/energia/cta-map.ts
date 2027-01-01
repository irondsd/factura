import "server-only";
import geo from "./data/argentina-geo.json";
import { CENTRALES } from "./centrales";
import { CONSUMO_ORDENADO } from "./consumo";
import { FUENTES } from "./fuentes";

// The original paths use absolute M followed by relative l commands. Snap them
// to a much smaller grid and discard repeated vertices for the miniature.
const SCALE = 16;
export const CTA_MAP_VIEWBOX = `0 0 ${Math.ceil(geo.width / SCALE)} ${Math.ceil(geo.height / SCALE)}`;

function miniaturePath(path: string): string {
  let x = 0;
  let y = 0;
  let previous = "";
  let result = "";
  for (const [, command, dx, dy] of path.matchAll(
    /([Ml])(-?\d+) (-?\d+)|(Z)/g,
  )) {
    if (!command) {
      result += "Z";
      continue;
    }
    x = (command === "M" ? 0 : x) + Number(dx);
    y = (command === "M" ? 0 : y) + Number(dy);
    const point = `${Math.round(x / SCALE)} ${Math.round(y / SCALE)}`;
    if (command === "M" || point !== previous) {
      result += `${command === "M" ? "M" : "L"}${point}`;
    }
    previous = point;
  }
  return result;
}

export const CTA_PROVINCES = Object.entries(geo.provincias).map(
  ([id, path]) => ({
    id,
    path: miniaturePath(path),
  }),
);

/** Of the provinces with a figure: see `consumo.ts` for the two without. */
export const CTA_TOP_RESIDENTIAL = new Set<string>(
  CONSUMO_ORDENADO.slice(0, 5).map(({ id }) => id),
);

const { minLon, maxLat, kx, ky } = geo.projection;
export const CTA_PLANTS = FUENTES.map((source) => ({
  source,
  plants: CENTRALES.filter(
    (plant) => plant.fuente === source && plant.mw && !plant.aislada,
  )
    .sort((a, b) => (b.mw ?? 0) - (a.mw ?? 0))
    .slice(0, 16)
    .map(({ id, en: [lon, lat], mw }) => ({
      id,
      x: Math.round(((lon - minLon) * kx) / SCALE),
      y: Math.round(((maxLat - lat) * ky) / SCALE),
      radius: Math.min(2.8, 0.65 + Math.sqrt(mw ?? 0) / 20).toFixed(1),
    })),
}));
