import { DataFigure } from "@/components/figures/DataFigure";
import { type DataColumn, DataTable } from "@/components/figures/DataTable";
import {
  CAMMESA_URL,
  GENERACION,
  GENERACION_FUENTE,
  MESES,
  POTENCIA,
  ULTIMO_INDICE,
  ULTIMO_MES,
  doceMeses,
  generacionProvincia,
  generacionProvinciaFuente,
} from "@/content/energia/atlas";
import { CENTRALES } from "@/content/energia/centrales";
import { fuenteColor } from "@/content/energia/fuentes";
import type { Parque, PotenciaAnual } from "@/content/energia/parques";
import {
  PROVINCIA_IDS,
  PROVINCIAS,
  type ProvinciaId,
  nombreProvincia,
} from "@/content/energia/provincias";
import { niceTicks } from "@/lib/svg-chart";
import { BarrasTiempo } from "./BarrasTiempo";
import {
  HogaresParques,
  type NombreParque,
  TablaParques,
} from "./ParquesCliente";
import { diaLargo, gwh, mesCorto, mesLargo, mw, pct, twh } from "./formato";
import { sinAcentos } from "./texto";

// The figures /energia/parques-eolicos and /energia/parques-solares have in
// common; `EolicaFiguras.tsx` and `SolarFiguras.tsx` say what goes in them.
// Server components: every number is in the markup. The table and the calculator
// hand their rows to client halves.

export const TARJETA = "fd-card my-7 px-4 pt-5 pb-3.5";
const PERIODO_12 = `${mesLargo(MESES[ULTIMO_INDICE - 11], "es")} a ${mesLargo(ULTIMO_MES, "es")}`;

/** One page's farms, and the words for them. */
export type TipoParque = {
  fuente: "eolica" | "solar";
  /** «parque eólico», «parques eólicos». */
  nombre: NombreParque;
  /** Agrees with «generación» and «potencia»: «eólica». */
  ella: string;
  /** Agrees with «total»: «eólico». */
  el: string;
  parques: readonly Parque[];
  potenciaAnual: PotenciaAnual;
  /** The day CAMMESA's files were read. */
  fetched: string;
  /** Who told us the companies and places, for the note under the table. */
  origenes: string;
};

/** «Fuente: …», the line every one of these figures carries. */
function Fuente() {
  return (
    <>
      Fuente: elaboración de Factura sobre la base de{" "}
      <a
        href={CAMMESA_URL}
        target="_blank"
        rel="noopener noreferrer"
        className="text-accent-text underline decoration-dotted underline-offset-[3px] hover:decoration-solid"
      >
        CAMMESA
      </a>
      , datos hasta {mesLargo(ULTIMO_MES, "es")}.
    </>
  );
}

/** <…Cifras />: a year of generation, its share and the capacity. */
export function CifrasParques({ tipo }: { tipo: TipoParque }) {
  const mwh12 = doceMeses(GENERACION_FUENTE[tipo.fuente]);
  const generando = tipo.parques.filter((p) => p.mwh12 > 0).length;
  const datos = [
    {
      titulo: "Generación en 12 meses",
      valor: twh(mwh12, "es"),
      detalle: `De ${PERIODO_12}.`,
    },
    {
      titulo: "Parte de la generación del país",
      valor: pct((mwh12 / doceMeses(GENERACION)) * 100, "es", 1),
      detalle: "De la electricidad generada en Argentina en esos 12 meses.",
    },
    {
      titulo: "Potencia instalada",
      valor: mw(POTENCIA[tipo.fuente], "es"),
      detalle:
        generando === tipo.parques.length
          ? `En ${generando} parques.`
          : `En ${tipo.parques.length} parques; ${generando} generaron en esos 12 meses.`,
    },
  ];
  return (
    <figure className="my-7">
      <dl className="m-0 grid grid-cols-1 gap-px overflow-hidden rounded-panel border border-line bg-line sm:grid-cols-3">
        {datos.map(({ titulo, valor, detalle }) => (
          <div key={titulo} className="bg-card px-4 py-3.5">
            <dt className="font-prose text-xs font-medium text-muted">
              {titulo}
            </dt>
            <dd className="m-0 mt-1.5">
              <span className="font-display text-[32px] leading-none font-medium tracking-[-0.03em] whitespace-nowrap text-ink">
                {valor}
              </span>
              <span className="mt-1.5 block font-prose text-xs leading-[1.5] text-muted">
                {detalle}
              </span>
            </dd>
          </div>
        ))}
      </dl>
      <figcaption className="mt-2.5 font-prose text-xs text-muted">
        Datos de CAMMESA, actualizados el{" "}
        <time dateTime={tipo.fetched}>{diaLargo(tipo.fetched, "es")}</time>.
      </figcaption>
    </figure>
  );
}

type FilaProvincia = {
  id: ProvinciaId;
  mwh: number;
  parte: number;
  propia: number;
  parques: number;
  mw: number;
};

