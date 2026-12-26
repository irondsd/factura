import { DataFigure } from "@/components/figures/DataFigure";
import { type DataColumn, DataTable } from "@/components/figures/DataTable";
import { GENERACION, doceMeses } from "@/content/energia/atlas";
import { fuenteColor } from "@/content/energia/fuentes";
import {
  ESTADO_CONSULTADO,
  type EstadoNuclear,
  NASA_URL,
  NUCLEARES,
  NUCLEAR_CAMBIOS,
  NUCLEAR_FETCHED,
  NUCLEAR_MESES,
  NUCLEAR_MW,
  NUCLEAR_MWH12,
  NUCLEAR_POTENCIA_ANUAL,
  type Nuclear,
  type NuclearId,
  OPERADOR_NUCLEAR,
} from "@/content/energia/nucleares";
import { niceTicks } from "@/lib/svg-chart";
import { BarrasTiempo } from "./BarrasTiempo";
import { FuenteNuclear } from "./FuenteNuclear";
import { diaLargo, gwh, mesCorto, mesLargo, mw, pct, twh } from "./formato";

// The figures of /energia/centrales-nucleares. Server components: every number
// is in the markup, and only the plots carry any JavaScript.

const TARJETA = "fd-card my-7 px-4 pt-5 pb-3.5";
const ENLACE =
  "text-accent-text underline decoration-dotted underline-offset-[3px] hover:decoration-solid";

const ULTIMO = NUCLEAR_MESES.length - 1;
const PERIODO_12 = `${mesLargo(NUCLEAR_MESES[ULTIMO - 11], "es")} a ${mesLargo(NUCLEAR_MESES[ULTIMO], "es")}`;

const ESTADO: Record<EstadoNuclear, string> = {
  operacion: "En operación",
  extension: "Parada por extensión de vida",
};

const conectada = ({ conectada: c }: Nuclear) =>
  c.length === 4 ? c : diaLargo(c, "es");

/** The state is the operator's word on one day; every figure that prints it
 * says which. */
function NotaEstado() {
  return (
    <>
      Estado según{" "}
      <a
        href={NASA_URL}
        target="_blank"
        rel="noopener noreferrer"
        className={ENLACE}
      >
        Nucleoeléctrica Argentina
      </a>
      , consultado el{" "}
      <time dateTime={ESTADO_CONSULTADO}>
        {diaLargo(ESTADO_CONSULTADO, "es")}
      </time>
      .
    </>
  );
}

