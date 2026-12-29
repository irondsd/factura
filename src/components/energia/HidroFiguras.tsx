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
import { fuenteColor } from "@/content/energia/fuentes";
import {
  BINACIONALES,
  HIDRO_CHICAS,
  HIDRO_FETCHED,
  HIDRO_GRANDES,
  HIDRO_POTENCIA_ANUAL,
  HIDROELECTRICAS,
  OPERADORES_CONSULTADO,
} from "@/content/energia/hidroelectricas";
import {
  PROVINCIA_IDS,
  type ProvinciaId,
  nombreProvincia,
} from "@/content/energia/provincias";
import { niceTicks } from "@/lib/svg-chart";
import { BarrasTiempo } from "./BarrasTiempo";
import { CentralesHidro, HogaresHidro } from "./HidroCliente";
import { diaLargo, gwh, mesCorto, mesLargo, mw, pct, twh } from "./formato";
import { sinAcentos } from "./texto";

// The figures of /energia/centrales-hidroelectricas. Server components: every
// number is in the markup. The table and the calculator hand their rows to
// client halves.
//
// The two dams Argentina shares are in every one of these figures at the size
// CAMMESA counts them, which is not the size most sources give, so each figure
// where a reader could trip on it says so itself.

const TARJETA = "fd-card my-7 px-4 pt-5 pb-3.5";
const ENLACE =
  "text-accent-text underline decoration-dotted underline-offset-[3px] hover:decoration-solid";
const COLOR = fuenteColor("hidro");
const HIDRO = GENERACION_FUENTE.hidro;
const HIDRO_12 = doceMeses(HIDRO);
const PERIODO_12 = `${mesLargo(MESES[ULTIMO_INDICE - 11], "es")} a ${mesLargo(ULTIMO_MES, "es")}`;
const NUMERICA = {
  numeric: true,
  headClassName: "pl-3",
  cellClassName: "pl-3 whitespace-nowrap",
} as const;

