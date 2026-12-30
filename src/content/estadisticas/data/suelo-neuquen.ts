// Dated snapshot of the public summary published by InvertirNeuquén in October
// 2026 (edition v10.1, data dated 2026-10-01). The citywide statistic and the
// neighbourhood estimates are deliberately kept separate: the source reports
// the former as a market median and the latter as parcel estimates aggregated
// by barrio.
//
// Not a series: the source changed its coverage between the June and October
// editions and says so ("el cambio de cobertura afecta las comparaciones entre
// ediciones"), so a refresh replaces these numbers and never compares them.

export const SOURCE_URL = "https://www.invertirneuquen.com.ar/";
export const NEIGHBORHOOD_SOURCE_URL =
  "https://www.invertirneuquen.com.ar/barrios/";
export const METHODOLOGY_URL =
  "https://www.invertirneuquen.com.ar/metodologia.html";
export const LEGAL_URL = "https://www.invertirneuquen.com.ar/aviso-legal.html";
export const CATASTRO_URL = "https://dpc.neuquen.gob.ar/Home/SistemaITC";

export const AS_OF = "octubre de 2026";
export const SCOPE =
  "Neuquén Capital · ejido municipal 2022 (Ley Provincial N.º 3332)";
export const CITYWIDE_MEDIAN_USD_M2 = 188;
export const LOT_SAMPLE_COUNT = 286;
export const LISTING_COUNT = 3_452;
export const PARCEL_COUNT = 63_762;

export type Neighborhood = {
  id: string;
  label: string;
  usdM2: number;
};

/**
 * Values transcribed from the source's public barrio summary. These are not a
 * second calculation of the citywide median and do not carry a per-barrio lot
 * sample count: the source's methodology uses the 286 lot observations to
 * interpolate parcel values spatially.
 */
export const NEIGHBORHOODS: readonly Neighborhood[] = [
  { id: "santa-genoveva", label: "Santa Genoveva", usdM2: 893 },
  { id: "provincias-unidas", label: "Provincias Unidas", usdM2: 814 },
  { id: "area-centro-sur", label: "Área Centro Sur", usdM2: 812 },
  { id: "villa-farrel", label: "Villa Farrel", usdM2: 789 },
  { id: "area-centro-este", label: "Área Centro Este", usdM2: 770 },
  { id: "area-centro-oeste", label: "Área Centro Oeste", usdM2: 686 },
  { id: "mariano-moreno", label: "Mariano Moreno", usdM2: 594 },
  { id: "rincon-de-emilio", label: "Rincón de Emilio", usdM2: 568 },
  { id: "islas-malvinas", label: "Islas Malvinas", usdM2: 470 },
  { id: "cumelen", label: "Cumelén", usdM2: 469 },
  { id: "nuevo", label: "Nuevo", usdM2: 465 },
  { id: "alta-barda", label: "Alta Barda", usdM2: 465 },
  { id: "bouquet-roldan", label: "Bouquet Roldán", usdM2: 422 },
  { id: "belgrano", label: "Belgrano", usdM2: 405 },
  { id: "rio-grande", label: "Río Grande", usdM2: 376 },
  { id: "sapere", label: "Sapere", usdM2: 361 },
  { id: "villa-maria", label: "Villa María", usdM2: 360 },
  { id: "bardas-soleadas", label: "Bardas Soleadas", usdM2: 352 },
  { id: "14-de-octubre-copol", label: "14 de Octubre COPOL", usdM2: 343 },
  { id: "villa-florencia", label: "Villa Florencia", usdM2: 308 },
  { id: "terrazas-del-neuquen", label: "Terrazas del Neuquén", usdM2: 296 },
  { id: "villa-ceferino", label: "Villa Ceferino", usdM2: 293 },
  { id: "limay", label: "Limay", usdM2: 286 },
  { id: "huilliches", label: "Huilliches", usdM2: 286 },
  { id: "canal-v", label: "Canal V", usdM2: 280 },
  { id: "el-progreso", label: "El Progreso", usdM2: 262 },
  { id: "la-sirena", label: "La Sirena", usdM2: 255 },
  { id: "gregorio-alvarez", label: "Gregorio Álvarez", usdM2: 249 },
  { id: "militar", label: "Militar", usdM2: 244 },
  { id: "san-lorenzo-sur", label: "San Lorenzo Sur", usdM2: 238 },
  { id: "union-de-mayo", label: "Unión de Mayo", usdM2: 237 },
  { id: "don-bosco-iii", label: "Don Bosco III", usdM2: 234 },
  { id: "confluencia-urbano", label: "Confluencia Urbano", usdM2: 218 },
  { id: "don-bosco-ii", label: "Don Bosco II", usdM2: 208 },
  { id: "melipal", label: "Melipal", usdM2: 204 },
  { id: "ciudad-industrial", label: "Ciudad Industrial", usdM2: 196 },
  { id: "altos-del-limay", label: "Altos del Limay", usdM2: 188 },
  { id: "san-lorenzo-norte", label: "San Lorenzo Norte", usdM2: 188 },
  { id: "gran-neuquen-sur", label: "Gran Neuquén Sur", usdM2: 176 },
  { id: "gran-neuquen-norte", label: "Gran Neuquén Norte", usdM2: 169 },
  { id: "confluencia-rural", label: "Confluencia Rural", usdM2: 164 },
  { id: "valentina-norte-urbana", label: "Valentina Norte Urbana", usdM2: 160 },
  { id: "valentina-sur-rural", label: "Valentina Sur Rural", usdM2: 142 },
  { id: "valentina-sur-urbana", label: "Valentina Sur Urbana", usdM2: 122 },
  { id: "cuenca-xv", label: "Cuenca XV", usdM2: 115 },
  { id: "hibepa", label: "Hibepa", usdM2: 100 },
  { id: "valentina-norte-rural", label: "Valentina Norte Rural", usdM2: 91 },
  { id: "esfuerzo", label: "Esfuerzo", usdM2: 72 },
  {
    id: "colonia-nueva-esperanza",
    label: "Colonia Nueva Esperanza",
    usdM2: 34,
  },
] as const;

export const NEIGHBORHOOD_MIN_USD_M2 = Math.min(
  ...NEIGHBORHOODS.map((row) => row.usdM2),
);
export const NEIGHBORHOOD_MAX_USD_M2 = Math.max(
  ...NEIGHBORHOODS.map((row) => row.usdM2),
);
