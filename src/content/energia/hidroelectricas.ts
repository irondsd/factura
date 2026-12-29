import "server-only";
import cammesa from "./data/cammesa-centrales.json";
import raw from "./data/cammesa-hidro.json";
import { GENERACION_FUENTE } from "./atlas";
import type { ProvinciaId } from "./provincias";

// The hydro plants of the atlas. CAMMESA has the capacity and the generation of
// each one but not its river, and prints the owner in a machine label that is
// often years old. This file adds the river, the company and the reader's name.
//
// «Grande» is CAMMESA's class and not a cut we make: it calls a dam «Hidráulica»
// or «Hidráulica renovable», and every total it prints follows that. The line is
// drawn at 50 MW with one exception, Nihuil III, which has 42 and is counted with
// the large ones.
//
// The two dams Argentina shares are counted as CAMMESA counts them, the
// Argentine part; `total` is the whole dam and is printed beside it.
//
// Refreshing: `bun run data:energia` rebuilds the two files. A hydro code with
// capacity that this table does not know stops the build here. Codes that only
// generate, with no capacity to their name (some 5 GWh a year in all), are left
// out of the list and stay in the country's totals.
//
// Rivers are from the state's catalogue of hydro projects (PLAHE,
// plahe.energia-argentina.com.ar), read on 2026-12-29. The companies change with
// the concessions, so they carry a date on the page (`OPERADORES_CONSULTADO`):
// - Comahue, since January 2026: https://www.argentina.gob.ar/node/488259
// - extended to 30 April 2027 at the latest (Decreto 1349/2026): Futaleufú,
//   Diamante, Juramento, Tucumán and Río Hondo
//   https://www.argentina.gob.ar/normativa/nacional/norma-432079/texto
// - Los Nihuiles, provisional: https://www.argentina.gob.ar/node/508593
// - Río Escondido: Resolución 324/2025
// - the rest: PLAHE and CAMMESA's own label.
// `empresa` is null where no source names it.
//
// Server-only, to keep CAMMESA's file out of the browser: client components get
// the rows as props.

type Hechos = {
  id: string;
  nombre: string;
  /** Written as a label: «Limay», «Canal San Martín». Null when no source says
   * which one. */
  rio: string | null;
  /** Who runs it. */
  empresa: string | null;
  codigos: readonly string[];
};

const dam = (
  id: string,
  nombre: string,
  rio: string | null,
  empresa: string | null,
  ...codigos: string[]
): Hechos => ({ id, nombre, rio, empresa, codigos });

const EDISON = "Edison Inversiones";
const BML = "BML Inversora";
const DIAMANTE = "Pampa Energía (HIDISA)";
const MENDOCINA = "Hidroelectricidad Mendocina (provisoria)";
const CEMPPSA = "CEMPPSA";
const AES = "AES Argentina";
const EPEC = "EPEC";
const EPSE = "EPSE";
const TUCUMAN = "Hidroeléctrica Tucumán";
const RIO_HONDO = "Hidroeléctrica Río Hondo";
const GEMSA = "Generadora Eléctrica Mendoza";
const AGUAS = "Aguas Rionegrinas";
const SIEYE = "SIEyE";
const TERCERO = "Tercero (Calamuchita)";
const GUAYMALLEN = "Canal Cacique Guaymallén";
const GRAN_MATRIZ = "Canal Gran Matriz San Martín";
const ALTO_VALLE = "Canal Principal del Alto Valle";

