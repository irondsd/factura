"use client";

import { useEffect, useState } from "react";
import { type DataColumn, DataTable } from "@/components/figures/DataTable";
import { Input, SegmentedControl, Select } from "@/components/ui";
import { TERMICAS, type Termica } from "@/content/energia/fuentes";
import type { ProvinciaId } from "@/content/energia/provincias";
import { trackHogares, trackProvincia, trackTecnologia } from "./analytics";
import { CalculadoraHogares } from "./CalculadoraHogares";
import { gwh, mw } from "./formato";
import { alElegirProvincia } from "./provinciaElegida";
import { TECNOLOGIA_NOMBRE, sinAcentos } from "./texto";

// The two figures of the thermal page a reader operates. The plants arrive as
// props from `TermicaFiguras.tsx`, which can read the server-only list.

export type FilaTermica = {
  id: string;
  nombre: string;
  provincia: ProvinciaId;
  provinciaNombre: string;
  mw: number;
  /** Null when CAMMESA publishes no generation for the plant. */
  mwh12: number | null;
  tecnologias: readonly Termica[];
  /** The same, already written. */
  tecnologia: string;
  /** Empty when it burned nothing in the period. */
  combustible: string;
  /** Everything the search box looks in, without accents or capitals. */
  busca: string;
};

const TODAS = "todas-las-termicas";

export function HogaresTermica({
  centrales,
  todas,
  periodo,
  nota,
}: {
  centrales: readonly (Pick<
    FilaTermica,
    "id" | "nombre" | "provinciaNombre"
  > & { mwh12: number })[];
  /** The country's thermal generation, MWh: more than the listed plants. */
  todas: number;
  periodo: string;
  nota: React.ReactNode;
}) {
  const [id, setId] = useState(TODAS);
  const central = centrales.find((c) => c.id === id);
  const provincias = [...new Set(centrales.map((c) => c.provinciaNombre))].sort(
    (a, b) => a.localeCompare(b, "es"),
  );
  return (
    <CalculadoraHogares
      titulo="Central térmica"
      control={
        <Select
          aria-label="Central térmica"
          value={id}
          onChange={(e) => {
            setId(e.target.value);
            trackHogares(e.target.value);
          }}
          className="w-full sm:w-[320px]"
        >
          <option value={TODAS}>Todas las centrales del país</option>
          {provincias.map((provincia) => (
            <optgroup key={provincia} label={provincia}>
              {centrales
                .filter((c) => c.provinciaNombre === provincia)
                .sort((a, b) => a.nombre.localeCompare(b.nombre, "es"))
                .map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.nombre}
                  </option>
                ))}
            </optgroup>
          ))}
        </Select>
      }
      mwh12={central ? central.mwh12 : todas}
      generaron={`${central ? `generó ${central.nombre}` : "generaron todas las centrales térmicas del país"} de ${periodo}`}
      sinGenerar={`${central?.nombre} no generó electricidad de ${periodo}, así que no hay equivalencia para calcular.`}
      nota={nota}
    />
  );
}

type Orden = "mw" | "mwh12";

const COLUMNAS: DataColumn<FilaTermica>[] = [
  {
    header: "Central",
    rowHeader: true,
    cellClassName: "pr-3 text-left font-semibold",
    cell: (c) => c.nombre,
  },
  {
    header: "Potencia",
    numeric: true,
    headClassName: "pl-3",
    cellClassName: "pl-3 whitespace-nowrap",
    cell: (c) => mw(c.mw, "es"),
  },
  {
    header: "Generó en 12 meses",
    numeric: true,
    headClassName: "pl-3",
    cellClassName: "pl-3 whitespace-nowrap",
    cell: (c) => (c.mwh12 === null ? "Sin dato" : gwh(c.mwh12, "es")),
  },
  {
    header: "Tecnología",
    headClassName: "pl-4 text-left",
    cellClassName: "pl-4",
    cell: (c) => c.tecnologia,
  },
  {
    header: "Combustible",
    headClassName: "pl-4 text-left",
    cellClassName: "pl-4",
    cell: (c) => c.combustible || (c.mwh12 === null ? "Sin dato" : "No quemó"),
  },
  {
    header: "Provincia",
    headClassName: "pl-4 text-left",
    cellClassName: "pl-4",
    cell: (c) => c.provinciaNombre,
  },
];

