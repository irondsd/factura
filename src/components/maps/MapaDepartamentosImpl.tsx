"use client";

import { useMemo, useState, useSyncExternalStore } from "react";
import { Mapa, type MapView } from "@/components/maps/Mapa";
import { Select } from "@/components/ui";
import geo from "@/content/shared/departamentos-geo.json";
import {
  jurisdiccionDe,
  jurisdicciones,
} from "@/content/shared/jurisdicciones";

// `Mapa` bound to the country's 528 departments, cut to the whole country, one
// province or the Gran Buenos Aires, and zoomable by hand within any of them.
//
// ── Why the views are built here and not on the server ────────────────────
// The other wrappers receive theirs finished. Five hundred regions by three
// measures by twenty-six zooms would be megabytes of the same names over and
// over, so this one receives the numbers, bare, and a description of each
// measure. The names come with the geometry.
//
// ── Why the outlines wait for the browser ─────────────────────────────────
// They are 173 KB that say nothing to whoever reads the HTML. The table, the
// figures and the controls are in it; the drawing appears on hydration, in a
// box that already has its size.

/** By INDEC code: one value per measure, then the size of the place. A place
 * without a figure for a measure has `null`. */
export type DatosDepartamentos = Record<string, readonly (number | null)[]>;

export type MedidaDepartamento = {
  id: string;
  /** On the switch. */
  etiqueta: string;
  /** Over the value column. */
  columna: string;
  /** After a place's name in the line under the title. */
  frase: string;
  /** Upper bounds of the shading classes, five of them, in percent. */
  cortes: number[];
};

const GBA = "gba";
const PAIS = "pais";
/** The City where nothing is published by comuna: all fifteen as one shape. */
const CIUDAD = "02";
/** In the country's list a place has to be big enough for its percentage to
 * mean something. */
const MINIMO = 1000;
const EN_LISTA = 15;

const nombres = geo.nombres as Record<string, string>;
const zooms = geo.zooms as Record<string, string>;
const deGba = new Set(geo.gba);
const PATHS = {
  departamentos: {
    ...(geo.departamentos as Record<string, string>),
    [CIUDAD]: Object.entries(geo.departamentos)
      .filter(([id]) => id.startsWith(CIUDAD))
      .map(([, d]) => d)
      .join(""),
  } as Record<string, string>,
};
const SIN_FORMAS = { departamentos: {} };

const pct = (v: number) => `${v.toFixed(1).replace(".", ",")} %`;
const entero = new Intl.NumberFormat("es-AR");

const leyenda = (cortes: number[]) => [
  { label: `Hasta ${cortes[0]} %` },
  ...cortes.slice(1).map((c, i) => ({ label: `${cortes[i]} a ${c}` })),
  { label: `Más de ${cortes[cortes.length - 1]} %` },
];

const nombreDe = (id: string) =>
  id === CIUDAD ? "Ciudad de Buenos Aires" : nombres[id];

const nunca = () => () => {};
const useEnNavegador = () =>
  useSyncExternalStore(
    nunca,
    () => true,
    () => false,
  );