/** <…Provincias />: where the generation is, most first. */
export function ProvinciasParques({ tipo }: { tipo: TipoParque }) {
  const color = fuenteColor(tipo.fuente);
  const mwh12 = doceMeses(GENERACION_FUENTE[tipo.fuente]);
  const filas: FilaProvincia[] = PROVINCIA_IDS.flatMap((id) => {
    const parques = tipo.parques.filter((p) => p.provincia === id);
    if (parques.length === 0) return [];
    const mwh = doceMeses(generacionProvinciaFuente(id, tipo.fuente));
    return [
      {
        id,
        mwh,
        parte: (mwh / mwh12) * 100,
        propia: (mwh / doceMeses(generacionProvincia(id))) * 100,
        parques: parques.length,
        mw: parques.reduce((s, p) => s + p.mw, 0),
      },
    ];
  }).sort((a, b) => b.mwh - a.mwh);
  const mayor = filas[0].mwh;
  const columnas: DataColumn<FilaProvincia>[] = [
    {
      header: "Provincia",
      rowHeader: true,
      cellClassName: "min-w-[140px] pr-3 text-left font-semibold",
      cell: (f) => (
        <>
          {nombreProvincia(f.id, "es")}
          <span aria-hidden className="mt-1.5 block h-1.5">
            <span
              className="block h-full min-w-[2px] rounded-r-[3px]"
              style={{ width: `${(f.mwh / mayor) * 100}%`, background: color }}
            />
          </span>
        </>
      ),
    },
    {
      header: `Generación ${tipo.ella}`,
      numeric: true,
      headClassName: "pl-3",
      cellClassName: "pl-3 whitespace-nowrap",
      cell: (f) => gwh(f.mwh, "es"),
    },
    {
      header: `Parte del total ${tipo.el}`,
      numeric: true,
      headClassName: "pl-3",
      cellClassName: "pl-3 whitespace-nowrap",
      cell: (f) =>
        f.parte < 0.1 ? `<${pct(0.1, "es", 1)}` : pct(f.parte, "es", 1),
    },
    {
      header: "Potencia",
      numeric: true,
      headClassName: "pl-3",
      cellClassName: "pl-3 whitespace-nowrap",
      cell: (f) => mw(f.mw, "es"),
    },
    {
      header: "Parques",
      numeric: true,
      headClassName: "pl-3",
      cellClassName: "pl-3",
      cell: (f) => f.parques,
    },
    {
      header: "Parte de lo que genera la provincia",
      numeric: true,
      headClassName: "pl-3",
      cellClassName: "pl-3 whitespace-nowrap",
      cell: (f) => pct(f.propia, "es", f.propia < 10 ? 1 : 0),
    },
  ];
  return (
    <DataFigure
      className={TARJETA}
      header={{
        title: `Generación ${tipo.ella} por provincia`,
        subtitle: `De ${PERIODO_12}`,
      }}
      note={<Fuente />}
    >
      <div className="overflow-x-auto">
        <DataTable
          className="min-w-[620px]"
          rows={filas}
          rowKey={(f) => f.id}
          columns={columnas}
        />
      </div>
    </DataFigure>
  );
}

/** <…Mensual />: the country's generation by month. */
export function MensualParques({ tipo }: { tipo: TipoParque }) {
  const serie = GENERACION_FUENTE[tipo.fuente];
  const { hi } = niceTicks(0, Math.max(...serie) / 1000, 3);
  const meses = MESES.map((_, i) => i).reverse();
  const parte = (i: number) => pct((serie[i] / GENERACION[i]) * 100, "es", 1);
  return (
    <DataFigure
      className={TARJETA}
      header={{ title: `Generación ${tipo.ella} por mes, en GWh` }}
      note={<Fuente />}
    >
      <BarrasTiempo
        etiqueta={`Generación ${tipo.ella} mensual del país. Con las flechas se cambia de mes; los valores están en la tabla que sigue.`}
        filas={[
          {
            id: tipo.fuente,
            nombre: "Todos los parques",
            valores: serie.map((v) => v / 1000),
            textos: serie.map((v) => gwh(v, "es")),
          },
        ]}
        periodos={MESES.map((mes) => mesLargo(mes, "es"))}
        marcas={MESES.flatMap((mes, indice) =>
          mes.endsWith("-01") ? [{ indice, texto: mes.slice(0, 4) }] : [],
        )}
        tope={hi}
        topeTexto={gwh(hi * 1000, "es")}
        color={fuenteColor(tipo.fuente)}
        alto={150}
      />
      <details className="mt-4 border-t border-line pt-3">
        <summary className="cursor-pointer font-prose text-[13px] text-ink">
          Ver todos los meses en una tabla
        </summary>
        <div className="mt-3 max-h-[420px] overflow-auto">
          <DataTable
            rows={meses}
            rowKey={(i) => MESES[i]}
            columns={[
              {
                header: "Mes",
                rowHeader: true,
                cellClassName: "pr-3 text-left font-normal whitespace-nowrap",
                cell: (i) => mesCorto(MESES[i], "es"),
              },
              {
                header: `Generación ${tipo.ella}`,
                numeric: true,
                cell: (i) => gwh(serie[i], "es"),
              },
              {
                header: "Parte de la generación del país",
                numeric: true,
                cell: parte,
              },
            ]}
          />
        </div>
      </details>
    </DataFigure>
  );
}

