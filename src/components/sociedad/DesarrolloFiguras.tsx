import "server-only";
import { Cifras } from "@/components/figures/Cifras";
import { DataFigure } from "@/components/figures/DataFigure";
import { DataTable } from "@/components/figures/DataTable";
import { conDecimal, cuenta, indice, pct } from "@/components/figures/formato";
import { MapaArgentina, type MapView } from "@/components/maps/MapaArgentina";
import {
  ARGENTINA,
  DESDE,
  DETRAS,
  FUERA_PAIS,
  HASTA,
  INFORME,
  MORTALIDAD_DESDE,
  MORTALIDAD_HASTA,
  MORTALIDAD_PAIS,
  type Pais,
  PAISES,
  type Provincia,
  PROVINCIAS,
  PUESTOS,
  SECUNDARIO_PAIS,
  SERIE_IDH,
  SIN_COBERTURA_PAIS,
  VIDA_ANIO,
} from "@/content/investigaciones/data/desarrollo-humano";
import { IdhChart } from "./Lineas";
import { escala, FilaPais, nombre, numerica, vistaProvincias } from "./tabla";

// The figures of /investigaciones/indice-de-desarrollo-humano-argentina, apart
// from UNDP Argentina's provincial index (`IdhPnudFiguras.tsx`).

const FUENTE_IDH = `PNUD, Informe sobre Desarrollo Humano ${INFORME}`;
const TRIENIO = `${MORTALIDAD_HASTA - 2} a ${MORTALIDAD_HASTA}`;
const dolares = (v: number) => `US$ ${cuenta(v)}`;

/** <DesarrolloCifras />: the country in three figures. */
export function DesarrolloCifras() {
  const primero = SERIE_IDH[0];
  return (
    <Cifras
      datos={[
        {
          titulo: `Índice de Desarrollo Humano, ${HASTA}`,
          valor: indice(ARGENTINA.idh),
          detalle: `En ${DESDE} era ${indice(primero.arg)}. El máximo posible es 1.`,
        },
        {
          titulo: "Puesto en el mundo",
          valor: `${ARGENTINA.puesto}.º`,
          detalle: `Entre ${PUESTOS} países y territorios.`,
        },
        {
          titulo: "Ajustado por desigualdad",
          valor: indice(ARGENTINA.ajustado),
          detalle:
            "Lo que queda al descontar cuánto se reparten mal la salud, la educación y el ingreso.",
        },
      ]}
      fuente={<>Fuente: {FUENTE_IDH}.</>}
    />
  );
}

/** <DesarrolloHistoria />: the index since 1990, against three neighbours, and
 * what moved it. */
export function DesarrolloHistoria() {
  const filas = DETRAS.filter(
    (f) => f.anio === HASTA || (f.anio - DESDE) % 5 === 0,
  ).toReversed();
  type Fila = (typeof filas)[number];
  return (
    <DataFigure
      note={
        <>
          Fuente: {FUENTE_IDH}. El PNUD recalcula toda la serie en cada informe,
          así que estos valores no se pueden comparar con los de informes
          anteriores. El ingreso está en dólares de 2021 a paridad de poder de
          compra: descuenta la inflación y la diferencia de precios entre
          países.
        </>
      }
    >
      <IdhChart
        title={`El IDH de Argentina desde ${DESDE}`}
        stat={
          <>
            Argentina pasó de {indice(SERIE_IDH[0].arg)} en {DESDE} a{" "}
            {indice(ARGENTINA.idh)} en {HASTA}.
          </>
        }
        rows={SERIE_IDH}
      />
      <div className="mt-4 overflow-x-auto">
        <DataTable
          rows={filas}
          rowKey={(f) => String(f.anio)}
          columns={[
            nombre<Fila>("Argentina", (f) => String(f.anio)),
            numerica<Fila>("IDH", (f) => indice(f.idh), { fuerte: true }),
            numerica<Fila>("Esperanza de vida", (f) => conDecimal(f.vida)),
            numerica<Fila>("Años de estudio", (f) => conDecimal(f.promedio)),
            numerica<Fila>("Años esperados", (f) => conDecimal(f.esperados), {
              enTelefono: false,
            }),
            numerica<Fila>("Ingreso por persona", (f) => dolares(f.ingreso), {
              enTelefono: false,
            }),
          ]}
        />
      </div>
    </DataFigure>
  );
}

