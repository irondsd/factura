import { type DataColumn, DataTable } from "@/components/figures/DataTable";
import {
  ANIOS,
  DEMANDA,
  type FilaMezcla,
  type FilaProvincia,
  GENERACION,
  GENERACION_FUENTE,
  MESES,
  MEZCLA,
  POTENCIA_TOTAL,
  TABLA_PROVINCIAS,
  doceMeses,
  pctAnual,
} from "@/content/energia/atlas";
import { FUENTES, fuenteColor } from "@/content/energia/fuentes";
import { nombreProvincia } from "@/content/energia/provincias";
import type { Dictionary, Locale } from "@/i18n/config";
import { cn } from "@/lib/cn";
import { mesCorto, mw, numero, pct, twh } from "./formato";

// The atlas's numbers as text. Server components: these are what a crawler, a
// screen reader and a copy-paste get, whatever the map and the chart are doing.

type Copia = Dictionary["atlas"];

const Punto = ({ color }: { color: string }) => (
  <span
    aria-hidden
    className="mr-2 inline-block size-2.5 rounded-full"
    style={{ background: color }}
  />
);

/** The generation mix: one bar for the shape, one table for the figures. */
export function MezclaAtlas({ copy, locale }: { copy: Copia; locale: Locale }) {
  const t = copy.page.mixTable;
  const columnas: DataColumn<FilaMezcla>[] = [
    {
      header: t.source,
      rowHeader: true,
      cellClassName: "text-left font-normal whitespace-nowrap",
      cell: (fila) => (
        <>
          <Punto color={fuenteColor(fila.fuente)} />
          {copy.fuentes[fila.fuente]}
        </>
      ),
    },
    ...ANIOS.map(
      (anio, i): DataColumn<FilaMezcla> => ({
        header: anio,
        numeric: true,
        // On a phone the older years go first: the last twelve months, the
        // energy and the capacity are what the page is about.
        ...(i < ANIOS.length - 1
          ? {
              headClassName: "hidden sm:table-cell",
              cellClassName: "hidden sm:table-cell",
            }
          : {}),
        cell: (fila) => pct(pctAnual(fila.fuente, anio), locale, 1),
      }),
    ),
    {
      header: t.year,
      numeric: true,
      cellClassName: "font-semibold",
      cell: (fila) => pct(fila.pct, locale, 1),
    },
    {
      header: t.energy,
      numeric: true,
      cell: (fila) => twh(fila.mwh, locale),
    },
    {
      header: t.capacity,
      numeric: true,
      headClassName: "hidden sm:table-cell",
      cellClassName: "hidden sm:table-cell",
      cell: (fila) => mw(Math.round(fila.mw), locale),
    },
  ];
  return (
    <>
      <div aria-hidden className="mb-1.5 flex h-9 gap-[2px]">
        {MEZCLA.map((fila) => (
          <span
            key={fila.fuente}
            className="block h-full first:rounded-l-[4px] last:rounded-r-[4px]"
            style={{
              width: `${fila.pct}%`,
              background: fuenteColor(fila.fuente),
            }}
          />
        ))}
      </div>
      <div aria-hidden className="mb-5 flex gap-[2px]">
        {MEZCLA.map((fila) => (
          <span
            key={fila.fuente}
            className="block min-w-0 overflow-hidden font-prose text-xs leading-tight whitespace-nowrap text-ink"
            style={{ width: `${fila.pct}%` }}
          >
            {/* Named where the segment is wide enough to hold the name. */}
            {fila.pct > 20 ? (
              <>
                {copy.fuentes[fila.fuente]}{" "}
                <span className="font-mono">{pct(fila.pct, locale)}</span>
              </>
            ) : fila.pct > 9 ? (
              <span className="hidden sm:inline">
                {copy.fuentes[fila.fuente]}{" "}
                <span className="font-mono">{pct(fila.pct, locale)}</span>
              </span>
            ) : null}
          </span>
        ))}
      </div>
      <DataTable
        columns={columnas}
        rows={MEZCLA}
        rowKey={(fila) => fila.fuente}
        footer={
          <tr>
            <th scope="row" className="fd-td text-left font-medium">
              {t.total}
            </th>
            {ANIOS.map((anio, i) => (
              <td
                key={anio}
                className={cn(
                  "fd-td fd-num",
                  i < ANIOS.length - 1 && "hidden sm:table-cell",
                )}
              >
                {pct(100, locale)}
              </td>
            ))}
            <td className="fd-td fd-num font-semibold">{pct(100, locale)}</td>
            <td className="fd-td fd-num">
              {twh(doceMeses(GENERACION), locale)}
            </td>
            <td className="fd-td fd-num hidden sm:table-cell">
              {mw(Math.round(POTENCIA_TOTAL), locale)}
            </td>
          </tr>
        }
      />
    </>
  );
}

