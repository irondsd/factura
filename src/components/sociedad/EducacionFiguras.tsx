import "server-only";
import { Cifras } from "@/components/figures/Cifras";
import { DataFigure } from "@/components/figures/DataFigure";
import { DataTable } from "@/components/figures/DataTable";
import { conDecimal, cuenta, pct } from "@/components/figures/formato";
import { MapaArgentina, type MapView } from "@/components/maps/MapaArgentina";
import { MapaDepartamentos } from "@/components/maps/MapaDepartamentos";
import {
  ABANDONO_PERIODO,
  ADULTOS,
  ANALFABETISMO_PAIS,
  ANALFABETOS,
  APRENDER_ULTIMO,
  CRUCE,
  DEPARTAMENTOS_TOTAL,
  DEPARTAMENTOS_UNO_DE_CADA_DIEZ,
  EDADES,
  ESCUELA_PAIS,
  FILAS_REFERENCIA,
  FUERA,
  FUERA_CUENTA,
  GENERACIONES,
  MAPA,
  MINIMO_EDAD,
  NO_ASISTEN,
  type ProvinciaEscuela,
  PROVINCIAS,
  SERIE_ESCUELA,
  SOBREEDAD_ANIO,
} from "@/content/investigaciones/data/educacion";
import { BuscadorEscuela } from "./BuscadorEscuela";
import { EscuelaChart } from "./Lineas";
import {
  Barra,
  escala,
  FilaPais,
  nombre,
  numerica,
  vistaProvincias,
} from "./tabla";

// The figures of /investigaciones/mapa-de-la-educacion-argentina. Whose each
// number is: the header of `data/educacion.ts`.

const CENSO = "INDEC, Censo 2022, población en viviendas particulares";
const cicloAbandono = ABANDONO_PERIODO.replace("-", " a ");

/** <EducacionCifras />: the country in three figures. */
export function EducacionCifras() {
  return (
    <Cifras
      datos={[
        {
          titulo: "De 4 a 17 años, sin ir a la escuela",
          valor: cuenta(NO_ASISTEN),
          detalle:
            "Son las edades en que la escuela es obligatoria. Incluye a los pocos de 16 y 17 que ya la habían terminado.",
        },
        {
          titulo: "Adolescentes fuera de la escuela",
          valor: pct(FUERA.pais),
          detalle: `Son ${cuenta(FUERA_CUENTA)} de 15 a 17 años que no asistían ni habían terminado la secundaria.`,
        },
        {
          titulo: "Adultos con secundario completo",
          valor: pct(ADULTOS.pais),
          detalle: "De las personas de 25 años o más.",
        },
      ]}
      fuente={<>Datos del Censo 2022 de INDEC.</>}
    />
  );
}

/** <EducacionPorEdad />: attendance year by year of age. */
export function EducacionPorEdad() {
  type Fila = (typeof EDADES)[number];
  return (
    <DataFigure
      header={{
        title: "Qué parte de los chicos va a la escuela, edad por edad",
        subtitle: "Asistencia a un establecimiento educativo, de 3 a 18 años.",
      }}
      note={
        <>
          Fuente: {CENSO}. A los 17 y a los 18, parte de los que no asisten ya
          terminó la secundaria.
        </>
      }
    >
      <DataTable
        rows={EDADES}
        rowKey={(e) => String(e.edad)}
        columns={[
          nombre<Fila>("Edad", (e) => `${e.edad} años`),
          {
            header: <span className="sr-only">Asistencia, en barra</span>,
            cellClassName: "w-[38%] pl-3",
            cell: (e) => <Barra valor={e.asisten} />,
          },
          numerica<Fila>("Asisten", (e) => pct(e.asisten), { fuerte: true }),
          numerica<Fila>("No asisten", (e) => cuenta(e.faltan)),
        ]}
      />
    </DataFigure>
  );
}

