#!/usr/bin/env bun
/**
 * Rebuilds the data behind the three internet pages:
 *
 *   src/content/investigaciones/data/internet.json              ENACOM, INDEC and M-Lab
 *   src/content/investigaciones/data/internet-localidades.json  the town search
 *   src/content/estadisticas/data/precio-internet.json          revenue, prices and IPC
 *
 * Run: `bun scripts/fetch-internet.ts`   (or `bun run data:internet`)
 *      `--dry-run`   download, check and report without writing
 *
 * ── The sources ───────────────────────────────────────────────────────────
 *   ENACOM, datos abiertos  connections by technology and by contracted speed,
 *                           for the country, the jurisdictions and the towns;
 *                           revenue of the sector. Quarterly.
 *   ENACOM, comparador      list and promotional prices around Buenos Aires.
 *   INDEC                   fixed and mobile connections by jurisdiction, with
 *                           the City inside the province. Monthly.
 *   M-Lab                   measured speed: monthly percentiles by province.
 *   INDEC, via datos.gob.ar the national IPC, to put pesos on one footing.
 *
 * ── The traps, each handled in `lib/internet.ts` ──────────────────────────
 * The town files carry no date. Their quarter is the one of the dated national
 * series, and the run stops unless both add up to the same total.
 * `link_indec` is unusable. Satellite carries a made-up speed. Speeds of zero
 * mean "not stated".
 *
 * ── Refreshing ────────────────────────────────────────────────────────────
 * Every quarter, about three months after it closes. ENACOM overwrites its
 * files. The comparator changes more often: the page prints its date.
 * Then read the pages again: each says which quarter it is about.
 */
import { writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { parquetReadObjects } from "hyparquet";
import geo from "../src/content/shared/departamentos-geo.json";
import {
  jurisdiccionDe,
  jurisdicciones,
} from "../src/content/shared/jurisdicciones";
import {
  clave,
  codigoProvincia,
  indiceDepartamentos,
  leerComparador,
  leerCsv,
  type Lugar,
  lugares,
  nombrePropio,
  numero,
  TECNOLOGIAS,
  totalDe,
} from "./lib/internet";
import { fromOrdinal, ordinal } from "./lib/quarters";
import { type Cell, readSheet, sheetNames } from "./lib/xlsx";

const here = path.dirname(fileURLToPath(import.meta.url));
const INVESTIGACIONES = path.join(here, "../src/content/investigaciones/data");
const ESTADISTICAS = path.join(here, "../src/content/estadisticas/data");

const ENACOM = "https://indicadores.enacom.gob.ar";
const INDEC =
  "https://www.indec.gob.ar/ftp/cuadros/sociedad/serie22_accesos_internet.xlsx";
const MLAB =
  "https://storage.googleapis.com/mlab-sandbox-iqb-us-central1/cache/v1";
const IPC =
  "https://apis.datos.gob.ar/series/api/series/?ids=148.3_INIVELNAL_DICI_M_26&format=json&limit=1000";

async function bajar(url: string): Promise<Buffer> {
  const res = await fetch(url, { headers: { "User-Agent": "Mozilla/5.0" } });
  if (!res.ok) throw new Error(`${url} → HTTP ${res.status}`);
  return Buffer.from(await res.arrayBuffer());
}
const enacom = async (archivo: string) =>
  leerCsv(
    (
      await bajar(`${ENACOM}/Files/DatosAbiertos/internet_${archivo}.csv`)
    ).toString("utf8"),
  );

const periodo = (f: Record<string, string>) => `${f.anio}Q${f.trimestre}`;
const suma = <T>(xs: readonly T[], de: (x: T) => number) =>
  xs.reduce((s, x) => s + de(x), 0);

const [
  tecPais,
  tecProv,
  penetracion,
  velocidad,
  velocidadProv,
  ingresos,
  tecLoc,
  velLoc,
  comparador,
  servicios,
  libro,
  ipcTexto,
] = await Promise.all([
  enacom("accesos_tecnologias"),
  enacom("accesos_tecnologias_provincias"),
  enacom("accesos_penetracion_provincias"),
  enacom("velocidad_media_descarga"),
  enacom("velocidad_media_descarga_provincias"),
  enacom("ingresos"),
  enacom("accesos_tecnologias_localidades"),
  enacom("accesos_velocidad_localidades"),
  bajar(`${ENACOM}/Precios/Comparador/internet`),
  bajar(`${ENACOM}/Precios/servicios`),
  bajar(INDEC),
  bajar(IPC),
]);

// ── ENACOM ────────────────────────────────────────────────────────────────

const ultimo = periodo(tecPais[tecPais.length - 1]);
const lista = lugares(tecLoc, velLoc, indiceDepartamentos(geo.nombres));
const total = suma(lista, (l) => totalDe(l.tec));
const totalPais = numero(tecPais[tecPais.length - 1].total);
if (total !== totalPais) {
  throw new Error(
    `the towns add up to ${total} and ${ultimo} is ${totalPais}: the files are of different quarters`,
  );
}

/** [connections, one per technology…, with a stated speed, of 100 Mbps or more] */
const fila = (ls: readonly Lugar[]): number[] => [
  suma(ls, (l) => totalDe(l.tec)),
  ...TECNOLOGIAS.map((t) => suma(ls, (l) => l.tec[t])),
  suma(ls, (l) => l.conVelocidad),
  suma(ls, (l) => l.rapidas),
];

const porProvincia = Map.groupBy(lista, (l) => l.provincia);
const enPeriodo = (filas: Record<string, string>[], p: string) =>
  new Map(
    filas
      .filter((f) => periodo(f) === p)
      .map((f) => [codigoProvincia(f.provincia), f]),
  );
const cadaCien = enPeriodo(penetracion, ultimo);
const contratada = enPeriodo(velocidadProv, ultimo);
const antes = fromOrdinal(ordinal(ultimo) - 12);
const fibraAntes = enPeriodo(tecProv, antes);
const fibraAhora = enPeriodo(tecProv, ultimo);

const porJurisdiccion = Object.fromEntries(
  jurisdicciones.map((j) => {
    const f = fila(porProvincia.get(j.indec) ?? []);
    const oficial = fibraAhora.get(j.indec)!;
    if (f[0] !== numero(oficial.total)) {
      throw new Error(`${j.nombre}: towns ${f[0]}, province ${oficial.total}`);
    }
    const previa = fibraAntes.get(j.indec)!;
    return [
      j.id,
      {
        accesos: f,
        cadaCienHogares: numero(
          cadaCien.get(j.indec)!.accesos_cada_100_hogares,
        ),
        /** Average contracted Mbps, satellite's made-up speed included. */
        contratada: numero(contratada.get(j.indec)!.Mbps),
        fibraAntes: Number(
          ((100 * numero(previa.fibra_optica)) / numero(previa.total)).toFixed(
            2,
          ),
        ),
      },
    ];
  }),
);

const porDepartamento = Object.fromEntries(
  [
    ...Map.groupBy(
      lista.filter((l) => l.departamento),
      (l) => l.departamento!,
    ),
  ]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([id, ls]) => [id, fila(ls)]),
);
const pueblos = lista.filter((l) => l.localidad);
const sinFibra = pueblos.filter((l) => l.tec.fibra === 0);