/** <DesarrolloPaises />: Argentina among the countries of the region. */
export function DesarrolloPaises() {
  return (
    <DataFigure
      header={{
        title: `El IDH de Argentina y la región, ${HASTA}`,
        subtitle:
          "Los países de América del Sur y México, de mayor a menor índice.",
      }}
      note={
        <>
          Fuente: {FUENTE_IDH}. Años de estudio: los que cursó en promedio la
          población de 25 años o más. Ingreso por persona, en dólares de 2021 a
          paridad de poder de compra.
        </>
      }
    >
      <div className="overflow-x-auto">
        <DataTable
          rows={PAISES}
          rowKey={(p) => p.id}
          rowProps={(p) =>
            p.id === "ARG" ? { className: "bg-accent-soft font-semibold" } : {}
          }
          columns={[
            nombre<Pais>("País", (p) => p.nombre),
            numerica<Pais>("IDH", (p) => indice(p.idh), { fuerte: true }),
            numerica<Pais>("Puesto", (p) => `${p.puesto}.º`),
            numerica<Pais>("Esperanza de vida", (p) => conDecimal(p.vida)),
            numerica<Pais>("Años de estudio", (p) => conDecimal(p.promedio), {
              enTelefono: false,
            }),
            numerica<Pais>("Ingreso por persona", (p) => dolares(p.ingreso), {
              enTelefono: false,
            }),
          ]}
        />
      </div>
    </DataFigure>
  );
}

/** <DesarrolloMapa />: what is behind the index, province by province, from
 * official figures. */
export function DesarrolloMapa() {
  const views: Record<string, MapView> = {
    vida: vistaProvincias(PROVINCIAS, {
      valor: (p) => p.mujeres,
      escribir: (v) => `${conDecimal(v)} años`,
      segundo: (p) => `Varones: ${conDecimal(p.varones)} años`,
      columna: "Mujeres",
      pais: null,
      note: `Esperanza de vida al nacer de las mujeres en ${VIDA_ANIO}. Debajo de cada provincia, la de los varones. INDEC la publica por sexo y no da un valor para los dos juntos.`,
      clases: escala([76.5, 77.5, 78.5, 79.5, 80.5], " años", (v) =>
        conDecimal(v),
      ),
    }),
    mortalidad: vistaProvincias(PROVINCIAS, {
      valor: (p) => p.mortalidad,
      escribir: conDecimal,
      segundo: (p) =>
        `Solo ${MORTALIDAD_HASTA}: ${conDecimal(p.mortalidadUltima)}`,
      columna: "Cada 1.000",
      pais: conDecimal(MORTALIDAD_PAIS.trienio),
      note: `Muertes de menores de un año cada 1.000 nacidos vivos, promedio de las tasas de ${TRIENIO}. Se promedian tres años porque en las provincias con pocos nacimientos la tasa salta de un año a otro.`,
      clases: escala([6, 7, 8, 9, 10]),
    }),
    secundario: vistaProvincias(PROVINCIAS, {
      valor: (p) => p.secundario,
      escribir: pct,
      columna: "Con secundario",
      pais: pct(SECUNDARIO_PAIS),
      note: "Qué parte de las personas de 25 años o más terminó la secundaria, según el Censo 2022.",
      clases: escala([45, 50, 55, 60, 70], " %"),
    }),
    fuera: vistaProvincias(PROVINCIAS, {
      valor: (p) => p.fuera,
      escribir: pct,
      columna: "Fuera de la escuela",
      pais: pct(FUERA_PAIS),
      note: "Adolescentes de 15 a 17 años que no asisten a la escuela ni terminaron la secundaria, según el Censo 2022.",
      clases: escala([5, 7, 9, 12, 15], " %"),
    }),
    cobertura: vistaProvincias(PROVINCIAS, {
      valor: (p) => p.sinCobertura,
      escribir: pct,
      columna: "Sin cobertura",
      pais: pct(SIN_COBERTURA_PAIS),
      note: "Personas sin obra social, prepaga ni plan estatal de salud, según el Censo 2022. Se atienden en hospitales y centros de salud públicos.",
      clases: escala([25, 32, 38, 44, 50], " %"),
    }),
  };
  return (
    <DataFigure
      caption={
        <>
          La Ciudad de Buenos Aires aparece dos veces: en su lugar y ampliada en
          el recuadro.
        </>
      }
      note={
        <>
          Fuentes: INDEC, proyecciones de población (esperanza de vida) y Censo
          2022 (secundaria, escuela y cobertura de salud); DEIS, Ministerio de
          Salud (mortalidad infantil).
        </>
      }
    >
      <MapaArgentina
        title="Salud y educación por provincia"
        dimensions={[
          {
            name: "medida",
            label: "Qué muestra el mapa",
            options: [
              { value: "vida", label: "Esperanza de vida" },
              { value: "mortalidad", label: "Mortalidad infantil" },
              { value: "secundario", label: "Secundario" },
              { value: "fuera", label: "Fuera de la escuela" },
              { value: "cobertura", label: "Sin cobertura" },
            ],
          },
        ]}
        initial={{ medida: "vida" }}
        views={views}
        breaks={views.vida.breaks!}
        legend={views.vida.legend!}
        noDataLabel="Sin dato"
        dataDate="Cada medida tiene su año"
        columns={{ region: "Provincia", value: "Mujeres" }}
        ariaLabel="Mapa de Argentina por provincia, sombreado según un indicador de salud o de educación"
      />
    </DataFigure>
  );
}