/** One plant a line. */
// prettier-ignore
const HECHOS: readonly Hechos[] = [
  dam("yacyreta", "Yacyretá", "Paraná", "Entidad Binacional Yacyretá", "YACYHI"),
  dam("piedra-del-aguila", "Piedra del Águila", "Limay", "Central Puerto", "PAGUHI"),
  dam("el-chocon", "El Chocón", "Limay", BML, "CHOCHI"),
  dam("alicura", "Alicurá", "Limay", EDISON, "ALICHI"),
  dam("salto-grande", "Salto Grande", "Uruguay", "Comisión Técnica Mixta de Salto Grande", "SGDEHIAR"),
  dam("rio-grande", "Río Grande", "Grande", EPEC, "RGDEHB"),
  dam("futaleufu", "Futaleufú", "Futaleufú", "Hidroeléctrica Futaleufú (Aluar)", "FUTAHI"),
  dam("planicie-banderita", "Planicie Banderita", "Neuquén", EDISON, "PBANHI"),
  dam("pichi-picun-leufu", "Pichi Picún Leufú", "Limay", "Pampa Energía", "PPLEHI"),
  dam("los-reyunos", "Los Reyunos", "Diamante", DIAMANTE, "LREYHB"),
  dam("agua-del-toro", "Agua del Toro", "Diamante", DIAMANTE, "ADTOHI"),
  dam("arroyito", "Arroyito", "Limay", BML, "ARROHI"),
  dam("los-caracoles", "Los Caracoles", "San Juan", EPSE, "CCOLHI"),
  dam("cacheuta", "Cacheuta", "Mendoza", CEMPPSA, "CACHHI"),
  dam("nihuil-2", "Nihuil II", "Atuel", MENDOCINA, "NIH2HI"),
  dam("cabra-corral", "Cabra Corral", "Juramento", AES, "CCORHI"),
  dam("nihuil-1", "Nihuil I", "Atuel", MENDOCINA, "NIH1HI"),
  dam("punta-negra", "Punta Negra", "San Juan", EPSE, "PNEGHI"),
  dam("casa-de-piedra", "Casa de Piedra", "Colorado", "Ente Ejecutivo Casa de Piedra", "CPIEHI"),
  dam("alvarez-condarco", "Álvarez Condarco", "Mendoza", CEMPPSA, "CONDHI"),
  dam("los-molinos-1", "Los Molinos I", "Los Molinos", EPEC, "LMO1HI"),
  dam("nihuil-3", "Nihuil III", "Atuel", MENDOCINA, "NIH3HI"),
  dam("florentino-ameghino", "Florentino Ameghino", "Chubut", "Hidroeléctrica Ameghino", "AMEGHI"),
  dam("quebrada-de-ullum", "Quebrada de Ullum", "San Juan", EPSE, "QULLHI"),
  dam("ullum", "Ullum", "San Juan", "Hidrotérmica San Juan (AES)", "ULLUHI"),
  dam("benjamin-reolin", "Benjamín Reolín", TERCERO, EPEC, "REOLHI"),
  dam("las-maderas", "Las Maderas", "De las Pavas", "Hidroeléctrica Las Maderas", "LMADHI"),
  dam("nihuil-4", "Nihuil IV", "Atuel", MENDOCINA, "NIH4HI"),
  dam("escaba", "Escaba", "Marapa", TUCUMAN, "ESCAHI"),
  dam("san-roque", "San Roque", "Suquía", EPEC, "SROQHI"),
  dam("rio-hondo", "Río Hondo", "Dulce", RIO_HONDO, "RHONHI"),
  dam("el-carrizal", "El Carrizal", "Tunuyán", CEMPPSA, "CARRHI"),
  dam("cassaffousth", "Cassaffousth", TERCERO, EPEC, "CASSHI"),
  dam("la-vina", "La Viña", "De los Sauces", EPEC, "LVINHI"),
  dam("pueblo-viejo", "Pueblo Viejo", "La Horqueta", TUCUMAN, "PVIEHI"),
  dam("el-tigre", "El Tigre", "Diamante", DIAMANTE, "ETIGHI"),
  dam("el-cadillal", "El Cadillal", "Salí", TUCUMAN, "CADIHI"),
  dam("cuesta-del-viento", "Cuesta del Viento", "Jáchal", EPSE, "CVIEHI"),
  dam("el-tunal", "El Tunal", "Juramento", AES, "TUNAHI"),
  dam("fitz-simon", "Fitz Simon", TERCERO, EPEC, "FSIMHI"),
  dam("los-divisaderos", "Los Divisaderos", "Colorado", "APELP", "DIVIHI"),
  dam("cacheuta-5", "Cacheuta V", "Mendoza", CEMPPSA, "CACVHI"),
  dam("salto-andersen", "Salto Andersen", "Colorado", AGUAS, "SANDHI"),
  dam("rio-escondido", "Río Escondido", "Escondido", "Hidden Lake", "RESCHI"),
  dam("rio-reyes", "Río Reyes", "Reyes", "EJSEDSA", "RREYHI"),
  dam("los-coroneles", "Los Coroneles", "Diamante", GEMSA, "COROHI"),
  dam("san-martin", "San Martín", "Mendoza", GEMSA, "SMARHI"),
  dam("lunlunta", "Lunlunta", "Canal San Martín", "EMESA", "LUNLHI"),
  dam("piedras-moras", "Piedras Moras", TERCERO, EPEC, "PMORHI"),
  dam("julian-romero", "Julián Romero", ALTO_VALLE, AGUAS, "ROMEHI"),
  dam("cipolletti", "Cipolletti", ALTO_VALLE, AGUAS, "CIPOHI"),
  dam("cespedes", "Céspedes", "Canal Matriz Sud (Valle Medio)", AGUAS, "CESPHI"),
  dam("los-molinos-2", "Los Molinos II", "Los Molinos", EPEC, "LMO2HI"),
  dam("la-calera", "La Calera", "Suquía", EPEC, "CAL2HI"),
  dam("general-roca", "General Roca", ALTO_VALLE, null, "GROCHI"),
  dam("los-quiroga", "Los Quiroga", "Dulce", RIO_HONDO, "LQUIHI"),
  dam("la-lujanita", "La Lujanita", "Mendoza", "SIRJ", "LUJAHI"),
  dam("tiburcio-benegas", "Tiburcio Benegas", GRAN_MATRIZ, null, "TBENHI"),
  dam("salto-de-la-loma", "Salto de la Loma", "Jáchal", SIEYE, "SALOHI", "SAL2HI"),
  dam("guaymallen-6", "Canal Guaymallén (salto 6)", GUAYMALLEN, null, "GUA6HI"),
  dam("guaymallen-7", "Canal Guaymallén (salto 7)", GUAYMALLEN, null, "GUA7HI"),
  dam("guaymallen-8", "Canal Guaymallén (salto 8)", GUAYMALLEN, null, "GUA8HI"),
  dam("guaymallen-11", "Canal Guaymallén (salto 11)", GUAYMALLEN, null, "GU11HI"),
  dam("cruz-del-eje", "Cruz del Eje", "Cruz del Eje", EPEC, "CEJEHI"),
  dam("cruz-del-eje-2", "Cruz del Eje II", "Cruz del Eje", EPEC, "CREJHI"),
  dam("lujan-de-cuyo", "Luján de Cuyo (hidro)", "Mendoza", "Central Térmica Mendoza", "LDCUHI"),
  dam("triple-salto", "Triple Salto", GRAN_MATRIZ, null, "TSAUHI"),
  dam("boca-del-rio", "Boca del Río", "De los Sauces", EPEC, "BRIOHI"),
  dam("san-guillermo", "San Guillermo", null, SIEYE, "SGUIHI"),
];

