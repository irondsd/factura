/**
 * The parsing half of `fetch-internet.ts`: what ENACOM's files say, once their
 * mistakes are out of the way. Pure, so each trap below has a test.
 */
import { jurisdicciones } from "../../src/content/shared/jurisdicciones";

export const TECNOLOGIAS = [
  "fibra",
  "cable",
  "satelite",
  "inalambrico",
  "adsl",
  "otros",
] as const;
export type Tecnologia = (typeof TECNOLOGIAS)[number];

const POR_NOMBRE: Record<string, Tecnologia> = {
  "FIBRA OPTICA": "fibra",
  CABLEMODEM: "cable",
  SATELITAL: "satelite",
  WIRELESS: "inalambrico",
  WIMAX: "inalambrico",
  CELULAR: "inalambrico",
  ADSL: "adsl",
  "DIAL UP": "otros",
  OTROS: "otros",
};

/** Lowercase, no accents, no punctuation: what the sources agree on. */
export const clave = (s: string): string =>
  s
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9ºª]+/g, " ")
    .trim();

/** The department names ENACOM and the census write in their own way, keyed by
 * jurisdiction. The right-hand side is the name in the boundary file. */
const ALIAS: Record<string, string> = {
  "06|coronel de marina l rosales": "coronel de marina leonardo rosales",
  "22|1º de mayo": "1 de mayo",
  "38|doctor manuel belgrano": "dr manuel belgrano",
  "46|coronel felipe varela": "general felipe varela",
  "46|general angel v penaloza": "angel vicente penaloza",
  "46|general juan f quiroga": "general juan facundo quiroga",
  "46|general ocampo": "general ortiz de ocampo",
  "54|libertador grl san martin": "libertador general san martin",
  "58|catan lill": "catan lil",
  "66|grl jose de san martin": "general jose de san martin",
  "74|la capital": "juan martin de pueyrredon",
  "74|libertador grl san martin": "libertador general san martin",
  "86|juan f ibarra": "juan felipe ibarra",
};

/** Towns ENACOM still files under the department they used to belong to. */
const MUDADAS: Record<string, string> = {
  "06|chascomus|manuel j cobo est lezama": "06466",
  "94|rio grande|tolhuin": "94011",
};

/** Rows whose place is only "somewhere in this province", and the Antarctic
 * bases, which the map leaves out of its frame. */
const SIN_DEPARTAMENTO = new Set(["otros", "amba", "antartida argentina"]);

const CODIGO = new Map<string, string>(
  jurisdicciones.map((j) => [clave(j.nombre), j.indec]),
);
CODIGO.set("buenos aires", "06");
CODIGO.set("caba", "02");
CODIGO.set("ciudad de buenos aires", "02");
CODIGO.set("ciudad autonoma de buenos aires", "02");
CODIGO.set("tierra del fuego antartida e islas del atlantico sur", "94");

export function codigoProvincia(nombre: string): string {
  // Without the footnote mark some tables hang on a name: «Tierra del Fuego (2)».
  const codigo = CODIGO.get(clave(nombre.replace(/\(\d\)\s*$/, "")));
  if (!codigo) throw new Error(`unknown province «${nombre}»`);
  return codigo;
}

/** A town's name as it is written: ENACOM adds its railway station in
 * brackets, shouts some, and capitalises every «De». */
export function nombrePropio(nombre: string): string {
  let n = nombre
    .replace(/\s*\(Est\.? [^)]*\)/, "")
    .replace(/\s+/g, " ")
    .trim();
  if (n === n.toUpperCase() && /[A-Z]{2}/.test(n)) {
    n = n.toLowerCase().replace(/(?<=^|[\s(])\p{L}/gu, (l) => l.toUpperCase());
  }
  // «Villa La Angostura» keeps its article: only «De» and «Del» are safe, and
  // an article straight after one of them («De La», «De Los»).
  return n
    .replace(/(?<=\s)(De|Del)(?=\s)/g, (d) => d.toLowerCase())
    .replace(/(?<=\sde\s)(La|Las|Los)(?=\s)/g, (d) => d.toLowerCase());
}

/** Department codes by «jurisdiction|name», from the boundary file's names. */
export function indiceDepartamentos(
  nombres: Record<string, string>,
): Map<string, string> {
  return new Map(
    Object.entries(nombres).map(([id, nombre]) => [
      `${id.slice(0, 2)}|${clave(nombre)}`,
      id,
    ]),
  );
}

export function departamentoDe(
  indice: Map<string, string>,
  provincia: string,
  nombre: string,
): string | null {
  const k = `${provincia}|${clave(nombre)}`;
  return indice.get(k) ?? indice.get(`${provincia}|${ALIAS[k]}`) ?? null;
}

/** ENACOM's CSVs quote nothing and put no comma inside a field. A row that
 * breaks that would shift its columns, so the width is checked. */
export function leerCsv(texto: string): Record<string, string>[] {
  const [cabeza, ...filas] = texto.replace(/^﻿/, "").trim().split(/\r?\n/);
  const columnas = cabeza.split(",").map((c) => c.trim());
  return filas.map((fila) => {
    const celdas = fila.split(",");
    if (celdas.length !== columnas.length) {
      throw new Error(`expected ${columnas.length} columns: ${fila}`);
    }
    return Object.fromEntries(columnas.map((c, i) => [c, celdas[i].trim()]));
  });
}

/** Satellite connections carry one made-up speed instead of their own. */
export const VELOCIDAD_SATELITE = 226.5;

export type Lugar = {
  provincia: string;
  /** `null` when ENACOM does not say which department. */
  departamento: string | null;
  partido: string;
  /** `null` for a row that only says the department or the province. */
  localidad: string | null;
  tec: Record<Tecnologia, number>;
  /** Connections with a stated speed, satellite aside, and how many of those
   * are of 100 Mbps or more. */
  conVelocidad: number;
  rapidas: number;
};

