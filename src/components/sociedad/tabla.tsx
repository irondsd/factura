import type { DataColumn } from "@/components/figures/DataTable";
import type { MapView } from "@/components/maps/MapaArgentina";

// What the figures of the human development and education pages share: a numeric
// column, a province map built from rows, and a bar inside a table. Server
// side, no client code.

/** A column of numbers. `enTelefono: false` for one a phone has no room for. */
export function numerica<Row>(
  header: string,
  cell: (r: Row) => string,
  { fuerte = false, enTelefono = true } = {},
): DataColumn<Row> {
  const oculta = enTelefono ? "" : " hidden sm:table-cell";
  return {
    header,
    numeric: true,
    headClassName: `pl-3${oculta}`,
    cellClassName: `pl-3 whitespace-nowrap${oculta}${fuerte ? " text-ink font-semibold" : ""}`,
    cell,
  };
}

/** The name of a row. */
export function nombre<Row>(
  header: string,
  cell: (r: Row) => string,
): DataColumn<Row> {
  return { header, rowHeader: true, cellClassName: "text-left text-ink", cell };
}

/** The country under the provinces, in bold. One value per column after the
 * name; `null` for a column hidden on a phone. */
export function FilaPais({
  valores,
}: {
  valores: readonly { texto: string; enTelefono?: boolean }[];
}) {
  return (
    <tr>
      <th
        scope="row"
        className="fd-td fd-rowhead text-left font-semibold text-ink"
      >
        Todo el país
      </th>
      {valores.map(({ texto, enTelefono = true }, i) => (
        <td
          key={i}
          className={`fd-td fd-num pl-3 font-semibold whitespace-nowrap text-ink${enTelefono ? "" : " hidden sm:table-cell"}`}
        >
          {texto}
        </td>
      ))}
    </tr>
  );
}

/** A percentage as a bar, beside the number it repeats. */
export function Barra({ valor }: { valor: number }) {
  return (
    <span
      aria-hidden
      className="block h-2 w-full min-w-[70px] rounded-[2px]"
      style={{ background: "var(--choro-1)" }}
    >
      <span
        className="block h-full rounded-[2px]"
        style={{ width: `${valor}%`, background: "var(--accent)" }}
      />
    </span>
  );
}

/** Six classes out of five cuts. `texto` writes a cut, `signo` goes once at
 * each end. */
export const escala = (
  cortes: number[],
  signo = "",
  texto: (v: number) => string = String,
): Pick<MapView, "breaks" | "legend"> => ({
  breaks: cortes,
  legend: [
    { label: `Hasta ${texto(cortes[0])}${signo}` },
    ...cortes
      .slice(1)
      .map((c, i) => ({ label: `${texto(cortes[i])} a ${texto(c)}` })),
    { label: `Más de ${texto(cortes[cortes.length - 1])}${signo}` },
  ],
});

type FilaProvincia = { id: string; nombre: string };

/** One cut of the map of the 24 jurisdictions. */
export function vistaProvincias<P extends FilaProvincia>(
  provincias: readonly P[],
  {
    valor,
    escribir,
    segundo,
    columna,
    pais,
    note,
    clases,
  }: {
    valor: (p: P) => number | null;
    escribir: (v: number) => string;
    /** Under the province's name in the tooltip and in the table. */
    segundo?: (p: P) => string;
    columna: string;
    /** The country's value, written. */
    pais: string | null;
    note: string;
    clases: Pick<MapView, "breaks" | "legend">;
  },
): MapView {
  const orden = provincias
    .filter((p) => valor(p) !== null)
    .sort((a, b) => valor(b)! - valor(a)!);
  const alto = orden[0];
  const bajo = orden[orden.length - 1];
  return {
    geo: "jurisdicciones",
    regions: provincias.map((p) => {
      const v = valor(p);
      return {
        id: p.id,
        label: p.nombre,
        meta: segundo?.(p) ?? "",
        value: v,
        display: v === null ? null : escribir(v),
      };
    }),
    stat: `De ${escribir(valor(bajo)!)} en ${bajo.nombre} a ${escribir(valor(alto)!)} en ${alto.nombre}.${pais ? ` En todo el país: ${pais}.` : ""}`,
    note,
    valueHeader: columna,
    ...clases,
  };
}