/** What the card on the map can say of the two dams the registry lists outside
 * CAMMESA's accounts. They are not in the list: nobody measures them there. */
const FUERA_DE_CAMMESA: Record<string, FichaHidro> = {
  "Urugua-í": { grande: true, rio: "Urugua-í", empresa: "Energía de Misiones" },
};

/** The day the companies were last checked. */
export const OPERADORES_CONSULTADO = "2026-12-29";

export type Binacional = {
  id: "yacyreta" | "salto-grande";
  /** The other country. */
  con: string;
  /** Capacity of the whole dam, MW. */
  total: number;
  fuente: string;
};

/** The dams Argentina shares, with the size of the whole dam.
 * Yacyretá: the footnote of CAMMESA's capacity sheet, which counts 1,550 MW as
 * the firm power available to Argentina out of 3,100 installed.
 * Salto Grande: 14 units, seven on each bank. */
export const BINACIONALES: readonly Binacional[] = [
  {
    id: "yacyreta",
    con: "Paraguay",
    total: 3100,
    fuente: raw.sourceUrl,
  },
  {
    id: "salto-grande",
    con: "Uruguay",
    total: 1890,
    fuente: "https://www.argentina.gob.ar/node/155182",
  },
];

type Medida = {
  mw?: number;
  mwh12?: number;
  provincia?: ProvinciaId;
  fuente?: string;
};
const MEDIDAS = cammesa.centrales as Record<string, Medida>;
const GRANDES = new Set(raw.centralesGrandes);