/** [name, department, jurisdiction, ...the numbers of `fila`] */
const filaPueblo = (l: Lugar) => [
  l.localidad!,
  clave(l.partido) === clave(l.localidad!) ? "" : nombrePropio(l.partido),
  jurisdiccionDe(l.provincia).id,
  ...fila([l]),
];
const mayores = (ls: readonly Lugar[], n: number) =>
  [...ls].sort((a, b) => totalDe(b.tec) - totalDe(a.tec)).slice(0, n);

// ── INDEC: fixed and mobile ───────────────────────────────────────────────

const MESES = [
  "Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio", "Julio", "Agosto",
  "Septiembre", "Octubre", "Noviembre", "Diciembre",
]; // prettier-ignore

function accesosIndec(hoja: Cell[][]) {
  const meses = hoja.findIndex((f) => f.includes("Enero"));
  const mesesFila = hoja[meses];
  let columna = -1;
  mesesFila.forEach((c, i) => {
    if (typeof c === "string" && MESES.includes(c.trim())) columna = i;
  });
  // The year is only on its January, so it is counted from the first one.
  const primero = Number(
    String(hoja[meses - 1].find((c) => /^\d{4}/.test(String(c)))).slice(0, 4),
  );
  const eneros = mesesFila
    .slice(0, columna + 1)
    .filter((c) => c === "Enero").length;
  const mes = MESES.indexOf(String(mesesFila[columna]).trim());
  const anio = primero + eneros - 1;
  // The same month of the first year, 2022: the year of the census.
  const hace = mesesFila.indexOf(mesesFila[columna]);
  if (hace < 0 || hace === columna) throw new Error("INDEC: one year only");
  const bloque = (titulo: string) => {
    const desde = hoja.findIndex((f) => f[0] === titulo);
    if (desde < 0) throw new Error(`INDEC: no block «${titulo}»`);
    const out: Record<string, [number, number]> = {};
    for (const f of hoja.slice(desde + 1)) {
      if (typeof f[0] !== "string" || f[0].startsWith("Jurisdicción")) {
        if (Object.keys(out).length === 24) break;
        continue;
      }
      const nombre = f[0].replace(/, Antártida.*$/, "");
      const id =
        nombre === "Total del país"
          ? "pais"
          : nombre.startsWith("Buenos Aires y")
            ? "buenos-aires-y-caba"
            : jurisdicciones.find((j) => clave(j.nombre) === clave(nombre))?.id;
      if (!id) throw new Error(`INDEC: unknown jurisdiction «${f[0]}»`);
      out[id] = [Number(f[hace]), Number(f[columna])];
      if (Object.keys(out).length === 24) break;
    }
    return out;
  };
  const moviles = bloque("Accesos móviles");
  const fijos = bloque("Accesos fijos");
  const periodoDe = (a: number) => `${a}-${String(mes + 1).padStart(2, "0")}`;
  return {
    desde: periodoDe(primero),
    hasta: periodoDe(anio),
    /** [mobile before, mobile now, fixed before, fixed now] */
    accesos: Object.fromEntries(
      Object.keys(moviles).map((id) => [id, [...moviles[id], ...fijos[id]]]),
    ),
  };
}
const indec = accesosIndec(
  readSheet(libro, sheetNames(libro).indexOf("Cuadro 5")),
);

