#!/usr/bin/env bun
/**
 * Rebuilds the two country maps that keep the City of Buenos Aires apart:
 *
 *   src/content/shared/jurisdicciones-geo.json   the 24 jurisdictions
 *   src/content/shared/departamentos-geo.json    their departments
 *
 * Run: `bun scripts/build-departamentos-geo.ts`  (or `bun run data:departamentos-geo`)
 *      `--dry-run`   build and report without writing
 *
 * A one-off: borders do not move. It exists so the paths are reproducible.
 * Quantised, never simplified, for the reason `build-pba-geo.ts` gives.
 *
 * ── The City is drawn twice ───────────────────────────────────────────────
 * Once where it is, and once enlarged in the Atlantic beside the province. At
 * country scale it is a couple of pixels wide, and it is the extreme of most
 * rankings. Both copies are one path, so they shade and hover together. `guia`
 * is the frame around the enlarged copy and the line back to the real place.
 *
 * ── What is in the frame ──────────────────────────────────────────────────
 * The continent, Tierra del Fuego and the Islas Malvinas, as in the energy
 * atlas. The Antarctic sector and the South Atlantic islands further east would
 * shrink everything else to a third of the map.
 */
import { writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { jurisdiccionDe } from "../src/content/shared/jurisdicciones";

const here = path.dirname(fileURLToPath(import.meta.url));
const SHARED = path.join(here, "../src/content/shared");

/** Georef, datos.gob.ar: the IGN boundaries, generalised, CC BY 4.0. */
const SOURCE = "https://infra.datos.gob.ar/georef";

/** The 24 partidos of the Gran Buenos Aires: a zoom of its own. */
const GBA = [
  "06028", "06035", "06091", "06260", "06270", "06274", "06371", "06408",
  "06410", "06412", "06427", "06434", "06490", "06515", "06539", "06560",
  "06568", "06658", "06749", "06756", "06760", "06805", "06840", "06861",
]; // prettier-ignore

const CABA = "02";
/** How much larger the City's second copy is, and where its centre goes. */
const AUMENTO = 9;
const CENTRO_RECUADRO: Point = [-54.75, -36.6];

type Point = [number, number];
type Ring = Point[];
type Box = [number, number, number, number];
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

const inFrame = (ring: Ring): boolean =>
  ring.every(([lon, lat]) => lat > -56 && lon < -53);

const area = (ring: Ring): number =>
  Math.abs(
    ring.reduce((sum, [x1, y1], i) => {
      const [x2, y2] = ring[(i + 1) % ring.length];
      return sum + x1 * y2 - x2 * y1;
    }, 0) / 2,
  );

const boxOf = (points: Point[]): Box => {
  const xs = points.map((p) => p[0]);
  const ys = points.map((p) => p[1]);
  return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
};

async function features(file: string): Promise<Feature[]> {
  const res = await fetch(`${SOURCE}/${file}.geojson`);
  if (!res.ok) throw new Error(`${file} → HTTP ${res.status}`);
  return ((await res.json()) as { features: Feature[] }).features;
}

/** Grid points of a ring, without the ones that land on the previous one. */
function quantise(ring: Ring, snap: (p: Point) => Point): Ring {
  const out: Ring = [];
  for (const c of ring) {
    const p = snap(c);
    const last = out[out.length - 1];
    if (!last || last[0] !== p[0] || last[1] !== p[1]) out.push(p);
  }
  const [first, last] = [out[0], out[out.length - 1]];
  if (out.length > 3 && first[0] === last[0] && first[1] === last[1]) out.pop();
  return out;
}

const draw = (ring: Ring): string => {
  let [px, py] = ring[0];
  let d = `M${px} ${py}`;
  for (const [x, y] of ring.slice(1)) {
    d += `l${x - px} ${y - py}`;
    [px, py] = [x, y];
  }
  return `${d}Z`;
};

function build(all: Feature[], width: number, frame: Point[]) {
  const lats = frame.map((p) => p[1]);
  const lons = frame.map((p) => p[0]);
  const [minLat, maxLat] = [Math.min(...lats), Math.max(...lats)];
  const [minLon, maxLon] = [Math.min(...lons), Math.max(...lons)];
  const cos = Math.cos((((minLat + maxLat) / 2) * Math.PI) / 180);
  const scale = width / ((maxLon - minLon) * cos);
  const project = ([lon, lat]: Point): Point => [
    (lon - minLon) * cos * scale,
    (maxLat - lat) * scale,
  ];
  const round = ([x, y]: Point): Point => [Math.round(x), Math.round(y)];
  const real = (p: Point): Point => round(project(p));

  const ciudad = boxOf(
    all
      .filter((f) => f.properties.id.startsWith(CABA))
      .flatMap((f) => ringsOf(f).flat())
      .map(project),
  );
  const centro: Point = [
    (ciudad[0] + ciudad[2]) / 2,
    (ciudad[1] + ciudad[3]) / 2,
  ];
  const destino = project(CENTRO_RECUADRO);
  const ampliado = (p: Point): Point => {
    const [x, y] = project(p);
    return round([
      destino[0] + (x - centro[0]) * AUMENTO,
      destino[1] + (y - centro[1]) * AUMENTO,
    ]);
  };

  const paths: Record<string, string> = {};
  const points: Record<string, Point[]> = {};
  const recuadro: Point[] = [];
  let kept = 0;
  for (const f of [...all].sort((a, b) =>
    a.properties.id.localeCompare(b.properties.id),
  )) {
    const { id } = f.properties;
    const rings = ringsOf(f).filter(inFrame);
    let d = "";
    const copias = id.startsWith(CABA) ? [real, ampliado] : [real];
    for (const snap of copias) {
      for (const ring of rings) {
        const out = quantise(ring, snap);
        if (out.length < 3 || area(out) < 2) continue;
        kept += out.length;
        d += draw(out);
        if (snap === ampliado) recuadro.push(...out);
        else (points[id] ??= []).push(...out);
      }
    }
    if (d) paths[id] = d;
    else console.log(`  outside the frame: ${id} ${f.properties.nombre}`);
  }

  const aire = Math.round(width * 0.012);
  const [x0, y0, x1, y1] = boxOf(recuadro);
  const marco: Box = [x0 - aire, y0 - aire, x1 + aire, y1 + aire];
  const [cx, cy] = round(centro);
  const guia = `M${marco[0]} ${marco[1]}H${marco[2]}V${marco[3]}H${marco[0]}ZM${cx} ${cy}L${marco[0]} ${marco[1]}`;
  const lienzo = boxOf([
    ...Object.values(points).flat(),
    [marco[0], marco[1]],
    [marco[2], marco[3]],
  ]);
  const margen = Math.round(width * 0.006);
  const comoViewBox = ([a, b, c, e]: Box, aire: number) =>
    [a - aire, b - aire, c - a + 2 * aire, e - b + 2 * aire].join(" ");

  return { paths, points, guia, kept, marco, comoViewBox, viewBox: comoViewBox(lienzo, margen) }; // prettier-ignore
}

const META = {
  source: "Georef, datos.gob.ar (límites del IGN)",
  sourceUrl:
    "https://www.datos.gob.ar/dataset/jgm-servicio-normalizacion-datos-geograficos",
  license: "CC-BY-4.0",
  generatedBy: "scripts/build-departamentos-geo.ts",
};

function save(name: string, body: object): void {
  const text = `${JSON.stringify(body, null, 2)}\n`;
  console.log(`${name}  ${(text.length / 1024).toFixed(0)} KB`);
  if (!process.argv.includes("--dry-run")) {
    writeFileSync(path.join(SHARED, name), text);
  }
}

const [provincias, departamentos] = await Promise.all([
  features("provincias"),
  features("departamentos"),
]);
const frame = provincias.flatMap((f) => ringsOf(f).filter(inFrame).flat());

const pais = build(provincias, 2000, frame);
save("jurisdicciones-geo.json", {
  id: "jurisdicciones-geo",
  ...META,
  viewBox: pais.viewBox,
  guia: pais.guia,
  jurisdicciones: Object.fromEntries(
    Object.entries(pais.paths).map(([k, d]) => [jurisdiccionDe(k).id, d]),
  ),
});

// Finer than the country's grid: this map zooms to a province, and a partido
// next to the City is six kilometres across.
const detalle = build(departamentos, 6000, frame);
const zoom = (ids: string[]) =>
  detalle.comoViewBox(boxOf(ids.flatMap((id) => detalle.points[id])), 60);
const porProvincia = Map.groupBy(
  Object.keys(detalle.points),
  (id) => jurisdiccionDe(id).id,
);
save("departamentos-geo.json", {
  id: "departamentos-geo",
  ...META,
  viewBox: detalle.viewBox,
  guia: detalle.guia,
  zooms: {
    ...Object.fromEntries(
      [...porProvincia].map(([id, ids]) => [id, zoom(ids)]),
    ),
    caba: detalle.comoViewBox(detalle.marco, 0),
    gba: zoom(GBA),
  },
  gba: GBA,
  nombres: Object.fromEntries(
    departamentos
      .filter((f) => detalle.paths[f.properties.id])
      .map((f) => [f.properties.id, f.properties.nombre] as const)
      .sort((a, b) => a[0].localeCompare(b[0])),
  ),
  departamentos: detalle.paths,
});
console.log(`points kept: ${pais.kept} and ${detalle.kept}`);
