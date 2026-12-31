import "server-only";
import { DataFigure } from "@/components/figures/DataFigure";
import { type DataColumn, DataTable } from "@/components/figures/DataTable";
import { MapaArgentina, type MapView } from "@/components/maps/MapaArgentina";
import { MapaDepartamentos } from "@/components/maps/MapaDepartamentos";
import {
  ACCESOS_PAIS,
  CIUDADES,
  CIUDADES_SIN_FIBRA,
  FILAS_REFERENCIA,
  LOCALIDADES,
  MAPA_ACCESOS,
  MEDICION,
  type Medidas,
  medidas,
  PAIS,
  PERIODO,
  PERIODO_ANTES,
  PROVINCIAS,
  SERIE,
  trimestre,
} from "@/content/investigaciones/data/internet";
import {
  jurisdiccion,
  type JurisdiccionId,
} from "@/content/shared/jurisdicciones";
import { formatMonth } from "@/lib/format";
import { Buscador } from "./Buscador";
import { Cifras } from "@/components/figures/Cifras";
import { conDecimal, cuenta, mbps, pct } from "@/components/figures/formato";
import { TecnologiasChart } from "./Lineas";

// The figures of /investigaciones/mapa-de-internet-argentina.
//
// Every number is of the connections ENACOM's companies declare, except in
// `InternetVelocidadMedida`, which sets them beside M-Lab's tests and says
// which column is whose.

const CUANDO = trimestre(PERIODO);
const SIN_FIBRA =
  "ninguna empresa declaró conexiones de fibra ahí. Puede haber alguna que no figure";
const SOBRE_VELOCIDAD =
  "El porcentaje de 100 Mbps o más se calcula sin las conexiones satelitales ni las que se declararon sin velocidad.";

/** <InternetCifras />: the country in three figures. */
export function InternetCifras() {
  return (
    <Cifras
      datos={[
        {
          titulo: "Conexiones por fibra óptica",
          valor: pct(PAIS.fibra),
          detalle: `De ${cuenta(PAIS.accesos)} conexiones fijas a internet en todo el país.`,
        },
        {
          titulo: "Conexiones de 100 Mbps o más",
          valor: pct(PAIS.rapidas),
          detalle: "Es la velocidad contratada, sin contar las satelitales.",
        },
        {
          titulo: "Conexiones satelitales",
          valor: pct(PAIS.satelite),
          detalle: `Son ${cuenta(ACCESOS_PAIS[3])} en todo el país.`,
        },
      ]}
      fuente={<>Datos de ENACOM, {CUANDO}.</>}
    />
  );
}

/** <InternetBuscador />: a town or a partido against its province. */
export function InternetBuscador() {
  return (
    <DataFigure
      header={{
        title: "Qué internet hay en tu localidad",
        subtitle: "Buscá una localidad, un partido o un departamento.",
      }}
      note={
        <>
          Conexiones fijas declaradas por las empresas a ENACOM, {CUANDO}. Los
          datos son de la localidad entera: que haya fibra no quiere decir que
          llegue a todas las calles, y si no figura puede ser que la empresa no
          la haya declarado. {SOBRE_VELOCIDAD}
        </>
      }
    >
      <Buscador referencias={FILAS_REFERENCIA} />
    </DataFigure>
  );
}

const porciento = (cortes: number[]) => ({
  breaks: cortes,
  legend: [
    { label: `Hasta ${cortes[0]} %` },
    ...cortes.slice(1).map((c, i) => ({ label: `${cortes[i]} a ${c}` })),
    { label: `Más de ${cortes[cortes.length - 1]} %` },
  ],
});

type Provincia = (typeof PROVINCIAS)[number];

function vistaProvincias(
  valor: (p: Provincia) => number,
  escala: Pick<MapView, "breaks" | "legend">,
  textos: {
    columna: string;
    escribir: (v: number) => string;
    pais: string | null;
    note: string;
  },
): MapView {
  const orden = [...PROVINCIAS].sort((a, b) => valor(b) - valor(a));
  const alto = orden[0];
  const bajo = orden[orden.length - 1];
  return {
    geo: "jurisdicciones",
    regions: PROVINCIAS.map((p) => ({
      id: p.id,
      label: p.nombre,
      meta: `${cuenta(p.accesos)} conexiones`,
      value: valor(p),
      display: textos.escribir(valor(p)),
    })),
    stat: `De ${textos.escribir(valor(bajo))} en ${bajo.nombre} a ${textos.escribir(valor(alto))} en ${alto.nombre}.${textos.pais ? ` En todo el país: ${textos.pais}.` : ""}`,
    note: textos.note,
    valueHeader: textos.columna,
    ...escala,
  };
}

