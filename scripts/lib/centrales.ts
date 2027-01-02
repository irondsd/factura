/**
 * Reading the Secretaría de Energía plant registry — the pure half of
 * `scripts/fetch-centrales.ts`.
 *
 * The registry is where the coordinates are. Its names are not fit to print:
 * most are CAMMESA's 15-character machine labels ("ENSE. BARRAGAN",
 * "CT TIMBUES(GSMA", "RAWSONII ENARSA"), a dozen plants share the name of the
 * company that runs them, and one is mis-encoded. `nombreCentral` turns the
 * regular ones into readable names by rule and takes the rest from a table.
 */
import {
  FUENTE_POR_CODIGO,
  TERMICA_POR_CODIGO,
  TERMICAS,
  type Fuente,
  type Termica,
} from "../../src/content/energia/fuentes";
import {
  provinciaPorAlias,
  type ProvinciaId,
} from "../../src/content/energia/provincias";

/** RFC 4180, because the geometry column is quoted JSON full of commas. */
export function parseCsv(text: string): Record<string, string>[] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let quoted = false;
  const source = text.replace(/^﻿/, "");
  for (let i = 0; i < source.length; i++) {
    const c = source[i];
    if (quoted) {
      if (c !== '"') field += c;
      else if (source[i + 1] === '"') field += source[++i];
      else quoted = false;
    } else if (c === '"') quoted = true;
    else if (c === ",") {
      row.push(field);
      field = "";
    } else if (c === "\n") {
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
    } else if (c !== "\r") field += c;
  }
  if (field || row.length) rows.push([...row, field]);
  const [header, ...body] = rows;
  return body
    .filter((r) => r.length === header.length)
    .map((r) => Object.fromEntries(header.map((name, i) => [name, r[i]])));
}

/** Names no rule can recover, by CAMMESA code. Only plants whose identity is
 * settled by the code, the operator and the site; anything doubtful keeps the
 * registry's wording. */