/** Every plant, filtered by text, province and technology, in either of two
 * orders. All of them are in the first render, which is what a search engine
 * reads. */
export function CentralesTermicas({
  centrales,
}: {
  centrales: readonly FilaTermica[];
}) {
  const [texto, setTexto] = useState("");
  const [provincia, setProvincia] = useState<ProvinciaId | null>(null);
  const [tecnologia, setTecnologia] = useState<Termica | "todas">("todas");
  const [orden, setOrden] = useState<Orden>("mw");
  useEffect(() => alElegirProvincia(setProvincia), []);

  const palabras = sinAcentos(texto).split(/\s+/).filter(Boolean);
  const filas = centrales
    .filter(
      (c) =>
        (!provincia || c.provincia === provincia) &&
        (tecnologia === "todas" || c.tecnologias.includes(tecnologia)) &&
        palabras.every((palabra) => c.busca.includes(palabra)),
    )
    .sort((a, b) => (b[orden] ?? -1) - (a[orden] ?? -1));

  const provincias = [
    ...new Map(centrales.map((c) => [c.provincia, c.provinciaNombre])),
  ].sort((a, b) => a[1].localeCompare(b[1], "es"));
  // The map can choose a province that has no thermal plants in this list.
  const enLista = !provincia || provincias.some(([id]) => id === provincia);

  return (
    <div>
      <div className="mb-3 flex flex-wrap items-end gap-3">
        <Input
          type="search"
          aria-label="Buscar una central, una provincia o un combustible"
          placeholder="Buscar central o combustible"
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
            <option value={provincia ?? ""}>Provincia sin centrales</option>
          )}
          {provincias.map(([id, nombre]) => (
            <option key={id} value={id}>
              {nombre}
            </option>
          ))}
        </Select>
        <Select
          aria-label="Tecnología"
          value={tecnologia}
          onChange={(e) => {
            const elegida = e.target.value as Termica | "todas";
            setTecnologia(elegida);
            trackTecnologia(elegida, "technology_table");
          }}
          className="w-full sm:w-[200px]"
        >
          <option value="todas">Todas las tecnologías</option>
          {TERMICAS.map((t) => (
            <option key={t} value={t}>
              {TECNOLOGIA_NOMBRE[t]}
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
          {filas.length === centrales.length
            ? `${centrales.length} centrales`
            : `${filas.length} de ${centrales.length} centrales`}
        </span>
        {(provincia || texto || tecnologia !== "todas") && (
          <button
            type="button"
            onClick={() => {
              setProvincia(null);
              setTexto("");
              setTecnologia("todas");
            }}
            className="min-h-8 text-accent-text underline decoration-dotted underline-offset-[3px] hover:decoration-solid"
          >
            Ver todas
          </button>
        )}
      </p>
      {filas.length === 0 ? (
        <p className="m-0 border-t border-line py-6 font-prose text-[14px] text-muted">
          Ninguna central coincide con la búsqueda.
        </p>
      ) : (
        <div
          role="region"
          aria-label="Tabla de centrales térmicas"
          tabIndex={0}
          className="max-h-[620px] overflow-auto"
        >
          <DataTable
            className="min-w-[740px] [&_thead_th]:sticky [&_thead_th]:top-0 [&_thead_th]:z-10 [&_thead_th]:bg-card"
            rows={filas}
            rowKey={(c) => c.id}
            columns={COLUMNAS}
          />
        </div>
      )}
    </div>
  );
}