/** <InternetMapaProvincias />: four measures by jurisdiction. */
export function InternetMapaProvincias() {
  const views: Record<string, MapView> = {
    fibra: vistaProvincias((p) => p.fibra, porciento([30, 40, 50, 60, 70]), {
      columna: "Por fibra",
      escribir: pct,
      pais: pct(PAIS.fibra),
      note: "Qué parte de las conexiones fijas de cada provincia es de fibra óptica.",
    }),
    rapidas: vistaProvincias(
      (p) => p.rapidas!,
      porciento([40, 50, 60, 70, 80]),
      {
        columna: "100 Mbps o más",
        escribir: pct,
        pais: pct(PAIS.rapidas),
        note: `Qué parte de las conexiones tiene contratados 100 Mbps o más. ${SOBRE_VELOCIDAD}`,
      },
    ),
    satelite: vistaProvincias(
      (p) => p.satelite,
      porciento([3, 6, 10, 15, 20]),
      {
        columna: "Por satélite",
        escribir: pct,
        pais: pct(PAIS.satelite),
        note: "Qué parte de las conexiones fijas es satelital, de todas las empresas.",
      },
    ),
    hogares: vistaProvincias(
      (p) => p.cadaCien,
      {
        breaks: [55, 65, 75, 85, 95],
        legend: [
          "Hasta 55",
          "55 a 65",
          "65 a 75",
          "75 a 85",
          "85 a 95",
          "Más de 95",
        ].map((label) => ({ label })),
      },
      {
        columna: "Cada 100 hogares",
        escribir: conDecimal,
        pais: null,
        note: "Conexiones fijas cada 100 hogares. Cuenta también las de comercios, oficinas y casas de fin de semana, así que puede pasar de 100 aunque haya hogares sin internet.",
      },
    ),
  };
  return (
    <DataFigure
      caption={
        <>
          La Ciudad de Buenos Aires aparece dos veces: en su lugar y ampliada en
          el recuadro.
        </>
      }
      note={<>Fuente: ENACOM, conexiones fijas a internet del {CUANDO}.</>}
    >
      <MapaArgentina
        title="Internet fija por provincia"
        dimensions={[
          {
            name: "medida",
            label: "Qué muestra el mapa",
            options: [
              { value: "fibra", label: "Fibra" },
              { value: "rapidas", label: "100 Mbps o más" },
              { value: "satelite", label: "Satélite" },
              { value: "hogares", label: "Cada 100 hogares" },
            ],
          },
        ]}
        initial={{ medida: "fibra" }}
        views={views}
        breaks={views.fibra.breaks!}
        legend={views.fibra.legend!}
        noDataLabel="Sin dato"
        dataDate={`Datos del ${CUANDO}`}
        columns={{ region: "Provincia", value: "Por fibra" }}
        ariaLabel="Mapa de Argentina por provincia, sombreado según sus conexiones fijas a internet"
      />
    </DataFigure>
  );
}

/** <InternetMapaDepartamentos />: the same, by department, with a zoom. */
export function InternetMapaDepartamentos() {
  return (
    <DataFigure
      note={
        <>
          Fuente: ENACOM, conexiones fijas a internet del {CUANDO}, sumadas de
          las localidades de cada departamento. {SOBRE_VELOCIDAD} Tampoco se
          calcula donde las conexiones con velocidad declarada son menos de 100.
        </>
      }
    >
      <MapaDepartamentos
        titulo="Internet fija por departamento y partido"
        medidas={[
          {
            id: "fibra",
            etiqueta: "Fibra",
            columna: "Por fibra",
            frase:
              "Qué parte de las conexiones fijas de cada lugar es de fibra óptica",
            cortes: [5, 20, 40, 60, 75],
          },
          {
            id: "rapidas",
            etiqueta: "100 Mbps o más",
            columna: "100 Mbps o más",
            frase:
              "Qué parte de las conexiones de cada lugar tiene contratados 100 Mbps o más",
            cortes: [5, 20, 40, 60, 80],
          },
          {
            id: "satelite",
            etiqueta: "Satélite",
            columna: "Por satélite",
            frase:
              "Qué parte de las conexiones fijas de cada lugar es satelital",
            cortes: [5, 10, 20, 40, 60],
          },
        ]}
        datos={MAPA_ACCESOS}
        tamano="conexiones"
        fecha={`Datos del ${CUANDO}`}
        sinDato="no hay conexiones declaradas o son muy pocas para calcular el porcentaje"
        nota="La Ciudad de Buenos Aires va entera porque ENACOM no publica sus datos por comuna."
        aria="Mapa de Argentina por departamento, sombreado según sus conexiones fijas a internet"
      />
    </DataFigure>
  );
}

