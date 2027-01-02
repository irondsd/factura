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
import {
  COMBUSTIBLES,
  type Combustible,
  EMISIONES,
} from "@/content/energia/emision";
import { TERMICAS, type Termica, fuenteColor } from "@/content/energia/fuentes";
import {
  PROVINCIA_IDS,
  type ProvinciaId,
  nombreProvincia,
} from "@/content/energia/provincias";
import {
  CENTRALES_POR_COMBUSTIBLE,
  CENTRALES_TERMICAS,
  CONSUMO,
  TERMICA_FETCHED,
  TERMICA_MWH,
  TERMICA_POTENCIA_ANUAL,
  TERMICAS_MAPA,
} from "@/content/energia/termicas";
import { niceTicks } from "@/lib/svg-chart";
import { BarrasTiempo } from "./BarrasTiempo";
import { CentralesTermicas, HogaresTermica } from "./TermicaCliente";
import {
  diaLargo,
  gwh,
  mesCorto,
  mesLargo,
  mw,
  numero,
  pct,
  twh,
} from "./formato";
import { COMBUSTIBLE_NOMBRE, TECNOLOGIA_NOMBRE, sinAcentos } from "./texto";

// The figures of /energia/centrales-termicas. Server components: every number
// is in the markup. The table and the calculator hand their rows to client
// halves.
//
// Two ways of cutting the same MWh: by kind of machine, from the generation
// file, and by fuel, from the emissions file. `termicas.test.ts` holds them to
// the same total.

const TARJETA = "fd-card my-7 px-4 pt-5 pb-3.5";
const ENLACE =
  "text-accent-text underline decoration-dotted underline-offset-[3px] hover:decoration-solid";
const COLOR = fuenteColor("termica");
const TERMICA = GENERACION_FUENTE.termica;
const TERMICA_12 = doceMeses(TERMICA);
const PERIODO_12 = `${mesLargo(MESES[ULTIMO_INDICE - 11], "es")} a ${mesLargo(ULTIMO_MES, "es")}`;
const NUMERICA = {
  numeric: true,
  headClassName: "pl-3",
  cellClassName: "pl-3 whitespace-nowrap",
} as const;
const ENEROS = MESES.flatMap((mes, indice) =>
  mes.endsWith("-01") ? [{ indice, texto: mes.slice(0, 4) }] : [],
);

/** «Fuente: …», the line every figure of the thermal page carries. */
function FuenteTermica() {
  return (
    <>
      Fuente: elaboración de Factura sobre la base de{" "}
      <a
        href={CAMMESA_URL}
        target="_blank"
        rel="noopener noreferrer"
        className={ENLACE}
      >
        CAMMESA
      </a>
      , datos hasta {mesLargo(ULTIMO_MES, "es")}.
    </>
  );
}

/** A row's name over a bar of its share of the largest. */
function ConBarra({ nombre, parte }: { nombre: string; parte: number }) {
  return (
    <>
      {nombre}
      <span aria-hidden className="mt-1.5 block h-1.5">
        <span
          className="block h-full min-w-[2px] rounded-r-[3px]"
          style={{ width: `${parte * 100}%`, background: COLOR }}
        />
      </span>
    </>
  );
}

const parteChica = (v: number): string =>
  v > 0 && v < 0.1 ? `<${pct(0.1, "es", 1)}` : pct(v, "es", 1);

