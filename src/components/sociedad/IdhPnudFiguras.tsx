import "server-only";
import { DataFigure } from "@/components/figures/DataFigure";
import { DataTable } from "@/components/figures/DataTable";
import { indice } from "@/components/figures/formato";
import { MapaArgentina, type MapView } from "@/components/maps/MapaArgentina";
import { MapaDepartamentos } from "@/components/maps/MapaDepartamentos";
import {
  ANIOS,
  DEPARTAMENTOS,
  PAIS,
  PROVINCIAS,
  type ProvinciaPnud,
  ULTIMO,
} from "@/content/investigaciones/data/idh-pnud";
import { escala, nombre, numerica, vistaProvincias } from "./tabla";

// UNDP Argentina's provincial and department indices. All rights reserved by
// UNDP; the header of `scripts/fetch-idh-pnud.ts` says what to delete if we
// have to take them down.

const dosDecimales = (v: number) => v.toFixed(2).replace(".", ",");

/** <IdhPnudProvincias />: the index and its three parts, by province. */
export function IdhPnudProvincias() {
  const vista = (
    valor: (p: ProvinciaPnud) => number,
    columna: string,
    pais: string | null,
    note: string,
    cortes: number[],
  ) =>
    vistaProvincias(PROVINCIAS, {
      valor,
      escribir: indice,
      columna,
      pais,
      note,
      clases: escala(cortes, "", dosDecimales),
    });
  const views: Record<string, MapView> = {
    idh: vista(
      (p) => p.idh,
      `IDH ${ULTIMO}`,
      indice(PAIS),
      "El índice provincial es el promedio simple de tres partes: salud, educación y estándar de vida.",
      [0.68, 0.71, 0.74, 0.76, 0.8],
    ),
    salud: vista(
      (p) => p.salud,
      "Salud",
      null,
      "Combina la esperanza de vida con la mortalidad infantil por causas que se pueden evitar.",
      [0.78, 0.82, 0.86, 0.89, 0.92],
    ),
    educacion: vista(
      (p) => p.educacion,
      "Educación",
      null,
      "Combina alfabetización, matrícula, alumnos con más edad que la de su curso y resultados de las pruebas Aprender.",
      [0.58, 0.62, 0.66, 0.7, 0.75],
    ),
    vida: vista(
      (p) => p.vida,
      "Estándar de vida",
      null,
      "Combina ingreso, empleo y desocupación. Sale de una encuesta que cubre las ciudades grandes, no el campo ni los pueblos.",
      [0.66, 0.69, 0.71, 0.73, 0.76],
    ),
  };
  return (
    <DataFigure
      note={
        <>
          Fuente: PNUD Argentina, El mapa del desarrollo humano en la Argentina
          (2026). © PNUD, todos los derechos reservados. Este índice se calcula
          con otros datos y otra fórmula que el mundial: el valor de una
          provincia no se puede comparar con el de un país.
        </>
      }
    >
      <MapaArgentina
        title={`IDH por provincia, ${ULTIMO}`}
        dimensions={[
          {
            name: "medida",
            label: "Qué muestra el mapa",
            options: [
              { value: "idh", label: "IDH" },
              { value: "salud", label: "Salud" },
              { value: "educacion", label: "Educación" },
              { value: "vida", label: "Estándar de vida" },
            ],
          },
        ]}
        initial={{ medida: "idh" }}
        views={views}
        breaks={views.idh.breaks!}
        legend={views.idh.legend!}
        noDataLabel="Sin dato"
        dataDate={`Datos de ${ULTIMO}`}
        columns={{ region: "Provincia", value: `IDH ${ULTIMO}` }}
        ariaLabel="Mapa de Argentina por provincia, sombreado según el índice de desarrollo humano provincial del PNUD"
      />
    </DataFigure>
  );
}

/** <IdhPnudHistoria />: the provincial index since 1996. */
export function IdhPnudHistoria() {
  // A phone has room for the ends and the middle.
  const enTelefono = new Set([ANIOS[0], 2011, ULTIMO]);
  return (
    <DataFigure
      header={{
        title: `El IDH de cada provincia desde ${ANIOS[0]}`,
        subtitle: `De mayor a menor índice en ${ULTIMO}.`,
      }}
      note={
        <>
          Fuente: PNUD Argentina (2026). © PNUD, todos los derechos reservados.
          Todos los años están calculados con el mismo método. Río Negro no
          tiene dato antes de 2006. Algunos valores sueltos, como el de Neuquén
          en 2006 o el de Santa Cruz en 1996, se apartan mucho de los años
          vecinos: leé la tendencia, no un solo año.
        </>
      }
    >
      <div className="overflow-x-auto">
        <DataTable
          rows={PROVINCIAS}
          rowKey={(p) => p.id}
          columns={[
            nombre<ProvinciaPnud>("Provincia", (p) => p.nombreCorto),
            ...ANIOS.map((anio, i) =>
              numerica<ProvinciaPnud>(
                String(anio),
                (p) => (p.historia[i] === null ? "–" : indice(p.historia[i])),
                { fuerte: anio === ULTIMO, enTelefono: enTelefono.has(anio) },
              ),
            ),
          ]}
        />
      </div>
    </DataFigure>
  );
}

/** <IdhPnudDepartamentos />: the department index of 2022, with a zoom. */
export function IdhPnudDepartamentos() {
  const medida = (
    id: string,
    etiqueta: string,
    frase: string,
    cortes: number[],
  ) => ({
    id,
    etiqueta,
    columna: etiqueta,
    frase,
    cortes,
    unidad: "indice" as const,
  });
  return (
    <DataFigure
      note={
        <>
          Fuente: PNUD Argentina, El IDH departamental (2026). © PNUD, todos los
          derechos reservados. Usa otros indicadores que el provincial, así que
          un departamento se compara con otros departamentos y no con una
          provincia.
        </>
      }
    >
      <MapaDepartamentos
        titulo="IDH por departamento y partido, 2022"
        medidas={[
          medida(
            "idh",
            "IDH",
            "Índice de desarrollo humano de cada departamento",
            [0.66, 0.7, 0.73, 0.76, 0.8],
          ),
          medida(
            "salud",
            "Salud",
            "Parte de salud: cuántos chicos superan el primer año de vida",
            [0.81, 0.84, 0.86, 0.88, 0.92],
          ),
          medida(
            "educacion",
            "Educación",
            "Parte de educación: años de estudio de los adultos y asistencia de los jóvenes",
            [0.67, 0.7, 0.73, 0.75, 0.8],
          ),
          medida(
            "vida",
            "Estándar de vida",
            "Parte de estándar de vida: cuántos adultos trabajan y cuántos lo hacen con aportes jubilatorios",
            [0.48, 0.54, 0.6, 0.64, 0.68],
          ),
        ]}
        datos={DEPARTAMENTOS}
        tamano="habitantes"
        minimo={10_000}
        fecha="Datos de 2022"
        sinDato="el PNUD no lo calcula donde viven menos de 10.000 personas"
        nota="Los valores van de 0 a 1, y más alto es mejor."
        aria="Mapa de Argentina por departamento, sombreado según el índice de desarrollo humano departamental del PNUD"
      />
    </DataFigure>
  );
}