type FilaCiudad = Medidas & {
  id: string;
  nombre: string;
  provincia: string;
};

function ciudades(filas: (string | number)[][]): FilaCiudad[] {
  return filas.map(([nombre, , provincia, ...numeros]) => {
    const j = jurisdiccion(provincia as JurisdiccionId);
    return {
      id: `${provincia}-${nombre}`,
      nombre: String(nombre),
      provincia: j.corto ?? j.nombre,
      ...medidas(numeros as number[]),
    };
  });
}

const columnaLugar: DataColumn<FilaCiudad> = {
  header: "Localidad",
  rowHeader: true,
  cellClassName: "pr-3 text-left",
  cell: (c) => (
    <>
      <span className="text-ink font-medium">{c.nombre}</span>
      <span className="text-muted">
        {c.provincia === "CABA" ? "" : ` · ${c.provincia}`}
      </span>
    </>
  ),
};
const numerica = (
  header: string,
  cell: (c: FilaCiudad) => string,
  /** The column a phone does without, so the rest fits without scrolling. */
  enTelefono = true,
): DataColumn<FilaCiudad> => {
  const oculta = enTelefono ? "" : "hidden sm:table-cell";
  return {
    header,
    numeric: true,
    headClassName: `pl-3 ${oculta}`,
    cellClassName: `pl-3 whitespace-nowrap ${oculta}`,
    cell,
  };
};

/** <InternetCiudades />: the thirty places with the most connections. */
export function InternetCiudades() {
  const filas = ciudades(CIUDADES);
  return (
    <DataFigure
      header={{
        title: `Las ${filas.length} localidades con más conexiones`,
        subtitle: "De mayor a menor cantidad de conexiones fijas a internet.",
      }}
      note={
        <>
          Fuente: ENACOM, {CUANDO}. Las localidades del Gran Buenos Aires van
          por separado, como las publica ENACOM: el dato del partido entero está
          en el buscador. {SOBRE_VELOCIDAD}
        </>
      }
    >
      <div className="overflow-x-auto">
        <DataTable
          rows={filas}
          rowKey={(c) => c.id}
          columns={[
            columnaLugar,
            numerica("Fibra", (c) => pct(c.fibra)),
            numerica("Cable", (c) => pct(c.cable), false),
            numerica("100 Mbps o más", (c) => pct(c.rapidas)),
            numerica("Conexiones", (c) => cuenta(c.accesos)),
          ]}
        />
      </div>
    </DataFigure>
  );
}

/** <InternetSinFibra />: the largest places where nobody declares fibre. */
export function InternetSinFibra() {
  const filas = ciudades(CIUDADES_SIN_FIBRA);
  return (
    <DataFigure
      header={{
        title: "Las localidades más grandes sin fibra declarada",
        subtitle: (
          <>
            <span className="text-ink">
              {cuenta(LOCALIDADES.sinFibra)} de {cuenta(LOCALIDADES.total)}{" "}
              localidades
            </span>{" "}
            no tienen conexiones de fibra declaradas. Son chicas: juntas suman
            el {pct((100 * LOCALIDADES.accesosSinFibra) / PAIS.accesos)} de las
            conexiones del país.
          </>
        ),
      }}
      note={
        <>
          Fuente: ENACOM, {CUANDO}. Que una localidad esté en la lista quiere
          decir que {SIN_FIBRA}.
        </>
      }
    >
      <div className="overflow-x-auto">
        <DataTable
          rows={filas}
          rowKey={(c) => c.id}
          columns={[
            columnaLugar,
            numerica("Cable", (c) => pct(c.cable)),
            numerica("Satélite", (c) => pct(c.satelite)),
            numerica("100 Mbps o más", (c) => pct(c.rapidas), false),
            numerica("Conexiones", (c) => cuenta(c.accesos)),
          ]}
        />
      </div>
    </DataFigure>
  );
}

type FilaAnio = (typeof SERIE)[number];
const parteAnio = (
  header: string,
  de: (f: FilaAnio) => number,
): DataColumn<FilaAnio> => ({
  header,
  numeric: true,
  headClassName: "pl-3",
  cellClassName: "pl-3 whitespace-nowrap",
  cell: (f) => pct((100 * de(f)) / f.total),
});