const NOMBRE_POR_CODIGO: Record<string, string> = {
  YACYHI: "Yacyretá",
  COST: "Costanera",
  PAGUHI: "Piedra del Águila",
  CHOCHI: "El Chocón",
  GEBA: "Genelba",
  ALICHI: "Alicurá",
  SGDEHIAR: "Salto Grande",
  EBAR: "Ensenada Barragán",
  GBEL: "Manuel Belgrano",
  AESP: "AES Paraná",
  TIMB: "Timbúes (San Martín)",
  VOBL: "Vuelta de Obligado",
  LDLA: "Loma de la Lata",
  RGDEHB: "Río Grande",
  ATUC: "Atucha I",
  ATU2: "Atucha II",
  TAND: "Termoandes",
  BBLA: "Luis Piedrabuena",
  BBLM: "Luis Piedrabuena (motores)",
  FUTAHI: "Futaleufú",
  CAPE: "Capex (Agua del Cajón)",
  BRCH: "El Bracho",
  PBANHI: "Planicie Banderita",
  BLOP: "Brigadier López",
  SMTU: "San Miguel de Tucumán",
  TER6: "Terminal 6",
  GUEM: "Güemes",
  MMAR: "Modesto Maranzana",
  PPLEHI: "Pichi Picún Leufú",
  BSAS: "Costanera (ciclo Buenos Aires)",
  ROJO: "General Rojo",
  VMA2: "Villa María",
  BRKE: "Barker",
  PPNO: "Pluspetrol Norte",
  MATE: "Matheu",
  ANCHFV: "Anchoris",
  SANRFV: "San Rafael",
  ELBIEO: "La Elbita",
  // Wind farms, by the name their owner gives them. The sources are listed in
  // `src/content/energia/eolicos.ts`.
  VIVOEO: "Vivoratá",
  ENE1EO: "Vientos Bonaerenses I",
  EN1MEO: "Vientos Bonaerenses II",
  CASAEO: "CASA (YPF Luz)",
  CAVEEO: "CASA (Cementos Avellaneda)",
  BVENEO: "Buena Ventura",
  PAMEEO: "Pampa Energía II",
  BAHIEO: "Pampa Energía III",
  PEP3EO: "Pampa Energía IV",
  PE32EO: "Pampa Energía IV (etapa 2)",
  VSECEO: "Vientos del Secano",
  RINCEO: "La Rinconada",
  GNV1EO: "La Genoveva I",
  GNV2EO: "La Genoveva II",
  SJMTEO: "Mataco-San Jorge",
  MAT3EO: "Mataco-San Jorge (ampliación)",
  NEC1EO: "Vientos de Necochea",
  NECOEO: "Necochea",
  VLO2EO: "Villalonga II",
  LHEREO: "Vientos Los Hércules",
  MANAEO: "Manantiales Behr",
  ARAUEO: "Arauco I",
  ARA2EO: "Arauco I (etapa 2)",
  AR21EO: "Arauco II (etapas 1 y 2)",
  AR22EO: "Arauco II (etapas 3 y 4)",
  DIADEO: "Diadema I",
  RAW3EO: "Rawson III",
  // The registry calls this solar plant in Salta «La Genoveva II», which is a
  // wind farm of the same company in Buenos Aires.
  SCARFV: "San Carlos",
  LMOLFV: "Malargüe",
  TOC3FV: "Tocota III",
  // Solar farms, by the name their owner gives them. The sources are listed in
  // `src/content/energia/solares.ts`.
  CAU1FV: "Cauchari I",
  CAU2FV: "Cauchari II",
  CAU3FV: "Cauchari III",
  CHA1FV: "La Corzuela I (Charata)",
  CHA2FV: "La Corzuela II (Charata)",
  CHA3FV: "La Corzuela III (Charata)",
  ULN1FV: "Ullum I",
  ULN2FV: "Ullum II",
  ULL3FV: "Ullum III",
  ULL4FV: "Ullum IV",
  UL42FV: "Ullum IV (ampliación)",
  SULLFV: "Sierras de Ullum",
  CALOFV: "Caldenes del Oeste",
  CUM3FV: "La Cumbre III",
  IGLEFV: "Iglesia-Estancia Guañizuil",
  CHI1FV: "Chimbera I",
  HON1FV: "Cañada Honda I",
  HON2FV: "Cañada Honda II",
  HON3FV: "Cañada Honda III",
  TINOFV: "Tinogasta I",
  SLV2FV: "La Salvación (etapa 2)",
  SANDFV: "Solar de los Andes",
  SPUNFV: "Solares de la Punta",
  ALGRFV: "Algarrobo",
  CHEPFV: "Chepes",
  PASIFV: "PASIP",
  HSR2FV: "Helios Santa Rosa II",
  CARPFV: "Carport Rosario",
  FIATFV: "Stellantis Córdoba",
  LEV1EO: "General Levalle I",
  LEV2EO: "General Levalle II",
  PMA1EO: "Madryn I",
  PMA2EO: "Madryn II",
  LOM1EO: "Loma Blanca I",
  LOM2EO: "Loma Blanca II",
  LOM3EO: "Loma Blanca III",
  LOM4EO: "Trelew (Loma Blanca IV)",
  LOM6EO: "Loma Blanca VI",
  RAW1EO: "Rawson I",
  RAW2EO: "Rawson II",
  VLONEO: "Villalonga",
  // Dams the registry names in CAMMESA's shorthand, by the name in the state's
  // catalogue of hydro projects (plahe.energia-argentina.com.ar).
  CONDHI: "Álvarez Condarco",
  CCOLHI: "Los Caracoles",
  NIH1HI: "Nihuil I",
  NIH2HI: "Nihuil II",
  NIH3HI: "Nihuil III",
  NIH4HI: "Nihuil IV",
  LMO1HI: "Los Molinos I",
  LMO2HI: "Los Molinos II",
  QULLHI: "Quebrada de Ullum",
  LMADHI: "Las Maderas",
  CARRHI: "El Carrizal",
  CASSHI: "Cassaffousth",
  CADIHI: "El Cadillal",
  CAL2HI: "La Calera",
  LUJAHI: "La Lujanita",
  TSAUHI: "Triple Salto",
  SAL2HI: "Salto de la Loma II",
  // Two machines on one dam. The registry gives the first the name of the
  // company that runs it.
  CEJEHI: "Cruz del Eje",
  CREJHI: "Cruz del Eje II",
  SGUIHI: "San Guillermo",
  CRIV: "Comodoro Rivadavia",
  SAL2: "Salto II",
  ELEP: "Electropatagonia",
  SERT: "Río Tercero II",
  LUJB: "Luján II",
  PILB: "Pilar (Buenos Aires)",
  ENSE: "Cogeneración Ensenada",
  ARGE: "Argener",
  ALUAEO: "Aluar (autogeneración)",
  CORTEO: "Mario Cebreiro (ex Corti)",
  SLUNEO: "San Luis Norte",
  LRIOFV: "360 Energy La Rioja",
  LRI2FV: "360 Energy La Rioja II",
  LRI3FV: "360 Energy La Rioja III",
  HON4FV: "360 Energy Cañada Honda IV",
  PEP6EO: "Pampa Energía VI",
  ZAPA: "Zappalorto",
  SHELL: "Shell Dock Sud",
  // Two plants in one town under one name, and names the registry cuts short.
  VMAR: "Villa María (EPEC)",
  LRID: "La Rioja (motores)",
  ANCH: "Anchoris",
  JUAR: "Ingeniero Juárez",
  LPLC: "La Plata (cogeneración YPF)",
};