/** <…Potencia />: installed capacity by year, from the first farm. */
export function PotenciaParques({ tipo }: { tipo: TipoParque }) {
  const serie = tipo.potenciaAnual;
  const { hi } = niceTicks(0, Math.max(...serie.map((f) => f.mw)), 3);
  const actual = serie[serie.length - 1].anio;
  const cierre = ULTIMO_MES.endsWith("-12");
  const anios = serie.map((_, i) => i).reverse();
  return (
    <DataFigure
      className={TARJETA}
      header={{ title: `Potencia ${tipo.ella} instalada por año, en MW` }}
      caption={
        cierre
          ? "Cada año muestra la potencia al cierre."
          : `Cada año muestra la potencia al cierre; ${actual}, la de ${mesLargo(ULTIMO_MES, "es")}.`
      }
      note={<Fuente />}
    >
      <BarrasTiempo
        etiqueta={`Potencia ${tipo.ella} instalada por año. Con las flechas se cambia de año; los valores están en la tabla que sigue.`}
        filas={[
          {
            id: "potencia",
            nombre: "Todos los parques",
            valores: serie.map((f) => f.mw),
            textos: serie.map((f) => mw(f.mw, "es")),
          },
        ]}
        periodos={serie.map((f) => String(f.anio))}
        marcas={serie.flatMap((f, indice) =>
          f.anio % 4 === 2 ? [{ indice, texto: String(f.anio) }] : [],
        )}
        tope={hi}
        topeTexto={mw(hi, "es")}
        color={fuenteColor(tipo.fuente)}
        alto={150}
      />
      <details className="mt-4 border-t border-line pt-3">
        <summary className="cursor-pointer font-prose text-[13px] text-ink">
          Ver todos los años en una tabla
        </summary>
        <div className="mt-3">
          <DataTable
            rows={anios}
            rowKey={(i) => String(serie[i].anio)}
            columns={[
              {
                header: "Año",
                rowHeader: true,
                cellClassName: "text-left font-normal",
                cell: (i) => serie[i].anio,
              },
              {
                header: "Potencia",
                numeric: true,
                cell: (i) => mw(serie[i].mw, "es"),
              },
              {
                header: "Cambio en el año",
                numeric: true,
                cell: (i) => {
                  if (i === 0) return "";
                  const cambio = Math.round(serie[i].mw - serie[i - 1].mw);
                  return `${cambio > 0 ? "+" : ""}${mw(cambio, "es")}`;
                },
              },
            ]}
          />
        </div>
      </details>
    </DataFigure>
  );
}

/** <…Hogares />: a farm's year of generation, in homes. */
export function HogaresDeParques({ tipo }: { tipo: TipoParque }) {
  return (
    <HogaresParques
      nombre={tipo.nombre}
      parques={tipo.parques.map(({ id, nombre, mwh12, crecio }) => ({
        id,
        nombre,
        mwh12,
        crecio,
      }))}
      periodo={PERIODO_12}
      nota={<Fuente />}
    />
  );
}

/** <…Tabla />: every farm, with search, province and two orders. */
export function TablaDeParques({ tipo }: { tipo: TipoParque }) {
  const parques = tipo.parques.map(
    ({ id, nombre, empresa, lugar, provincia, desde, mw, mwh12, crecio }) => {
      // CAMMESA's row is the province plus the City; a farm stands in one.
      const provinciaNombre =
        provincia === "buenos-aires"
          ? PROVINCIAS[provincia].corto
          : nombreProvincia(provincia, "es");
      // The map writes each stage's own name, so the search knows them too.
      const etapas = CENTRALES.filter((c) => c.parque?.id === id);
      return {
        id,
        nombre,
        empresa,
        lugar,
        provincia,
        provinciaNombre,
        desde,
        mw,
        mwh12,
        crecio,
        busca: sinAcentos(
          [
            nombre,
            empresa,
            lugar,
            provinciaNombre,
            ...etapas.map((c) => c.nombre),
          ].join(" "),
        ),
      };
    },
  );
  return (
    <DataFigure
      className={TARJETA}
      header={{
        title: `Todos los ${tipo.nombre.varios} de Argentina`,
        subtitle: `Generación de ${PERIODO_12}`,
      }}
      note={
        <>
          * Sumó potencia durante esos 12 meses: la cifra no muestra un año
          completo del parque como es hoy. «Desde» es el año en que CAMMESA
          empezó a contar su potencia. <Fuente /> Empresas y lugares, de{" "}
          {tipo.origenes}.
        </>
      }
    >
      <TablaParques nombre={tipo.nombre} parques={parques} />
    </DataFigure>
  );
}
