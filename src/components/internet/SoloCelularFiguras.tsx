import "server-only";
import { DataFigure } from "@/components/figures/DataFigure";
import { type DataColumn, DataTable } from "@/components/figures/DataTable";
import { MapaDepartamentos } from "@/components/maps/MapaDepartamentos";
import {
  ACCESOS_INDEC,
  CRUCE,
  DEPARTAMENTOS_HOGARES,
  DEPARTAMENTOS_MENOS_DE_LA_MITAD,
  DEPARTAMENTOS_TOTAL,
  HOGARES_CUENTA,
  HOGARES_PAIS,
  HOGARES_PROVINCIAS,
  INDEC_DESDE,
  INDEC_HASTA,
  MAPA_HOGARES,
  MINIMO_HOGARES,
  PERIODO,
  trimestre,
} from "@/content/investigaciones/data/internet";
import geo from "@/content/shared/departamentos-geo.json";
import { jurisdiccionDe } from "@/content/shared/jurisdicciones";
import { formatMonth } from "@/lib/format";
import { Cifras } from "@/components/figures/Cifras";
import {
  cambioPct,
  conDecimal,
  cuenta,
  pct,
} from "@/components/figures/formato";

// The figures of /investigaciones/hogares-con-internet-solo-en-el-celular.
//
// The census asked each home two things: whether it has internet, and whether
// somebody has a phone with internet. «Solo en el celular» is no to the first
// and yes to the second. It is a count of homes in 2022, and the figures that
// use today's connections say so in their own words.

const CENSO = "INDEC, Censo 2022";

const numerica = <Row,>(
  header: string,
  cell: (r: Row) => string,
  className = "",
): DataColumn<Row> => ({
  header,
  numeric: true,
  headClassName: "pl-3",
  cellClassName: `pl-3 whitespace-nowrap ${className}`,
  cell,
});

/** A column a phone has no room for. */
const soloEnAncho = <Row,>(columna: DataColumn<Row>): DataColumn<Row> => ({
  ...columna,
  headClassName: `${columna.headClassName ?? ""} hidden sm:table-cell`,
  cellClassName: `${columna.cellClassName ?? ""} hidden sm:table-cell`,
});

/** <SoloCelularCifras />: how the country's homes split. */
export function SoloCelularCifras() {
  return (
    <Cifras
      datos={[
        {
          titulo: "Hogares con internet solo en el celular",
          valor: pct(HOGARES_PAIS.soloCelular),
          detalle: `Son ${cuenta(HOGARES_CUENTA[2])} hogares sin internet en la vivienda.`,
        },
        {
          titulo: "Hogares con internet en la vivienda",
          valor: pct(HOGARES_PAIS.enCasa),
          detalle: `Son ${cuenta(HOGARES_CUENTA[1])} de ${cuenta(HOGARES_CUENTA[0])}.`,
        },
        {
          titulo: "Hogares sin internet",
          valor: pct(HOGARES_PAIS.sinInternet),
          detalle: `Son ${cuenta(HOGARES_CUENTA[3])}: ni en la vivienda ni en un celular.`,
        },
      ]}
      fuente={<>Datos del Censo 2022 de INDEC.</>}
    />
  );
}

/** <SoloCelularMapa />: the three answers by department. */
export function SoloCelularMapa() {
  return (
    <DataFigure
      note={
        <>
          Fuente: {CENSO}. En {cuenta(DEPARTAMENTOS_MENOS_DE_LA_MITAD)} de los{" "}
          {cuenta(DEPARTAMENTOS_TOTAL)} departamentos, partidos y comunas, menos
          de la mitad de los hogares tenía internet en la vivienda.
        </>
      }
    >
      <MapaDepartamentos
        titulo="Hogares y su acceso a internet, por departamento"
        medidas={[
          {
            id: "solo",
            etiqueta: "Solo celular",
            columna: "Solo celular",
            frase:
              "Hogares sin internet en la vivienda que se conectan con el celular",
            cortes: [10, 15, 20, 30, 40],
          },
          {
            id: "nada",
            etiqueta: "Sin internet",
            columna: "Sin internet",
            frase: "Hogares sin internet en la vivienda ni en un celular",
            cortes: [5, 10, 15, 20, 30],
          },
          {
            id: "casa",
            etiqueta: "En la vivienda",
            columna: "En la vivienda",
            frase: "Hogares con internet en la vivienda",
            cortes: [40, 50, 60, 70, 80],
          },
        ]}
        datos={MAPA_HOGARES}
        tamano="hogares"
        fecha="Datos del Censo 2022"
        sinDato="el censo no publica hogares ahí"
        nota="Los porcentajes son sobre el total de hogares de cada lugar."
        aria="Mapa de Argentina por departamento, sombreado según cómo acceden a internet sus hogares"
      />
    </DataFigure>
  );
}