/** Words the capitals lost their accent in. */
const ACENTOS: Record<string, string> = {
  rio: "río",
  cañadon: "cañadón",
  cordoba: "córdoba",
  tucuman: "tucumán",
  neuquen: "neuquén",
  nicolas: "nicolás",
  lujan: "luján",
  bahia: "bahía",
  frias: "frías",
  peña: "peña",
  saenz: "sáenz",
  martin: "martín",
  angela: "ángela",
  maria: "maría",
  oran: "orán",
  energia: "energía",
  termica: "térmica",
  eolico: "eólico",
  julian: "julián",
  reolin: "reolín",
  medanito: "medanito",
  piran: "pirán",
  pirane: "pirané",
  arbol: "árbol",
  hercules: "hércules",
  colon: "colón",
  guañizuil: "guañizuil",
  cacheuta: "cacheuta",
  junin: "junín",
  capitan: "capitán",
  fiambala: "fiambalá",
  tamberias: "tamberías",
  salvacion: "salvación",
  generacion: "generación",
  cogeneracion: "cogeneración",
  electrica: "eléctrica",
};

/** What the rules leave half-done: abbreviations cut at fifteen characters,
 * lost accents, a province glued to the town. Keyed by the name the rules
 * produce, because a third of these plants have no code to key on. */