/** <DesarrolloTabla />: the 24 jurisdictions with all of it side by side. */
export function DesarrolloTabla() {
  const filas = [...PROVINCIAS].sort((a, b) =>
    a.nombreCorto.localeCompare(b.nombreCorto, "es"),
  );
  return (
    <DataFigure
      header={{
        title: "Las 24 jurisdicciones, indicador por indicador",
        subtitle: `La mortalidad infantil era de ${conDecimal(MORTALIDAD_PAIS.primera)} cada 1.000 nacidos vivos en ${MORTALIDAD_DESDE} y fue de ${conDecimal(MORTALIDAD_PAIS.ultima)} en ${MORTALIDAD_HASTA} en todo el país.`,
      }}
      note={
        <>
          Esperanza de vida de {VIDA_ANIO}; mortalidad infantil cada 1.000
          nacidos vivos, promedio de {TRIENIO}; secundario y cobertura, Censo
          2022. Fuentes: INDEC y DEIS, Ministerio de Salud. INDEC no publica en
          esa serie la esperanza de vida del total del país.
        </>
      }
    >
      <div className="overflow-x-auto">
        <DataTable
          rows={filas}
          rowKey={(p) => p.id}
          columns={[
            nombre<Provincia>("Provincia", (p) => p.nombreCorto),
            numerica<Provincia>("Vida, mujeres", (p) => conDecimal(p.mujeres)),
            numerica<Provincia>("Vida, varones", (p) => conDecimal(p.varones), {
              enTelefono: false,
            }),
            numerica<Provincia>("Mortalidad infantil", (p) =>
              conDecimal(p.mortalidad),
            ),
            numerica<Provincia>("Con secundario", (p) => pct(p.secundario)),
            numerica<Provincia>(
              "Sin cobertura de salud",
              (p) => pct(p.sinCobertura),
              { enTelefono: false },
            ),
          ]}
          footer={
            <FilaPais
              valores={[
                { texto: "–" },
                { texto: "–", enTelefono: false },
                { texto: conDecimal(MORTALIDAD_PAIS.trienio) },
                { texto: pct(SECUNDARIO_PAIS) },
                { texto: pct(SIN_COBERTURA_PAIS), enTelefono: false },
              ]}
            />
          }
        />
      </div>
    </DataFigure>
  );
}