/** <EducacionBuscador />: a department against its province. */
export function EducacionBuscador() {
  return (
    <DataFigure
      header={{
        title: "Cómo está tu departamento o partido",
        subtitle: "Buscá un departamento, un partido o una comuna porteña.",
      }}
      note={
        <>
          Fuente: {CENSO}. Adultos: personas de 25 años o más. En los lugares
          con pocos chicos de una edad, dos o tres cambian mucho el porcentaje.
        </>
      }
    >
      <BuscadorEscuela referencias={FILAS_REFERENCIA} />
    </DataFigure>
  );
}

/** <EducacionMapa />: the departments, four measures of what is missing. */
export function EducacionMapa() {
  return (
    <DataFigure
      note={
        <>
          Fuente: {CENSO}. En {cuenta(DEPARTAMENTOS_UNO_DE_CADA_DIEZ)} de los{" "}
          {cuenta(DEPARTAMENTOS_TOTAL)} departamentos, partidos y comunas, uno
          de cada diez adolescentes o más estaba fuera de la escuela.
        </>
      }
    >
      <MapaDepartamentos
        titulo="La educación que falta, por departamento"
        medidas={[
          {
            id: "fuera",
            etiqueta: "De 15 a 17",
            columna: "Sin escuela",
            frase:
              "Adolescentes de 15 a 17 años que no asistían ni habían terminado la secundaria",
            cortes: [5, 8, 11, 15, 20],
          },
          {
            id: "adultos",
            etiqueta: "Adultos",
            columna: "Sin secundario",
            frase: "Personas de 25 años o más que no terminaron la secundaria",
            cortes: [40, 48, 54, 60, 68],
          },
          {
            id: "chicos",
            etiqueta: "De 6 a 14",
            columna: "No asisten",
            frase: "Chicos de 6 a 14 años que no asistían a la escuela",
            cortes: [1.5, 2.5, 3.5, 5, 7],
          },
          {
            id: "cuatro",
            etiqueta: "4 años",
            columna: "No asisten",
            frase: "Chicos de 4 años que no iban al jardín",
            cortes: [2, 4, 7, 11, 18],
          },
        ]}
        datos={MAPA}
        tamano="personas"
        tamanoPorMedida
        minimo={500}
        fecha="Datos del Censo 2022"
        sinDato={`viven menos de ${MINIMO_EDAD} personas de esa edad o el censo no publica el dato`}
        nota="En las cuatro medidas, más oscuro es peor. La cantidad de personas es la de esa edad."
        aria="Mapa de Argentina por departamento, sombreado según la parte de la población que no asiste a la escuela o no terminó la secundaria"
      />
    </DataFigure>
  );
}

/** <EducacionGeneraciones />: who finished secondary, by age. */
export function EducacionGeneraciones() {
  type Fila = (typeof GENERACIONES)[number];
  return (
    <DataFigure
      header={{
        title: "Quién terminó la secundaria, por edad",
        subtitle: "Parte de cada grupo que tenía la secundaria completa.",
      }}
      note={
        <>
          Fuente: elaboración propia con datos de {CENSO}. Cuenta a quienes la
          terminaron y a quienes cursan o cursaron estudios superiores, sobre
          todas las personas de esa edad.
        </>
      }
    >
      <DataTable
        rows={GENERACIONES}
        rowKey={(g) => g.edades}
        columns={[
          nombre<Fila>("Edad en 2022", (g) =>
            g.edades.includes("más") ? "80 años o más" : `${g.edades} años`,
          ),
          {
            header: <span className="sr-only">Porcentaje, en barra</span>,
            cellClassName: "w-[45%] pl-3",
            cell: (g) => <Barra valor={g.secundario} />,
          },
          numerica<Fila>("Con secundario", (g) => pct(g.secundario), {
            fuerte: true,
          }),
        ]}
      />
    </DataFigure>
  );
}