const RETOQUES: Record<string, string> = {
  "Aceros Parana": "Aceros Paraná",
  "AG Cementos Avellaneda S. Luis": "Cementos Avellaneda (San Luis)",
  "Alte Brown": "Almirante Brown",
  "Autoprod.Shell": "Shell",
  "Biogas San Martín Norte III d": "San Martín Norte III D",
  "Capitán Sarmien": "Capitán Sarmiento",
  "Colón Bsas": "Colón",
  "Ecoenerg Cerri": "Ecoenergía Cerri",
  "Energetica I": "La Energética I",
  "Energetica I fase 2": "La Energética I (fase 2)",
  "Ensenada. Brs": "Ensenada (biogás)",
  "Mar de Ajo": "Mar de Ajó",
  "Motores Costane": "Costanera (motores)",
  "Pacuca Bio Energia. Roque Perez. Bsas": "Pacuca (Roque Pérez)",
  "S.Miguel N": "San Miguel Norte",
  "S.Vicente Bsas": "San Vicente",
  "San Pedro Bsas": "San Pedro",
  "Vientos Olavarria": "Vientos Olavarría",
  Zarate: "Zárate",
  Catamarc: "Catamarca",
  "El Peñon": "El Peñón",
  Fiambala: "Fiambalá",
  "INTA Catam": "INTA Catamarca",
  "P.Ind.Cat": "Parque Industrial Catamarca",
  "Parque Fotov.Amanecer IV": "Amanecer IV",
  "Barranq. Distri": "Barranqueras",
  "Biomasa Unitan. Puerto Tirol": "Unitán (Puerto Tirol)",
  "L.Palmas": "Las Palmas",
  "P.Roca Chaco": "Presidencia Roca",
  "S.Mart. Chaco": "San Martín (Chaco)",
  "V.Angela": "Villa Ángela",
  "Cerro Condor": "Cerro Cóndor",
  "F. Ameghino": "Florentino Ameghino",
  MALASPINA1: "Malaspina I",
  "Benjamin Reolín": "Benjamín Reolín",
  "Bio R.Cuarto 1": "Bio Río Cuarto 1",
  "Bio R.Cuarto 2": "Bio Río Cuarto 2",
  "Biogas Bell Ville": "Biogás Bell Ville",
  "Biogeneradora Santa Catalina. Córdoba": "Santa Catalina",
  "Cura Brochero REN2": "Cura Brochero (RenovAr)",
  "Dean Funes": "Deán Funes",
  "FCA Automobiles Arg": "FCA Automobiles",
  "Generación Mediterranea Autoge": "Generación Mediterránea",
  "La Vinia": "La Viña",
  "Prodeman Bioenergia": "Prodeman Bioenergía",
  "V.De María R Se Mat": "Villa de María de Río Seco",
  "V.De María R Se Ren": "Villa de María de Río Seco (RenovAr)",
  Itati: "Itatí",
  "Paso de la Patr": "Paso de la Patria",
  "Sta Rosa Corr": "Santa Rosa (motores)",
  "La Paz E.Rios": "La Paz",
  "S.Salvador Erio": "San Salvador",
  "Viale E. Ríos": "Viale",
  "Ingeniero Juarez": "Ingeniero Juárez",
  Juarez: "Juárez",
  "Lag. Blanca": "Laguna Blanca",
  "Lib. San Martín": "Libertador San Martín",
  "Ab Energia. 25 de Mayo . la Pampa": "AB Energía (25 de Mayo)",
  "Jaguel del Monte": "Jagüel del Monte",
  "Medanito Pampetrol Sapem AG": "El Medanito (Pampetrol)",
  Realico: "Realicó",
  "360 Energy Fv": "360 Energy",
  "E. Ren. las Lomas": "Las Lomas",
  "L.Rioja Sur": "La Rioja Sur",
  "Aconcagua Energía Autogener": "Aconcagua Energía",
  "C.H.Cacheuta": "Cacheuta",
  "H Guaym. Slto 6": "Canal Guaymallén (salto 6)",
  "H Guaym. Slto 8": "Canal Guaymallén (salto 8)",
  "H Tib. Benegas": "Tiburcio Benegas",
  "Helios Santa Rosa Pv": "Helios Santa Rosa",
  "L.D.Cuyo En": "Luján de Cuyo (hidro)",
  "Ls Coroneles": "Los Coroneles",
  "Lujanita En": "Lujanita",
  "Salto 11 Canal Cacique Guaymallen": "Canal Guaymallén (salto 11)",
  "Salto 7 Canal Cacique Guaymallen": "Canal Guaymallén (salto 7)",
  "A.D.Vall": "Aristóbulo del Valle",
  "A.P. Pto Piray": "Alto Paraná (Puerto Piray)",
  "AG Pto Esperanz": "Puerto Esperanza",
  "L N Alem": "Leandro N. Alem",
  "Ppel Misionero": "Papel Misionero",
  "Pta Celulosa": "Celulosa",
  "AG. Lomitas": "Las Lomitas (autogeneración)",
  "Agua del Cajon": "Agua del Cajón",
  "Ftv Cutral Co": "Cutral Co",
  "Loma de la Lata Motores": "Loma de la Lata (motores)",
  Cespedes: "Céspedes",
  "El Cain": "El Caín",
  "H Río Escondido": "Río Escondido",
  "Smartin Tabacal": "San Martín del Tabacal",
  "C.Hond 1": "Cañada Honda 1",
  "C.Hond 2": "Cañada Honda 2",
  "Cañada Honda 3-": "Cañada Honda 3",
  "Cta. del Viento": "Cuesta del Viento",
  "S.Juan I": "San Juan I",
  "S.Juan I-Epse": "San Juan I (EPSE)",
  "Salto d la Loma": "Salto de la Loma",
  "Sarmiento Sj": "Sarmiento",
  Tamberias: "Tamberías",
  "Ullum 4 (Ampliacion Mater)": "Ullum 4 (ampliación)",
  "Cb Yanquetruz": "Yanquetruz",
  "Pque Fotov.La Cumbre 3": "La Cumbre 3",
  "S. de la Punta": "Solar de la Punta",
  "Cañadon Leon (ampliacion)": "Cañadón León (ampliación)",
  "Cañadón Leon": "Cañadón León",
  "Del Bicentenario II": "Bicentenario II",
  "YPF los Perales": "Los Perales (YPF)",
  "Arroyo Seco Cogeneración Gmed": "Arroyo Seco (cogeneración)",
  "Avellaneda. Santa Fe": "Avellaneda",
  "Cañada de Gomez": "Cañada de Gómez",
  "LDC Argentina Sa Ex(L.Dreyfus)": "Louis Dreyfus",
  "Molinos Autog": "Molinos (autogeneración)",
  Perez: "Pérez",
  "Renova Albanesi": "Renova",
  "Rufino Sta Fe": "Rufino",
  "V. Tuerto": "Venado Tuerto",
  "Venado Tuerto. Bg. Seeds Energy": "Venado Tuerto (biogás)",
  "Bandera Distrib": "Bandera",
  "Indep 2 Etap 1": "Independencia 2 (etapa 1)",
  "Indep 2 Etap 2": "Independencia 2 (etapa 2)",
  "Ing.Sta.Barbara": "Ingenio Santa Bárbara",
};

