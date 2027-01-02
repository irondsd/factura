import { z } from "zod";
import { FUENTES } from "@/content/energia/fuentes";
import { NUCLEAR_IDS } from "@/content/energia/nucleares";
import { chartIdSchema } from "../metadata/guias";
import type { ContentSection } from "../types";
import { SECTION_COMPONENT_NAMES } from "./sectionDefinitions";

// The content component manifest, *without* the components (cms.md).
//
// Split from `./manifest.tsx` deliberately. Grammar validation needs the names,
// the sections, the children rule and the property schemas — and it runs in
// places that must not import React: the CMS validator, the CMS MCP, and the
// importer. Rendering needs the bindings, and gets them from
// `./manifest.tsx`, which merges the two halves back together.
//
// Adding a component means adding it here and to the bindings there; the
// `satisfies` in the manifest will not compile with one but not the other.

/** Whether a component may wrap markdown children. `leaf` components are
 * written self-closing and a body between tags is an error rather than
 * something silently dropped. */
export type ComponentKind = "leaf" | "container";

/** What a container may hold, for the containers whose body is not prose.
 *
 * `<Galeria>` is the reason this exists: its children are markdown images and
 * nothing else, and "nothing else" has to be a rule the validator enforces
 * rather than a convention the component hopes for. A paragraph of prose
 * dropped between two pictures would otherwise vanish at render with nobody
 * told — which is exactly what cms.md forbids. */
export type ContainerChildrenRule = {
  only: "image";
  min: number;
  max: number;
};

/** Presentation metadata for source-editor completion. This is deliberately
 * kept beside the component definition: a new component should teach the CMS
 * how to insert and explain itself at the same place that defines its allowed
 * sections and props. These fields never affect rendering or validation. */
export type ComponentAuthoringGroup =
  | "article-structure"
  | "calls-to-action"
  | "charts-summaries"
  | "maps"
  | "tables-comparisons";

export type ComponentAuthoringMetadata = {
  /** What the component is called in the editor, in the author's language.
   * Required: the fallback used to be the JSX name with the capitals split
   * apart, which for `SueloPbaContraste` read as a variable name rather than
   * as a figure. */
  label: string;
  /** Which bucket of the insert palette it appears under. Required, because
   * the fallback used to be a regular expression over the component's name —
   * so renaming a component silently re-bucketed it. */
  group: ComponentAuthoringGroup;
  rank?: number;
  propertyDescriptions?: Readonly<Record<string, string>>;
  propertyPlaceholders?: Readonly<Record<string, string>>;
  /** Optional properties that are useful enough to include in a new snippet. */
  defaultProps?: Readonly<Record<string, string | boolean>>;
  childPlaceholder?: string;
  notes?: readonly string[];
  /** A complete CodeMirror snippet, for components whose default shape is
   * more useful than the generic leaf/container template. */
  template?: string;
};

export type ContentComponentDefinition = {
  sections: readonly ContentSection[];
  kind: ComponentKind;
  /** Validates the literal attributes written in the MDX. Always `.strict()`:
   * an unknown property is a typo that would otherwise render nothing. */
  props: z.ZodType;
  /** Shown in the CMS component help and used in the MCP tool instructions.
   * One sentence saying what this component puts on the page and why an author
   * would reach for it rather than for one of the sixty others. */
  description: string;
  /** How the editor presents it. Not optional: a component nobody can find in
   * the palette, or that lands in the wrong bucket, is a component that does
   * not exist as far as an author is concerned. */
  authoring: ComponentAuthoringMetadata;
  /** Restricts what a `container` may hold. Absent means prose: whatever an
   * author can write anywhere else in the body. */
  children?: ContainerChildrenRule;
  /** Offer this figure as an iframe even though its group is not one of the
   * two that are embeddable by default (maps and charts). For the interactive
   * tools — a calculator is a table by group and a figure worth sharing by
   * nature. See `embeds.tsx`. */
  embeddable?: true;
};

const noProps = z.object({}).strict();

/** Components whose props the *article route* binds, not the author. The MDX
 * writes a bare tag and the page supplies the data — `useMDXComponents()` takes
 * no arguments, so there is no other way for a component to know which article
 * it is in. Any attribute written on one of these is a mistake. */
const CONTEXT_BOUND = noProps;

/** The sections the statistics and research figures below belong to. */
const FIGURE_SECTIONS = [
  "estadisticas",
  "investigaciones",
] as const satisfies readonly ContentSection[];

/** Every section whose pages publish a dataset, and so carry its furniture. The
 * atlas is one of them but draws its own figures: a map of rents by barrio has
 * no business in its component picker. */
const DATA_SECTIONS = [
  ...FIGURE_SECTIONS,
  "energia",
] as const satisfies readonly ContentSection[];

/** One statistics or research figure: a leaf the author writes bare, bound to
 * its own dataset and to the one page it belongs on.
 *
 * Each one is spelled out rather than generated because the generated version
 * gave all sixty-three the same sentence — "Registered statistics/research
 * visualization or data table" — which told an author nothing about which of
 * the sixty-three to reach for, and left `descriptors.ts` guessing their
 * editor group from a regular expression over the component's name. A figure's
 * label is what the figure is called on the page; its description is what it
 * shows and why it is there. */
const dataFigure = (
  group: ComponentAuthoringGroup,
  label: string,
  description: string,
): ContentComponentDefinition => ({
  sections: FIGURE_SECTIONS,
  kind: "leaf",
  props: noProps,
  description,
  authoring: { label, group },
});

/** The same for the atlas: a figure drawn from `content/energia/data`, on
 * `energia` pages only. */
const atlasFigure = (
  group: ComponentAuthoringGroup,
  label: string,
  description: string,
): ContentComponentDefinition => ({
  ...dataFigure(group, label, description),
  sections: ["energia"],
});

/** Every registered section component except the four the manifest describes by
 * hand — the two with props and the two shared with guides. Spelled as a type
 * so the record below is exhaustive in both directions: a name added to
 * `SECTION_COMPONENT_NAMES` without an entry here fails to compile, and so does
 * an entry for a name that is not registered. That is the guarantee the
 * generated version gave for free, kept now that the entries are written out. */
type DataFigureName = Exclude<
  (typeof SECTION_COMPONENT_NAMES)[number],
  | "AtlasMapa"
  | "ClosingCta"
  | "PaginaRelacionada"
  | "IpcViviendaChart"
  | "NuclearFicha"
  | "ResumenRegion"
>;