/** <EducacionCruce />: the adults' schooling and their children's. */
export function EducacionCruce() {
  type Tramo = (typeof CRUCE)[number];
  return (
    <DataFigure
      header={{
        title: "Donde menos adultos terminaron, más adolescentes quedan fuera",
        subtitle:
          "Los departamentos agrupados según qué parte de sus adultos terminó la secundaria.",
      }}
      note={
        <>
          Fuente: elaboración propia con datos de {CENSO}. Cada grupo suma a
          todas las personas de sus departamentos. Muestra que las dos cosas van
          juntas, no que una cause la otra.
        </>
      }
    >
      <div className="overflow-x-auto">
        <DataTable
          rows={CRUCE}
          rowKey={(t) => t.nombre}
          columns={[
            nombre<Tramo>("Adultos con secundario", (t) => t.nombre),
            numerica<Tramo>("Lugares", (t) => cuenta(t.departamentos), {
              enTelefono: false,
            }),
            numerica<Tramo>("15 a 17, fuera", (t) => pct(t.fuera), {
              fuerte: true,
            }),
            numerica<Tramo>("4 años, no asisten", (t) => pct(t.sinSala4)),
            numerica<Tramo>("Hogares sin internet en casa", (t) =>
              pct(t.sinInternet),
            ),
          ]}
        />
      </div>
    </DataFigure>
  );
}

/** <EducacionAbandono />: dropout and overage since 2012. */
export function EducacionAbandono() {
  const conAbandono = SERIE_ESCUELA.filter((f) => f.abandono.pais !== null);
  const primero = conAbandono[0];
  const ultimo = conAbandono[conAbandono.length - 1];
  const reciente = SERIE_ESCUELA[SERIE_ESCUELA.length - 1];
  return (
    <DataFigure
      note={
        <>
          Fuente: Secretaría de Educación de la Nación, educación común.
          Abandono: alumnos de secundaria que no se inscribieron al año
          siguiente. Sobreedad: alumnos con más edad que la que corresponde a su
          curso. El valor de 2020 a 2021 es de la pandemia, con reglas de
          evaluación especiales, y no marca una mejora duradera. La sobreedad
          también baja cuando una provincia cambia sus reglas de promoción.
        </>
      }
    >
      <EscuelaChart
        title="Abandono y sobreedad en la secundaria"
        stats={{
          abandono: (
            <>
              En todo el país, el abandono pasó del {pct(primero.abandono.pais)}{" "}
              al {pct(ultimo.abandono.pais)} entre {primero.anio} y{" "}
              {Number(ultimo.anio) + 1}.
            </>
          ),
          sobreedad: (
            <>
              En todo el país, la sobreedad pasó del{" "}
              {pct(SERIE_ESCUELA[0].sobreedad.pais)} al{" "}
              {pct(reciente.sobreedad.pais)} entre {SERIE_ESCUELA[0].anio} y{" "}
              {reciente.anio}.
            </>
          ),
        }}
        rows={SERIE_ESCUELA}
      />
    </DataFigure>
  );
}