export const HIDRO_FETCHED = raw.fetched;

/** What the map's card says of a dam beyond what every plant has. */
export type FichaHidro = {
  /** CAMMESA counts it as large. */
  grande: boolean;
  rio: string | null;
  empresa: string | null;
  /** The whole dam, MW, when Argentina shares it. */
  total?: number;
};

export type Hidroelectrica = Hechos &
  FichaHidro & {
    provincia: ProvinciaId;
    /** Installed capacity, MW. */
    mw: number;
    /** Net generation over the last twelve months, MWh; null when CAMMESA
     * publishes none for the plant. */
    mwh12: number | null;
  };

const redondo = (v: number) => Math.round(v * 100) / 100;

export const HIDROELECTRICAS: readonly Hidroelectrica[] = HECHOS.map(
  (hechos) => {
    const partes = hechos.codigos.map((codigo) => {
      const medida = MEDIDAS[codigo];
      if (!medida) {
        throw new Error(`hidroelectricas.ts: CAMMESA has no ${codigo}`);
      }
      return medida;
    });
    const provincia = partes[0].provincia;
    if (!provincia) {
      throw new Error(`hidroelectricas.ts: ${hechos.id} has no province`);
    }
    const medidas = partes.flatMap(({ mwh12 }) =>
      mwh12 === undefined ? [] : [mwh12],
    );
    const total = BINACIONALES.find((b) => b.id === hechos.id)?.total;
    return {
      ...hechos,
      provincia,
      grande: GRANDES.has(hechos.codigos[0]),
      mw: redondo(partes.reduce((s, p) => s + (p.mw ?? 0), 0)),
      mwh12: medidas.length > 0 ? medidas.reduce((s, v) => s + v, 0) : null,
      ...(total ? { total } : {}),
    };
  },
).sort((a, b) => b.mw - a.mw || a.nombre.localeCompare(b.nombre, "es"));

const POR_CODIGO = new Map(
  HIDROELECTRICAS.flatMap((central) =>
    central.codigos.map((codigo) => [codigo, central] as const),
  ),
);

/** A new dam in the data is a dam with no name, river or company here. */
const SIN_FICHA = Object.entries(MEDIDAS)
  .filter(([codigo, m]) => m.fuente === "hidro" && !POR_CODIGO.has(codigo))
  .map(([codigo]) => codigo);
if (SIN_FICHA.length > 0) {
  throw new Error(`hidroelectricas.ts does not know ${SIN_FICHA.join(", ")}`);
}

/** By CAMMESA's plant code, or by name for a dam it does not count. One it
 * knows nothing about is small: the large ones are all listed by hand. */
export function fichaHidro(codigo: string | null, nombre: string): FichaHidro {
  const central = codigo ? POR_CODIGO.get(codigo) : undefined;
  if (!central) {
    return (
      FUERA_DE_CAMMESA[nombre] ?? { grande: false, rio: null, empresa: null }
    );
  }
  const { grande, rio, empresa, total } = central;
  return { grande, rio, empresa, ...(total ? { total } : {}) };
}

/** By month on the atlas's axis, MWh: the large dams, and all the rest. */
export const HIDRO_GRANDES: readonly number[] = raw.mwhGrandes;
export const HIDRO_CHICAS: readonly number[] = GENERACION_FUENTE.hidro.map(
  (total, i) => total - raw.mwhGrandes[i],
);
if (HIDRO_GRANDES.length !== GENERACION_FUENTE.hidro.length) {
  throw new Error(
    "cammesa-hidro.json and cammesa.json end in different months",
  );
}

/** Installed capacity at the end of each year; the last is up to the latest
 * month. */
export const HIDRO_POTENCIA_ANUAL: readonly {
  anio: number;
  grandes: number;
  chicas: number;
}[] = raw.potenciaAnual;