/** Demand and generation by province, over the last twelve months. */
export function TablaProvincias({
  copy,
  locale,
}: {
  copy: Copia;
  locale: Locale;
}) {
  const t = copy.page.table;
  const estrecha = "hidden sm:table-cell";
  const columnas: DataColumn<FilaProvincia>[] = [
    {
      header: t.province,
      rowHeader: true,
      cellClassName: "text-left font-normal",
      cell: (fila) => nombreProvincia(fila.id, locale),
    },
    {
      header: `${t.demand} (GWh)`,
      numeric: true,
      cell: (fila) => numero(fila.demanda / 1000, locale),
    },
    {
      header: `${t.generation} (GWh)`,
      numeric: true,
      headClassName: "sm:pl-3",
      cellClassName: "sm:pl-3",
      cell: (fila) => numero(fila.generacion / 1000, locale),
    },
    {
      header: t.ratio,
      numeric: true,
      headClassName: "sm:pl-3",
      cellClassName: "sm:pl-3",
      cell: (fila) => pct(fila.balance, locale),
    },
    {
      header: t.main,
      headClassName: cn("pl-4", estrecha),
      cellClassName: cn("pl-4", estrecha),
      cell: (fila) =>
        fila.principal && (
          <span className="whitespace-nowrap">
            <Punto color={fuenteColor(fila.principal)} />
            {copy.fuentes[fila.principal]}
          </span>
        ),
    },
    {
      header: t.person,
      numeric: true,
      headClassName: estrecha,
      cellClassName: estrecha,
      cell: (fila) => numero(fila.porHabitante, locale),
    },
  ];
  const demanda = doceMeses(DEMANDA);
  const generacion = doceMeses(GENERACION);
  return (
    <DataTable
      columns={columnas}
      rows={TABLA_PROVINCIAS}
      rowKey={(fila) => fila.id}
      footer={
        <tr>
          <th scope="row" className="fd-td text-left font-medium">
            {t.total}
          </th>
          <td className="fd-td fd-num font-semibold">
            {numero(demanda / 1000, locale)}
          </td>
          <td className="fd-td fd-num font-semibold">
            {numero(generacion / 1000, locale)}
          </td>
          <td className="fd-td fd-num">
            {pct((generacion / demanda) * 100, locale)}
          </td>
          <td className={cn("fd-td", estrecha)} />
          <td className={cn("fd-td", estrecha)} />
        </tr>
      }
    />
  );
}

/** Every month of the chart as a row, newest first. */
export function TablaMensual({
  copy,
  locale,
}: {
  copy: Copia;
  locale: Locale;
}) {
  const filas = MESES.map((mes, i) => ({ mes, i })).reverse();
  return (
    <DataTable
      columns={[
        {
          header: copy.page.chart.month,
          rowHeader: true,
          cellClassName: "text-left font-normal whitespace-nowrap",
          cell: ({ mes }) => mesCorto(mes, locale),
        },
        ...FUENTES.map((fuente) => ({
          header: copy.fuentes[fuente],
          numeric: true,
          cell: ({ i }: { i: number }) =>
            numero(GENERACION_FUENTE[fuente][i] / 1000, locale),
        })),
        {
          header: copy.page.chart.total,
          numeric: true,
          cellClassName: "font-semibold",
          cell: ({ i }) => numero(GENERACION[i] / 1000, locale),
        },
      ]}
      rows={filas}
      rowKey={({ mes }) => mes}
    />
  );
}