// ── M-Lab: the three months of ENACOM's quarter ───────────────────────────

/** M-Lab writes ISO 3166-2 letters. */
const ISO: Record<string, string> = {
  B: "06", C: "02", K: "10", H: "22", U: "26", X: "14", W: "18", E: "30",
  P: "34", Y: "38", L: "42", F: "46", M: "50", N: "54", Q: "58", R: "62",
  A: "66", J: "70", D: "74", Z: "78", S: "82", G: "86", V: "94", T: "90",
}; // prettier-ignore

const [anioMedido, trimestre] = ultimo.split("Q").map(Number);
const mesesMedidos = [0, 1, 2].map((i) => (trimestre - 1) * 3 + i);
const marca = (m: number) =>
  `${new Date(Date.UTC(anioMedido, m, 1)).toISOString().slice(0, 10).replaceAll("-", "")}T000000Z`;
const medido = new Map<string, { mbps: number; pruebas: number }[]>();
for (const mes of mesesMedidos) {
  const archivo = await bajar(
    `${MLAB}/${marca(mes)}/${marca(mes + 1)}/downloads_by_country_subdivision1/data.parquet`,
  );
  const filas = (await parquetReadObjects({
    file: archivo.buffer.slice(
      archivo.byteOffset,
      archivo.byteOffset + archivo.byteLength,
    ) as ArrayBuffer,
    columns: [
      "country_code",
      "subdivision1_iso_code",
      "download_p50",
      "sample_count",
    ],
  })) as Record<string, unknown>[];
  for (const f of filas) {
    if (f.country_code !== "AR") continue;
    const codigo = ISO[String(f.subdivision1_iso_code)];
    if (!codigo) continue;
    const { id } = jurisdiccionDe(codigo);
    const previos = medido.get(id) ?? [];
    previos.push({
      mbps: Number(f.download_p50),
      pruebas: Number(f.sample_count),
    });
    medido.set(id, previos);
  }
}
/** The three monthly medians averaged by their tests: percentiles cannot be
 * pooled exactly without the tests themselves. */
const medidas = Object.fromEntries(
  jurisdicciones.map((j) => {
    const meses = medido.get(j.id);
    if (meses?.length !== 3)
      throw new Error(`M-Lab: ${j.nombre} misses a month`);
    const pruebas = suma(meses, (m) => m.pruebas);
    const mbps = suma(meses, (m) => m.mbps * m.pruebas) / pruebas;
    return [j.id, [Number(mbps.toFixed(1)), pruebas]];
  }),
);

// ── Prices ────────────────────────────────────────────────────────────────