/** <TermicaCifras />: a year of generation, its share and the capacity. */
export function TermicaCifras() {
  const generaron = CENTRALES_TERMICAS.filter((c) => (c.mwh12 ?? 0) > 0);
  const datos = [
    {
      titulo: "Generación en 12 meses",
      valor: twh(TERMICA_12, "es"),
      detalle: `De ${PERIODO_12}.`,
    },
    {
      titulo: "Parte de la generación del país",
      valor: pct((TERMICA_12 / doceMeses(GENERACION)) * 100, "es", 1),
      detalle: "De la electricidad generada en Argentina en esos 12 meses.",
    },
    {
      titulo: "Potencia instalada",
      valor: mw(POTENCIA.termica, "es"),
      detalle: `En ${CENTRALES_TERMICAS.length} centrales; ${generaron.length} generaron en esos 12 meses.`,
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
        <time dateTime={TERMICA_FETCHED}>
          {diaLargo(TERMICA_FETCHED, "es")}
        </time>
        .
      </figcaption>
    </figure>
  );
}

type FilaProvincia = {
  id: ProvinciaId;
  mwh: number;
  parte: number;
  propia: number;
  centrales: number;
  mw: number;
};

/** <TermicaProvincias />: where the thermal generation is, most first. */
export function TermicaProvincias() {
  const filas: FilaProvincia[] = PROVINCIA_IDS.flatMap((id) => {
    const centrales = CENTRALES_TERMICAS.filter((c) => c.provincia === id);
    const mwh = doceMeses(generacionProvinciaFuente(id, "termica"));
    if (centrales.length === 0 && mwh === 0) return [];
    return [
      {
        id,
        mwh,
        parte: (mwh / TERMICA_12) * 100,
        propia: (mwh / doceMeses(generacionProvincia(id))) * 100,
        centrales: centrales.length,
        mw: centrales.reduce((s, c) => s + c.mw, 0),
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
        <ConBarra nombre={nombreProvincia(f.id, "es")} parte={f.mwh / mayor} />
      ),
    },
    {
      ...NUMERICA,
      header: "Generación térmica",
      cell: (f) => gwh(f.mwh, "es"),
    },
    {
      ...NUMERICA,
      header: "Parte del total térmico",
      cell: (f) => parteChica(f.parte),
    },
    { ...NUMERICA, header: "Potencia", cell: (f) => mw(f.mw, "es") },
    { ...NUMERICA, header: "Centrales", cell: (f) => f.centrales },
    {
      ...NUMERICA,
      header: "Parte de lo que genera la provincia",
      cell: (f) => (f.propia < 10 ? parteChica(f.propia) : pct(f.propia, "es")),
    },
  ];
  return (
    <DataFigure
      className={TARJETA}
      header={{
        title: "Generación térmica por provincia",
        subtitle: `De ${PERIODO_12}`,
      }}
      note={
        <>
          La generación incluye la de empresas que producen electricidad para
          sus plantas y entregan el resto a la red. CAMMESA no publica la
          potencia de la mayoría, y por eso no se cuentan entre las centrales.{" "}
          <FuenteTermica />
        </>
      }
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

type Anio = {
  anio: string;
  /** «enero a noviembre», when the year is not over. */
  hasta?: string;
  /** Indices into `MESES`. */
  meses: readonly number[];
};

/** The calendar years of the series, newest first. An unfinished one is kept
 * and says which months it holds. */
const ANIOS: readonly Anio[] = [...new Set(MESES.map((mes) => mes.slice(0, 4)))]
  .reverse()
  .map((anio) => {
    const meses = MESES.flatMap((mes, i) => (mes.startsWith(anio) ? [i] : []));
    const nombre = (i: number) => mesLargo(MESES[i], "es").split(" ")[0];
    const primero = nombre(meses[0]);
    return {
      anio,
      meses,
      ...(meses.length < 12
        ? {
            hasta:
              meses.length === 1
                ? primero
                : `${primero} a ${nombre(meses[meses.length - 1])}`,
          }
        : {}),
    };
  });
const sumar = (serie: readonly number[], { meses }: Anio): number =>
  meses.reduce((s, i) => s + serie[i], 0);

const COLUMNA_ANIO: DataColumn<Anio> = {
  header: "Año",
  rowHeader: true,
  cellClassName: "pr-3 text-left font-semibold",
  cell: (f) => (
    <>
      {f.anio}
      {f.hasta && (
        <span className="block text-xs font-normal text-muted">{f.hasta}</span>
      )}
    </>
  ),
};
const COLUMNA_MES: DataColumn<number> = {
  header: "Mes",
  rowHeader: true,
  cellClassName: "pr-3 text-left font-normal whitespace-nowrap",
  cell: (i) => mesCorto(MESES[i], "es"),
};
const MESES_ABAJO = MESES.map((_, i) => i).reverse();

/** <TermicaMensual />: the country's thermal generation by month, and the years
 * by kind of machine. */
export function TermicaMensual() {
  const { hi } = niceTicks(0, Math.max(...TERMICA) / 1000, 3);
  return (
    <DataFigure
      className={TARJETA}
      header={{ title: "Generación térmica por mes, en GWh" }}
      note={<FuenteTermica />}
    >
      <BarrasTiempo
        etiqueta="Generación térmica mensual del país. Con las flechas se cambia de mes; los valores están en la tabla que sigue."
        filas={[
          {
            id: "termica",
            nombre: "Todas las centrales",
            valores: TERMICA.map((v) => v / 1000),
            textos: TERMICA.map((v) => gwh(v, "es")),
          },
        ]}
        periodos={MESES.map((mes) => mesLargo(mes, "es"))}
        marcas={ENEROS}
        tope={hi}
        topeTexto={gwh(hi * 1000, "es")}
        color={COLOR}
        alto={150}
      />
      <div className="mt-4 overflow-x-auto border-t border-line pt-3">
        <DataTable
          className="min-w-[620px]"
          rows={ANIOS}
          rowKey={(f) => f.anio}
          columns={[
            COLUMNA_ANIO,
            {
              ...NUMERICA,
              header: "Total",
              cell: (f) => twh(sumar(TERMICA, f), "es"),
            },
            ...TERMICAS.map((t) => ({
              ...NUMERICA,
              header: TECNOLOGIA_NOMBRE[t],
              cell: (f: Anio) => twh(sumar(TERMICA_MWH[t], f), "es"),
            })),
            {
              ...NUMERICA,
              header: "Parte de la generación del país",
              cell: (f) =>
                pct((sumar(TERMICA, f) / sumar(GENERACION, f)) * 100, "es", 1),
            },
          ]}
        />
      </div>
      <details className="mt-4 border-t border-line pt-3">
        <summary className="cursor-pointer font-prose text-[13px] text-ink">
          Ver todos los meses en una tabla
        </summary>
        <div className="mt-3 max-h-[420px] overflow-auto">
          <DataTable
            className="min-w-[620px]"
            rows={MESES_ABAJO}
            rowKey={(i) => MESES[i]}
            columns={[
              COLUMNA_MES,
              {
                ...NUMERICA,
                header: "Total",
                cell: (i) => gwh(TERMICA[i], "es"),
              },
              ...TERMICAS.map((t) => ({
                ...NUMERICA,
                header: TECNOLOGIA_NOMBRE[t],
                cell: (i: number) => gwh(TERMICA_MWH[t][i], "es"),
              })),
              {
                ...NUMERICA,
                header: "Parte de la generación del país",
                cell: (i) => pct((TERMICA[i] / GENERACION[i]) * 100, "es", 1),
              },
            ]}
          />
        </div>
      </details>
    </DataFigure>
  );
}

/** <TermicaPotencia />: installed capacity by year, one row per kind of machine
 * on one scale. */
export function TermicaPotencia() {
  const serie = TERMICA_POTENCIA_ANUAL;
  const total = serie.map((f) => TERMICAS.reduce((s, t) => s + f[t], 0));
  const { hi } = niceTicks(
    0,
    Math.max(...serie.flatMap((f) => TERMICAS.map((t) => f[t]))),
    3,
  );
  const actual = serie[serie.length - 1].anio;
  const cierre = ULTIMO_MES.endsWith("-12");
  const anios = serie.map((_, i) => i).reverse();
  return (
    <DataFigure
      className={TARJETA}
      header={{
        title: "Potencia térmica instalada por año y tecnología, en MW",
      }}
      caption={
        cierre
          ? "Cada año muestra la potencia al cierre."
          : `Cada año muestra la potencia al cierre; ${actual}, la de ${mesLargo(ULTIMO_MES, "es")}.`
      }
      note={<FuenteTermica />}
    >
      <BarrasTiempo
        etiqueta="Potencia térmica instalada por año y tecnología. Con las flechas se cambia de año; los valores están en la tabla que sigue."
        filas={TERMICAS.map((t) => ({
          id: t,
          nombre: TECNOLOGIA_NOMBRE[t],
          valores: serie.map((f) => f[t]),
          textos: serie.map((f) => mw(f[t], "es")),
        }))}
        periodos={serie.map((f) => String(f.anio))}
        marcas={serie.flatMap((f, indice) =>
          f.anio % 4 === 2 ? [{ indice, texto: String(f.anio) }] : [],
        )}
        tope={hi}
        topeTexto={mw(hi, "es")}
        color={COLOR}
        alto={72}
      />
      <details className="mt-4 border-t border-line pt-3">
        <summary className="cursor-pointer font-prose text-[13px] text-ink">
          Ver todos los años en una tabla
        </summary>
        <div className="mt-3 overflow-x-auto">
          <DataTable
            className="min-w-[620px]"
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
                ...NUMERICA,
                header: "Total",
                cell: (i) => mw(total[i], "es"),
              },
              ...TERMICAS.map((t) => ({
                ...NUMERICA,
                header: TECNOLOGIA_NOMBRE[t],
                cell: (i: number) => mw(serie[i][t], "es"),
              })),
              {
                ...NUMERICA,
                header: "Cambio en el año",
                cell: (i) => {
                  if (i === 0) return "";
                  const cambio = Math.round(total[i] - total[i - 1]);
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

/** <TermicaTecnologias />: each kind of machine's part of the capacity beside
 * its part of the generation. */
export function TermicaTecnologias() {
  const filas = TERMICAS.map((id) => {
    const centrales = CENTRALES_TERMICAS.filter((c) =>
      c.tecnologias.includes(id),
    );
    return {
      id,
      centrales: centrales.length,
      mw: centrales.reduce((s, c) => s + (c.mwPor[id] ?? 0), 0),
      mwh: doceMeses(TERMICA_MWH[id]),
    };
  });
  const mayor = Math.max(...filas.map((f) => f.mwh));
  return (
    <DataFigure
      className={TARJETA}
      header={{
        title: "Centrales térmicas por tecnología",
        subtitle: `Generación de ${PERIODO_12}`,
      }}
      note={
        <>
          Una central con más de una tecnología se cuenta en cada una de ellas.{" "}
          <FuenteTermica />
        </>
      }
    >
      <div className="overflow-x-auto">
        <DataTable
          className="min-w-[620px]"
          rows={filas}
          rowKey={(f) => f.id}
          columns={[
            {
              header: "Tecnología",
              rowHeader: true,
              cellClassName: "min-w-[140px] pr-3 text-left font-semibold",
              cell: (f) => (
                <ConBarra
                  nombre={TECNOLOGIA_NOMBRE[f.id]}
                  parte={f.mwh / mayor}
                />
              ),
            },
            {
              ...NUMERICA,
              header: "Generación",
              cell: (f) => gwh(f.mwh, "es"),
            },
            {
              ...NUMERICA,
              header: "Parte de la generación térmica",
              cell: (f) => pct((f.mwh / TERMICA_12) * 100, "es", 1),
            },
            { ...NUMERICA, header: "Potencia", cell: (f) => mw(f.mw, "es") },
            {
              ...NUMERICA,
              header: "Parte de la potencia térmica",
              cell: (f) => pct((f.mw / POTENCIA.termica) * 100, "es", 1),
            },
            { ...NUMERICA, header: "Centrales", cell: (f) => f.centrales },
          ]}
        />
      </div>
    </DataFigure>
  );
}

const MWH_COMBUSTIBLE = Object.fromEntries(
  COMBUSTIBLES.map((c) => [c, EMISIONES.map((fila) => fila[c].mwh)]),
) as Record<Combustible, number[]>;

/** In the unit a reader meets: CAMMESA's dam³ of gas are thousands of m³. */
const volumen = (c: Combustible, v: number): string =>
  c === "gas"
    ? `${numero(v / 1000, "es")}\u00a0millones de\u00a0m³`
    : `${numero(v, "es")}\u00a0${c === "gasoil" ? "m³" : "t"}`;

/** <TermicaCombustibles />: what they burn, by month. Gas in one row and the
 * other three in another, on one scale: the second row is the winter. */
export function TermicaCombustibles() {
  const otros = EMISIONES.map(
    (fila) => fila.gasoil.mwh + fila.fueloil.mwh + fila.carbon.mwh,
  );
  const { hi } = niceTicks(0, Math.max(...MWH_COMBUSTIBLE.gas) / 1000, 3);
  const quemado = doceMeses(
    EMISIONES.map((fila) => COMBUSTIBLES.reduce((s, c) => s + fila[c].mwh, 0)),
  );
  return (
    <DataFigure
      className={TARJETA}
      header={{ title: "Generación térmica por combustible y mes, en GWh" }}
      note={<FuenteTermica />}
    >
      <BarrasTiempo
        etiqueta="Generación térmica mensual con gas natural y con los otros combustibles. Con las flechas se cambia de mes; los valores están en la tabla que sigue."
        filas={[
          {
            id: "gas",
            nombre: COMBUSTIBLE_NOMBRE.gas,
            valores: MWH_COMBUSTIBLE.gas.map((v) => v / 1000),
            textos: MWH_COMBUSTIBLE.gas.map((v) => gwh(v, "es")),
          },
          {
            id: "otros",
            nombre: "Gasoil, fuel oil y carbón",
            valores: otros.map((v) => v / 1000),
            textos: otros.map((v) => gwh(v, "es")),
          },
        ]}
        periodos={MESES.map((mes) => mesLargo(mes, "es"))}
        marcas={ENEROS}
        tope={hi}
        topeTexto={gwh(hi * 1000, "es")}
        color={COLOR}
        alto={110}
      />
      <p className="m-0 mt-5 font-prose text-[13px] font-medium text-ink">
        De {PERIODO_12}
      </p>
      <div className="mt-2 overflow-x-auto">
        <DataTable
          className="min-w-[560px]"
          rows={COMBUSTIBLES}
          rowKey={(c) => c}
          columns={[
            {
              header: "Combustible",
              rowHeader: true,
              cellClassName: "pr-3 text-left font-semibold whitespace-nowrap",
              cell: (c) => COMBUSTIBLE_NOMBRE[c],
            },
            {
              ...NUMERICA,
              header: "Generación",
              cell: (c) => gwh(doceMeses(MWH_COMBUSTIBLE[c]), "es"),
            },
            {
              ...NUMERICA,
              header: "Parte de la generación térmica",
              cell: (c) =>
                parteChica((doceMeses(MWH_COMBUSTIBLE[c]) / quemado) * 100),
            },
            {
              ...NUMERICA,
              header: "Cantidad quemada",
              cell: (c) => volumen(c, doceMeses(CONSUMO[c])),
            },
            {
              ...NUMERICA,
              header: "Centrales que lo usaron",
              cell: (c) => CENTRALES_POR_COMBUSTIBLE(c),
            },
          ]}
        />
      </div>
      <p className="m-0 mt-5 font-prose text-[13px] font-medium text-ink">
        Cantidad quemada por año
      </p>
      <div className="mt-2 overflow-x-auto">
        <DataTable
          className="min-w-[560px]"
          rows={ANIOS}
          rowKey={(f) => f.anio}
          columns={[
            COLUMNA_ANIO,
            ...COMBUSTIBLES.map((c) => ({
              ...NUMERICA,
              header: COMBUSTIBLE_NOMBRE[c],
              cell: (f: Anio) => volumen(c, sumar(CONSUMO[c], f)),
            })),
          ]}
        />
      </div>
      <details className="mt-4 border-t border-line pt-3">
        <summary className="cursor-pointer font-prose text-[13px] text-ink">
          Ver todos los meses en una tabla
        </summary>
        <div className="mt-3 max-h-[420px] overflow-auto">
          <DataTable
            className="min-w-[480px]"
            rows={MESES_ABAJO}
            rowKey={(i) => MESES[i]}
            columns={[
              COLUMNA_MES,
              ...COMBUSTIBLES.map((c) => ({
                ...NUMERICA,
                header: COMBUSTIBLE_NOMBRE[c],
                cell: (i: number) => gwh(MWH_COMBUSTIBLE[c][i], "es"),
              })),
            ]}
          />
        </div>
      </details>
    </DataFigure>
  );
}

/** <TermicaHogares />: a plant's year of generation, in homes. */
export function TermicaHogares() {
  return (
    <HogaresTermica
      centrales={CENTRALES_TERMICAS.flatMap(
        ({ id, nombre, provincia, mwh12 }) =>
          // One CAMMESA does not measure has nothing to divide.
          mwh12 === null
            ? []
            : [
                {
                  id,
                  nombre,
                  provinciaNombre: nombreProvincia(provincia, "es"),
                  mwh12,
                },
              ],
      )}
      todas={TERMICA_12}
      periodo={PERIODO_12}
      nota={<FuenteTermica />}
    />
  );
}

const enFrase = (nombres: readonly string[]): string =>
  nombres
    .map((n, i) => (i === 0 ? n : n.charAt(0).toLowerCase() + n.slice(1)))
    .join(", ");

/** <TermicaTabla />: every plant, with search, province, technology and two
 * orders. */
export function TermicaTabla() {
  const centrales = CENTRALES_TERMICAS.map(
    ({
      id,
      nombre,
      provincia,
      mw,
      mwh12,
      tecnologias,
      combustibles,
    }: (typeof CENTRALES_TERMICAS)[number]) => {
      const provinciaNombre = nombreProvincia(provincia, "es");
      const tecnologia = enFrase(
        tecnologias.map((t: Termica) => TECNOLOGIA_NOMBRE[t]),
      );
      const combustible = enFrase(
        combustibles.map((c) => COMBUSTIBLE_NOMBRE[c]),
      );
      return {
        id,
        nombre,
        provincia,
        provinciaNombre,
        mw,
        mwh12,
        tecnologias,
        tecnologia,
        combustible,
        busca: sinAcentos(
          [nombre, provinciaNombre, tecnologia, combustible, id].join(" "),
        ),
      };
    },
  );
  return (
    <DataFigure
      className={TARJETA}
      header={{
        title: "Todas las centrales térmicas con potencia en CAMMESA",
        subtitle: `Generación y combustible de ${PERIODO_12}`,
      }}
      note={
        <>
          El mapa muestra {TERMICAS_MAPA.total} puntos porque suma las centrales
          del registro de la Secretaría de Energía que no están en esta tabla:
          entre ellas, {TERMICAS_MAPA.aisladas} que no están conectadas a la red
          nacional. <FuenteTermica />
        </>
      }
    >
      <CentralesTermicas centrales={centrales} />
    </DataFigure>
  );
}
