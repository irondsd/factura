import "server-only";
import raw from "./data/cammesa-solar.json";
import {
  type HechosParque,
  type Parque,
  type PotenciaAnual,
  armarParques,
  farm,
  redondo,
} from "./parques";

// The solar farms of the atlas, the way `eolicos.ts` does the wind farms: which
// of CAMMESA's plant codes make up each farm, what its owner calls it, whose it
// is and since when it runs. The rule for grouping is the owner's: what the
// company presents as one solar farm is one row. The page states it.
//
// `desde`: CAMMESA gives no date for what was running before 2019. Those years
// were read off its yearly capacity: San Juan I is all there was in 2011, the
// first two of Cañada Honda came in 2012, and the rest in 2018.
//
// A plant that already generates but has no capacity in CAMMESA yet is being
// tested, or is somebody's own supply; it enters here when it gets one.
//
// Refreshing: `bun run data:energia`. A solar code with capacity this table does
// not know stops the build; add it to its farm or as a new one. Check at each
// refresh: whether the sale of Altiplano 200 to MSU Green Energy has closed
// (agreed on 2026-11-16, still open on 2026-12-31), and how El Quemado is
// recovering from the hail of 2026-12-07, which the page tells in prose.
//
// Read on 2027-01-01: genneia.com.ar, centralpuerto.com, solardqd.com, press
// notes of YPF Luz, MSU Green Energy, 360Energy, Secco and Coral, and the
// Secretaría de Energía's own lists of who holds each project: the RenMDI awards
// and the MATER projects registered in RENPER. Where only those lists name the
// holder, that name is the one here.

const GENNEIA = "Genneia";
const MSU = "MSU Green Energy";
const E360 = "360Energy";
const YPF = "YPF Luz";
const CEPU = "Central Puerto";
const DIASER = "Diaser";
const CORAL = "Coral Energía";
const SECCO = "Secco";
const LA_PERLA = "PV La Perla";
const EPSE = "EPSE";
const LATE = "Latinoamericana de Energía";
const COOPERATIVAS = "Cooperativas Eléctricas del Nuevo Cuyo";