const ipc = new Map(
  (
    JSON.parse(ipcTexto.toString("utf8")) as { data: [string, number][] }
  ).data.map(([f, v]) => [f.slice(0, 7), v]),
);
const ipcTrimestre = (p: string): number | null => {
  const [a, q] = p.split("Q").map(Number);
  const valores = [1, 2, 3].map((i) =>
    ipc.get(`${a}-${String((q - 1) * 3 + i).padStart(2, "0")}`),
  );
  return valores.every((v) => v !== undefined)
    ? Number((suma(valores, (v) => v!) / 3).toFixed(4))
    : null;
};
const ingreso = new Map(ingresos.map((f) => [periodo(f), numero(f.ingresos)]));
const mbps = new Map(velocidad.map((f) => [periodo(f), numero(f.Mbps)]));
const planes = leerComparador(comparador.toString("utf8"));
const fecha =
  /ltima actualizaci[^:]*:\s*(?:<[^>]+>\s*)*(\d{2})\/(\d{2})\/(\d{4})/.exec(
    servicios.toString("utf8"),
  );
if (!fecha) throw new Error("comparator: no update date");

// ── Out ───────────────────────────────────────────────────────────────────

const meta = {
  generatedBy: "scripts/fetch-internet.ts",
  fetched: new Date().toISOString().slice(0, 10),
};
const compacto = (value: unknown) =>
  `${JSON.stringify(value, null, 2).replace(
    /\[\s+([^[\]{}]*?)\s+\]/g,
    (_, inner: string) => `[${inner.replace(/\s*\n\s*/g, " ")}]`,
  )}\n`;
function guardar(archivo: string, cuerpo: string): void {
  console.log(
    `${path.basename(archivo)}  ${(cuerpo.length / 1024).toFixed(0)} KB`,
  );
  if (!process.argv.includes("--dry-run")) writeFileSync(archivo, cuerpo);
}

guardar(
  path.join(INVESTIGACIONES, "internet.json"),
  compacto({
    id: "internet",
    ...meta,
    periodo: ultimo,
    periodoAntes: antes,
    tecnologias: TECNOLOGIAS,
    localidades: {
      total: pueblos.length,
      sinFibra: sinFibra.length,
      accesosSinFibra: suma(sinFibra, (l) => totalDe(l.tec)),
      soloSatelite: pueblos.filter(
        (l) => l.tec.satelite > 0 && l.tec.satelite === totalDe(l.tec),
      ).length,
      accesosSinDepartamento: suma(
        lista.filter((l) => !l.departamento && l.provincia !== "02"),
        (l) => totalDe(l.tec),
      ),
    },
    ciudades: mayores(pueblos, 30).map(filaPueblo),
    ciudadesSinFibra: mayores(sinFibra, 12).map(filaPueblo),
    /** [quarter, fibra, cable, adsl, inalámbrico, satélite y otros] */
    serie: tecPais.map((f) => [
      periodo(f),
      ...["fibra_optica", "cablemodem", "adsl", "wireless", "otros"].map((c) =>
        numero(f[c]),
      ),
    ]),
    jurisdicciones: porJurisdiccion,
    departamentos: porDepartamento,
    indec,
    medido: {
      meses: mesesMedidos.map(
        (m) => `${anioMedido}-${String(m + 1).padStart(2, "0")}`,
      ),
      jurisdicciones: medidas,
    },
  }),
);

// Biggest first, so the search shows the city before the hamlet. A whole
// department has «*» where a town has its department. No names of fields: four
// thousand rows of them would be most of the file.
const buscables = [
  ...pueblos.map(filaPueblo),
  ...Object.entries(porDepartamento).map(([id, f]) => [
    (geo.nombres as Record<string, string>)[id],
    "*",
    jurisdiccionDe(id).id,
    ...f,
  ]),
].sort((a, b) => Number(b[3]) - Number(a[3]));
guardar(
  path.join(INVESTIGACIONES, "internet-localidades.json"),
  `[\n${buscables.map((f) => JSON.stringify(f)).join(",\n")}\n]\n`,
);

guardar(
  path.join(ESTADISTICAS, "precio-internet.json"),
  compacto({
    id: "precio-internet",
    ...meta,
    /** [quarter, revenue in thousands of pesos, connections, average
     * contracted Mbps, average IPC (Dec 2016 = 100) or null] */
    serie: tecPais.map((f) => {
      const p = periodo(f);
      return [p, ingreso.get(p)!, numero(f.total), mbps.get(p)!, ipcTrimestre(p)]; // prettier-ignore
    }),
    comparador: {
      actualizado: `${fecha[3]}-${fecha[2]}-${fecha[1]}`,
      planes,
    },
  }),
);

console.log(
  `${ultimo}: ${total} connections, ${pueblos.length} towns, ${Object.keys(porDepartamento).length} departments, ${planes.length} plans`,
);