/** The three answers of a place as one bar. The numbers are in the row. */
function Reparto({ de }: { de: { enCasa: number; soloCelular: number } }) {
  return (
    <span
      aria-hidden
      className="flex h-2.5 w-full min-w-[90px] gap-[2px] overflow-hidden rounded-[2px]"
    >
      <span style={{ width: `${de.enCasa}%`, background: "var(--choro-2)" }} />
      <span
        style={{ width: `${de.soloCelular}%`, background: "var(--accent)" }}
      />
      <span className="flex-1" style={{ background: "var(--ink)" }} />
    </span>
  );
}

/** <SoloCelularProvincias />: the 24 jurisdictions, most dependent first. */
export function SoloCelularProvincias() {
  const filas = [...HOGARES_PROVINCIAS].sort(
    (a, b) => b.soloCelular - a.soloCelular,
  );
  type Fila = (typeof filas)[number];
  return (
    <DataFigure
      header={{
        title: "Cómo se conectan los hogares de cada provincia",
        subtitle: "De mayor a menor parte de hogares que dependen del celular.",
      }}
      note={<>Fuente: {CENSO}.</>}
    >
      <DataTable
        rows={filas}
        rowKey={(p) => p.id}
        columns={[
          {
            header: "Provincia",
            rowHeader: true,
            cellClassName: "text-left text-ink",
            cell: (p) => p.nombreCorto,
          },
          numerica<Fila>(
            "Solo celular",
            (p) => pct(p.soloCelular),
            "text-ink font-semibold",
          ),
          numerica<Fila>("Sin internet", (p) => pct(p.sinInternet)),
          numerica<Fila>("En la vivienda", (p) => pct(p.enCasa)),
          {
            header: <span className="sr-only">Reparto</span>,
            headClassName: "hidden sm:table-cell",
            cellClassName: "hidden sm:table-cell pl-4 w-[26%]",
            cell: (p) => <Reparto de={p} />,
          },
        ]}
        footer={
          <tr>
            <th
              scope="row"
              className="fd-td fd-rowhead text-left font-semibold text-ink"
            >
              Todo el país
            </th>
            {[
              HOGARES_PAIS.soloCelular,
              HOGARES_PAIS.sinInternet,
              HOGARES_PAIS.enCasa,
            ].map((v, i) => (
              <td
                key={i}
                className="fd-td fd-num pl-3 font-semibold whitespace-nowrap text-ink"
              >
                {pct(v)}
              </td>
            ))}
            <td className="fd-td hidden pl-4 sm:table-cell">
              <Reparto de={HOGARES_PAIS} />
            </td>
          </tr>
        }
      />
    </DataFigure>
  );
}

const nombres = geo.nombres as Record<string, string>;
type Departamento = (typeof DEPARTAMENTOS_HOGARES)[number];

function Extremos({
  titulo,
  medida,
}: {
  titulo: string;
  medida: "soloCelular" | "sinInternet";
}) {
  const filas = [...DEPARTAMENTOS_HOGARES]
    .sort((a, b) => b[medida] - a[medida])
    .slice(0, 10);
  return (
    <DataTable
      className="mt-2"
      rows={filas}
      rowKey={(d) => d.id}
      columns={[
        {
          header: titulo,
          rowHeader: true,
          cellClassName: "text-left",
          cell: (d) => (
            <>
              <span className="text-ink">{nombres[d.id]}</span>
              <span className="text-muted">
                {" · "}
                {jurisdiccionDe(d.id).corto ?? jurisdiccionDe(d.id).nombre}
              </span>
            </>
          ),
        },
        numerica<Departamento>("Hogares", (d) => cuenta(d.hogares)),
        numerica<Departamento>("Porcentaje", (d) => pct(d[medida]), "text-ink"),
      ]}
    />
  );
}