const DATA_LEAF_COMPONENTS: Record<DataFigureName, ContentComponentDefinition> =
  {
    AblCalculadora: {
      ...dataFigure(
        "tables-comparisons",
        "Calculadora de ABL en CABA",
        "Interactive ABL calculator: the reader enters the Valuación Fiscal Homogénea, the barrio and subzona and the unit type, and gets the year's Impuesto Inmobiliario, tasa and surcharge as the Ley Impositiva determines them, per year and per month. Embeddable as an iframe.",
      ),
      embeddable: true,
    },
    AblCoeficienteMapa: dataFigure(
      "maps",
      "Mapa del coeficiente de ABL en CABA",
      "Shaded map of the coeficiente geográfico of the tasa ABL by barrio, switchable between each barrio's highest and lowest subzona, with the coefficient range and the tasa per million of VFH in the table below.",
    ),
    AblCoeficientesTabla: dataFigure(
      "tables-comparisons",
      "Tabla de coeficientes del ABL por subzona",
      "The Ley Impositiva's full table: every barrio and subzona with its boundary as the law writes it and its coefficient, grouped by the law's three zones.",
    ),
    AblParametros: dataFigure(
      "tables-comparisons",
      "Alícuotas y parámetros del ABL",
      "This year's alícuota base, ponderación, USC, surcharge and minimum for the tasa, and the ten-segment scale of the Impuesto Inmobiliario. The values the page's formula takes, so the prose never types a rate.",
    ),
    AbsaComercialCoeficiente: dataFigure(
      "tables-comparisons",
      "De dónde sale el aumento de los comercios",
      "The February rise decomposed into the tariff increase everyone reported and the non-residential coefficient change nobody did. Three rows that multiply to the centavo.",
    ),
    AbsaCuadroTarifario: dataFigure(
      "tables-comparisons",
      "Todos los valores del m³ de ABSA",
      "Every value the metro cúbico has taken since December 2024, with the norm that set it and whether it can still be verified on ABSA's own cuadro tarifario.",
    ),
    AbsaTarifaHistoria: dataFigure(
      "charts-summaries",
      "Historia del valor del m³ de ABSA",
      "The tariff as the staircase it is: seven decrees in twenty-one months, each holding flat until the next. Place it wherever the page first shows the series.",
    ),
    AbsaTarifaVsInflacion: dataFigure(
      "charts-summaries",
      "La tarifa de ABSA contra la inflación",
      "The same series measured against general prices, switchable between the two indexed lines and the gap between them. The figure that shows February 2026 as a correction rather than an increase.",
    ),
    AlquilerCabaMapa: dataFigure(
      "maps",
      "Mapa del alquiler en CABA",
      "Shaded map of asking rents across the 48 barrios and 15 comunas, with switches for unit size and geography, and the same figures as a table underneath.",
    ),
    AlquileresBuscados: dataFigure(
      "tables-comparisons",
      "Alquiler en los barrios más consultados",
      "Short table of the six most looked-up barrios with their monthly rent, their rent per m² and their position among the barrios IDECBA priced this quarter.",
    ),
    OfertaCobertura: dataFigure(
      "charts-summaries",
      "Cobertura del relevamiento de alquiler",
      "How many barrios had a publishable rent each quarter. Place it wherever the page has to explain why a barrio is missing from the map.",
    ),
    VentaCabaMapa: dataFigure(
      "maps",
      "Mapa del precio del m² en CABA",
      "Shaded map of the asking price per square metre by barrio and comuna, switchable by unit size, with the full table below it.",
    ),
    BarriosBuscados: dataFigure(
      "tables-comparisons",
      "Precio del m² en los barrios más consultados",
      "The six most looked-up barrios with their price per m², the price of a whole flat at the reference surface, and their rank among priced barrios.",
    ),
    PrecioPorZona: dataFigure(
      "tables-comparisons",
      "Precio del m² por zona de la Ciudad",
      "The city in four rows — norte, centro, oeste, sur — with each zone's middle barrio and the spread between its cheapest and dearest.",
    ),
    PrecioDepartamento: dataFigure(
      "tables-comparisons",
      "Cuánto cuesta un departamento en CABA",
      "Price of a whole flat by unit size, with the reference surface each figure assumes. The answer for a reader who does not think in square metres.",
    ),
    VentaPbaMapa: dataFigure(
      "maps",
      "Mapa del precio del m² en el Gran Buenos Aires",
      "Shaded map of the asking price per square metre across the partidos of the Gran Buenos Aires, with the table of every priced partido below.",
    ),
    VentaPbaHistoria: dataFigure(
      "charts-summaries",
      "Historia del precio del m² en el GBA",
      "The same partidos as the map read down their time axis, for the page's «how did we get here» section.",
    ),
    PartidosBuscados: dataFigure(
      "tables-comparisons",
      "Precio del m² en los partidos más consultados",
      "The most looked-up partidos with their price per m², the price of a two-ambiente flat and their rank among the partidos priced this month.",
    ),
    PrecioPartidoZona: dataFigure(
      "tables-comparisons",
      "Precio del m² por zona del GBA",
      "The Gran Buenos Aires grouped into zones, each with its middle partido and its dearest and cheapest.",
    ),
    PrecioDepartamentoPba: dataFigure(
      "tables-comparisons",
      "Cuánto cuesta un departamento en el GBA",
      "Price of a whole flat by zone and unit size, with the reference surface each figure assumes.",
    ),
    OfertaAlquilerCabaMapa: dataFigure(
      "maps",
      "Mapa de la oferta de alquiler en CABA",
      "Shaded map of how much is advertised for rent in each barrio, which is a map of supply rather than of price.",
    ),
    OfertaPorZona: dataFigure(
      "tables-comparisons",
      "Dónde se concentra la oferta de alquiler",
      "Supply by zone with each zone's share of the city total and the barrio that concentrates most of it.",
    ),
    OfertaCambio: dataFigure(
      "tables-comparisons",
      "Cuánto cayó y cuánto volvió cada barrio",
      "Every barrio indexed against its own 2016–2019 average, so a small barrio and a large one are on the same scale.",
    ),
    OfertaComposicion: dataFigure(
      "tables-comparisons",
      "De qué está hecha la oferta",
      "The mix of unit sizes across the three windows, closed by a totals row — because the mix moved far less than the size of the market did.",
    ),
    OfertaHistoria: dataFigure(
      "charts-summaries",
      "Serie de la oferta de alquiler en CABA",
      "Flats advertised for rent month by month, the series that spans the Ley de Alquileres and its repeal.",
    ),
    RentabilidadCabaMapa: dataFigure(
      "maps",
      "Mapa de rentabilidad del alquiler en CABA",
      "Shaded map of gross rental yield by barrio, with the payback in years and the table of every barrio that has both prices.",
    ),
    RentabilidadBuscados: dataFigure(
      "tables-comparisons",
      "Qué rinde en los barrios más consultados",
      "The six most looked-up barrios by yield, payback and flat price — the one list where their order is close to the reverse of the price pages'.",
    ),
    RentabilidadHistoria: dataFigure(
      "charts-summaries",
      "Historia de la rentabilidad en CABA",
      "Gross yield for the city quarter by quarter, so a level can be read against its own past rather than against a headline.",
    ),
    RentabilidadDispersion: dataFigure(
      "charts-summaries",
      "Rentabilidad contra precio del barrio",
      "Yield plotted against price per m² for every comparable barrio: the dearer the barrio, the less it returns.",
    ),
    RentabilidadTipoCambio: dataFigure(
      "charts-summaries",
      "La misma serie con tres tipos de cambio",
      "The yield series recomputed at three exchange rates, for the section that has to say how much the dollar choice moves the answer.",
    ),
    RentabilidadContraste: dataFigure(
      "tables-comparisons",
      "Los mismos barrios, medidos por otra fuente",
      "This page's yields beside a commercial portal's for the barrios both publish, with the gap in a third column.",
    ),
    CostoConstruccionMapa: dataFigure(
      "maps",
      "Mapa de obra y terreno en CABA",
      "Shaded map of how much of a square metre's price is the building and how much is the ground under it.",
    ),
    CostoConstruccionResumen: dataFigure(
      "tables-comparisons",
      "Costo de construcción del m² en CABA",
      "The reference building models with their cost per m² in pesos, the dollar equivalent and the year-on-year change.",
    ),
    CostoConstruccionHistoria: dataFigure(
      "charts-summaries",
      "Historia del costo de construcción",
      "The construction cost series, which in pesos is mostly a picture of inflation and needs its dollar view to be read.",
    ),
    CostoCapitulos: dataFigure(
      "charts-summaries",
      "Qué empuja el costo, capítulo por capítulo",
      "Each chapter of the cost index against the general one, so a reader can see which trade is pulling the total.",
    ),
    CostoPorZona: dataFigure(
      "tables-comparisons",
      "Obra y terreno por zona de la Ciudad",
      "The city's four zones with the share of a square metre that is construction and what is left for the land.",
    ),
    DelitosCabaMapa: dataFigure(
      "maps",
      "Mapa del delito en CABA",
      "Shaded map of recorded offences per 1.000 residents by barrio and comuna, switchable by offence type.",
    ),
    DelitosResumen: dataFigure(
      "tables-comparisons",
      "Delitos registrados en la Ciudad",
      "The city's year by offence type with the change against the year before, closed by a total, plus the two categories that deliberately sit outside it.",
    ),
    DelitosPorZona: dataFigure(
      "tables-comparisons",
      "Delitos por zona de la Ciudad",
      "The four zones by rate, each against the city average, with the highest and lowest barrio inside it.",
    ),
    DelitosResidentes: dataFigure(
      "tables-comparisons",
      "Delitos y habitantes, barrio por barrio",
      "Each barrio's share of recorded crime beside its share of residents. The correction the map needs: a rate per resident is not a risk to a resident.",
    ),
    DelitosHistoria: dataFigure(
      "charts-summaries",
      "Diez años de delito en la Ciudad",
      "The whole decade, because any reading that starts after 2020 is measuring the end of a lockdown.",
    ),
    DelitosCuando: dataFigure(
      "charts-summaries",
      "A qué hora se registran los delitos",
      "The distribution across the day by offence type, with the weekday spread noted beneath it.",
    ),
    DelitosRobos: dataFigure(
      "tables-comparisons",
      "Cómo se roba: moto y arma",
      "What share of robberies involved a motorcycle and what share a firearm, year by year — the only public count of the motochorro.",
    ),
    EscriturasResumen: dataFigure(
      "tables-comparisons",
      "Escrituras de los últimos doce meses",
      "The last twelve months of deeds with the year-on-year change, mortgages and the share of purchases that used one. Provisional months are marked.",
    ),
    EscriturasHistoria: dataFigure(
      "charts-summaries",
      "Veintiún años del mercado bonaerense",
      "The monthly series since 2005, with the two months that are not market — a registry strike and April 2020 — flagged.",
    ),
    EscriturasAnual: dataFigure(
      "charts-summaries",
      "Escrituras por año",
      "Deeds counted by year: no deflating, no converting, no smoothing. The view that is hardest to argue with.",
    ),
    EscriturasEstacionalidad: dataFigure(
      "charts-summaries",
      "Por qué diciembre no es un boom",
      "The size of the calendar effect, which is what makes any non-interannual comparison of this series meaningless.",
    ),
    EscriturasHipotecas: dataFigure(
      "charts-summaries",
      "Cuánto del mercado se mueve con hipoteca",
      "The share of operations backed by a mortgage since 2005 — Argentine credit switching on and off twice.",
    ),
    EscriturasMonto: dataFigure(
      "charts-summaries",
      "Valor promedio declarado por escritura",
      "The declared amount divided by the number of acts, in dollars, with every caveat that average needs.",
    ),
    SueloPbaMapa: dataFigure(
      "maps",
      "Mapa del m² de terreno en la Provincia",
      "Shaded map of the median asking price per square metre of land across all 135 partidos, with the two kinds of blank distinguished in the note.",
    ),
    SueloPbaLotes: dataFigure(
      "tables-comparisons",
      "Cuánto cuesta un terreno, por partido",
      "The price of a whole plot grouped by coast, interior and metropolitan edge — a different arithmetic from the price per metre, and it says so.",
    ),
    SueloPbaInterior: dataFigure(
      "tables-comparisons",
      "El resto de la provincia",
      "Land price per m² for the partidos outside the metropolitan area, with the usual range beside each median.",
    ),
    SueloPbaContraste: dataFigure(
      "tables-comparisons",
      "Cuánta tierra compra un m² de departamento",
      "Land against built space in the same partido, which is the comparison that makes a land price mean something.",
    ),
    SueloCordobaResumen: dataFigure(
      "tables-comparisons",
      "Valor de la tierra urbana en Córdoba",
      "IDECOR's cluster medians for the province, grouped, in pesos and dollars per m². Reproduces the official synthesis rather than averaging it.",
    ),
    SueloNeuquenBarrios: dataFigure(
      "charts-summaries",
      "Estimación del suelo por barrio en Neuquén",
      "A source-dated heatmap of the 49 barrios of Neuquén Capital, with the exact values repeated as text.",
    ),
    ResumenIpc: dataFigure(
      "tables-comparisons",
      "Resumen del IPC de vivienda",
      "The last published month for every region at once — the row a reader wants before they reach a single chart.",
    ),
    RegionesIpc: dataFigure(
      "tables-comparisons",
      "Qué incluye cada región",
      "Which districts INDEC puts in each region. For the methodology section, so the prose and the series describe the same six regions.",
    ),
    ComparacionRegiones: dataFigure(
      "charts-summaries",
      "Las seis regiones, una al lado de la otra",
      "The regions compared for one period, for the section that asks where prices moved most.",
    ),
    ConsumoCalculadora: atlasFigure(
      "tables-comparisons",
      "Comparar una factura de luz con el promedio de la provincia",
      "Interactive calculator: the reader enters the kWh of a bill, its month (or two) and a province, and gets how far it is from an average home there, with the average adjusted to that month. Ends with a link to /probar.",
    ),
    ConsumoCifras: atlasFigure(
      "charts-summaries",
      "Cuántos kWh consume una casa al mes",
      "The average home's monthly kWh in three dated figures: the whole country in 2016 (the last official count with every province), Edenor's area and the City of Buenos Aires. The prose never types them.",
    ),
    ConsumoEstacional: atlasFigure(
      "charts-summaries",
      "Consumo de luz por mes en dos provincias",
      "The reader picks two provinces and sees how far each calendar month is from that province's average month, chart and table. Percentages only: never read them as kWh.",
    ),
    ConsumoMapa: atlasFigure(
      "tables-comparisons",
      "Mapa y ranking del consumo de luz por provincia",
      "The 24 jurisdictions shaded by kWh billed per home and month in 2016, with the ranking as a table. Corrientes and Formosa have no figure, because their distributors did not report.",
    ),
    EolicaCifras: atlasFigure(
      "charts-summaries",
      "La energía eólica en cifras",
      "Wind generation over the last twelve months, its share of the country's and the installed capacity, as three dated figures. The prose never types them.",
    ),
    EolicaHogares: atlasFigure(
      "tables-comparisons",
      "Cuántas casas cubre un parque eólico",
      "Interactive calculator: the reader picks a wind farm, or all of them, and types a home's monthly kWh, and gets how many homes like that use in a year what the farm generated. It says when the farm grew during those months.",
    ),
    EolicaMensual: atlasFigure(
      "charts-summaries",
      "Generación eólica por mes",
      "The country's wind generation by month since January 2023, with every month and its share of the total in a table.",
    ),
    EolicaPotencia: atlasFigure(
      "charts-summaries",
      "Potencia eólica por año",
      "Installed wind capacity at the end of each year since 2010, chart and table.",
    ),
    EolicaProvincias: atlasFigure(
      "tables-comparisons",
      "Generación eólica por provincia",
      "The provinces with wind farms, most generation first: generation, share of the country's wind, capacity, number of farms and the weight of wind in what the province generates.",
    ),
    EolicaTabla: atlasFigure(
      "tables-comparisons",
      "Tabla de parques eólicos",
      "Every wind farm in the country with capacity, twelve-month generation, place, company and starting year. The reader can search, filter by province and order it by capacity or generation; choosing a province on the page's map filters it too.",
    ),
    HidroBinacionales: atlasFigure(
      "tables-comparisons",
      "Represas binacionales",
      "Yacyretá and Salto Grande side by side: the other country, the river, the capacity of the whole dam next to the part CAMMESA counts, and what Argentina's part generated.",
    ),
    HidroCifras: atlasFigure(
      "charts-summaries",
      "La energía hidroeléctrica en cifras",
      "Hydro generation over the last twelve months split into large and small plants, its share of the country's and the installed capacity, as three dated figures. The prose never types them.",
    ),
    HidroHogares: atlasFigure(
      "tables-comparisons",
      "Cuántas casas cubre una central hidroeléctrica",
      "Interactive calculator: the reader picks a hydro plant, or all of them, and types a home's monthly kWh, and gets how many homes like that use in a year what the plant generated.",
    ),
    HidroMensual: atlasFigure(
      "charts-summaries",
      "Generación hidroeléctrica por mes",
      "The country's hydro generation by month since January 2023, the total of each year with its large and small plants, and every month in a table.",
    ),
    HidroPotencia: atlasFigure(
      "charts-summaries",
      "Potencia hidroeléctrica por año",
      "Installed hydro capacity at the end of each year since 2002, chart and table, large and small apart. Its note explains the 2024 drop, which is how Yacyretá is counted.",
    ),
    HidroProvincias: atlasFigure(
      "tables-comparisons",
      "Generación hidroeléctrica por provincia",
      "The provinces with hydro plants, most generation first: generation, share of the country's hydro, capacity, number of plants and the weight of hydro in what the province generates.",
    ),
    HidroTabla: atlasFigure(
      "tables-comparisons",
      "Tabla de centrales hidroeléctricas",
      "Every hydro plant CAMMESA counts, with capacity, twelve-month generation, river, province and operator. The reader can search, filter by province and by size, and order it by capacity or generation; choosing a province on the page's map filters it too.",
    ),
    SolarCifras: atlasFigure(
      "charts-summaries",
      "La energía solar en cifras",
      "Solar generation over the last twelve months, its share of the country's and the installed capacity, as three dated figures. The prose never types them.",
    ),
    SolarDistribuida: atlasFigure(
      "tables-comparisons",
      "Generación distribuida por provincia",
      "Homes, shops and factories that generate for themselves under Ley 27.424, by province: how many and how much power. From the Secretaría de Energía, not CAMMESA, and in none of the page's other figures. Every renewable source, so never call them solar roofs.",
    ),
    SolarHogares: atlasFigure(
      "tables-comparisons",
      "Cuántas casas cubre un parque solar",
      "Interactive calculator: the reader picks a solar farm, or all of them, and types a home's monthly kWh, and gets how many homes like that use in a year what the farm generated. It says when the farm grew during those months.",
    ),
    SolarMensual: atlasFigure(
      "charts-summaries",
      "Generación solar por mes",
      "The country's solar generation by month since January 2023, with every month and its share of the total in a table.",
    ),
    SolarPotencia: atlasFigure(
      "charts-summaries",
      "Potencia solar por año",
      "Installed solar capacity at the end of each year since 2011, chart and table.",
    ),
    SolarProvincias: atlasFigure(
      "tables-comparisons",
      "Generación solar por provincia",
      "The provinces with solar farms, most generation first: generation, share of the country's solar, capacity, number of farms and the weight of solar in what the province generates.",
    ),
    SolarTabla: atlasFigure(
      "tables-comparisons",
      "Tabla de parques solares",
      "Every solar farm in the country with capacity, twelve-month generation, place, company and starting year. Farms that grew inside those months are marked. The reader can search, filter by province and order it by capacity or generation; choosing a province on the page's map filters it too.",
    ),
    TermicaCifras: atlasFigure(
      "charts-summaries",
      "La energía térmica en cifras",
      "Thermal generation over the last twelve months, its share of the country's and the installed capacity, as three dated figures. The prose never types them.",
    ),
    TermicaCombustibles: atlasFigure(
      "charts-summaries",
      "Generación térmica por combustible",
      "What the thermal plants burn: generation by month with natural gas and with gas oil, fuel oil and coal, then each fuel's share, how much was burned and in how many plants, by year and by month in tables.",
    ),
    TermicaHogares: atlasFigure(
      "tables-comparisons",
      "Cuántas casas cubre una central térmica",
      "Interactive calculator: the reader picks a thermal plant, or all of them, and types a home's monthly kWh, and gets how many homes like that use in a year what the plant generated.",
    ),
    TermicaMensual: atlasFigure(
      "charts-summaries",
      "Generación térmica por mes",
      "The country's thermal generation by month since January 2023, the total of each year by technology, and every month in a table.",
    ),
    TermicaPotencia: atlasFigure(
      "charts-summaries",
      "Potencia térmica por año",
      "Installed thermal capacity at the end of each year since 2002, one row per technology on one scale, with every year in a table.",
    ),
    TermicaProvincias: atlasFigure(
      "tables-comparisons",
      "Generación térmica por provincia",
      "The provinces with thermal generation, most first: generation, share of the country's thermal, capacity, number of plants and the weight of thermal in what the province generates.",
    ),
    TermicaTabla: atlasFigure(
      "tables-comparisons",
      "Tabla de centrales térmicas",
      "Every thermal plant CAMMESA gives capacity to, with capacity, twelve-month generation, technology, fuel burned and province. The reader can search, filter by province and technology, and order it by capacity or generation; choosing a province on the page's map filters it too.",
    ),
    TermicaTecnologias: atlasFigure(
      "tables-comparisons",
      "Centrales térmicas por tecnología",
      "Combined cycle, gas turbine, steam turbine and diesel engine side by side: generation and capacity of each, their shares, and how many plants have it.",
    ),
    HuellaCalculadora: atlasFigure(
      "tables-comparisons",
      "Calculadora de CO₂ de la factura de luz",
      "Interactive calculator: the reader enters the kWh of an electricity bill and its month (or two), and gets the kilograms of CO₂ with CAMMESA's factor for that month. The bars under the result are the same bill in each of twelve months, and pressing one picks it. Ends with a link to /probar.",
    ),
    HuellaFactor: atlasFigure(
      "charts-summaries",
      "Factor de emisión actual",
      "The grid's emission factor as three dated figures: the last published month, the last twelve and the change against a year before. The prose never types them.",
    ),
    HuellaMensual: atlasFigure(
      "charts-summaries",
      "Factor de emisión por mes",
      "Chart of the grams of CO₂ per kWh of the Argentine grid for every month since January 2023, with the whole series as a table under it.",
    ),
    HuellaOrigen: atlasFigure(
      "tables-comparisons",
      "De dónde sale el factor de emisión",
      "The last twelve months by fuel and source: share of the electricity, grams of CO₂ per kWh of each and how much each adds to the factor. Names link to the atlas page of the source once it is published.",
    ),
    HuellaDoceMeses: atlasFigure(
      "tables-comparisons",
      "Factor de emisión, últimos 12 meses",
      "Table of the last twelve months: the emission factor beside the share of thermal, hydro, other renewables and nuclear generation, with the lowest and highest month marked.",
    ),
    HuellaFactorOficial: atlasFigure(
      "tables-comparisons",
      "CAMMESA y el factor oficial, por año",
      "CAMMESA's yearly factor beside the Secretaría de Energía's combined, operating and build margins, year by year.",
    ),
    NuclearCifras: atlasFigure(
      "charts-summaries",
      "Energía nuclear: las tres cifras",
      "Argentina's nuclear plants in three dated figures: generation over the last twelve months, their share of the country's generation and installed capacity. The prose never types them.",
    ),
    NuclearHogares: atlasFigure(
      "tables-comparisons",
      "Cuántas casas equivale una central nuclear",
      "Interactive calculator: the reader picks one nuclear plant or all three and a home's monthly kWh, and gets how many homes like it would use as much electricity in a year as the plant generated. Says it is an equivalence and not a supply.",
    ),
    NuclearMensual: atlasFigure(
      "charts-summaries",
      "Generación nuclear por central y mes",
      "Monthly generation of Atucha I, Atucha II and Embalse since January 2023, one row per plant on one scale, so a stopped plant shows as a gap. Every month is in a table under it.",
    ),
    NuclearPotencia: atlasFigure(
      "charts-summaries",
      "Potencia nuclear por año",
      "Installed nuclear capacity at the end of each year since 2002, with a table of the years it changed.",
    ),
    NuclearTabla: atlasFigure(
      "tables-comparisons",
      "Las tres centrales nucleares, en tabla",
      "The three nuclear plants side by side: place, capacity, generation over twelve months, year connected to the grid and current state, dated.",
    ),
    MultiploRegiones: dataFigure(
      "charts-summaries",
      "Cuántas veces se multiplicó cada región",
      "The accumulated multiple per region over the whole series, as text rather than as a chart.",
    ),
    DesarrolloCifras: dataFigure(
      "charts-summaries",
      "El IDH de Argentina, en tres cifras",
      "UNDP's world index: Argentina's value, its rank and the value adjusted for inequality.",
    ),
    DesarrolloHistoria: dataFigure(
      "charts-summaries",
      "El IDH de Argentina desde 1990",
      "The index since 1990 beside Chile, Uruguay and Brazil, with a table of Argentina's life expectancy, schooling and income every five years.",
    ),
    DesarrolloMapa: dataFigure(
      "maps",
      "Mapa de salud y educación por provincia",
      "Map and full table of the 24 jurisdictions from official figures, switchable between life expectancy, infant mortality, adults with secondary, teenagers out of school and people without health cover.",
    ),
    DesarrolloPaises: dataFigure(
      "tables-comparisons",
      "El IDH de Argentina y la región",
      "South America and Mexico by index, with rank, life expectancy, schooling and income.",
    ),
    DesarrolloTabla: dataFigure(
      "tables-comparisons",
      "Las 24 jurisdicciones, indicador por indicador",
      "One table with life expectancy by sex, infant mortality, adults with secondary and people without health cover for every jurisdiction.",
    ),
    EducacionAbandono: dataFigure(
      "charts-summaries",
      "Abandono y sobreedad en la secundaria",
      "Dropout and overage in secondary school since 2012, for the country and a province the reader picks, with a yearly table.",
    ),
    EducacionAlfabetismo: dataFigure(
      "tables-comparisons",
      "Analfabetismo por provincia",
      "The 24 jurisdictions by illiteracy in the 2010 census, the last one that asked.",
    ),
    EducacionBuscador: dataFigure(
      "tables-comparisons",
      "Buscador de educación por departamento",
      "Search box over the 527 departments: school attendance by age and adults with secondary, beside the province and the country.",
    ),
    EducacionCifras: dataFigure(
      "charts-summaries",
      "La educación en Argentina, en tres cifras",
      "Children of 4 to 17 not at school, teenagers out of school and adults with secondary, in the 2022 census.",
    ),
    EducacionCruce: dataFigure(
      "tables-comparisons",
      "Educación de los adultos y de los adolescentes",
      "Departments grouped by how many adults finished secondary, with the teenagers out of school, the four-year-olds not at school and the homes without fixed internet of each group.",
    ),
    EducacionGeneraciones: dataFigure(
      "charts-summaries",
      "Quién terminó la secundaria, por edad",
      "Share of each age group, from 25 on, with secondary finished in the 2022 census.",
    ),
    EducacionMapa: dataFigure(
      "maps",
      "Mapa de la educación por departamento",
      "Map of the 527 departments, switchable between teenagers out of school, adults without secondary, children of 6 to 14 and four-year-olds not at school, with a zoom to one province and its table.",
    ),
    EducacionMapaProvincias: dataFigure(
      "maps",
      "Mapa de la escuela por provincia",
      "Map and full table of the 24 jurisdictions, switchable between dropout, overage and the Aprender results in maths and language.",
    ),
    EducacionPorEdad: dataFigure(
      "charts-summaries",
      "Asistencia escolar edad por edad",
      "Share of children at school at each age from 3 to 18, and how many are not.",
    ),
    IdhPnudDepartamentos: dataFigure(
      "maps",
      "Mapa del IDH por departamento",
      "UNDP Argentina's department index of 2022 and its three parts, with a zoom to one province. All rights reserved by UNDP.",
    ),
    IdhPnudHistoria: dataFigure(
      "tables-comparisons",
      "El IDH de cada provincia desde 1996",
      "UNDP Argentina's provincial index in seven years from 1996 to 2024. All rights reserved by UNDP.",
    ),
    IdhPnudProvincias: dataFigure(
      "maps",
      "Mapa del IDH por provincia",
      "UNDP Argentina's provincial index of 2024 and its three parts, map and full table. All rights reserved by UNDP.",
    ),
    InternetBuscador: dataFigure(
      "tables-comparisons",
      "Buscador de internet por localidad",
      "Search box over ENACOM's 4,000 towns and every department: the chosen place's share of fibre, cable, satellite, wireless, ADSL and 100 Mbps+, beside its province and the country.",
    ),
    InternetCifras: dataFigure(
      "charts-summaries",
      "Internet fija en Argentina, en tres cifras",
      "The country's share of fibre, of connections of 100 Mbps or more and of satellite, with the quarter.",
    ),
    InternetCiudades: dataFigure(
      "tables-comparisons",
      "Internet en las localidades más grandes",
      "The thirty places with the most fixed connections: fibre, cable, 100 Mbps+ and how many there are.",
    ),
    InternetFibraProvincias: dataFigure(
      "tables-comparisons",
      "Dónde avanzó más la fibra",
      "Each jurisdiction's share of fibre three years ago and today, by how much it grew.",
    ),
    InternetMapaDepartamentos: dataFigure(
      "maps",
      "Mapa de internet por departamento",
      "Map of the 528 departments, switchable between fibre, 100 Mbps+ and satellite, with a zoom to one province or to the Gran Buenos Aires and its table.",
    ),
    InternetMapaProvincias: dataFigure(
      "maps",
      "Mapa de internet por provincia",
      "Map and full table of the 24 jurisdictions, switchable between fibre, 100 Mbps+, satellite and connections per 100 homes.",
    ),
    InternetSinFibra: dataFigure(
      "tables-comparisons",
      "Localidades más grandes sin fibra declarada",
      "The twelve largest towns where no company declares fibre, and how many towns are in that situation.",
    ),
    InternetTecnologias: dataFigure(
      "charts-summaries",
      "Con qué tecnología se conecta el país",
      "Connections by technology since 2014, with a table of the same quarter of every year.",
    ),
    InternetVelocidadMedida: dataFigure(
      "tables-comparisons",
      "Velocidad medida y contratada por provincia",
      "M-Lab's measured median beside ENACOM's contracted average for each jurisdiction, with the number of tests. For comparing provinces only.",
    ),
    PrecioInternetCifras: dataFigure(
      "charts-summaries",
      "El precio de internet, en tres cifras",
      "The average revenue per connection and month, its real change in a year and the contracted speed.",
    ),
    PrecioInternetHistoria: dataFigure(
      "charts-summaries",
      "Precio promedio de internet desde 2017",
      "The average revenue per connection since 2017, switchable between real pesos, real pesos per Mbps and nominal, with a yearly table.",
    ),
    PrecioInternetPlanes: dataFigure(
      "tables-comparisons",
      "Precio de lista y promocional de los planes",
      "The plans of ENACOM's comparator with their list price, promotional price and how long the promotion lasts, dated.",
    ),
    SoloCelularAccesos: dataFigure(
      "tables-comparisons",
      "Crecimiento de la internet fija y la móvil",
      "INDEC's fixed and mobile connections by jurisdiction since the month of 2022 matching the latest one.",
    ),
    SoloCelularCifras: dataFigure(
      "charts-summaries",
      "Cómo se conectan los hogares, en tres cifras",
      "Homes with internet only on the phone, with internet at home and with neither, in the 2022 census.",
    ),
    SoloCelularCruce: dataFigure(
      "tables-comparisons",
      "Internet fija donde más se depende del celular",
      "Departments grouped by how many homes depended on the phone in 2022, with today's fixed connections per 100 homes, fibre, satellite and speed of each group.",
    ),
    SoloCelularExtremos: dataFigure(
      "tables-comparisons",
      "Departamentos que más dependen del celular",
      "The ten departments with the most phone-only homes and the ten with the most homes without any internet.",
    ),
    SoloCelularMapa: dataFigure(
      "maps",
      "Mapa de hogares con internet solo en el celular",
      "Census map of the 527 departments, switchable between phone-only, no internet and internet at home, with a zoom to one province.",
    ),
    SoloCelularProvincias: dataFigure(
      "tables-comparisons",
      "Cómo se conectan los hogares de cada provincia",
      "The 24 jurisdictions by their share of phone-only homes, homes without internet and homes with it.",
    ),
    PrecioSeguridadMapa: dataFigure(
      "maps",
      "Dónde conviene alquilar según precio y delitos",
      "The combined score by barrio, shaded, with every region and its score listed underneath.",
    ),
    PrecioSeguridadResumen: dataFigure(
      "tables-comparisons",
      "Las dos variables, y por qué no se pueden sumar",
      "Rent and crime side by side with their spreads, which is the figure that justifies working in ranks rather than in levels.",
    ),
    PrecioSeguridadRanking: dataFigure(
      "tables-comparisons",
      "El ranking, con el cálculo a la vista",
      "Both ends of the ranking with the price position, the safety position and the levels behind them, so the score can be checked rather than trusted.",
    ),
    PrecioSeguridadDispersion: dataFigure(
      "charts-summaries",
      "Lo que el mercado ya cobra por la seguridad",
      "Rent per m² against recorded crime for every comparable barrio, with the fitted line and the cheap-and-quiet quadrant marked.",
    ),
    PrecioSeguridadCobertura: dataFigure(
      "tables-comparisons",
      "Los barrios que el ranking no puede ver",
      "The barrios without a publishable rent, ordered by how quiet they are — the page's second-best list rather than an apology.",
    ),
    PrecioSeguridadSensibilidad: dataFigure(
      "tables-comparisons",
      "¿Cambia la respuesta si cambian los supuestos?",
      "The same ranking recomputed for every unit size and every crime cut, so the names that survive all six are visible.",
    ),
    SeguridadPorDelitoGanadores: dataFigure(
      "charts-summaries",
      "El barrio más calmo cambia con el delito",
      "Which barrio comes out calmest depends on which offence you count — the finding the whole page rests on.",
    ),
    SeguridadPorDelitoComparacion: dataFigure(
      "tables-comparisons",
      "Los perfiles que el promedio esconde",
      "Barrios by robbery, theft and offences against persons separately, with rent beside them.",
    ),
    BarriosSubestimadosResumen: dataFigure(
      "tables-comparisons",
      "Cuatro barrios, cuatro formas de rendir más",
      "The shortlist with rent, crime and the advantage that does not show up in the price.",
    ),
    BarriosSubestimadosPerfiles: dataFigure(
      "charts-summaries",
      "Perfil de cada barrio",
      "One profile per shortlisted barrio, for the section that argues each case in prose.",
    ),
    BarriosSubestimadosContraste: dataFigure(
      "charts-summaries",
      "Los que quedaron en la puerta",
      "The barrios that nearly made the shortlist and why they did not — what keeps the selection from looking arbitrary.",
    ),
    BarriosSubestimadosComparador: dataFigure(
      "charts-summaries",
      "Cambiá la prioridad, no los datos",
      "An interactive re-weighting of the same barrios, so a reader can put their own priority in and see the order change.",
    ),
  };