/** <InternetTecnologias />: how the country changed cable for fibre. */
export function InternetTecnologias() {
  const mismo = SERIE.filter((f) => f.periodo.endsWith(PERIODO.slice(4)));
  const primero = mismo[0];
  const ultimo = mismo[mismo.length - 1];
  const parte = (f: FilaAnio) => pct((100 * f.fibra) / f.total);
  return (
    <DataFigure
      note={
        <>
          Fuente: ENACOM. En esta serie ENACOM no separa el satélite: está en
          «otros», donde crece desde 2024. La tabla compara el mismo trimestre
          de cada año.
        </>
      }
    >
      <TecnologiasChart
        title="Con qué tecnología se conecta el país"
        stat={
          <>
            La fibra pasó del {parte(primero)} de las conexiones en{" "}
            {primero.periodo.slice(0, 4)} al {parte(ultimo)} en{" "}
            {ultimo.periodo.slice(0, 4)}.
          </>
        }
        rows={SERIE}
      />
      <div className="mt-4 overflow-x-auto">
        <DataTable
          rows={mismo.toReversed()}
          rowKey={(f) => f.periodo}
          columns={[
            {
              header: "Año",
              rowHeader: true,
              cellClassName: "text-left",
              cell: (f) => f.periodo.slice(0, 4),
            },
            parteAnio("Fibra", (f) => f.fibra),
            parteAnio("Cable", (f) => f.cable),
            parteAnio("ADSL", (f) => f.adsl),
            parteAnio("Otros", (f) => f.otros),
            {
              header: "Conexiones",
              numeric: true,
              headClassName: "hidden pl-3 sm:table-cell",
              cellClassName: "hidden pl-3 sm:table-cell",
              cell: (f) => cuenta(f.total),
            },
          ]}
        />
      </div>
    </DataFigure>
  );
}

/** <InternetFibraProvincias />: fibre three years ago and today. */
export function InternetFibraProvincias() {
  const filas = [...PROVINCIAS].sort(
    (a, b) => b.fibra - b.fibraAntes - (a.fibra - a.fibraAntes),
  );
  const columna = (
    header: string,
    cell: (p: Provincia) => string,
  ): DataColumn<Provincia> => ({
    header,
    numeric: true,
    headClassName: "pl-3",
    cellClassName: "pl-3 whitespace-nowrap",
    cell,
  });
  return (
    <DataFigure
      header={{
        title: "Dónde avanzó más la fibra en tres años",
        subtitle: `Parte de las conexiones que es de fibra, del ${trimestre(PERIODO_ANTES)} al ${CUANDO}.`,
      }}
      note={
        <>
          Fuente: ENACOM. La diferencia está en puntos porcentuales. Donde la
          fibra ya era mayoría puede bajar aunque haya más conexiones de fibra,
          porque también crecen las satelitales.
        </>
      }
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
          columna(PERIODO_ANTES.slice(0, 4), (p) => pct(p.fibraAntes)),
          columna(PERIODO.slice(0, 4), (p) => pct(p.fibra)),
          columna("Diferencia", (p) => {
            const d = p.fibra - p.fibraAntes;
            return `${d > 0 ? "+" : "−"}${conDecimal(Math.abs(d))}`;
          }),
        ]}
      />
    </DataFigure>
  );
}

/** <InternetVelocidadMedida />: what is contracted beside what is measured. */
export function InternetVelocidadMedida() {
  const filas = [...PROVINCIAS].sort((a, b) => b.medida - a.medida);
  const [desde, , hasta] = MEDICION;
  const columna = (
    header: string,
    cell: (p: Provincia) => string,
  ): DataColumn<Provincia> => ({
    header,
    numeric: true,
    headClassName: "pl-3",
    cellClassName: "pl-3 whitespace-nowrap",
    cell,
  });
  return (
    <DataFigure
      header={{
        title: "Velocidad medida y velocidad contratada, por provincia",
        subtitle:
          "Son dos fuentes distintas. Sirven para comparar provincias, no para saber qué parte de lo contratado te llega.",
      }}
      note={
        <>
          Medida: mediana de descarga de las pruebas de M-Lab de{" "}
          {formatMonth(desde).split(" ")[0]} a {formatMonth(hasta)}, promediada
          entre los tres meses según la cantidad de pruebas. Contratada:
          promedio de ENACOM, {CUANDO}. Las pruebas de M-Lab usan una sola
          conexión, muchas se hacen por wifi o desde el celular y suelen dar
          menos que otros medidores.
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
              cell: (p) => p.nombreCorto,
            },
            columna("Medida (M-Lab)", (p) => mbps(p.medida)),
            columna("Contratada (ENACOM)", (p) => mbps(p.contratada)),
            columna("Pruebas", (p) => cuenta(p.pruebas)),
          ]}
        />
      </div>
    </DataFigure>
  );
}
