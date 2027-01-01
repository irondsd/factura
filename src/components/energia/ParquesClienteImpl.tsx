"use client";

import { useEffect, useState } from "react";
import { type DataColumn, DataTable } from "@/components/figures/DataTable";
import { Input, SegmentedControl, Select } from "@/components/ui";
import type { ProvinciaId } from "@/content/energia/provincias";
import { trackHogares, trackProvincia } from "./analytics";
import { CalculadoraHogares } from "./CalculadoraHogares";
import { gwh, mw } from "./formato";
import { alElegirProvincia } from "./provinciaElegida";
import { sinAcentos } from "./texto";

// The two figures of the wind and the solar page a reader operates. The farms
// arrive as props from `ParquesFiguras.tsx`, which can read the server-only
// lists.

/** What the farms of a page are called: «parque eólico», «parques eólicos». */
export type NombreParque = { uno: string; varios: string };

export type FilaParque = {
  id: string;
  nombre: string;
  empresa: string | null;
  lugar: string;
  provincia: ProvinciaId;
  provinciaNombre: string;
  desde: number;
  mw: number;
  mwh12: number;
  crecio: boolean;
  /** Everything the search box looks in, without accents or capitals. */
  busca: string;
};

const TODOS = "todos-los-parques";

const mayuscula = (s: string) =>
  s.charAt(0).toLocaleUpperCase("es") + s.slice(1);

export function HogaresParques({
  nombre,
  parques,
  periodo,
  nota,
}: {
  nombre: NombreParque;
  parques: readonly Pick<FilaParque, "id" | "nombre" | "mwh12" | "crecio">[];
  periodo: string;
  nota: React.ReactNode;
}) {
  const [id, setId] = useState(TODOS);
  const parque = parques.find((p) => p.id === id);
  return (
    <CalculadoraHogares
      titulo={mayuscula(nombre.uno)}
      control={
        <Select
          aria-label={mayuscula(nombre.uno)}
          value={id}
          onChange={(e) => {
            setId(e.target.value);
            trackHogares(e.target.value);
          }}
          className="w-full sm:w-[320px]"
        >
          <option value={TODOS}>Todos los parques del país</option>
          {[...parques]
            .sort((a, b) => a.nombre.localeCompare(b.nombre, "es"))
            .map((p) => (
              <option key={p.id} value={p.id}>
                {p.nombre}
              </option>
            ))}
        </Select>
      }
      mwh12={parque ? parque.mwh12 : parques.reduce((s, p) => s + p.mwh12, 0)}
      generaron={`${parque ? `generó ${parque.nombre}` : `generaron todos los ${nombre.varios} del país`} de ${periodo}`}
      sinGenerar={`${parque?.nombre} no generó electricidad de ${periodo}, así que no hay equivalencia para calcular.`}
      aviso={
        parque?.crecio
          ? `${parque.nombre} sumó potencia durante esos 12 meses, así que el resultado no muestra un año completo del parque como es hoy.`
          : undefined
      }
      nota={nota}
    />
  );
}

type Orden = "mw" | "mwh12";

const COLUMNAS: DataColumn<FilaParque>[] = [
  {
    header: "Parque",
    rowHeader: true,
    cellClassName: "pr-3 text-left font-semibold",
    cell: (p) => p.nombre,
  },
  {
    header: "Potencia",
    numeric: true,
    headClassName: "pl-3",
    cellClassName: "pl-3 whitespace-nowrap",
    cell: (p) => mw(p.mw, "es"),
  },
  {
    header: "Generó en 12 meses",
    numeric: true,
    headClassName: "pl-3",
    cellClassName: "pl-3 whitespace-nowrap",
    cell: (p) => `${gwh(p.mwh12, "es")}${p.crecio ? "*" : ""}`,
  },
  {
    header: "Desde",
    numeric: true,
    headClassName: "pl-3",
    cellClassName: "pl-3",
    cell: (p) => p.desde,
  },
  {
    header: "Dónde está",
    headClassName: "pl-4 text-left",
    cellClassName: "pl-4",
    cell: (p) => `${p.lugar}, ${p.provinciaNombre}`,
  },
  {
    header: "Empresa",
    headClassName: "pl-4 text-left",
    cellClassName: "pl-4",
    cell: (p) => p.empresa ?? "Sin confirmar",
  },
];