/** «Fuente: …», the line every figure of the hydro page carries. */
function FuenteHidro() {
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

/** <HidroCifras />: a year of generation, its share and the capacity. */
export function HidroCifras() {
  const grandes = HIDROELECTRICAS.filter((c) => c.grande);
  const chicas = HIDROELECTRICAS.length - grandes.length;
  const datos = [
    {
      titulo: "Generación en 12 meses",
      valor: twh(HIDRO_12, "es"),
      detalle: `De ${PERIODO_12}: ${twh(doceMeses(HIDRO_GRANDES), "es")} de las centrales grandes y ${twh(doceMeses(HIDRO_CHICAS), "es")} de las chicas.`,
    },
    {
      titulo: "Parte de la generación del país",
      valor: pct((HIDRO_12 / doceMeses(GENERACION)) * 100, "es", 1),
      detalle: "De la electricidad generada en Argentina en esos 12 meses.",
    },
    {
      titulo: "Potencia instalada",
      valor: mw(POTENCIA.hidro, "es"),
      detalle: `En ${grandes.length} centrales grandes y ${chicas} chicas. De Yacyretá y Salto Grande se cuenta solo la parte argentina.`,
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
        <time dateTime={HIDRO_FETCHED}>{diaLargo(HIDRO_FETCHED, "es")}</time>.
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

/** <HidroProvincias />: where the hydro generation is, most first. */
export function HidroProvincias() {
  const filas: FilaProvincia[] = PROVINCIA_IDS.flatMap((id) => {
    const centrales = HIDROELECTRICAS.filter((c) => c.provincia === id);
    if (centrales.length === 0) return [];
    const mwh = doceMeses(generacionProvinciaFuente(id, "hidro"));
    return [
      {
        id,
        mwh,
        parte: (mwh / HIDRO_12) * 100,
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
        <>
          {nombreProvincia(f.id, "es")}
          <span aria-hidden className="mt-1.5 block h-1.5">
            <span
              className="block h-full min-w-[2px] rounded-r-[3px]"
              style={{ width: `${(f.mwh / mayor) * 100}%`, background: COLOR }}
            />
          </span>
        </>
      ),
    },
    {
      ...NUMERICA,
      header: "Generación hidroeléctrica",
      cell: (f) => gwh(f.mwh, "es"),
    },
    {
      ...NUMERICA,
      header: "Parte del total hidroeléctrico",
      cell: (f) =>
        f.parte < 0.1 ? `<${pct(0.1, "es", 1)}` : pct(f.parte, "es", 1),
    },
    { ...NUMERICA, header: "Potencia", cell: (f) => mw(f.mw, "es") },
    { ...NUMERICA, header: "Centrales", cell: (f) => f.centrales },
    {
      ...NUMERICA,
      header: "Parte de lo que genera la provincia",
      cell: (f) => pct(f.propia, "es", f.propia < 10 ? 1 : 0),
    },
  ];
  return (
    <DataFigure
      className={TARJETA}
      header={{
        title: "Generación hidroeléctrica por provincia",
        subtitle: `De ${PERIODO_12}`,
      }}
      note={
        <>
          La cifra de Corrientes es la parte argentina de Yacyretá, y la de
          Entre Ríos, la de Salto Grande. Una represa en el límite entre dos
          provincias figura en la que le asigna CAMMESA: Pichi Picún Leufú, en
          Neuquén; Casa de Piedra y Salto Andersen, en La Pampa. <FuenteHidro />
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

type FilaAnio = {
  anio: string;
  /** «enero a noviembre», when the year is not over. */
  hasta?: string;
  grandes: number;
  chicas: number;
  pais: number;
};

/** The calendar years of the series, newest first. An unfinished one is kept
 * and says which months it holds. */
function porAnio(): FilaAnio[] {
  const anios = [...new Set(MESES.map((mes) => mes.slice(0, 4)))].reverse();
  return anios.map((anio) => {
    const meses = MESES.flatMap((mes, i) => (mes.startsWith(anio) ? [i] : []));
    const sumar = (serie: readonly number[]) =>
      meses.reduce((s, i) => s + serie[i], 0);
    const nombre = (i: number) => mesLargo(MESES[i], "es").split(" ")[0];
    return {
      anio,
      ...(meses.length < 12
        ? {
            hasta:
              meses.length === 1
                ? nombre(meses[0])
                : `${nombre(meses[0])} a ${nombre(meses[meses.length - 1])}`,
          }
        : {}),
      grandes: sumar(HIDRO_GRANDES),
      chicas: sumar(HIDRO_CHICAS),
      pais: sumar(GENERACION),
    };
  });
}

/** <HidroMensual />: the country's hydro generation by month, and the years. */
export function HidroMensual() {
  const { hi } = niceTicks(0, Math.max(...HIDRO) / 1000, 3);
  const meses = MESES.map((_, i) => i).reverse();
  return (
    <DataFigure
      className={TARJETA}
      header={{ title: "Generación hidroeléctrica por mes, en GWh" }}
      note={<FuenteHidro />}
    >
      <BarrasTiempo
        etiqueta="Generación hidroeléctrica mensual del país. Con las flechas se cambia de mes; los valores están en la tabla que sigue."
        filas={[
          {
            id: "hidro",
            nombre: "Todas las centrales",
            valores: HIDRO.map((v) => v / 1000),
            textos: HIDRO.map((v) => gwh(v, "es")),
          },
        ]}
        periodos={MESES.map((mes) => mesLargo(mes, "es"))}
        marcas={MESES.flatMap((mes, indice) =>
          mes.endsWith("-01") ? [{ indice, texto: mes.slice(0, 4) }] : [],
        )}
        tope={hi}
        topeTexto={gwh(hi * 1000, "es")}
        color={COLOR}
        alto={150}
      />
      <div className="mt-4 overflow-x-auto border-t border-line pt-3">
        <DataTable
          className="min-w-[480px]"
          rows={porAnio()}
          rowKey={(f) => f.anio}
          columns={[
            {
              header: "Año",
              rowHeader: true,
              cellClassName: "pr-3 text-left font-semibold",
              cell: (f) => (
                <>
                  {f.anio}
                  {f.hasta && (
                    <span className="block text-xs font-normal text-muted">
                      {f.hasta}
                    </span>
                  )}
                </>
              ),
            },
            {
              ...NUMERICA,
              header: "Total",
              cell: (f) => twh(f.grandes + f.chicas, "es"),
            },
            {
              ...NUMERICA,
              header: "Grandes",
              cell: (f) => twh(f.grandes, "es"),
            },
            { ...NUMERICA, header: "Chicas", cell: (f) => twh(f.chicas, "es") },
            {
              ...NUMERICA,
              header: "Parte de la generación del país",
              cell: (f) =>
                pct(((f.grandes + f.chicas) / f.pais) * 100, "es", 1),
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
                ...NUMERICA,
                header: "Grandes",
                cell: (i) => gwh(HIDRO_GRANDES[i], "es"),
              },
              {
                ...NUMERICA,
                header: "Chicas",
                cell: (i) => gwh(HIDRO_CHICAS[i], "es"),
              },
              {
                ...NUMERICA,
                header: "Parte de la generación del país",
                cell: (i) => pct((HIDRO[i] / GENERACION[i]) * 100, "es", 1),
              },
            ]}
          />
        </div>
      </details>
    </DataFigure>
  );
}

/** <HidroPotencia />: installed capacity by year, large and small. */
export function HidroPotencia() {
  const serie = HIDRO_POTENCIA_ANUAL.map((f) => ({
    ...f,
    mw: f.grandes + f.chicas,
  }));
  const { hi } = niceTicks(0, Math.max(...serie.map((f) => f.mw)), 3);
  const actual = serie[serie.length - 1].anio;
  const cierre = ULTIMO_MES.endsWith("-12");
  const anios = serie.map((_, i) => i).reverse();
  return (
    <DataFigure
      className={TARJETA}
      header={{ title: "Potencia hidroeléctrica instalada por año, en MW" }}
      caption={
        cierre
          ? "Cada año muestra la potencia al cierre."
          : `Cada año muestra la potencia al cierre; ${actual}, la de ${mesLargo(ULTIMO_MES, "es")}.`
      }
      note={
        <>
          La baja de 2024 es un cambio de cálculo: desde ese año CAMMESA cuenta
          1.550 MW de Yacyretá, la potencia firme disponible para Argentina, en
          lugar de 2.745. Las otras centrales grandes no cambiaron.{" "}
          <FuenteHidro />
        </>
      }
    >
      <BarrasTiempo
        etiqueta="Potencia hidroeléctrica instalada por año. Con las flechas se cambia de año; los valores están en la tabla que sigue."
        filas={[
          {
            id: "potencia",
            nombre: "Todas las centrales",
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
        color={COLOR}
        alto={150}
      />
      <details className="mt-4 border-t border-line pt-3">
        <summary className="cursor-pointer font-prose text-[13px] text-ink">
          Ver todos los años en una tabla
        </summary>
        <div className="mt-3 overflow-x-auto">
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
                ...NUMERICA,
                header: "Grandes",
                cell: (i) => mw(serie[i].grandes, "es"),
              },
              {
                ...NUMERICA,
                header: "Chicas",
                cell: (i) => mw(serie[i].chicas, "es"),
              },
              {
                ...NUMERICA,
                header: "Cambio en el año",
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

/** <HidroHogares />: a dam's year of generation, in homes. */
export function HidroHogares() {
  return (
    <HogaresHidro
      centrales={HIDROELECTRICAS.flatMap(
        ({ id, nombre, grande, mwh12, total }) =>
          // One CAMMESA does not measure has nothing to divide.
          mwh12 === null
            ? []
            : [{ id, nombre, grande, mwh12, binacional: total !== undefined }],
      )}
      periodo={PERIODO_12}
      nota={<FuenteHidro />}
    />
  );
}

/** <HidroTabla />: every plant, with search, province, size and two orders. */
export function HidroTabla() {
  const centrales = HIDROELECTRICAS.map(
    ({
      id,
      nombre,
      rio,
      empresa,
      grande,
      provincia,
      mw,
      mwh12,
      total,
      codigos,
    }) => {
      const provinciaNombre = nombreProvincia(provincia, "es");
      return {
        id,
        nombre,
        rio,
        empresa,
        grande,
        provincia,
        provinciaNombre,
        mw,
        mwh12,
        binacional: total !== undefined,
        busca: sinAcentos(
          [nombre, rio, empresa, provinciaNombre, ...codigos].join(" "),
        ),
      };
    },
  );
  return (
    <DataFigure
      className={TARJETA}
      header={{
        title: "Todas las centrales hidroeléctricas de Argentina",
        subtitle: `Generación de ${PERIODO_12}`,
      }}
      note={
        <>
          * Represa binacional: la cifra es la parte argentina. Grandes son las
          que CAMMESA cuenta como hidráulicas de más de 50 MW; Nihuil III, con
          42, está entre ellas. <FuenteHidro /> Ríos, del{" "}
          <a
            href="https://plahe.energia-argentina.com.ar/"
            target="_blank"
            rel="noopener noreferrer"
            className={ENLACE}
          >
            catálogo hidroeléctrico de Energía Argentina
          </a>
          . Empresas, según ese catálogo, la Secretaría de Energía y CAMMESA,
          consultadas el{" "}
          <time dateTime={OPERADORES_CONSULTADO}>
            {diaLargo(OPERADORES_CONSULTADO, "es")}
          </time>
          .
        </>
      }
    >
      <CentralesHidro centrales={centrales} />
    </DataFigure>
  );
}

/** <HidroBinacionales />: the two shared dams, whole and as they are counted. */
export function HidroBinacionales() {
  const filas = BINACIONALES.flatMap((b) => {
    const central = HIDROELECTRICAS.find((c) => c.id === b.id);
    return central ? [{ ...b, central }] : [];
  });
  const datos = (f: (typeof filas)[number]) => [
    ["Se comparte con", f.con],
    ["Río", f.central.rio],
    ["Potencia de la represa completa", mw(f.total, "es")],
    ["Potencia que cuenta CAMMESA", mw(f.central.mw, "es")],
    [
      "Generación contada en Argentina, 12 meses",
      gwh(f.central.mwh12 ?? 0, "es"),
    ],
    [
      "Parte de la generación hidroeléctrica",
      pct(((f.central.mwh12 ?? 0) / HIDRO_12) * 100, "es", 0),
    ],
  ];
  return (
    <DataFigure
      className={TARJETA}
      header={{
        title: "Las dos represas binacionales",
        subtitle: `Generación de ${PERIODO_12}`,
      }}
      note={
        <>
          <FuenteHidro /> Potencia completa: Yacyretá,{" "}
          <a
            href={BINACIONALES[0].fuente}
            target="_blank"
            rel="noopener noreferrer"
            className={ENLACE}
          >
            CAMMESA
          </a>
          ; Salto Grande,{" "}
          <a
            href={BINACIONALES[1].fuente}
            target="_blank"
            rel="noopener noreferrer"
            className={ENLACE}
          >
            Estado argentino
          </a>
          .
        </>
      }
    >
      <div className="grid gap-x-8 gap-y-6 sm:grid-cols-2">
        {filas.map((f) => (
          <section key={f.id} aria-label={f.central.nombre}>
            <p className="m-0 font-display text-lg font-medium text-ink">
              {f.central.nombre}
            </p>
            <dl className="m-0 mt-2">
              {datos(f).map(([nombre, valor]) => (
                <div
                  key={nombre}
                  className="flex items-baseline justify-between gap-4 border-t border-line py-2 font-prose text-[13px]"
                >
                  <dt className="text-muted">{nombre}</dt>
                  <dd className="m-0 text-right font-medium whitespace-nowrap text-ink">
                    {valor}
                  </dd>
                </div>
              ))}
            </dl>
          </section>
        ))}
      </div>
    </DataFigure>
  );
}
