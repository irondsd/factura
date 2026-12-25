import { DataFigure } from "@/components/figures/DataFigure";
import { type DataColumn, DataTable } from "@/components/figures/DataTable";
import { GENERACION_FUENTE, IMPORTACION, MESES } from "@/content/energia/atlas";
import {
  COMBUSTIBLES,
  type Combustible,
  EMISIONES,
  FACTOR_12,
  FACTOR_OFICIAL,
  FACTOR_OFICIAL_URL,
  type MesEmision,
  VENTANAS,
  extremos,
  factorPeriodo,
} from "@/content/energia/emision";
import type { Fuente } from "@/content/energia/fuentes";
import { fuenteColor } from "@/content/energia/fuentes";
import { PAGINAS } from "@/content/energia/paginas";
import { paginasPublicadas } from "./AtlasNav";
import { EnlaceAtlas } from "./EnlaceAtlas";
import { FuenteEmision } from "./FuenteEmision";
import { HuellaMensualGrafico } from "./HuellaMensual";
import { mesCorto, mesLargo, numero, pct } from "./formato";

// The CO₂ page's figures as tables. Server components: what a crawler and a
// screen reader get, and why the browser is not sent `atlas.ts` for them.

const TARJETA = "fd-card my-7 px-4 pt-5 pb-3.5";
const ENLACE =
  "text-accent-text underline decoration-dotted underline-offset-[3px] hover:decoration-solid";

if (EMISIONES.some(({ mes }, i) => mes !== MESES[i])) {
  throw new Error("cammesa-emision.json and cammesa.json are out of step");
}

/** The share of one month's supply that a source gave, per cent. */
const parte = (fuentes: readonly Fuente[], i: number): number =>
  (fuentes.reduce((s, f) => s + GENERACION_FUENTE[f][i], 0) /
    EMISIONES[i].oferta) *
  100;

const factorColumna: DataColumn<number> = {
  header: "g de CO₂ por kWh",
  numeric: true,
  cellClassName: "pr-3 font-semibold",
  headClassName: "pr-3",
  cell: (i) => numero(EMISIONES[i].factor, "es", 1),
};
const mesColumna: DataColumn<number> = {
  header: "Mes",
  rowHeader: true,
  cellClassName: "pr-3 text-left font-normal whitespace-nowrap",
  cell: (i) => mesCorto(EMISIONES[i].mes, "es"),
};

/** <HuellaMensual />: the factor since January 2023, chart and every month. */
export function HuellaMensual() {
  const todos = EMISIONES.map((_, i) => i).reverse();
  const { min, max } = extremos({ id: "todos", meses: todos });
  return (
    <DataFigure
      className={TARJETA}
      header={{ title: "Gramos de CO₂ por kWh, por mes" }}
      caption={`El máximo de la serie es de ${mesLargo(EMISIONES[max].mes, "es")} (${numero(EMISIONES[max].factor, "es", 0)} g) y el mínimo, de ${mesLargo(EMISIONES[min].mes, "es")} (${numero(EMISIONES[min].factor, "es", 0)} g).`}
      note={<FuenteEmision />}
    >
      <HuellaMensualGrafico
        etiqueta={`Factor de emisión mensual de la red eléctrica desde ${mesLargo(EMISIONES[0].mes, "es")}. Los valores están en la tabla que sigue.`}
      />
      <details className="mt-4 border-t border-line pt-3">
        <summary className="cursor-pointer font-prose text-[13px] text-ink">
          Ver todos los meses en una tabla
        </summary>
        <div className="mt-3 max-h-[420px] overflow-auto">
          <DataTable
            rows={todos}
            rowKey={(i) => EMISIONES[i].mes}
            columns={[
              mesColumna,
              factorColumna,
              {
                header: "Electricidad entregada (GWh)",
                numeric: true,
                cell: (i) => numero(EMISIONES[i].oferta / 1000, "es"),
              },
            ]}
          />
        </div>
      </details>
    </DataFigure>
  );
}