const MENORES = new Set(["de", "del", "la", "las", "los", "el", "y", "e", "d"]);
const SIGLAS = new Set([
  "YPF",
  "AES",
  "EPEC",
  "FCA",
  "LDC",
  "INTA",
  "EPSE",
  "CABA",
  "AG",
  "DI",
  "MM",
]);

/** The words that only repeat what the card already says — the kind of plant —
 * or name the auction or the state company that contracted it. */
const PREFIJOS =
  /^(?:parque\s+(?:e[oó]lico|solar|fotov\w*\.?)|(?:pque|pta|planta|proyecto)\.?\s+(?:solar|fotov\w*\.?)(?:\s+solar)?|p\.?\s*e[oó]lico|e[oó]lico|p\.?\s?a\.?\s?h\.?|c\.\s?fotov\.|p\.\s?s\.?\s?f\.\s?v\.?|p\.?\s?[se]\.?|c\.?\s?t\.?\s?b\.?\s?(?:g|m|rs)\.?|c\.?\s?[thg]\.?|biogas\s+ct(?:bg)?\.?|central\s+t[eé]rmica|bm)(?=\s)\s*/i;
const SUFIJOS =
  /\s*(?:\(MATER\)|\bMATER|\bRen\s?2|\bENARSA?|\bENARS|\bENAR|\bENA|\bDELIV(?:ER)?|\bSECCO|\bS\.\s?A\.(?:\s?I\.\s?C\.)?|\bS\.A\.U|\bSA|\bFOTOVO?)\s*\.?$/;

