import "server-only";
import cammesa from "./data/cammesa-centrales.json";
import raw from "./data/cammesa-eolica.json";
import { INICIO_12 } from "./atlas";
import type { ProvinciaId } from "./provincias";

// The wind farms of the atlas. CAMMESA counts connections to the grid: one farm
// built in three stages is three plant codes with three names, sometimes under
// three companies of one group. A reader counts farms. This file is the bridge:
// which codes make up each farm, what its owner calls it, whose it is and since
// when it runs. Capacity and generation are always CAMMESA's, added up.
//
// The rule for grouping is the owner's: what the company presents as one wind
// farm is one row, even when CAMMESA measures its stages apart. The page states
// it, because it is what makes the count differ from other counts.
//
// `desde` is the year CAMMESA began to count the farm's capacity, not the year
// of its opening ceremony or of its last extension.
//
// Refreshing: `bun run data:energia` rebuilds the two files. A wind code this
// table does not know stops the build here; add it to its farm or as a new one.
//
// Read on 2026-12-26 and 27: genneia.com.ar, renovables.pcr.energy,
// centralpuerto.com, aluar.com.ar, pampa.com, ypfluz.com, aes and
// totalenergies press notes, and Global Energy Monitor's wiki (gem.wiki) for
// the rest. `empresa` is null where no source we trust names the owner.
//
// Server-only, to keep CAMMESA's file out of the browser: client components get
// the rows as props.

type Hechos = {
  id: string;
  nombre: string;
  /** Who runs it, or who owns it when nobody else is named. */
  empresa: string | null;
  /** Partido or departamento. */
  lugar: string;
  desde: number;
  codigos: readonly string[];
};

const farm = (
  id: string,
  nombre: string,
  empresa: string | null,
  lugar: string,
  desde: number,
  ...codigos: string[]
): Hechos => ({ id, nombre, empresa, lugar, desde, codigos });

const PCR = "PCR";
const GENNEIA = "Genneia";
const GOLDWIND = "Goldwind";
const YPF = "YPF Luz";
const PAMPA = "Pampa Energía";
const TOTAL = "TotalEnergies";
const CEPU = "Central Puerto";
const AES = "AES Argentina";