/** <HuellaDoceMeses />: the last twelve months, with what moved them. */
export function HuellaDoceMeses() {
  const { meses } = VENTANAS[0];
  const { min, max } = extremos(VENTANAS[0]);
  const porcentaje = (
    header: string,
    fuentes: readonly Fuente[],
  ): DataColumn<number> => ({
    header,
    numeric: true,
    headClassName: "pr-1.5 last:pr-0 sm:pr-3",
    cellClassName: "pr-1.5 last:pr-0 sm:pr-3 whitespace-nowrap",
    cell: (i) => pct(parte(fuentes, i), "es"),
  });
  return (
    <DataFigure
      className={TARJETA}
      header={{ title: "Factor de emisión, últimos 12 meses" }}
      caption="Los porcentajes son la parte de cada fuente en la electricidad que entregó la red ese mes. Falta la importada, que completa el 100 %."
      note={<FuenteEmision />}
    >
      <div className="overflow-x-auto">
        <DataTable
          rows={[...meses].reverse()}
          rowKey={(i) => EMISIONES[i].mes}
          columns={[
            {
              ...mesColumna,
              // Six columns have to fit a phone: tighter gaps, labels below.
              cellClassName:
                "pr-1.5 text-left font-normal whitespace-nowrap sm:pr-3",
              cell: (i) => (
                <>
                  {mesCorto(EMISIONES[i].mes, "es")}
                  {(i === min || i === max) && (
                    <span className="block font-prose text-xs text-accent-text sm:ml-2 sm:inline">
                      {i === min ? "mín" : "máx"}
                    </span>
                  )}
                </>
              ),
            },
            {
              ...factorColumna,
              headClassName: "pr-1.5 sm:pr-3",
              cellClassName: "pr-1.5 font-semibold sm:pr-3",
            },
            porcentaje("Térmica", ["termica"]),
            porcentaje("Hidro", ["hidro"]),
            porcentaje("Eólica, solar y bio", ["eolica", "solar", "bio"]),
            porcentaje("Nuclear", ["nuclear"]),
          ]}
        />
      </div>
    </DataFigure>
  );
}

const NOMBRE_COMBUSTIBLE: Record<Combustible, string> = {
  gas: "Gas natural",
  gasoil: "Gasoil",
  fueloil: "Fuel oil",
  carbon: "Carbón",
};
const NOMBRE_FUENTE: Record<Exclude<Fuente, "termica">, string> = {
  hidro: "Hidroeléctrica",
  eolica: "Eólica",
  nuclear: "Nuclear",
  solar: "Solar",
  bio: "Biomasa y biogás",
};

type FilaOrigen = {
  id: string;
  nombre: string;
  color: string;
  pagina?: Fuente;
  mwh: number;
  tco2: number;
};

/** <HuellaOrigen />: the last twelve months by origin — how much electricity,
 * how much CO₂ each kWh of it carries, and how much of the factor it explains.
 * The last column adds up to the factor, which is the page's argument. */
export async function HuellaOrigen() {
  const publicadas = await paginasPublicadas();
  const { meses } = VENTANAS[0];
  const sumar = (f: (i: number) => number) =>
    meses.reduce((s, i) => s + f(i), 0);
  const oferta = sumar((i) => EMISIONES[i].oferta);
  const filas: FilaOrigen[] = [
    ...COMBUSTIBLES.map((c) => ({
      id: c,
      nombre: NOMBRE_COMBUSTIBLE[c],
      color: fuenteColor("termica"),
      pagina: "termica" as const,
      mwh: sumar((i) => EMISIONES[i][c].mwh),
      tco2: sumar((i) => EMISIONES[i][c].tco2),
    })),
    ...(Object.keys(NOMBRE_FUENTE) as (keyof typeof NOMBRE_FUENTE)[]).map(
      (f) => ({
        id: f,
        nombre: NOMBRE_FUENTE[f],
        color: fuenteColor(f),
        pagina: f,
        mwh: sumar((i) => GENERACION_FUENTE[f][i]),
        tco2: 0,
      }),
    ),
    {
      id: "importada",
      nombre: "Importada",
      color: "var(--energia-seq-4)",
      mwh: sumar((i) => IMPORTACION[i]),
      tco2: 0,
    },
  ];
  const slugDe = (id?: Fuente) => {
    const slug = PAGINAS.find((p) => p.id === id)?.slug;
    return slug && publicadas.has(slug) ? slug : undefined;
  };
  const enlace = (fila: FilaOrigen) => {
    const slug = slugDe(fila.pagina);
    return slug && fila.pagina ? (
      <EnlaceAtlas
        href={`/energia/${slug}`}
        destino={fila.pagina}
        lugar="table"
        className={ENLACE}
      >
        {fila.nombre}
      </EnlaceAtlas>
    ) : (
      fila.nombre
    );
  };
  return (
    <DataFigure
      className={TARJETA}
      header={{
        title: "De dónde sale el factor",
        subtitle: `Últimos 12 meses, de ${mesLargo(EMISIONES[meses[0]].mes, "es")} a ${mesLargo(EMISIONES[meses[11]].mes, "es")}.`,
      }}
      caption="Gas natural, gasoil, fuel oil y carbón son los combustibles de las centrales térmicas. La última columna suma el factor de los doce meses."
      note={<FuenteEmision />}
    >
      <div className="overflow-x-auto">
        <DataTable
          rows={filas}
          rowKey={({ id }) => id}
          columns={[
            {
              header: "Origen",
              rowHeader: true,
              cellClassName: "pr-3 text-left font-normal",
              cell: (fila) => (
                <span className="inline-flex items-center gap-2">
                  <span
                    aria-hidden
                    className="size-2.5 shrink-0 rounded-full"
                    style={{ background: fila.color }}
                  />
                  <span>{enlace(fila)}</span>
                </span>
              ),
            },
            {
              header: "Parte de la electricidad",
              numeric: true,
              headClassName: "pr-3",
              cellClassName: "pr-3",
              cell: ({ mwh }) => pct((mwh / oferta) * 100, "es", 1),
            },
            {
              header: "g por kWh propio",
              numeric: true,
              headClassName: "pr-3",
              cellClassName: "pr-3",
              cell: ({ mwh, tco2 }) => numero((tco2 / mwh) * 1000, "es"),
            },
            {
              header: "Suma al factor (g)",
              numeric: true,
              cellClassName: "font-semibold",
              cell: ({ tco2 }) => numero((tco2 / oferta) * 1000, "es", 1),
            },
          ]}
          footer={
            <tr className="bg-paper">
              <th scope="row" className="fd-td pr-3 text-left">
                Total
              </th>
              <td className="fd-td fd-num pr-3">{pct(100, "es", 1)}</td>
              <td className="fd-td fd-num pr-3" />
              <td className="fd-td fd-num font-semibold">
                {numero(FACTOR_12, "es", 1)}
              </td>
            </tr>
          }
        />
      </div>
    </DataFigure>
  );
}