/** <SoloCelularExtremos />: the ten highest of each answer. */
export function SoloCelularExtremos() {
  return (
    <DataFigure
      header={{
        title: "Los departamentos que más dependen del celular",
        subtitle: `Entre los de ${cuenta(MINIMO_HOGARES)} hogares o más. La segunda tabla es de los que no tienen internet de ninguna forma.`,
      }}
      note={<>Fuente: {CENSO}.</>}
    >
      <Extremos titulo="Solo con el celular" medida="soloCelular" />
      <div className="mt-6">
        <Extremos titulo="Sin internet" medida="sinInternet" />
      </div>
    </DataFigure>
  );
}

/** <SoloCelularCruce />: the same places, with today's fixed connections. */
export function SoloCelularCruce() {
  type Tramo = (typeof CRUCE)[number];
  return (
    <DataFigure
      header={{
        title: "Qué internet fija hay donde más se depende del celular",
        subtitle:
          "Los departamentos agrupados según qué parte de sus hogares se conectaba solo con el celular en 2022.",
      }}
      note={
        <>
          Fuentes: INDEC, Censo 2022, para los grupos y la cantidad de hogares;
          ENACOM, {trimestre(PERIODO)}, para las conexiones. Las conexiones
          incluyen las de comercios, oficinas y casas de fin de semana, y los
          hogares son los de 2022: el cociente compara grupos entre sí, no dice
          cuántos hogares tienen internet hoy. La Ciudad de Buenos Aires cuenta
          como un solo lugar.
        </>
      }
    >
      <div className="overflow-x-auto">
        <DataTable
          rows={CRUCE}
          rowKey={(t) => t.nombre}
          columns={[
            {
              header: "Hogares solo con celular",
              rowHeader: true,
              cellClassName: "text-left text-ink whitespace-nowrap",
              cell: (t) => t.nombre,
            },
            soloEnAncho(
              numerica<Tramo>("Lugares", (t) => cuenta(t.departamentos)),
            ),
            numerica<Tramo>(
              "Conexiones cada 100 hogares",
              (t) => conDecimal(t.cadaCien),
              "text-ink font-semibold",
            ),
            numerica<Tramo>("Fibra", (t) => pct(t.fibra)),
            numerica<Tramo>("Satélite", (t) => pct(t.satelite)),
            soloEnAncho(
              numerica<Tramo>("100 Mbps o más", (t) => pct(t.rapidas)),
            ),
          ]}
        />
      </div>
    </DataFigure>
  );
}

/** <SoloCelularAccesos />: fixed and mobile connections since the census. */
export function SoloCelularAccesos() {
  const pais = ACCESOS_INDEC.find((a) => a.id === "pais")!;
  const filas = ACCESOS_INDEC.filter((a) => a.id !== "pais").sort(
    (a, b) => b.cambioFijo - a.cambioFijo,
  );
  type Fila = (typeof filas)[number];
  return (
    <DataFigure
      header={{
        title: "Cuánto creció la internet fija desde el censo",
        subtitle: (
          <>
            De {formatMonth(INDEC_DESDE)} a {formatMonth(INDEC_HASTA)}, en todo
            el país: las conexiones fijas {cambioPct(pais.cambioFijo)}, las
            móviles {cambioPct(pais.cambioMovil)}.
          </>
        ),
      }}
      note={
        <>
          Fuente: INDEC, informe Accesos a internet. Las conexiones móviles son
          líneas de celular con acceso a internet, así que una persona puede
          tener más de una. INDEC publica juntas a la provincia y a la Ciudad de
          Buenos Aires, y sus totales no coinciden con los de ENACOM porque son
          relevamientos distintos.
        </>
      }
    >
      <div className="overflow-x-auto">
        <DataTable
          rows={filas}
          rowKey={(p) => p.id}
          columns={[
            {
              header: "Provincia",
              rowHeader: true,
              cellClassName: "text-left text-ink",
              cell: (p) => p.nombre,
            },
            numerica<Fila>(
              "Fijas",
              (p) => cambioPct(p.cambioFijo),
              "text-ink font-semibold",
            ),
            numerica<Fila>("Móviles", (p) => cambioPct(p.cambioMovil)),
            numerica<Fila>("Fijas hoy", (p) => cuenta(p.fijo)),
            soloEnAncho(numerica<Fila>("Móviles hoy", (p) => cuenta(p.movil))),
          ]}
        />
      </div>
    </DataFigure>
  );
}