/** One farm a line. */
// prettier-ignore
const HECHOS: readonly Hechos[] = [
  farm("aluar", "Aluar", "Aluar", "Biedma", 2019, "ALU1EO", "ALUAEO", "FLECEO"),
  farm("mataco-san-jorge", "Mataco-San Jorge", PCR, "Tornquist", 2020, "SJMTEO", "MAT3EO", "MT32EO"),
  farm("madryn", "Madryn", GENNEIA, "Biedma", 2018, "PMA1EO", "PMA2EO"),
  farm("chubut-norte", "Chubut Norte", GENNEIA, "Biedma", 2018, "CHNOEO", "CHN2EO", "CHN3EO", "CHN4EO"),
  farm("trelew", "Trelew (Loma Blanca IV)", GENNEIA, "Rawson", 2013, "LOM4EO"),
  farm("rawson", "Rawson", GENNEIA, "Rawson", 2012, "RAW1EO", "RAW2EO", "RAW3EO"),
  farm("pomona", "Pomona", GENNEIA, "Avellaneda", 2019, "POM1EO", "POM2EO"),
  farm("villalonga", "Villalonga", GENNEIA, "Patagones", 2018, "VLONEO", "VLO2EO"),
  farm("la-elbita", "La Elbita", GENNEIA, "Tandil", 2024, "ELBIEO"),
  farm("vientos-de-necochea", "Vientos de Necochea", "Genneia y Centrales de la Costa Atlántica", "Necochea", 2020, "NEC1EO"),
  farm("loma-blanca-1", "Loma Blanca I", GOLDWIND, "Rawson", 2021, "LOM1EO"),
  farm("loma-blanca-2", "Loma Blanca II", GOLDWIND, "Rawson", 2020, "LOM2EO"),
  farm("loma-blanca-3", "Loma Blanca III", GOLDWIND, "Rawson", 2021, "LOM3EO"),
  farm("loma-blanca-6", "Loma Blanca VI", GOLDWIND, "Rawson", 2021, "LOM6EO"),
  farm("miramar", "Miramar", GOLDWIND, "General Alvarado", 2020, "MIRAEO"),
  farm("los-teros", "Los Teros", YPF, "Azul", 2020, "TEROEO", "TER2EO"),
  farm("general-levalle", "General Levalle", YPF, "Presidente Roque Sáenz Peña", 2024, "LEV1EO", "LEV2EO"),
  farm("canadon-leon", "Cañadón León", YPF, "Deseado", 2021, "LEONEO", "LEO1EO"),
  farm("manantiales-behr", "Manantiales Behr", YPF, "Escalante", 2018, "MANAEO"),
  farm("casa", "CASA", "YPF Luz y Cementos Avellaneda", "Olavarría", 2026, "CASAEO", "CAVEEO"),
  farm("bicentenario", "Bicentenario", PCR, "Deseado", 2019, "BICEEO", "BIC2EO"),
  farm("vivorata", "Vivoratá", PCR, "Mar Chiquita", 2023, "VIVOEO"),
  farm("san-luis-norte", "San Luis Norte", "PCR y ArcelorMittal Acindar", "Belgrano", 2023, "SLUNEO"),
  farm("olavarria", "Olavarría", "PCR y ArcelorMittal Acindar", "Olavarría", 2026, "OLA1EO"),
  farm("pampa-energia-2", "Pampa Energía II", PAMPA, "Bahía Blanca", 2019, "PAMEEO"),
  farm("pampa-energia-3", "Pampa Energía III", PAMPA, "Coronel Rosales", 2019, "BAHIEO"),
  farm("pampa-energia-4", "Pampa Energía IV", PAMPA, "Coronel Rosales", 2023, "PEP3EO", "PE32EO"),
  farm("pampa-energia-6", "Pampa Energía VI", PAMPA, "Bahía Blanca", 2024, "PEP6EO"),
  farm("arauco-2", "Arauco II (etapas 1 y 2)", PAMPA, "Arauco", 2020, "AR21EO"),
  farm("mario-cebreiro", "Mario Cebreiro (ex Corti)", TOTAL, "Bahía Blanca", 2018, "CORTEO"),
  farm("los-hercules", "Vientos Los Hércules", TOTAL, "Deseado", 2021, "LHEREO"),
  farm("malaspina", "Malaspina", TOTAL, "Florentino Ameghino", 2020, "MAL1EO"),
  farm("achiras", "Achiras", CEPU, "Río Cuarto", 2018, "ACHIEO"),
  farm("manque", "Manque", CEPU, "Río Cuarto", 2020, "MANQEO"),
  farm("los-olivos", "Los Olivos", CEPU, "Río Cuarto", 2020, "OLIVEO"),
  farm("la-castellana-1", "La Castellana I", CEPU, "Villarino", 2018, "LCASEO"),
  farm("la-castellana-2", "La Castellana II", CEPU, "Villarino", 2020, "LCA2EO"),
  farm("la-genoveva-1", "La Genoveva I", CEPU, "Bahía Blanca", 2020, "GNV1EO"),
  farm("la-genoveva-2", "La Genoveva II", CEPU, "Bahía Blanca", 2019, "GNV2EO"),
  farm("vientos-bonaerenses", "Vientos Bonaerenses (ex La Energética)", AES, "Tornquist", 2019, "ENE1EO", "EN1MEO", "VBONEO"),
  farm("vientos-neuquinos", "Vientos Neuquinos", AES, "Collón Curá", 2020, "NEU1EO"),
  farm("vientos-olavarria", "Vientos Olavarría", "Ternium", "Olavarría", 2025, "OLAVEO"),
  farm("la-rinconada", "La Rinconada", "Tenaris", "Olavarría", 2025, "RINCEO"),
  farm("buena-ventura", "Buena Ventura", "Tenaris", "Adolfo Gonzales Chaves", 2023, "BVENEO"),
  farm("garcia-del-rio", "García del Río", "Envision", "Bahía Blanca", 2019, "GRIOEO"),
  farm("vientos-del-secano", "Vientos del Secano", "Envision", "Villarino", 2020, "VSECEO"),
  farm("garayalde", "Garayalde", "Pan American Energy", "Florentino Ameghino", 2018, "GARAEO"),
  farm("kosten", "Kosten", "Grenergy", "Escalante", 2021, "KOSTEO"),
  farm("la-banderita", "La Banderita", "Grupo Frali", "Utracán", 2019, "BANDEO"),
  farm("diadema", "Diadema", "Hychico", "Escalante", 2011, "DIADEO", "DIA2EO"),
  farm("arauco", "Arauco", "Parque Eólico Arauco SAPEM", "Arauco", 2012, "ARAUEO", "ARA2EO", "AR22EO"),
  farm("el-tordillo", "El Tordillo", "Vientos de la Patagonia", "Escalante", 2013, "TORDEO"),
  farm("el-jume", "El Jume", null, "Ojo de Agua", 2017, "JUMEEO"),
  farm("necochea", "Necochea", "Sea Energy", "Necochea", 2010, "NECOEO"),
];