/** <HuellaFactorOficial />: the Secretaría de Energía's yearly factors beside
 * CAMMESA's, on the years both exist. */
export function HuellaFactorOficial() {
  const cammesa = (anio: number): string => {
    const meses = EMISIONES.flatMap(({ mes }: MesEmision, i) =>
      mes.startsWith(String(anio)) ? [i] : [],
    );
    return meses.length === 12 ? numero(factorPeriodo(meses), "es") : "–";
  };
  const gramos = (t: number) => numero(t * 1000, "es");
  // The years only CAMMESA has: they are why the last official one looks old.
  const ultimo = FACTOR_OFICIAL[FACTOR_OFICIAL.length - 1].anio;
  const soloCammesa = VENTANAS.map(({ id }) => Number(id)).filter(
    (anio) => anio > ultimo,
  );
  const filas = [
    ...soloCammesa.map((anio) => ({
      anio,
      combinado: "–",
      operacion: "–",
      construccion: "–",
    })),
    ...[...FACTOR_OFICIAL].reverse().map((fila) => ({
      anio: fila.anio,
      combinado: gramos(fila.combinado),
      operacion: gramos(fila.operacion),
      construccion: gramos(fila.construccion),
    })),
  ];
  return (
    <DataFigure
      className={TARJETA}
      header={{
        title: "Factor anual, según quién lo calcula",
        subtitle: "Gramos de CO₂ por kWh.",
      }}
      caption="La raya indica que el dato no está publicado. El margen combinado es el promedio simple de los márgenes de operación y de construcción, la ponderación que el archivo oficial indica para proyectos que no son eólicos ni solares."
      note={
        <>
          Fuentes: CAMMESA y{" "}
          <a
            href={FACTOR_OFICIAL_URL}
            target="_blank"
            rel="noopener noreferrer"
            className={ENLACE}
          >
            Secretaría de Energía
          </a>
          , archivo con los factores de {FACTOR_OFICIAL[0].anio} a {ultimo}. El
          valor anual de CAMMESA lo calcula Factura: el CO₂ de los doce meses
          dividido por la electricidad que entregó la red.
        </>
      }
    >
      <div className="overflow-x-auto">
        <DataTable
          rows={filas}
          rowKey={({ anio }) => String(anio)}
          columns={[
            {
              header: "Año",
              rowHeader: true,
              cellClassName: "pr-1.5 sm:pr-3 text-left font-normal",
              cell: ({ anio }) => anio,
            },
            {
              header: "CAMMESA",
              numeric: true,
              headClassName: "pr-1.5 sm:pr-3",
              cellClassName: "pr-1.5 sm:pr-3 font-semibold",
              cell: ({ anio }) => cammesa(anio),
            },
            {
              header: "Margen combinado",
              numeric: true,
              headClassName: "pr-1.5 sm:pr-3",
              cellClassName: "pr-1.5 sm:pr-3",
              cell: ({ combinado }) => combinado,
            },
            {
              header: "De operación",
              numeric: true,
              headClassName: "pr-1.5 sm:pr-3",
              cellClassName: "pr-1.5 sm:pr-3",
              cell: ({ operacion }) => operacion,
            },
            {
              header: "De construcción",
              numeric: true,
              cell: ({ construccion }) => construccion,
            },
          ]}
        />
      </div>
    </DataFigure>
  );
}