/**
 * One entry per town, from the two town files.
 *
 * Towns are told apart by their names, never by `link_indec`: that code is 0 on
 * every «Otros» row in the country and wrong on some neighbourhoods of Mar del
 * Plata, which adds unrelated places together.
 *
 * The City of Buenos Aires is one entry. Only its satellite connections are
 * published by barrio, so a barrio would read as 100% satellite.
 */
export function lugares(
  tecnologias: Record<string, string>[],
  velocidades: Record<string, string>[],
  indice: Map<string, string>,
): Lugar[] {
  const todos = new Map<string, Lugar>();
  const lugar = (fila: Record<string, string>): Lugar => {
    const provincia = codigoProvincia(fila.provincia);
    const ciudad = provincia === "02";
    const partido = ciudad ? "Ciudad de Buenos Aires" : fila.partido;
    const nombre = ciudad
      ? "Ciudad de Buenos Aires"
      : fila.localidad.replace(/\s+/g, " ");
    const k = `${provincia}|${clave(partido)}|${clave(nombre)}`;
    const visto = todos.get(k);
    if (visto) return visto;
    const departamento = ciudad
      ? null
      : (MUDADAS[k] ?? departamentoDe(indice, provincia, partido));
    if (!ciudad && !departamento && !SIN_DEPARTAMENTO.has(clave(partido))) {
      throw new Error(`no department for «${partido}» (${fila.provincia})`);
    }
    const nuevo: Lugar = {
      provincia,
      departamento,
      partido,
      localidad: clave(nombre) === "otros" ? null : nombrePropio(nombre),
      tec: Object.fromEntries(TECNOLOGIAS.map((t) => [t, 0])) as Record<
        Tecnologia,
        number
      >,
      conVelocidad: 0,
      rapidas: 0,
    };
    todos.set(k, nuevo);
    return nuevo;
  };

  for (const fila of tecnologias) {
    const tec = POR_NOMBRE[fila.tecnologia.toUpperCase()];
    if (!tec) throw new Error(`unknown technology «${fila.tecnologia}»`);
    lugar(fila).tec[tec] += numero(fila.accesos);
  }
  for (const fila of velocidades) {
    const mbps = numero(fila.velocidad);
    if (mbps === 0 || mbps === VELOCIDAD_SATELITE) continue;
    const l = lugar(fila);
    l.conVelocidad += numero(fila.accesos);
    if (mbps >= 100) l.rapidas += numero(fila.accesos);
  }
  return [...todos.values()];
}

export function numero(texto: string): number {
  const n = Number(texto);
  if (texto === "" || !Number.isFinite(n)) {
    throw new Error(`not a number: «${texto}»`);
  }
  return n;
}

export const totalDe = (tec: Record<Tecnologia, number>): number =>
  TECNOLOGIAS.reduce((s, t) => s + tec[t], 0);

export type Plan = {
  velocidad: string;
  empresa: string;
  plan: string;
  lista: number;
  promo: number | null;
  meses: string | null;
};

const ENTIDADES: Record<string, string> = {
  "&oacute;": "ó",
  "&amp;": "&",
  "&nbsp;": " ",
};
const texto = (html: string) =>
  html
    .replace(/<[^>]+>/g, " ")
    .replace(/&#(\d+);/g, (_, n: string) => String.fromCodePoint(Number(n)))
    .replace(/&\w+;/g, (e) => ENTIDADES[e] ?? e)
    .replace(/\s+/g, " ")
    .trim();

const pesos = (s: string): number | null =>
  /\d/.test(s) ? numero(s.replace(/[^\d,]/g, "").replace(",", ".")) : null;

/** The plans of ENACOM's comparator, which prints one tab per speed. A plan
 * counts once, under the first tab that has it: the 2000 Mbps tab repeats the
 * plans of 1000 Mbps. */
export function leerComparador(html: string): Plan[] {
  const vistos = new Set<string>();
  const nombres = new Map(
    [
      ...html.matchAll(
        /data-bs-target="#([\w-]+)"[^>]*>\s*([^<]+?)\s*<\/button>/g,
      ),
    ].map((m) => [m[1], m[2]]),
  );
  return html
    .split(/<div class="tab-pane[^"]*" id="/)
    .slice(1)
    .flatMap((panel) => {
      const velocidad = nombres.get(panel.slice(0, panel.indexOf('"')));
      if (!velocidad) throw new Error("comparator: a tab without a name");
      return panel
        .split("<div class='card'>")
        .slice(1)
        .map((tarjeta) => {
          const campos = new Map(
            [
              ...tarjeta.matchAll(
                /<div class='label-tooltip'[^>]*>([\s\S]*?)<\/div>\s*<div class='value'>([\s\S]*?)<\/div>/g,
              ),
            ].map((m) => [texto(m[1]), texto(m[2])]),
          );
          const lista = pesos(campos.get("Abono nominal") ?? "");
          const plan = campos.get("Plan");
          const empresa =
            /card-header'>([\s\S]*?)<\/div>/.exec(tarjeta)?.[1] ?? "";
          if (!lista || !plan || !empresa) {
            throw new Error(
              "comparator: a plan without company, name or price",
            );
          }
          const meses = campos.get("Meses de Promoción");
          return {
            velocidad,
            empresa: texto(empresa),
            plan,
            lista,
            promo: pesos(campos.get("Abono promocional") ?? "") || null,
            meses: !meses || meses === "N/D" ? null : meses,
          };
        })
        .filter((p) => {
          const k = `${p.empresa}|${p.plan}`;
          return !vistos.has(k) && vistos.add(k);
        });
    });
}