type Medida = {
  mw?: number;
  mwh12?: number;
  provincia?: ProvinciaId;
  fuente?: string;
};
const MEDIDAS = cammesa.centrales as Record<string, Medida>;
const HABILITACION = raw.habilitacion as Record<string, string>;

export const EOLICA_FETCHED = raw.fetched;

export type ParqueEolico = Hechos & {
  provincia: ProvinciaId;
  /** Installed capacity, MW. */
  mw: number;
  /** Net generation over the last twelve months, MWh. */
  mwh12: number;
  /** Capacity was added inside those twelve months, so they hold less than a
   * full year of the farm as it stands. */
  crecio: boolean;
};

const redondo = (v: number) => Math.round(v * 100) / 100;

export const EOLICOS: readonly ParqueEolico[] = HECHOS.map((hechos) => {
  const partes = hechos.codigos.map((codigo) => {
    const medida = MEDIDAS[codigo];
    if (!medida) throw new Error(`eolicos.ts: CAMMESA has no ${codigo}`);
    return medida;
  });
  const provincia = partes[0].provincia;
  if (!provincia) throw new Error(`eolicos.ts: ${hechos.id} has no province`);
  return {
    ...hechos,
    provincia,
    mw: redondo(partes.reduce((s, p) => s + (p.mw ?? 0), 0)),
    mwh12: partes.reduce((s, p) => s + (p.mwh12 ?? 0), 0),
    crecio: hechos.codigos.some(
      (codigo) => (HABILITACION[codigo] ?? "") >= INICIO_12,
    ),
  };
}).sort((a, b) => b.mw - a.mw);

const POR_CODIGO = new Map(
  EOLICOS.flatMap((parque) =>
    parque.codigos.map((codigo) => [codigo, parque] as const),
  ),
);

/** A new farm in the data is a farm with no name, owner or year here. */
const SIN_FICHA = Object.entries(MEDIDAS)
  .filter(([codigo, m]) => m.fuente === "eolica" && !POR_CODIGO.has(codigo))
  .map(([codigo]) => codigo);
if (SIN_FICHA.length > 0) {
  throw new Error(`eolicos.ts does not know ${SIN_FICHA.join(", ")}`);
}

/** By CAMMESA's plant code, the id a dot has on the map. */
export const eolicoPorCodigo = (codigo: string): ParqueEolico | undefined =>
  POR_CODIGO.get(codigo);

export const EOLICA_MW = redondo(EOLICOS.reduce((s, p) => s + p.mw, 0));

/** Installed wind capacity at the end of each year, from the first with any;
 * the last year is up to the latest month. */
export const EOLICA_POTENCIA_ANUAL: readonly { anio: number; mw: number }[] =
  raw.potenciaAnual.filter(({ mw }) => mw > 0);