/** <EducacionMapaProvincias />: what the school system measures. */
export function EducacionMapaProvincias() {
  const views: Record<string, MapView> = {
    abandono: vistaProvincias(PROVINCIAS, {
      valor: (p) => p.abandono,
      escribir: pct,
      columna: "Abandono",
      pais: pct(ESCUELA_PAIS.abandono),
      note: `Alumnos de secundaria que no se inscribieron al año siguiente, de ${cicloAbandono}. Más oscuro es peor.`,
      clases: escala([6, 7, 8, 9, 11], " %"),
    }),
    sobreedad: vistaProvincias(PROVINCIAS, {
      valor: (p) => p.sobreedad,
      escribir: pct,
      columna: "Sobreedad",
      pais: pct(ESCUELA_PAIS.sobreedad),
      note: `Alumnos de secundaria con más edad que la que corresponde a su curso en ${SOBREEDAD_ANIO}. Más oscuro es peor.`,
      clases: escala([14, 18, 22, 26, 30], " %"),
    }),
    matematica: vistaProvincias(PROVINCIAS, {
      valor: (p) => p.matematica,
      escribir: pct,
      columna: "Matemática",
      pais: pct(ESCUELA_PAIS.matematica),
      note: `Alumnos de sexto grado con nivel satisfactorio o avanzado en Matemática, Aprender ${APRENDER_ULTIMO}. Más oscuro es mejor. Los resultados de Neuquén no se publicaron porque participaron pocos alumnos.`,
      clases: escala([46, 50, 54, 57, 62], " %"),
    }),
    lengua: vistaProvincias(PROVINCIAS, {
      valor: (p) => p.lengua,
      escribir: pct,
      columna: "Lengua",
      pais: pct(ESCUELA_PAIS.lengua),
      note: `Alumnos de sexto grado con nivel satisfactorio o avanzado en Lengua, Aprender ${APRENDER_ULTIMO}. Más oscuro es mejor. Los resultados de Neuquén no se publicaron porque participaron pocos alumnos.`,
      clases: escala([70, 74, 77, 80, 84], " %"),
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
          Fuentes: Secretaría de Educación de la Nación, y Argentinos por la
          Educación para los resultados provinciales de Aprender{" "}
          {APRENDER_ULTIMO}.
        </>
      }
    >
      <MapaArgentina
        title="La escuela por provincia"
        dimensions={[
          {
            name: "medida",
            label: "Qué muestra el mapa",
            options: [
              { value: "abandono", label: "Abandono" },
              { value: "sobreedad", label: "Sobreedad" },
              { value: "matematica", label: "Matemática" },
              { value: "lengua", label: "Lengua" },
            ],
          },
        ]}
        initial={{ medida: "abandono" }}
        views={views}
        breaks={views.abandono.breaks!}
        legend={views.abandono.legend!}
        noDataLabel="Sin dato"
        dataDate={`Datos de ${cicloAbandono}, ${SOBREEDAD_ANIO} y ${APRENDER_ULTIMO}`}
        columns={{ region: "Provincia", value: "Abandono" }}
        ariaLabel="Mapa de Argentina por provincia, sombreado según un indicador de sus escuelas"
      />
    </DataFigure>
  );
}

/** <EducacionAlfabetismo />: who could not read, in the last census that
 * asked. */
export function EducacionAlfabetismo() {
  const filas = [...PROVINCIAS].sort(
    (a, b) => b.analfabetismo - a.analfabetismo,
  );
  return (
    <DataFigure
      header={{
        title: "Analfabetismo por provincia, Censo 2010",
        subtitle: `Personas de 10 años o más que no sabían leer y escribir. En todo el país eran ${cuenta(ANALFABETOS)}, el ${conDecimal(ANALFABETISMO_PAIS)} %.`,
      }}
      note={
        <>
          Fuente: INDEC, Censo 2010, publicado por la Dirección General de
          Estadística y Censos de la Ciudad. El Censo 2022 no hizo esta
          pregunta, así que no hay un dato más nuevo que cubra todo el país.
        </>
      }
    >
      <DataTable
        rows={filas}
        rowKey={(p) => p.id}
        columns={[
          nombre<ProvinciaEscuela>("Provincia", (p) => p.nombreCorto),
          numerica<ProvinciaEscuela>(
            "Analfabetismo",
            (p) => pct(p.analfabetismo),
            { fuerte: true },
          ),
          numerica<ProvinciaEscuela>("Personas", (p) => cuenta(p.analfabetos)),
        ]}
        footer={
          <FilaPais
            valores={[
              { texto: pct(ANALFABETISMO_PAIS) },
              { texto: cuenta(ANALFABETOS) },
            ]}
          />
        }
      />
    </DataFigure>
  );
}
