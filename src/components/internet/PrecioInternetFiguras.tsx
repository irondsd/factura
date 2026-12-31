import "server-only";
import { DataFigure } from "@/components/figures/DataFigure";
import { type DataColumn, DataTable } from "@/components/figures/DataTable";
import {
  ANUAL,
  cambio,
  COMPARADOR,
  HACE_UN_ANIO,
  PERIODO,
  type Plan,
  PRIMERO,
  SERIE,
  type Trimestre,
  ULTIMO,
} from "@/content/estadisticas/data/precio-internet";
import { trimestre } from "@/content/investigaciones/data/internet";
import { formatDate } from "@/lib/format";
import { Cifras } from "@/components/figures/Cifras";
import {
  cambioPct,
  conDecimal,
  cuenta,
  mbps,
  pesos,
} from "@/components/figures/formato";
import { PrecioChart } from "./Lineas";

// The figures of /estadisticas/precio-de-internet-argentina.
//
// Two prices that are not the same thing, never in one table: what a connection
// brings in on average (ENACOM's revenue over its connections) and what a plan
// is advertised at (ENACOM's comparator).

const CUANDO = trimestre(PERIODO);
const QUE_ES =
  "Es lo que facturaron las empresas por internet fija dividido por sus conexiones: incluye promociones, planes viejos y conexiones de empresas, y no es la tarifa de ningún plan.";

/** <PrecioInternetCifras />: today's average, its year and the megabit. */
export function PrecioInternetCifras() {
  const anio = PRIMERO.periodo.slice(0, 4);
  return (
    <Cifras
      datos={[
        {
          titulo: "Promedio por conexión y por mes",
          valor: pesos(ULTIMO.nominal),
          detalle: `En el ${CUANDO}.`,
        },
        {
          titulo: "Cambio en un año, descontada la inflación",
          valor: cambioPct(cambio(ULTIMO.real, HACE_UN_ANIO.real)),
          detalle: `Contra el ${trimestre(HACE_UN_ANIO.periodo)}.`,
        },
        {
          titulo: "Velocidad media contratada",
          valor: mbps(ULTIMO.mbps),
          detalle: `Era de ${conDecimal(PRIMERO.mbps)} Mbps a principios de ${anio}.`,
        },
      ]}
      fuente={<>Datos de ENACOM e INDEC. {QUE_ES}</>}
    />
  );
}

/** <PrecioInternetHistoria />: the average since 2017, three ways. */
export function PrecioInternetHistoria() {
  const alto = SERIE.reduce((a, b) => (b.real > a.real ? b : a));
  const bajo = SERIE.reduce((a, b) => (b.real < a.real ? b : a));
  const columna = (
    header: string,
    cell: (t: Trimestre) => string,
  ): DataColumn<Trimestre> => ({
    header,
    numeric: true,
    headClassName: "pl-3",
    cellClassName: "pl-3 whitespace-nowrap",
    cell,
  });
  return (
    <DataFigure
      note={
        <>
          Fuentes: ENACOM, ingresos, conexiones y velocidad media de descarga;
          INDEC, IPC nacional. {QUE_ES} Todo lo que dice «descontada la
          inflación» está en pesos del {CUANDO}. La serie empieza en{" "}
          {PRIMERO.periodo.slice(0, 4)} porque antes no hay IPC nacional. La
          tabla compara el mismo trimestre de cada año.
        </>
      }
    >
      <PrecioChart
        title="Cuánto se paga en promedio por la internet fija"
        stats={{
          real: `Por conexión y por mes. El valor más alto es ${pesos(alto.real)}, del ${trimestre(alto.periodo)}, y el más bajo ${pesos(bajo.real)}, del ${trimestre(bajo.periodo)}.`,
          porMega: `Cada Mbps contratado pasó de ${pesos(PRIMERO.porMega)} a ${pesos(ULTIMO.porMega)} por mes, descontada la inflación.`,
          nominal: `Por conexión y por mes, sin descontar la inflación: de ${pesos(PRIMERO.nominal)} a ${pesos(ULTIMO.nominal)}.`,
        }}
        rows={SERIE}
      />
      <div className="mt-4 overflow-x-auto">
        <DataTable
          rows={ANUAL}
          rowKey={(t) => t.periodo}
          columns={[
            {
              header: "Año",
              rowHeader: true,
              cellClassName: "text-left",
              cell: (t) => t.periodo.slice(0, 4),
            },
            columna("Descontada la inflación", (t) => pesos(t.real)),
            columna("Velocidad", (t) =>
              t.mbps < 20 ? `${conDecimal(t.mbps)} Mbps` : mbps(t.mbps),
            ),
            columna("Por mega", (t) => pesos(t.porMega)),
            {
              // The chart's own switch shows these; a phone has no room.
              ...columna("En pesos de ese año", (t) => pesos(t.nominal)),
              headClassName: "hidden pl-3 sm:table-cell",
              cellClassName: "hidden pl-3 whitespace-nowrap sm:table-cell",
            },
          ]}
        />
      </div>
    </DataFigure>
  );
}

/** <PrecioInternetPlanes />: the list price beside the promotional one. */
export function PrecioInternetPlanes() {
  const { planes, actualizado } = COMPARADOR;
  const groups = [...Map.groupBy(planes as Plan[], (p) => p.velocidad)].map(
    ([velocidad, rows]) => ({ key: velocidad, label: velocidad, rows }),
  );
  return (
    <DataFigure
      header={{
        title: "Precio de lista y precio promocional",
        subtitle: `Planes de internet para el hogar publicados por ENACOM, por mes. Actualizado el ${formatDate(actualizado)}.`,
      }}
      note={
        <>
          Fuente: comparador de servicios de ENACOM, que releva a estas{" "}
          {cuenta(new Set(planes.map((p) => p.empresa)).size)} empresas en la
          Ciudad y la provincia de Buenos Aires. El precio promocional se
          termina: cada plan dice cuándo. No incluye el equipo cuando se cobra
          aparte.
        </>
      }
    >
      <div className="overflow-x-auto">
        <DataTable<Plan>
          groups={groups}
          rowKey={(p) => `${p.empresa}-${p.plan}`}
          columns={[
            {
              header: "Empresa",
              rowHeader: true,
              cellClassName: "text-left",
              cell: (p) => (
                <>
                  <span className="text-ink">{p.empresa}</span>
                  <span className="block text-xs text-muted">{p.plan}</span>
                  {p.meses && (
                    <span className="mt-1 block text-xs text-muted sm:hidden">
                      Promoción: {p.meses}
                    </span>
                  )}
                </>
              ),
            },
            {
              header: "De lista",
              numeric: true,
              headClassName: "pl-3",
              cellClassName: "pl-3 whitespace-nowrap",
              cell: (p) => pesos(p.lista),
            },
            {
              header: "Con promoción",
              numeric: true,
              headClassName: "pl-3",
              cellClassName: "pl-3 whitespace-nowrap",
              cell: (p) => (p.promo === null ? "No tiene" : pesos(p.promo)),
            },
            {
              header: "Cuánto dura",
              headClassName: "hidden pl-4 text-left sm:table-cell",
              cellClassName: "hidden pl-4 sm:table-cell",
              cell: (p) => p.meses ?? "—",
            },
          ]}
        />
      </div>
    </DataFigure>
  );
}