/** One farm a line. */
// prettier-ignore
const HECHOS: readonly HechosParque[] = [
  farm("el-quemado", "El Quemado", YPF, "Las Heras", 2025, "QUE1FV"),
  farm("cauchari", "Cauchari", "JEMSE", "Susques", 2020, "CAU1FV", "CAU2FV", "CAU3FV"),
  farm("altiplano-200", "Altiplano 200 (La Puna y Altiplano I)", "Neoen", "Los Andes", 2021, "ALT1FV", "LPUNFV"),
  farm("anchoris", "Anchoris", GENNEIA, "Luján de Cuyo", 2025, "ANCHFV"),
  farm("san-rafael", "San Rafael", GENNEIA, "San Rafael", 2025, "SANRFV"),
  farm("san-juan-sur", "San Juan Sur", GENNEIA, "Sarmiento", 2026, "SJUSFV"),
  farm("malargue", "Malargüe", GENNEIA, "Malargüe", 2025, "LMOLFV"),
  farm("ullum", "Ullum I, II y III", GENNEIA, "Ullum", 2018, "ULN1FV", "ULN2FV", "ULL3FV"),
  farm("sierras-de-ullum", "Sierras de Ullum", GENNEIA, "Ullum", 2023, "SULLFV"),
  farm("tocota-3", "Tocota III", GENNEIA, "Calingasta", 2023, "TOC3FV"),
  farm("lincoln", "Lincoln", GENNEIA, "Lincoln", 2026, "LINCFV"),
  farm("junin", "Junín", GENNEIA, "Junín", 2026, "JUNIFV"),
  farm("pampa-del-infierno", "Pampa del Infierno", MSU, "Almirante Brown", 2024, "PINFFV"),
  farm("villa-angela", "Villa Ángela II a V", MSU, "Mayor Luis J. Fontana", 2025, "VAN2FV", "VAN3FV", "VAN4FV", "VAN5FV"),
  farm("la-corzuela", "La Corzuela (Charata)", MSU, "12 de Octubre", 2025, "CHA1FV", "CHA2FV", "CHA3FV"),
  farm("las-lomas", "Las Lomas", MSU, "Chilecito", 2023, "LOMAFV"),
  farm("ingeniero-juarez", "Ingeniero Juárez", MSU, "Bermejo", 2025, "JUARFV"),
  farm("villa-angela-1", "Villa Ángela I", "Agro Industrias Baires", "Mayor Luis J. Fontana", 2025, "VANGFV"),
  farm("la-perla-de-chaco", "La Perla de Chaco", "DQD Energy", "Mayor Luis J. Fontana", 2025, "PECHFV"),
  farm("tres-isletas", "Tres Isletas", LA_PERLA, "Maipú", 2026, "3ISLFV"),
  farm("quitilipi", "Quitilipi", LA_PERLA, "Quitilipi", 2026, "QUITFV"),
  farm("360-la-rioja", "360Energy La Rioja I, II y III", E360, "Chilecito", 2024, "LRIOFV", "LRI2FV", "LRI3FV"),
  farm("nonogasta", "Nonogasta", E360, "Chilecito", 2018, "NONOFV"),
  farm("saujil", "Saujil", E360, "Pomán", 2018, "SAUJFV"),
  farm("tinogasta", "Tinogasta I y II", E360, "Tinogasta", 2019, "TINOFV", "TIN2FV"),
  farm("fiambala", "Fiambalá", E360, "Tinogasta", 2019, "FIAMFV"),
  farm("canada-honda", "Cañada Honda y Chimbera", E360, "Sarmiento", 2012, "HON1FV", "HON2FV", "HON4FV", "CHI1FV"),
  farm("zonda", "Zonda", YPF, "Iglesia", 2023, "ZONDFV"),
  farm("guanizuil-2a", "Guañizuil II A", CEPU, "Iglesia", 2021, "GZ2AFV"),
  farm("cafayate", "Cafayate", CEPU, "Cafayate", 2019, "CAFAFV"),
  farm("san-carlos", "San Carlos", CEPU, "San Carlos", 2025, "SCARFV"),
  farm("iglesia-guanizuil", "Iglesia-Estancia Guañizuil", "JinkoSolar", "Iglesia", 2019, "IGLEFV"),
  farm("arauco-solar", "Arauco Solar I", "Parque Eólico Arauco SAPEM", "Arauco", 2026, "ARA1FV"),
  farm("la-cumbre", "La Cumbre", DIASER, "Juan Martín de Pueyrredón", 2018, "CUMBFV"),
  farm("la-cumbre-2", "La Cumbre II", DIASER, "Juan Martín de Pueyrredón", 2019, "CUM2FV"),
  farm("la-cumbre-3", "La Cumbre III", DIASER, "Juan Martín de Pueyrredón", 2022, "CUM3FV"),
  farm("caldenes-del-oeste", "Caldenes del Oeste", "TotalEnergies", "Juan Martín de Pueyrredón", 2018, "CALOFV"),
  farm("cura-brochero", "Cura Brochero", "Harz Energy", "San Alberto", 2023, "BROCFV", "BRO2FV"),
  farm("villa-de-maria", "Villa de María de Río Seco", "Parque Solar Villa de María de Río Seco S.A.", "Río Seco", 2025, "VMRSFV", "VMR2FV"),
  farm("cementos-avellaneda", "Cementos Avellaneda (San Luis)", "Cementos Avellaneda", "Belgrano", 2023, "CALEFV"),
  farm("ullum-4", "Ullum IV", "Solargen Ullum", "Ullum", 2019, "ULL4FV", "UL42FV"),
  farm("esquina", "Esquina", SECCO, "Esquina", 2026, "ESQIFV"),
  farm("bella-vista", "Bella Vista", SECCO, "Bella Vista", 2026, "BVS2FV"),
  farm("carport-rosario", "Carport Rosario", SECCO, "Rosario", 2026, "CARPFV"),
  farm("santa-catalina", "Santa Catalina", CORAL, "Capital", 2026, "SCA1FV"),
  farm("san-pedro-1", "San Pedro I", CORAL, "Calingasta", 2026, "PED1FV"),
  farm("parque-de-los-llanos", "Parque de los Llanos", "Empresa Federal de Energía", "Chamical", 2019, "LLANFV"),
  farm("la-salvacion", "La Salvación", "Capex", "Ayacucho", 2025, "SALVFV", "SLV2FV"),
  farm("amanecer-4", "Amanecer IV", "TotalEnergies", "Santa María", 2024, "AMA4FV"),
  farm("stellantis-palomar", "Stellantis El Palomar", "Stellantis", "Tres de Febrero", 2026, "PEUGFV"),
  farm("stellantis-cordoba", "Stellantis Córdoba", "Stellantis y 360Energy", "Capital", 2026, "FIATFV"),
  farm("helios-santa-rosa", "Helios Santa Rosa", "Tassaroli", "Santa Rosa", 2022, "HESRFV", "HSR2FV"),
  farm("tinogasta-tozzi", "Tinogasta Tozzi", "Tozzi Green", "Tinogasta", 2022, "TINZFV"),
  farm("san-luis-oeste", "San Luis Oeste", "Tecsol", "Juan Martín de Pueyrredón", 2026, "SLUOFV"),
  farm("victorica", "Victorica", "Pampetrol", "Loventué", 2024, "VICTFV"),
  farm("san-francisco-del-chanar", "San Francisco del Chañar", null, "Sobremonte", 2026, "SFCHFV"),
  farm("algarrobo", "Algarrobo", null, "Caucete", 2024, "ALGRFV"),
  farm("ampajango-1", "Ampajango I", "Visión Inversiones y Participaciones", "Santa María", 2026, "AMP1FV"),
  farm("cerros-del-sol", "Cerros del Sol", "Promotora de Energía Solar", "Juan Martín de Pueyrredón", 2019, "CSOLFV"),
  farm("solares-de-la-punta", "Solares de la Punta", "Energías Renovables del Sol", "Juan Martín de Pueyrredón", 2019, "SPUNFV"),
  farm("el-marcado-1", "El Marcado I", COOPERATIVAS, "Santa Rosa", 2025, "MAR1FV"),
  farm("coperote-1", "Coperote I", COOPERATIVAS, "Santa Rosa", 2025, "COP1FV"),
  farm("solar-de-los-andes", "Solar de los Andes", "Generadora Solar Santa Rosa", "Santa Rosa", 2020, "SANDFV"),
  farm("cutral-co", "Cutral Co", "Municipalidad de Cutral Co", "Confluencia", 2024, "CUTRFV"),
  farm("anchipurac", "Anchipurac", EPSE, "Rivadavia", 2021, "ANPCFV"),
  farm("san-juan-1", "San Juan I", EPSE, "Ullum", 2011, "SJUAFV", "SJU2FV"),
  farm("tamberias", "Tamberías", LATE, "Calingasta", 2020, "TAMBFV"),
  farm("los-diaguitas", "Los Diaguitas", LATE, "Albardón", 2020, "DIAGFV"),
  farm("chepes", "Chepes", "Ledlar SAPEM", "Rosario Vera Peñaloza", 2018, "CHEPFV"),
  farm("fitovid", "Fitovid", null, "San Martín", 2026, "FITOFV"),
  farm("las-lomitas", "Las Lomitas", null, "Albardón", 2018, "LLOMFV"),
  farm("pasip", "PASIP", "EMESA y Cooperativa Eléctrica de Godoy Cruz", "San Martín", 2019, "PASIFV"),
  farm("tierra-santa", "Tierra Santa", "Agritur San Luis", "Junín", 2019, "TSANFV"),
];

const { parques, porCodigo } = armarParques(
  "solar",
  HECHOS,
  raw.habilitacion as Record<string, string>,
);

export const SOLAR_FETCHED = raw.fetched;

export const SOLARES = parques;

/** By CAMMESA's plant code, the id a dot has on the map. */
export const solarPorCodigo = (codigo: string): Parque | undefined =>
  porCodigo.get(codigo);

export const SOLAR_MW = redondo(SOLARES.reduce((s, p) => s + p.mw, 0));

/** Installed solar capacity at the end of each year, from the first with any;
 * the last year is up to the latest month. */
export const SOLAR_POTENCIA_ANUAL: PotenciaAnual = raw.potenciaAnual.filter(
  ({ mw }) => mw > 0,
);