export const CONTENT_COMPONENT_DEFINITIONS = {
  // ── guides ────────────────────────────────────────────────────────────────
  ClosingCta: {
    sections: [
      "guias",
      "proveedores",
      "noticias",
      "estadisticas",
      "investigaciones",
      "energia",
    ],
    kind: "container",
    props: z
      .object({
        title: z.string().min(1).optional(),
      })
      .strict(),
    description:
      "Closing call to action. Give it a guide-specific `title` and two sentences of body copy; without them it falls back to generic wording.",
    authoring: {
      label: "Cierre con CTA",
      group: "article-structure",
      rank: 60,
      defaultProps: { title: "Título específico" },
      childPlaceholder: "Dos frases relacionadas con esta página.",
      notes: [
        "Incluye un título y copy específicos de la página; el bloque también añade sus botones.",
      ],
    },
  },
  ProbarCta: {
    // Data pages too, for the one whose figure takes an input off a real
    // document: the ABL calculator asks for the VFH printed on the AGIP boleta,
    // so its reader has the boleta open exactly as a guide's reader does.
    sections: ["guias", "proveedores", ...DATA_SECTIONS],
    kind: "container",
    props: z
      .object({
        vendor: z.string().min(1).optional(),
        noun: z.string().min(1).optional(),
      })
      .strict(),
    description:
      'Mid-article prompt to drop a bill, for the reader who has the document open. `vendor` names the issuer; `noun` is what that document is called ("boleta", "liquidación") and defaults to "factura".',
    authoring: {
      label: "Invitación a probar",
      group: "calls-to-action",
      rank: 10,
      childPlaceholder: "Texto breve para invitar a probar la app.",
    },
  },
  CtaButton: {
    sections: ["guias", "proveedores"],
    kind: "container",
    props: z
      .object({
        href: z
          .string()
          .min(1)
          // Content may link into this site or out of it, but a `javascript:`
          // or `data:` href is a script delivered through an attribute — the
          // one place a link is not just a link.
          .refine(
            (h) => /^(https?:\/\/|\/|#|mailto:)/.test(h),
            "must be a site path, an http(s) URL, an anchor or a mailto: link",
          ),
        variant: z.enum(["solid", "invert"]).optional(),
        newTab: z.boolean().optional(),
      })
      .strict(),
    description: "A single call-to-action button.",
    authoring: {
      label: "Botón CTA",
      group: "calls-to-action",
      rank: 20,
      propertyDescriptions: {
        href: "Ruta del sitio, URL https, ancla o enlace mailto.",
        variant: "Aspecto del botón.",
        newTab: "Abre el enlace en una pestaña nueva.",
      },
      propertyPlaceholders: { href: "/demo" },
      childPlaceholder: "Texto del botón",
    },
  },
  CtaRow: {
    sections: ["guias", "proveedores"],
    kind: "container",
    props: noProps,
    description: "Places a couple of CTA buttons side by side.",
    authoring: {
      label: "Fila de botones",
      group: "calls-to-action",
      rank: 30,
      childPlaceholder: "<DemoCta />\n\n<SignupCta />",
    },
  },
  DemoCta: {
    sections: ["guias", "proveedores"],
    kind: "container",
    props: noProps,
    description:
      'Button to the demo. Children replace the label ("Ver la demo").',
    authoring: {
      label: "Botón de demo",
      group: "calls-to-action",
      rank: 40,
      childPlaceholder: "Ver la demo",
    },
  },
  SignupCta: {
    sections: ["guias", "proveedores"],
    kind: "container",
    props: noProps,
    description: "Button to sign-up. Children replace the label.",
    authoring: {
      label: "Botón de registro",
      group: "calls-to-action",
      rank: 50,
      childPlaceholder: "Crear una cuenta",
    },
  },
  InflacionChart: {
    sections: ["guias", "proveedores"],
    kind: "leaf",
    props: z.object({ chart: chartIdSchema }).strict(),
    description:
      "A server-rendered SVG chart from the inflation dataset. `chart` picks which one; the ids are fixed by the data module.",
    authoring: {
      label: "Gráfico de inflación",
      group: "charts-summaries",
      rank: 10,
      propertyDescriptions: {
        chart: "Identificador de la serie que se quiere mostrar.",
      },
    },
  },
  CalculadoraAlquiler: {
    sections: ["guias"],
    kind: "leaf",
    props: noProps,
    description:
      "Interactive rent-update calculator: the reader enters the starting rent, the contract's start date, the index (IPC or ICL) and how often it adjusts, and gets every adjustment computed from the official INDEC and BCRA series.",
    authoring: {
      label: "Calculadora de alquiler",
      group: "tables-comparisons",
      rank: 20,
      notes: [
        "Escribe el componente bare, sin propiedades: <CalculadoraAlquiler />.",
        "Una vez por página, donde el texto ya explicó qué es cada índice. Los números salen del ICL del BCRA y del IPC nacional del INDEC (`bun run data:alquiler`), así que la prosa no repite montos ni porcentajes del cálculo.",
      ],
    },
  },
  TrustBlock: {
    sections: ["guias", "proveedores"],
    kind: "leaf",
    props: noProps,
    description:
      "The site's trust strip. Sizes itself off its container, so an article column gets the ledger-row form.",
    authoring: {
      label: "Franja de confianza",
      group: "article-structure",
      rank: 10,
      notes: ["Escribe el componente bare, sin propiedades."],
    },
  },
  Faq: {
    sections: [
      "guias",
      "proveedores",
      "noticias",
      "estadisticas",
      "investigaciones",
      "energia",
    ],
    kind: "leaf",
    props: CONTEXT_BOUND,
    description:
      "Renders the questions from this page's `faq` metadata, and marks where they appear. Write a bare <Faq />; the questions themselves are metadata, not body.",
    authoring: {
      label: "Preguntas frecuentes",
      group: "article-structure",
      rank: 20,
      notes: [
        "Al insertarlo aparecen en la barra lateral los campos obligatorios de FAQ; las preguntas vienen de metadata, no de hijos ni propiedades.",
        "Escribe el componente bare, sin propiedades.",
      ],
    },
  },
  Resumen: {
    // Registered for every section, but it is a *long page* block: it exists so
    // a reader landing on an estadística or an investigación gets the answer
    // before scrolling through the argument. A guide is already the short
    // version of itself, so on `guias` and `noticias` it usually adds a second
    // opening to a page that only needed one.
    sections: [
      "guias",
      "proveedores",
      "noticias",
      "estadisticas",
      "investigaciones",
      "energia",
    ],
    kind: "container",
    props: noProps,
    description:
      "The page's answer up front — two or three sentences on a tinted block, the tl;dr. It is the FIRST thing in the body: above the intro paragraph, never after it. Built for long pages (estadísticas, investigaciones); on a guide or a noticia it rarely earns its place, and leaving it out is the normal choice. Wrap prose only — not a figure, a list or another component.",
    authoring: {
      label: "Resumen de la página",
      group: "article-structure",
      rank: 5,
      childPlaceholder:
        "Dos o tres frases que respondan la pregunta de la página.",
      notes: [
        "Va PRIMERO, arriba de todo, antes del párrafo de introducción. Si tiene un párrafo por encima, está mal puesto.",
        "Es para páginas largas: estadísticas e investigaciones. En una guía o una noticia casi nunca hace falta; omitirlo es lo normal.",
        "Una sola vez por página.",
        "Es para el lector, no para el buscador: `summary` y `description` siguen siendo campos aparte.",
      ],
    },
  },
  Galeria: {
    // Every authored section. It was built for the vendor guides — "cómo pagar
    // la factura de X" is three screenshots of somebody else's checkout — but a
    // noticia showing two versions of a resolution, or an estadística showing
    // the source's own table beside the chart, wants exactly the same block.
    sections: [
      "guias",
      "proveedores",
      "noticias",
      "estadisticas",
      "investigaciones",
      "energia",
    ],
    kind: "container",
    children: { only: "image", min: 2, max: 6 },
    props: z.object({ title: z.string().min(1).max(60).optional() }).strict(),
    description:
      'Two to six images as a row of matching tiles that open full-screen, zoomable, with arrows. The images are written between the tags as ordinary markdown — `![alt](/media/…/archivo.png "pie de foto")`, one per line, and nothing else goes inside. Reach for it when the pictures are a sequence a reader compares (the steps of a payment screen, two versions of a form); a single illustration is written loose in the prose, not wrapped in a gallery.',
    authoring: {
      label: "Galería de imágenes",
      group: "article-structure",
      rank: 12,
      propertyDescriptions: {
        title:
          "Rótulo opcional encima de la galería, p. ej. «Pantallas · Pago Rápido».",
      },
      propertyPlaceholders: { title: "Pantallas · Pago Rápido" },
      childPlaceholder:
        '![Qué muestra la primera imagen](/media/<id>/archivo-1.png "Pie de foto opcional.")\n![Qué muestra la segunda imagen](/media/<id>/archivo-2.png)',
      notes: [
        "Adentro van solo imágenes de la biblioteca, una por línea. Un párrafo, un enlace o un componente entre las etiquetas es un error de validación.",
        "Entre dos y seis. Una imagen sola se escribe suelta en el texto.",
        "El texto entre comillas después de la URL es el pie de foto, y es opcional; el texto alternativo sigue siendo el texto alternativo.",
        "Las miniaturas se recortan a 4:3 para que la fila quede pareja; la imagen entera se ve al ampliarla.",
      ],
    },
  },
  RelatedGuides: {
    sections: ["guias", "proveedores"],
    kind: "leaf",
    props: CONTEXT_BOUND,
    description:
      "The related-guides block. The page computes the list; write a bare <RelatedGuides /> where it should appear. On a guide it is guides sharing its categories and place; on a proveedores page it is every published guide whose `vendor` is this page's `vendor`.",
    authoring: {
      label: "Guías relacionadas",
      group: "article-structure",
      rank: 40,
      notes: [
        "La página calcula la lista; no agregues propiedades.",
        "En una página de proveedor lista las guías cuyo `vendor` coincide con el de la página.",
      ],
    },
  },
  // Shared statistics/research article furniture. The author writes bare tags;
  // the route binds the page-specific data from CMS JSONB.
  Fuentes: {
    // Not only a data-page block. A guide that walks through a real document
    // rests on the same kind of primary material a statistics page does — the
    // distributor's own "conocé tu factura", the ENARGAS resolution behind a
    // charge — and a reader who wants to check a claim deserves the link in the
    // article rather than nowhere. Noticias gets the tag for the same reason
    // and reads it from the same shared metadata key.
    sections: ["guias", "proveedores", "noticias", ...DATA_SECTIONS],
    kind: "leaf",
    props: CONTEXT_BOUND,
    description: "Renders this page's source metadata.",
    authoring: {
      label: "Fuentes",
      group: "article-structure",
      rank: 30,
      notes: [
        "Al insertarlo aparecen en la barra lateral los campos obligatorios de fuentes; el contenido viene de metadata.",
        "Escribe el componente bare, sin propiedades.",
      ],
    },
  },
  Metodologia: {
    // Every section, like the FAQ. A guide that computes anything — a
    // comparison table, a "cuánto pagarías" figure — owes the reader the same
    // account of how, and most guides compute nothing and never place the tag.
    sections: ["guias", "proveedores", "noticias", ...DATA_SECTIONS],
    kind: "leaf",
    props: CONTEXT_BOUND,
    description:
      "Renders this page's `methodology` metadata: sources, period, coverage, metrics and limitations, one line each, whichever of the five are filled in. Write a bare <Metodologia />, before <Faq /> and <Fuentes />.",
    authoring: {
      label: "Metodología",
      group: "article-structure",
      // Before the FAQ (20) and the sources (30): how the numbers were made,
      // then the questions about them, then where to check them.
      rank: 15,
      notes: [
        "Al insertarlo aparecen en la barra lateral los cinco campos de metodología; el contenido viene de metadata.",
        "Los cinco campos son opcionales, pero al menos uno tiene que estar completo o el bloque no se dibuja.",
        "Escribe el componente bare, sin propiedades.",
      ],
    },
  },
  Subpaginas: {
    sections: DATA_SECTIONS,
    kind: "leaf",
    props: CONTEXT_BOUND,
    description: "Renders direct CMS children of this hub page.",
    authoring: {
      label: "Subpáginas",
      group: "article-structure",
      rank: 50,
      notes: ["La página calcula las hijas directas; no agregues propiedades."],
    },
  },
  // ── proveedores ───────────────────────────────────────────────────────────
  ProviderSummary: {
    // Only a company page has a company to summarise.
    sections: ["proveedores"],
    kind: "leaf",
    props: CONTEXT_BOUND,
    description:
      "The company card that opens a proveedores page: logo, «¿Qué es X?», the services as badges and the website, up to four figures (clientes, desde, tipo, sede), then CUIT, razón social, regulator and, when it differs from the razón social, the name printed on the bill. Write a bare <ProviderSummary /> first in the body; the data is `metadata.provider` (logo as `logoMediaId`, a media-library id; `services` a list of strings) and the name is `metadata.vendor`.",
    authoring: {
      label: "Ficha del proveedor",
      group: "article-structure",
      rank: 1,
      notes: [
        "Va primero en el cuerpo, antes del párrafo de introducción.",
        "Al insertarlo aparece en la pestaña Componentes: el logo se elige de la biblioteca y los textos se completan ahí. El nombre sale del campo «Proveedor».",
        "Cada campo es opcional; uno vacío no se dibuja.",
        "Escribe el componente bare, sin propiedades.",
      ],
    },
  },
  IndicadoresFinancieros: {
    sections: ["proveedores"],
    kind: "leaf",
    props: CONTEXT_BOUND,
    description:
      "Annual financial charts and tables from metadata.financials. Each chart states its entity, unit, accounting basis and limitations. Optional usdConversion adds ARS/USD views. Report and FX links belong only to metadata.sources / Fuentes. Write a bare <IndicadoresFinancieros />.",
    authoring: {
      label: "Indicadores financieros",
      group: "charts-summaries",
      rank: 15,
      notes: [
        "Completa los gráficos anuales en Componentes. No mezcles resultados trimestrales con anuales ni distintas bases monetarias.",
      ],
    },
  },
  Opiniones: {
    // Ratings are about a company, and only a company page has one.
    sections: ["proveedores"],
    kind: "leaf",
    props: CONTEXT_BOUND,
    description:
      "The public ratings of the company: one row per platform (Google Play, App Store, Trustpilot, Defensa del Consumidor…) with its score out of 5 as a five-cell bar, the review count, and the date the numbers were read. Write a bare <Opiniones />; the data is `metadata.reviews` — `updated` (YYYY-MM-DD) and `sources`, each `{ name, score, count?, url? }`. Renders nothing while `sources` is empty.",
    authoring: {
      label: "Opiniones",
      group: "tables-comparisons",
      rank: 10,
      notes: [
        "Al insertarlo aparece en la pestaña Componentes: una fila por plataforma, con su nota sobre 5, la cantidad de reseñas y el enlace a la página de la empresa ahí.",
        "Las notas se copian a mano de cada plataforma: completa la fecha en que las leíste, porque el bloque la muestra.",
        "Escribe el componente bare, sin propiedades.",
      ],
    },
  },
  PaginaRelacionada: {
    // Guides can point readers to a related statistics or research page too;
    // the href schema below keeps the card from becoming a generic escape hatch.
    sections: ["guias", "proveedores", ...DATA_SECTIONS],
    kind: "container",
    props: z
      .object({
        href: z.string().regex(/^\/(estadisticas|investigaciones|energia)\//),
      })
      .strict(),
    description: "A related statistics, research or energy-atlas page card.",
    authoring: {
      label: "Página relacionada",
      group: "article-structure",
      rank: 70,
      propertyDescriptions: {
        href: "Ruta de una página de estadísticas, investigación o energía.",
      },
      propertyPlaceholders: { href: "/estadisticas/ruta" },
      childPlaceholder: "Una frase que explique por qué seguir leyendo.",
      notes: [
        "La ruta debe comenzar con /estadisticas/, /investigaciones/ o /energia/.",
      ],
    },
  },
  IpcViviendaChart: {
    sections: ["estadisticas"],
    kind: "leaf",
    props: z
      .object({
        region: z.enum([
          "nacional",
          "gba",
          "pampeana",
          "noreste",
          "noroeste",
          "cuyo",
          "patagonia",
        ]),
        variacion: z.enum(["mensual", "interanual"]),
      })
      .strict(),
    description: "IPC housing chart for one INDEC region and variation.",
    authoring: {
      label: "IPC de vivienda",
      group: "charts-summaries",
      rank: 20,
      propertyDescriptions: {
        region: "Región del INDEC que se quiere comparar.",
        variacion: "Período de variación que muestra el gráfico.",
      },
    },
  },
  ResumenRegion: {
    sections: ["estadisticas"],
    kind: "leaf",
    props: z
      .object({
        region: z.enum([
          "gba",
          "pampeana",
          "noreste",
          "noroeste",
          "cuyo",
          "patagonia",
        ]),
      })
      .strict(),
    description: "Current IPC summary for one INDEC region.",
    authoring: {
      label: "Resumen regional del IPC",
      group: "charts-summaries",
      rank: 30,
      propertyDescriptions: {
        region: "Región del INDEC que resume la tarjeta.",
      },
    },
  },
  // ── energia ───────────────────────────────────────────────────────────────
  AtlasMapa: {
    sections: ["energia"],
    kind: "leaf",
    props: z.object({ fuente: z.enum(FUENTES).optional() }).strict(),
    description:
      "The energy atlas map: provinces shaded by monthly demand, generation or the ratio between them, every power plant as a dot sized by capacity, a month slider and the profile of the selected province. `fuente` opens it on one source of generation; without it every plant is shown. The reader can change both. It carries its own source line.",
    authoring: {
      label: "Mapa del atlas de energía",
      group: "maps",
      rank: 10,
      propertyDescriptions: {
        fuente: "Fuente de generación con la que se abre el mapa.",
      },
      notes: [
        "Una sola vez por página: es el mismo mapa de la portada del atlas.",
        "Los datos se actualizan con el código, no desde el CMS.",
      ],
    },
  },
  NuclearFicha: {
    sections: ["energia"],
    kind: "leaf",
    props: z.object({ central: z.enum(NUCLEAR_IDS) }).strict(),
    description:
      "One nuclear plant's card: place, current state with the date it was checked, capacity, generation over twelve months, connection to the grid, reactor and fuel. `central` picks the plant. For the top of that plant's own section.",
    authoring: {
      label: "Ficha de una central nuclear",
      group: "charts-summaries",
      rank: 30,
      propertyDescriptions: { central: "Central que muestra la ficha." },
    },
  },
  ...DATA_LEAF_COMPONENTS,
} as const satisfies Record<string, ContentComponentDefinition>;

export type ContentComponentName = keyof typeof CONTENT_COMPONENT_DEFINITIONS;

export const CONTENT_COMPONENT_NAMES = Object.keys(
  CONTENT_COMPONENT_DEFINITIONS,
) as ContentComponentName[];

export function isContentComponentName(
  name: string,
): name is ContentComponentName {
  return Object.hasOwn(CONTENT_COMPONENT_DEFINITIONS, name);
}

export function componentDefinition(
  name: string,
): ContentComponentDefinition | undefined {
  return isContentComponentName(name)
    ? (CONTENT_COMPONENT_DEFINITIONS[name] as ContentComponentDefinition)
    : undefined;
}

/** The components a given section may use. */
export function componentsForSection(
  section: ContentSection,
): ContentComponentName[] {
  return CONTENT_COMPONENT_NAMES.filter((name) =>
    (
      CONTENT_COMPONENT_DEFINITIONS[name] as ContentComponentDefinition
    ).sections.includes(section),
  );
}