/** Every farm, filtered by text and by province, in either of two orders. All
 * of them are in the first render, which is what a search engine reads. */
export function TablaParques({
  nombre,
  parques,
}: {
  nombre: NombreParque;
  parques: readonly FilaParque[];
}) {
  const [texto, setTexto] = useState("");
  const [provincia, setProvincia] = useState<ProvinciaId | null>(null);
  const [orden, setOrden] = useState<Orden>("mw");
  useEffect(() => alElegirProvincia(setProvincia), []);

  const palabras = sinAcentos(texto).split(/\s+/).filter(Boolean);
  const filas = parques
    .filter(
      (p) =>
        (!provincia || p.provincia === provincia) &&
        palabras.every((palabra) => p.busca.includes(palabra)),
    )
    .sort((a, b) => b[orden] - a[orden]);

  const provincias = [
    ...new Map(parques.map((p) => [p.provincia, p.provinciaNombre])),
  ].sort((a, b) => a[1].localeCompare(b[1], "es"));
  // The map can choose a province that has no farms.
  const enLista = !provincia || provincias.some(([id]) => id === provincia);

  return (
    <div>
      <div className="mb-3 flex flex-wrap items-end gap-3">
        <Input
          type="search"
          aria-label="Buscar un parque, una empresa o un lugar"
          placeholder="Buscar parque, empresa o lugar"
          value={texto}
          onChange={(e) => setTexto(e.target.value)}
          className="w-full sm:w-[240px]"
        />
        <Select
          aria-label="Provincia"
          value={provincia ?? ""}
          onChange={(e) => {
            const id = (e.target.value || null) as ProvinciaId | null;
            setProvincia(id);
            if (id) trackProvincia(id, "table");
          }}
          className="w-full sm:w-[200px]"
        >
          <option value="">Todas las provincias</option>
          {!enLista && (
            <option value={provincia ?? ""}>Provincia sin parques</option>
          )}
          {provincias.map(([id, texto]) => (
            <option key={id} value={id}>
              {texto}
            </option>
          ))}
        </Select>
        <SegmentedControl<Orden>
          label="Ordenar por"
          size={36}
          value={orden}
          onChange={setOrden}
          options={[
            { value: "mw", label: "Por potencia" },
            { value: "mwh12", label: "Por generación" },
          ]}
        />
      </div>
      <p
        aria-live="polite"
        className="m-0 mb-2 flex min-h-8 flex-wrap items-center gap-x-3 font-prose text-xs text-muted"
      >
        <span>
          {filas.length === parques.length
            ? `${parques.length} parques`
            : `${filas.length} de ${parques.length} parques`}
        </span>
        {(provincia || texto) && (
          <button
            type="button"
            onClick={() => {
              setProvincia(null);
              setTexto("");
            }}
            className="min-h-8 text-accent-text underline decoration-dotted underline-offset-[3px] hover:decoration-solid"
          >
            Ver todos
          </button>
        )}
      </p>
      {filas.length === 0 ? (
        <p className="m-0 border-t border-line py-6 font-prose text-[14px] text-muted">
          Ningún parque coincide con la búsqueda.
        </p>
      ) : (
        <div
          role="region"
          aria-label={`Tabla de ${nombre.varios}`}
          tabIndex={0}
          className="max-h-[620px] overflow-auto"
        >
          <DataTable
            className="min-w-[740px] [&_thead_th]:sticky [&_thead_th]:top-0 [&_thead_th]:z-10 [&_thead_th]:bg-card"
            rows={filas}
            rowKey={(p) => p.id}
            columns={COLUMNAS}
          />
        </div>
      )}
    </div>
  );
}