export function nombreCentral(raw: string, code: string): string {
  const fixed = NOMBRE_POR_CODIGO[code];
  if (fixed) return fixed;

  let name = raw
    // The one mis-encoded row: UTF-8 "Í" read as Latin-1, second byte lost.
    .replace(/^URUGUA-Ã.*$/, "Urugua-í")
    .replace(/\s+/g, " ")
    .trim();
  for (let before = ""; before !== name; ) {
    before = name;
    const shorter = name
      .replace(PREFIJOS, "")
      .replace(SUFIJOS, "")
      .replace(/^[.\s]+|[.\s]+$/g, "")
      .trim();
    if (shorter.length > 2) name = shorter;
  }
  const words = name.split(" ").map((word, i) => {
    const bare = word.replace(/[().,]/g, "");
    if (/^[IVX]+$/.test(bare) || SIGLAS.has(bare) || /\d/.test(bare)) {
      return word;
    }
    const lower = word.toLocaleLowerCase("es");
    // Mixed case was typed by a person; only a shout gets rewritten.
    const shouted = word === word.toLocaleUpperCase("es");
    if (i > 0 && MENORES.has(lower)) return lower;
    if (!shouted) return word;
    const accented = ACENTOS[lower] ?? lower;
    return accented.replace(/(^|[(\-.])(\p{L})/gu, (_, before, letter) => {
      return before + letter.toLocaleUpperCase("es");
    });
  });
  const out = words.join(" ");
  const tidy = out.charAt(0).toLocaleUpperCase("es") + out.slice(1);
  return RETOQUES[tidy] ?? tidy;
}

export type CentralRegistro = {
  /** CAMMESA's plant code, or null for plants outside its accounts. */
  codigo: string | null;
  nombre: string;
  fuente: Fuente;
  provincia: ProvinciaId;
  /** The kinds of machine in a thermal plant. */
  tecnologias?: Termica[];
  /** Longitude, latitude. */
  en: [number, number];
  /** The registry's own figure, which lags CAMMESA's; null when it is blank. */
  mw: number | null;
  /** True when it is not wired to the national grid. */
  aislada?: true;
  /** True when the dot marks the area and not the machines. */
  aproximada?: true;
};

/** Where a plant is, for the few the registry places wrong. */
const UBICACION_CORREGIDA: Record<string, [number, number]> = {
  // The registry puts it in Mar Chiquita, 250 km away. It stands beside the
  // cement works in Olavarría, with the machines Cementos Avellaneda owns.
  CASAEO: [-60.2292, -36.9619],
  // 18 km off. The turbines on OpenStreetMap, Global Energy Monitor and the
  // gate in Ternium's environmental study agree on this place.
  OLAVEO: [-60.7867, -36.7268],
};

/** Plants CAMMESA counts and the registry does not list yet. A row here is
 * dropped, and says so, as soon as the registry carries the code. */
export const AGREGADAS: readonly CentralRegistro[] = [
  {
    // Centre of the 52 turbines in table 4 of Aluar's environmental study:
    // https://www.aluar.com.ar/assets/admin/archivos/menu_principal/pdf/72/Ampliacion_PEAL_etapa_iv_v.pdf
    codigo: "FLECEO",
    nombre: "La Flecha (Aluar)",
    fuente: "eolica",
    provincia: "chubut",
    en: [-65.39, -42.73],
    mw: null,
  },
  {
    // Site of the extension in AES's environmental study:
    // https://www.ambiente.gba.gob.ar/ParticipacionCiudadana/ADENDA%203.pdf
    codigo: "VBONEO",
    nombre: "Vientos Bonaerenses III",
    fuente: "eolica",
    provincia: "buenos-aires",
    en: [-62.205, -38.385],
    mw: null,
    aproximada: true,
  },
  {
    // No coordinates published: the Pourtalé area, partido de Olavarría, which
    // is where PCR says it is.
    codigo: "OLA1EO",
    nombre: "Olavarría",
    fuente: "eolica",
    provincia: "buenos-aires",
    en: [-60.5906, -37.0207],
    mw: null,
    aproximada: true,
  },
  // The three small dams, from the state's catalogue of hydro projects:
  // https://plahe.energia-argentina.com.ar
  {
    codigo: "DIVIHI",
    nombre: "Los Divisaderos",
    fuente: "hidro",
    provincia: "la-pampa",
    en: [-67.6898, -37.8716],
    mw: null,
  },
  {
    codigo: "CACVHI",
    nombre: "Cacheuta V",
    fuente: "hidro",
    provincia: "mendoza",
    en: [-69.1132, -33.0276],
    mw: null,
  },
  {
    codigo: "GROCHI",
    nombre: "General Roca",
    fuente: "hidro",
    provincia: "rio-negro",
    en: [-67.5694, -39.0236],
    mw: null,
  },
  // Solar farms of 2026. Eight are in the Secretaría de Energía's registry of
  // renewable projects, with the coordinates each one was awarded at:
  // https://datos.energia.gob.ar/dataset/centrales-energia-renovables
  {
    codigo: "ESQIFV",
    nombre: "Esquina",
    fuente: "solar",
    provincia: "corrientes",
    en: [-59.5211, -30.1355],
    mw: null,
  },
  {
    codigo: "SCA1FV",
    nombre: "Santa Catalina",
    fuente: "solar",
    provincia: "corrientes",
    en: [-58.8039, -27.552],
    mw: null,
  },
  {
    codigo: "JUNIFV",
    nombre: "Junín",
    fuente: "solar",
    provincia: "buenos-aires",
    en: [-60.9017, -34.5577],
    mw: null,
  },
  {
    codigo: "LINCFV",
    nombre: "Lincoln",
    fuente: "solar",
    provincia: "buenos-aires",
    en: [-61.4941, -34.8253],
    mw: null,
  },
  {
    codigo: "SFCHFV",
    nombre: "San Francisco del Chañar",
    fuente: "solar",
    provincia: "cordoba",
    en: [-63.9272, -29.8574],
    mw: null,
  },
  {
    codigo: "AMP1FV",
    nombre: "Ampajango I",
    fuente: "solar",
    provincia: "catamarca",
    en: [-66.101, -26.9022],
    mw: null,
  },
  {
    codigo: "PED1FV",
    nombre: "San Pedro I",
    fuente: "solar",
    provincia: "san-juan",
    en: [-69.4868, -31.3698],
    mw: null,
  },
  // The registry has two projects at Bella Vista and does not say which is
  // Secco's. This is the one on the line the plant is wired to.
  {
    codigo: "BVS2FV",
    nombre: "Bella Vista",
    fuente: "solar",
    provincia: "corrientes",
    en: [-59.0274, -28.5221],
    mw: null,
    aproximada: true,
  },
  // No coordinates published: the town each one is in, from OpenStreetMap. The
  // first two are placed by ENRE's notices of April 2026, San Luis Oeste by the
  // one of March, and El Palomar is the car factory's own.
  {
    codigo: "3ISLFV",
    nombre: "Tres Isletas",
    fuente: "solar",
    provincia: "chaco",
    en: [-60.4279, -26.3419],
    mw: null,
    aproximada: true,
  },
  {
    codigo: "QUITFV",
    nombre: "Quitilipi",
    fuente: "solar",
    provincia: "chaco",
    en: [-60.213, -26.8732],
    mw: null,
    aproximada: true,
  },
  {
    codigo: "SLUOFV",
    nombre: "San Luis Oeste",
    fuente: "solar",
    provincia: "san-luis",
    en: [-66.337, -33.3021],
    mw: null,
    aproximada: true,
  },
  {
    codigo: "PEUGFV",
    nombre: "Stellantis El Palomar",
    fuente: "solar",
    provincia: "buenos-aires",
    en: [-58.5956, -34.6225],
    mw: null,
    aproximada: true,
  },
  // Two small diesel plants: the town each one serves, from OpenStreetMap.
  {
    codigo: "NPOM",
    nombre: "Nueva Pompeya",
    fuente: "termica",
    provincia: "chaco",
    tecnologias: ["di"],
    en: [-61.4832, -24.933],
    mw: null,
    aproximada: true,
  },
  {
    codigo: "PALM",
    nombre: "Palmar Largo",
    fuente: "termica",
    provincia: "formosa",
    tecnologias: ["di"],
    en: [-62.0479, -23.1938],
    mw: null,
    aproximada: true,
  },
];

/** Rows that carry no province, placed by hand. */
const PROVINCIA_POR_CODIGO: Record<string, ProvinciaId> = {
  YACYHI: "corrientes",
};

export function buildCentrales(csv: string): CentralRegistro[] {
  const codes = new Set<string>();
  const plants = parseCsv(csv).map((row): CentralRegistro => {
    const label = `${row.nombre} (${row.central || "no code"})`;
    const codigo = row.central.trim() || null;
    if (codigo) {
      if (codes.has(codigo)) throw new Error(`repeated plant code ${codigo}`);
      codes.add(codigo);
    }
    // Several machine kinds, comma separated, always of one source.
    const kinds = row.tecnologia.split(",").map((t) => t.trim());
    const sources = new Set(kinds.map((kind) => FUENTE_POR_CODIGO[kind]));
    const [fuente] = sources;
    if (sources.size !== 1 || !fuente) {
      throw new Error(`${label}: technology ${JSON.stringify(row.tecnologia)}`);
    }
    const provincia =
      PROVINCIA_POR_CODIGO[codigo ?? ""] ?? provinciaPorAlias(row.provincia);
    if (!provincia) {
      throw new Error(`${label}: province ${JSON.stringify(row.provincia)}`);
    }
    const { coordinates } = JSON.parse(row.geojson) as {
      coordinates: [number, number];
    };
    const [lon, lat] = UBICACION_CORREGIDA[codigo ?? ""] ?? coordinates;
    if (!(lon > -74 && lon < -53 && lat > -56 && lat < -21)) {
      throw new Error(`${label}: outside Argentina at ${lon}, ${lat}`);
    }
    const mw = Number(row.potencia_instalada_mw);
    return {
      codigo,
      nombre: nombreCentral(row.nombre, codigo ?? ""),
      fuente,
      provincia,
      ...(fuente === "termica"
        ? {
            tecnologias: TERMICAS.filter((t) =>
              kinds.some((kind) => TERMICA_POR_CODIGO[kind] === t),
            ),
          }
        : {}),
      en: [Math.round(lon * 1e4) / 1e4, Math.round(lat * 1e4) / 1e4],
      mw: mw > 0 ? Math.round(mw * 100) / 100 : null,
      ...(/aislad/i.test(row.sistema) ? { aislada: true as const } : {}),
    };
  });
  return plants.sort(porLugar);
}

/** The registry plus what it is missing, and which of our additions it has
 * caught up with and can be deleted from `AGREGADAS`. */
export function completar(plants: readonly CentralRegistro[]): {
  centrales: CentralRegistro[];
  sobran: string[];
} {
  const codes = new Set(plants.map((plant) => plant.codigo));
  return {
    centrales: [
      ...plants,
      ...AGREGADAS.filter((plant) => !codes.has(plant.codigo)),
    ].sort(porLugar),
    sobran: AGREGADAS.flatMap(({ codigo }) =>
      codigo && codes.has(codigo) ? [codigo] : [],
    ),
  };
}

const porLugar = (a: CentralRegistro, b: CentralRegistro): number =>
  a.provincia.localeCompare(b.provincia) ||
  a.nombre.localeCompare(b.nombre, "es") ||
  (a.codigo ?? "").localeCompare(b.codigo ?? "") ||
  a.en[0] - b.en[0];