/** <NuclearCifras />: capacity, a year of generation and its share, dated. */
export function NuclearCifras() {
  const generando = NUCLEARES.filter((c) => c.mwh12 > 0).length;
  const datos = [
    {
      titulo: "Generación en 12 meses",
      valor: twh(NUCLEAR_MWH12, "es", 2),
      detalle: `De ${PERIODO_12}.`,
    },
    {
      titulo: "Parte de la generación del país",
      valor: pct((NUCLEAR_MWH12 / doceMeses(GENERACION)) * 100, "es", 1),
      detalle: "De la electricidad generada en Argentina en esos 12 meses.",
    },
    {
      titulo: "Potencia instalada",
      valor: mw(NUCLEAR_MW, "es"),
      detalle: `En ${NUCLEARES.length} centrales; ${generando} generaron en esos 12 meses.`,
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
        <time dateTime={NUCLEAR_FETCHED}>
          {diaLargo(NUCLEAR_FETCHED, "es")}
        </time>
        .
      </figcaption>
    </figure>
  );
}

/** <NuclearTabla />: the three plants side by side. The place goes last: on a
 * phone the table scrolls, and what comes first is what is read. */
export function NuclearTabla() {
  const columnas: DataColumn<Nuclear>[] = [
    {
      header: "Central",
      rowHeader: true,
      cellClassName: "pr-3 text-left font-semibold whitespace-nowrap",
      cell: (c) => c.nombre,
    },
    {
      header: "Potencia",
      numeric: true,
      headClassName: "pl-3",
      cellClassName: "pl-3 whitespace-nowrap",
      cell: (c) => mw(c.mw, "es"),
    },
    {
      header: "Generó en 12 meses",
      numeric: true,
      headClassName: "pl-3",
      cellClassName: "pl-3 whitespace-nowrap",
      cell: (c) => gwh(c.mwh12, "es"),
    },
    {
      header: "Estado",
      headClassName: "pl-4 text-left",
      cellClassName: "pl-4",
      cell: (c) => ESTADO[c.estado],
    },
    {
      header: "En la red desde",
      numeric: true,
      headClassName: "pl-3",
      cellClassName: "pl-3",
      cell: (c) => c.conectada.slice(0, 4),
    },
    {
      header: "Dónde está",
      cellClassName: "pl-4",
      headClassName: "pl-4 text-left",
      cell: (c) => `${c.localidad}, ${c.provincia}`,
    },
  ];
  return (
    <DataFigure
      className={TARJETA}
      header={{ title: "Centrales nucleares de Argentina" }}
      caption={`Generación neta de ${PERIODO_12}. Las tres son de ${OPERADOR_NUCLEAR}.`}
      note={
        <>
          <NotaEstado /> <FuenteNuclear />
        </>
      }
    >
      <div className="overflow-x-auto">
        <DataTable
          className="min-w-[640px]"
          rows={NUCLEARES}
          rowKey={(c) => c.id}
          columns={columnas}
        />
      </div>
    </DataFigure>
  );
}

/** <NuclearMensual />: each plant in its own row since January 2023, so a
 * stopped plant is a gap, with every month in a table under it. */
export function NuclearMensual() {
  const enGwh = (v: number) => v / 1000;
  const { hi } = niceTicks(
    0,
    Math.max(...NUCLEARES.flatMap((c) => c.mwh.map(enGwh))),
    3,
  );
  const meses = NUCLEAR_MESES.map((_, i) => i).reverse();
  return (
    <DataFigure
      className={TARJETA}
      header={{ title: "Generación por central y por mes, en GWh" }}
      note={<FuenteNuclear />}
    >
      <BarrasTiempo
        etiqueta="Generación mensual de cada central nuclear. Con las flechas se cambia de mes; los valores están en la tabla que sigue."
        filas={NUCLEARES.map((c) => ({
          id: c.id,
          nombre: c.nombre,
          valores: c.mwh.map(enGwh),
          textos: c.mwh.map((v) => gwh(v, "es")),
        }))}
        periodos={NUCLEAR_MESES.map((mes) => mesLargo(mes, "es"))}
        marcas={NUCLEAR_MESES.flatMap((mes, indice) =>
          mes.endsWith("-01") ? [{ indice, texto: mes.slice(0, 4) }] : [],
        )}
        tope={hi}
        topeTexto={gwh(hi * 1000, "es")}
        color={fuenteColor("nuclear")}
        alto={76}
      />
      <details className="mt-4 border-t border-line pt-3">
        <summary className="cursor-pointer font-prose text-[13px] text-ink">
          Ver todos los meses en una tabla
        </summary>
        <div className="mt-3 max-h-[420px] overflow-auto">
          <DataTable
            rows={meses}
            rowKey={(i) => NUCLEAR_MESES[i]}
            columns={[
              {
                header: "Mes",
                rowHeader: true,
                cellClassName: "pr-3 text-left font-normal whitespace-nowrap",
                cell: (i) => mesCorto(NUCLEAR_MESES[i], "es"),
              },
              ...NUCLEARES.map(
                (c): DataColumn<number> => ({
                  header: c.nombre,
                  numeric: true,
                  cellClassName: "pl-2 whitespace-nowrap",
                  headClassName: "pl-2",
                  cell: (i) => gwh(c.mwh[i], "es"),
                }),
              ),
              {
                header: "Total",
                numeric: true,
                cellClassName: "pl-2 font-semibold whitespace-nowrap",
                headClassName: "pl-2",
                cell: (i) =>
                  gwh(
                    NUCLEARES.reduce((s, c) => s + c.mwh[i], 0),
                    "es",
                  ),
              },
            ]}
          />
        </div>
      </details>
    </DataFigure>
  );
}

/** <NuclearPotencia />: installed capacity by year since 2002. */
export function NuclearPotencia() {
  const serie = NUCLEAR_POTENCIA_ANUAL;
  const { hi } = niceTicks(0, Math.max(...serie.map((f) => f.mw)), 3);
  const actual = serie[serie.length - 1].anio;
  const enCurso = !NUCLEAR_MESES[ULTIMO].endsWith("-12");
  return (
    <DataFigure
      className={TARJETA}
      header={{ title: "Potencia nuclear instalada por año, en MW" }}
      caption={
        enCurso
          ? `Cada año muestra la potencia al cierre; ${actual}, la de ${mesLargo(NUCLEAR_MESES[ULTIMO], "es")}.`
          : "Cada año muestra la potencia al cierre."
      }
      note={<FuenteNuclear />}
    >
      <BarrasTiempo
        etiqueta="Potencia nuclear instalada por año. Con las flechas se cambia de año; los valores están en la tabla que sigue."
        filas={[
          {
            id: "potencia",
            nombre: "Las tres centrales",
            valores: serie.map((f) => f.mw),
            textos: serie.map((f) => mw(f.mw, "es")),
          },
        ]}
        periodos={serie.map((f) => String(f.anio))}
        marcas={serie.flatMap((f, indice) =>
          indice % 4 === 0 ? [{ indice, texto: String(f.anio) }] : [],
        )}
        tope={hi}
        topeTexto={mw(hi, "es")}
        color={fuenteColor("nuclear")}
        alto={150}
      />
      <div className="mt-4 border-t border-line pt-3">
        <DataTable
          rows={NUCLEAR_CAMBIOS}
          rowKey={(f) => String(f.anio)}
          columns={[
            {
              header: "Año en que cambió",
              rowHeader: true,
              cellClassName: "text-left font-normal",
              cell: (f) =>
                f === NUCLEAR_CAMBIOS[0] ? `${f.anio} (inicio)` : f.anio,
            },
            { header: "Potencia", numeric: true, cell: (f) => mw(f.mw, "es") },
          ]}
        />
      </div>
    </DataFigure>
  );
}

/** <NuclearFicha central="embalse" />: one plant's card, over its section. */
export function NuclearFicha({ central: id }: { central: NuclearId }) {
  const central = NUCLEARES.find((c) => c.id === id) as Nuclear;
  const datos: [string, string][] = [
    ["Dónde está", `${central.localidad}, ${central.provincia}`],
    ["Estado", ESTADO[central.estado]],
    ["Potencia instalada", mw(central.mw, "es")],
    [
      `Generó de ${mesCorto(NUCLEAR_MESES[ULTIMO - 11], "es")} a ${mesCorto(NUCLEAR_MESES[ULTIMO], "es")}`,
      gwh(central.mwh12, "es"),
    ],
    ["Conectada a la red", conectada(central)],
    ["Reactor", central.reactor],
    ["Combustible", central.combustible],
    ["Opera", OPERADOR_NUCLEAR],
  ];
  return (
    <figure className="fd-card my-6 px-4 pt-4 pb-3.5">
      <dl className="m-0 grid grid-cols-1 gap-x-6 gap-y-3 sm:grid-cols-2">
        {datos.map(([nombre, valor]) => (
          <div key={nombre}>
            <dt className="font-prose text-xs text-muted">{nombre}</dt>
            <dd className="m-0 mt-0.5 font-prose text-[14.5px] leading-[1.5] text-ink">
              {valor}
            </dd>
          </div>
        ))}
      </dl>
      <figcaption className="mt-3.5 border-t border-line pt-3 font-prose text-xs leading-[1.6] text-muted">
        <NotaEstado /> Potencia y generación, de CAMMESA. El resto, de la{" "}
        <a
          href={central.url}
          target="_blank"
          rel="noopener noreferrer"
          className={ENLACE}
        >
          página de la central
        </a>
        .
      </figcaption>
    </figure>
  );
}