export function MapaDepartamentos({
  titulo,
  medidas,
  datos,
  tamano,
  fecha,
  sinDato,
  nota,
  aria,
}: {
  titulo: string;
  medidas: MedidaDepartamento[];
  datos: DatosDepartamentos;
  /** What the last number of every row counts: «conexiones», «hogares». */
  tamano: string;
  fecha: string;
  sinDato: string;
  /** What to know before reading the map, whatever is on it. */
  nota: string;
  aria: string;
}) {
  const [zona, setZona] = useState<string>(PAIS);
  const enNavegador = useEnNavegador();

  const views = useMemo(() => {
    const ciudadEntera = CIUDAD in datos;
    const dibujados = Object.keys(nombres).filter(
      (id) => !(ciudadEntera && id.startsWith(CIUDAD)),
    );
    if (ciudadEntera) dibujados.push(CIUDAD);
    const ids = dibujados.filter((id) => {
      if (zona === PAIS) return true;
      if (zona === GBA) return deGba.has(id) || id.startsWith(CIUDAD);
      return jurisdiccionDe(id).id === zona;
    });

    return Object.fromEntries(
      medidas.map((m, i): [string, MapView] => {
        const regions = ids.map((id) => {
          const fila = datos[id];
          const valor = fila?.[i] ?? null;
          const cuantos = fila?.[medidas.length];
          return {
            id,
            label: nombreDe(id),
            meta:
              id === CIUDAD
                ? "toda la ciudad"
                : (jurisdiccionDe(id).corto ?? jurisdiccionDe(id).nombre),
            value: valor,
            display: valor === null ? null : pct(valor),
            sub: cuantos ? `${entero.format(cuantos)} ${tamano}` : null,
            subCell: cuantos ? entero.format(cuantos) : undefined,
          };
        });
        const conDato = regions
          .filter((r) => r.value !== null)
          .sort((a, b) => b.value! - a.value!);
        const alto = conDato[0];
        const bajo = conDato[conDato.length - 1];
        const grandes = conDato.filter(
          (r) => (datos[r.id][medidas.length] ?? 0) >= MINIMO,
        );
        const faltan = regions.length - conDato.length;
        return [
          m.id,
          {
            geo: "departamentos",
            regions,
            stat:
              zona === PAIS || conDato.length < 2
                ? m.frase
                : `${m.frase}. De ${bajo.display} en ${bajo.label} a ${alto.display} en ${alto.label}.`,
            note: `${faltan > 0 ? `${faltan === 1 ? "Un lugar aparece rayado" : `${faltan} lugares aparecen rayados`}: ${sinDato}. ` : ""}${nota}`,
            breaks: m.cortes,
            legend: leyenda(m.cortes),
            valueHeader: m.columna,
            viewBox: zona === PAIS ? undefined : zooms[zona],
            table:
              zona === PAIS
                ? {
                    ids: grandes.slice(0, EN_LISTA).map((r) => r.id),
                    note: `Los ${EN_LISTA} porcentajes más altos del país, entre los lugares de ${entero.format(MINIMO)} ${tamano} o más. Elegí una provincia para ver todos sus departamentos.`,
                  }
                : undefined,
          },
        ];
      }),
    );
  }, [datos, medidas, nota, sinDato, tamano, zona]);

  const acercar = useMemo(
    () =>
      zona === PAIS
        ? (id: string) => setZona(jurisdiccionDe(id).id)
        : undefined,
    [zona],
  );

  return (
    <Mapa
      paths={enNavegador ? PATHS : SIN_FORMAS}
      viewBox={geo.viewBox}
      guide={zona === PAIS && enNavegador ? geo.guia : undefined}
      title={titulo}
      dimensions={[
        {
          name: "medida",
          label: "Qué muestra el mapa",
          options: medidas.map((m) => ({ value: m.id, label: m.etiqueta })),
        },
      ]}
      initial={{ medida: medidas[0].id }}
      views={views}
      breaks={medidas[0].cortes}
      legend={leyenda(medidas[0].cortes)}
      noDataLabel="Sin dato"
      dataDate={fecha}
      columns={{
        region: "Departamento o partido",
        value: medidas[0].columna,
        sub: tamano[0].toUpperCase() + tamano.slice(1),
      }}
      ariaLabel={aria}
      onRegionClick={acercar}
      controls={
        <Select
          aria-label="Zona del mapa"
          value={zona}
          onChange={(e) => setZona(e.target.value)}
          className="w-full sm:w-[210px]"
        >
          <option value={PAIS}>Todo el país</option>
          <option value={GBA}>Gran Buenos Aires</option>
          {jurisdicciones
            .filter((j) => zooms[j.id])
            .map((j) => (
              <option key={j.id} value={j.id}>
                {j.nombre}
              </option>
            ))}
        </Select>
      }
    />
  );
}
