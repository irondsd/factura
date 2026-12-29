"use client";

import { useEffect, useState } from "react";
import { type DataColumn, DataTable } from "@/components/figures/DataTable";
import { Input, SegmentedControl, Select } from "@/components/ui";
import type { ProvinciaId } from "@/content/energia/provincias";
import { trackHogares, trackProvincia, trackTamano } from "./analytics";
import { CalculadoraHogares } from "./CalculadoraHogares";
import { gwh, mw } from "./formato";
import { alElegirProvincia } from "./provinciaElegida";
import { sinAcentos } from "./texto";

// The two figures of the hydro page a reader operates. The plants arrive as
// props from `HidroFiguras.tsx`, which can read the server-only list.

export type FilaCentral = {
  id: string;
  nombre: string;
  rio: string | null;
  empresa: string | null;
  grande: boolean;
  provincia: ProvinciaId;
  provinciaNombre: string;
  mw: number;
  /** Null when CAMMESA publishes no generation for the plant. */
  mwh12: number | null;
  /** Only the Argentine part is counted. */
  binacional: boolean;
  /** Everything the search box looks in, without accents or capitals. */
  busca: string;
};

const TODAS = "todas-las-hidroelectricas";

export function HogaresHidro({
  centrales,
  periodo,
  nota,
}: {
  centrales: readonly (Pick<
    FilaCentral,
    "id" | "nombre" | "grande" | "binacional"
  > & { mwh12: number })[];
  periodo: string;
  nota: React.ReactNode;
}) {
  const [id, setId] = useState(TODAS);
  const central = centrales.find((c) => c.id === id);
  const opciones = (grande: boolean) =>
    centrales
      .filter((c) => c.grande === grande)
      .sort((a, b) => a.nombre.localeCompare(b.nombre, "es"))
      .map((c) => (
        <option key={c.id} value={c.id}>
          {c.nombre}
        </option>
      ));
  return (
    <CalculadoraHogares
      titulo="Central hidroeléctrica"
      control={
        <Select
          aria-label="Central hidroeléctrica"
          value={id}
          onChange={(e) => {
            setId(e.target.value);
            trackHogares(e.target.value);
          }}
          className="w-full sm:w-[320px]"
        >
          <option value={TODAS}>Todas las centrales del país</option>
          <optgroup label="Grandes">{opciones(true)}</optgroup>
          <optgroup label="Chicas">{opciones(false)}</optgroup>
        </Select>
      }
      mwh12={
        central ? central.mwh12 : centrales.reduce((s, c) => s + c.mwh12, 0)
      }
      generaron={`${central ? `generó ${central.nombre}` : "generaron todas las centrales hidroeléctricas del país"} de ${periodo}`}
      sinGenerar={`${central?.nombre} no generó electricidad de ${periodo}, así que no hay equivalencia para calcular.`}
      aviso={
        central?.binacional
          ? `${central.nombre} es binacional: acá se cuenta la electricidad que CAMMESA registra para Argentina.`
          : undefined
      }
      nota={nota}
    />
  );
}

type Orden = "mw" | "mwh12";
type Tamano = "todas" | "grandes" | "chicas";

const COLUMNAS: DataColumn<FilaCentral>[] = [
  {
    header: "Central",
    rowHeader: true,
    cellClassName: "pr-3 text-left font-semibold",
    cell: (c) => `${c.nombre}${c.binacional ? "*" : ""}`,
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
    header: "Río o canal",
    headClassName: "pl-4 text-left",
    cellClassName: "pl-4",
    cell: (c) => c.rio ?? "Sin confirmar",
  },
  {
    header: "Provincia",
    headClassName: "pl-4 text-left",
    cellClassName: "pl-4",
    cell: (c) => c.provinciaNombre,
  },
  {
    header: "Opera",
    headClassName: "pl-4 text-left",
    cellClassName: "pl-4",
    cell: (c) => c.empresa ?? "Sin confirmar",
  },
];

/** Every plant, filtered by text, province and size, in either of two orders.
 * All of them are in the first render, which is what a search engine reads. */
export function CentralesHidro({
  centrales,
}: {
  centrales: readonly FilaCentral[];
}) {
  const [texto, setTexto] = useState("");
  const [provincia, setProvincia] = useState<ProvinciaId | null>(null);
  const [tamano, setTamano] = useState<Tamano>("todas");
  const [orden, setOrden] = useState<Orden>("mw");
  useEffect(() => alElegirProvincia(setProvincia), []);

  const palabras = sinAcentos(texto).split(/\s+/).filter(Boolean);
  const filas = centrales
    .filter(
      (c) =>
        (!provincia || c.provincia === provincia) &&
        (tamano === "todas" || c.grande === (tamano === "grandes")) &&
        palabras.every((palabra) => c.busca.includes(palabra)),
    )
    .sort((a, b) => (b[orden] ?? -1) - (a[orden] ?? -1));

  const provincias = [
    ...new Map(centrales.map((c) => [c.provincia, c.provinciaNombre])),
  ].sort((a, b) => a[1].localeCompare(b[1], "es"));
  // The map can choose a province that has no hydro plants.
  const enLista = !provincia || provincias.some(([id]) => id === provincia);

  return (
    <div>
      <div className="mb-3 flex flex-wrap items-end gap-3">
        <Input
          type="search"
          aria-label="Buscar una central, un río o una empresa"
          placeholder="Buscar central, río o empresa"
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
        <SegmentedControl<Tamano>
          label="Tamaño"
          size={36}
          value={tamano}
          onChange={(v) => {
            if (v === tamano) return;
            setTamano(v);
            trackTamano(v, "size_table");
          }}
          options={[
            { value: "todas", label: "Todas" },
            { value: "grandes", label: "Grandes" },
            { value: "chicas", label: "Chicas" },
          ]}
        />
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
        {(provincia || texto || tamano !== "todas") && (
          <button
            type="button"
            onClick={() => {
              setProvincia(null);
              setTexto("");
              setTamano("todas");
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
          aria-label="Tabla de centrales hidroeléctricas"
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
