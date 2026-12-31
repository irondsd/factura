"use client";

import { useRef, useState } from "react";
import {
  BuscadorLugares,
  type LugarBuscable,
  textoDeBusqueda,
} from "@/components/figures/BuscadorLugares";
import { type DataColumn, DataTable } from "@/components/figures/DataTable";
import { cuenta, pct } from "@/components/figures/formato";
import { jurisdiccion, jurisdiccionDe } from "@/content/shared/jurisdicciones";
import { cn } from "@/lib/cn";

// The department search of the education page: the chosen one beside its
// province and the country. The table shows the country until then, which is
// also what the page's HTML carries.

/** A row of `censo-educacion.json`: see `data/educacion.ts`. */
type Censo = readonly number[];
type Lugar = LugarBuscable & { censo: Censo };

function preparar(
  nombres: Record<string, string>,
  departamentos: Record<string, Censo>,
): Lugar[] {
  return (
    Object.entries(departamentos)
      .map(([id, censo]): Lugar => {
        const j = jurisdiccionDe(id);
        const division =
          j.id === "buenos-aires"
            ? "Partido"
            : j.id === "caba"
              ? "Comuna"
              : "Departamento";
        const donde =
          j.id === "caba"
            ? "Ciudad de Buenos Aires"
            : `${division}, ${j.corto ?? j.nombre}`;
        return {
          id,
          nombre: nombres[id],
          donde,
          provincia: j.id,
          busca: textoDeBusqueda(nombres[id], donde, j.id),
          censo,
        };
      })
      // Of the places that share a name, the biggest first.
      .sort((a, b) => b.censo[11] - a.censo[11])
  );
}

const parte = (a: number, de: number) => (de > 0 ? (100 * a) / de : null);
const MEDIDAS: { nombre: string; de: (c: Censo) => number | null }[] = [
  { nombre: "A los 4 años", de: (c) => parte(c[1], c[0]) },
  { nombre: "A los 5 años", de: (c) => parte(c[3], c[2]) },
  { nombre: "De 6 a 11 años", de: (c) => parte(c[5], c[4]) },
  { nombre: "De 12 a 14 años", de: (c) => parte(c[7], c[6]) },
  { nombre: "De 15 a 17 años", de: (c) => parte(c[9], c[8]) },
  {
    nombre: "Adultos que terminaron la secundaria",
    de: (c) => parte(c[12], c[11]),
  },
];

function respuesta({ nombre, censo: c }: Lugar): string {
  const fuera = c[8] - c[9] - c[10];
  return `En ${nombre} vivían ${cuenta(c[8])} adolescentes de 15 a 17 años. ${
    fuera === 0
      ? "Todos iban a la escuela o ya la habían terminado."
      : `${cuenta(fuera)} ${fuera === 1 ? "no iba a la escuela ni la había" : "no iban a la escuela ni la habían"} terminado: el ${pct(parte(fuera, c[8]))}.`
  }`;
}

export function BuscadorEscuela({
  referencias,
}: {
  /** The row of every jurisdiction, and the country's under «pais». */
  referencias: Record<string, Censo>;
}) {
  const [lugares, setLugares] = useState<Lugar[] | null>(null);
  const [fallo, setFallo] = useState(false);
  const [elegido, setElegido] = useState<Lugar | null>(null);
  const pedido = useRef(false);

  const cargar = () => {
    if (pedido.current) return;
    pedido.current = true;
    setFallo(false);
    Promise.all([
      import("@/content/shared/departamentos-geo.json"),
      import("@/content/investigaciones/data/censo-educacion.json"),
    ]).then(
      ([geo, censo]) =>
        setLugares(
          preparar(
            geo.default.nombres as Record<string, string>,
            censo.default.departamentos as Record<string, number[]>,
          ),
        ),
      () => {
        pedido.current = false;
        setFallo(true);
      },
    );
  };

  const provincia = elegido && jurisdiccion(elegido.provincia);
  const columnas: { nombre: string; censo: Censo }[] = [
    ...(elegido ? [{ nombre: elegido.nombre, censo: elegido.censo }] : []),
    ...(provincia
      ? [
          {
            nombre: provincia.corto ?? provincia.nombre,
            censo: referencias[provincia.id],
          },
        ]
      : []),
    { nombre: "Todo el país", censo: referencias.pais },
  ];
  const tabla: DataColumn<(typeof MEDIDAS)[number]>[] = [
    {
      header: "Van a la escuela",
      rowHeader: true,
      cellClassName: "text-left",
      cell: (m) => m.nombre,
    },
    ...columnas.map((c, i) => ({
      header: c.nombre,
      numeric: true,
      headClassName: "pl-3",
      cellClassName: cn(
        "pl-3 whitespace-nowrap",
        elegido && i === 0 ? "text-ink font-semibold" : "text-muted",
      ),
      cell: (m: (typeof MEDIDAS)[number]) => pct(m.de(c.censo)),
    })),
  ];

  return (
    <div>
      <BuscadorLugares
        etiqueta="Departamento, partido o comuna"
        ejemplo="Por ejemplo, Tandil"
        datosDe="la lista de departamentos y partidos. Buscá el departamento de tu localidad"
        lugares={lugares}
        fallo={fallo}
        elegido={elegido}
        respuesta={elegido && respuesta(elegido)}
        onAbrir={cargar}
        onElegir={setElegido}
      />
      <div className="mt-3 overflow-x-auto">
        <DataTable rows={MEDIDAS} rowKey={(m) => m.nombre} columns={tabla} />
      </div>
    </div>
  );
}
