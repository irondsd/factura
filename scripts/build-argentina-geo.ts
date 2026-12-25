#!/usr/bin/env bun
/**
 * Rebuilds the country map behind the energy atlas:
 *
 *   src/content/energia/data/argentina-geo.json
 *
 * Run: `bun scripts/build-argentina-geo.ts`   (or `bun run data:argentina-geo`)
 *      `--dry-run`   build and report without writing
 *
 * A one-off, like the CABA and PBA builders: provinces do not move. It exists
 * so the paths are reproducible.
 *
 * Quantised, never simplified, for the reason `build-pba-geo.ts` gives: snapping
 * every coordinate to one grid cannot open slivers along a shared border. The
 * grid is finer than those maps' (2000 units across, about 0,8 km each) because
 * this map zooms.
 *
 * ── What is in the frame ──────────────────────────────────────────────────
 * The continent, Tierra del Fuego and the Islas Malvinas. The province's
 * Antarctic sector and the South Atlantic islands further east are part of the
 * same feature in the source; fitting them would shrink the 23 provinces the
 * atlas has something to say about to a third of the frame. The figure says so.
 */
import { writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  PROVINCIA_IDS,
  provinciaPorIndec,
  type ProvinciaId,
} from "../src/content/energia/provincias";

const here = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.join(here, "../src/content/energia/data/argentina-geo.json");

/** Georef, datos.gob.ar: the IGN boundaries, generalised, CC BY 4.0. */
const SOURCE = "https://infra.datos.gob.ar/georef/provincias.geojson";
const SOURCE_PAGE =
  "https://www.datos.gob.ar/dataset/jgm-servicio-normalizacion-datos-geograficos";

const WIDTH = 2000;

type Point = [number, number];
type Ring = Point[];
type Feature = {
  properties: { id: string; nombre: string };
  geometry:
    | { type: "Polygon"; coordinates: Ring[] }
    | { type: "MultiPolygon"; coordinates: Ring[][] };
};

const ringsOf = (f: Feature): Ring[] =>
  f.geometry.type === "Polygon"
    ? f.geometry.coordinates
    : f.geometry.coordinates.flat();

/** Inside the frame described above. */
const inFrame = (ring: Ring): boolean =>
  ring.every(([lon, lat]) => lat > -56 && lon < -53);

const area = (ring: Ring): number => {
  let sum = 0;
  for (let i = 0; i < ring.length; i++) {
    const [x1, y1] = ring[i];
    const [x2, y2] = ring[(i + 1) % ring.length];
    sum += x1 * y2 - x2 * y1;
  }
  return sum / 2;
};

const centroid = (ring: Ring): Point => {
  const a = area(ring);
  let cx = 0;
  let cy = 0;
  for (let i = 0; i < ring.length; i++) {
    const [x1, y1] = ring[i];
    const [x2, y2] = ring[(i + 1) % ring.length];
    const cross = x1 * y2 - x2 * y1;
    cx += (x1 + x2) * cross;
    cy += (y1 + y2) * cross;
  }
  return [cx / (6 * a), cy / (6 * a)];
};

async function main(): Promise<void> {
  const res = await fetch(SOURCE);
  if (!res.ok) throw new Error(`${SOURCE} → HTTP ${res.status}`);
  const { features } = (await res.json()) as { features: Feature[] };

  const rings = features.flatMap((f) => {
    const id = provinciaPorIndec(f.properties.id);
    if (!id)
      throw new Error(`unknown province ${JSON.stringify(f.properties)}`);
    return ringsOf(f)
      .filter(inFrame)
      .map((ring) => ({ id, code: f.properties.id, ring }));
  });

  const points = rings.flatMap((r) => r.ring);
  const lats = points.map((p) => p[1]);
  const lat0 = (Math.min(...lats) + Math.max(...lats)) / 2;
  const cos = Math.cos((lat0 * Math.PI) / 180);
  const minLon = Math.min(...points.map((p) => p[0]));
  const maxLon = Math.max(...points.map((p) => p[0]));
  const maxLat = Math.max(...lats);
  const scale = WIDTH / ((maxLon - minLon) * cos);
  const height = Math.round((maxLat - Math.min(...lats)) * scale);

  const snap = ([lon, lat]: Point): Point => [
    Math.round((lon - minLon) * cos * scale),
    Math.round((maxLat - lat) * scale),
  ];

  const paths = {} as Record<ProvinciaId, string>;
  /** Bounding box, and where the name goes: the centroid of the largest ring. */
  const boxes = {} as Record<ProvinciaId, [number, number, number, number]>;
  const labels = {} as Record<ProvinciaId, Point>;
  let kept = 0;

  for (const id of PROVINCIA_IDS) {
    let d = "";
    let biggest: Ring = [];
    const box: [number, number, number, number] = [
      Infinity,
      Infinity,
      -Infinity,
      -Infinity,
    ];
    for (const { ring } of rings.filter((r) => r.id === id)) {
      const out: Ring = [];
      for (const c of ring) {
        const p = snap(c);
        const last = out[out.length - 1];
        if (!last || last[0] !== p[0] || last[1] !== p[1]) out.push(p);
      }
      const first = out[0];
      const last = out[out.length - 1];
      if (out.length > 3 && first[0] === last[0] && first[1] === last[1]) {
        out.pop();
      }
      // Islets that quantise to a line, or to a speck under two square grid
      // units, have nothing left to fill.
      if (out.length < 3 || Math.abs(area(out)) < 2) continue;

      kept += out.length;
      if (Math.abs(area(out)) > Math.abs(area(biggest))) biggest = out;
      let [px, py] = out[0];
      d += `M${px} ${py}`;
      for (const [x, y] of out.slice(1)) {
        d += `l${x - px} ${y - py}`;
        px = x;
        py = y;
      }
      d += "Z";
      for (const [x, y] of out) {
        box[0] = Math.min(box[0], x);
        box[1] = Math.min(box[1], y);
        box[2] = Math.max(box[2], x);
        box[3] = Math.max(box[3], y);
      }
    }
    if (!d) throw new Error(`no geometry for ${id}`);
    paths[id] = d;
    boxes[id] = box;
    const [cx, cy] = centroid(biggest);
    labels[id] = [Math.round(cx), Math.round(cy)];
  }

  const body = {
    id: "argentina-geo",
    source: "Georef, datos.gob.ar (límites del IGN)",
    sourceUrl: SOURCE_PAGE,
    license: "CC-BY-4.0",
    generatedBy: "scripts/build-argentina-geo.ts",
    note: "CABA va unida a Buenos Aires, como en los datos de CAMMESA. El encuadre incluye las Islas Malvinas y deja fuera la Antártida Argentina y las islas del Atlántico Sur más orientales.",
    width: WIDTH,
    height,
    /** x = (lon - minLon) * kx ; y = (maxLat - lat) * ky */
    projection: {
      minLon,
      maxLat,
      kx: Number((cos * scale).toFixed(4)),
      ky: Number(scale.toFixed(4)),
    },
    provincias: paths,
    boxes,
    labels,
  };
  const text = `${JSON.stringify(body, null, 2)}\n`;
  console.log(
    `argentina-geo.json  ${WIDTH}×${height}  points ${points.length} → ${kept}  ${(text.length / 1024).toFixed(0)} KB`,
  );
  if (!process.argv.includes("--dry-run")) writeFileSync(OUT, text);
}

await main();
