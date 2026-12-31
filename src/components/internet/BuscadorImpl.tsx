"use client";

import { useRef, useState } from "react";
import {
  BuscadorLugares,
  type LugarBuscable,
  textoDeBusqueda,
} from "@/components/figures/BuscadorLugares";
import { type DataColumn, DataTable } from "@/components/figures/DataTable";
import {
  jurisdiccion,
  type JurisdiccionId,
} from "@/content/shared/jurisdicciones";
import { cn } from "@/lib/cn";
import { cuenta, pct } from "@/components/figures/formato";

// The town search: a text box over ENACOM's four thousand towns and the five
// hundred departments, and the chosen one beside its province and the country.
//
// Until something is chosen the table shows the country, which is also what the
// page's HTML carries.

/** [connections, fibra, cable, satélite, inalámbrico, ADSL, otros, with a
 * stated speed, of 100 Mbps or more] */
type Numeros = readonly number[];
/** [name, department or «*» for a whole one, jurisdiction, ...`Numeros`] */
type Fila = [string, string, JurisdiccionId, ...number[]];

type Lugar = LugarBuscable & { numeros: Numeros };

function preparar(filas: Fila[]): Lugar[] {
  return filas.map(([nombre, partido, provincia, ...numeros], i) => {
    const j = jurisdiccion(provincia);
    const entero = partido === "*";
    const division = provincia === "buenos-aires" ? "partido" : "departamento";
    const donde =
      provincia === "caba"
        ? "Toda la ciudad"
        : entero
          ? `Todo el ${division}, ${j.corto ?? j.nombre}`
          : partido
            ? `${partido}, ${j.corto ?? j.nombre}`
            : (j.corto ?? j.nombre);
    return {
      id: String(i),
      nombre,
      donde,
      provincia,
      numeros,
      busca: textoDeBusqueda(nombre, donde, provincia),
    };
  });
}

const parte = (n: Numeros, i: number) => (100 * n[i]) / n[0];

const MEDIDAS: { nombre: string; de: (n: Numeros) => number | null }[] = [
  { nombre: "Fibra óptica", de: (n) => parte(n, 1) },
  { nombre: "Cablemódem", de: (n) => parte(n, 2) },
  { nombre: "Satélite", de: (n) => parte(n, 3) },
  { nombre: "Inalámbrico", de: (n) => parte(n, 4) },
  { nombre: "ADSL", de: (n) => parte(n, 5) },
  {
    nombre: "100 Mbps o más",
    de: (n) => (n[7] >= 100 ? (100 * n[8]) / n[7] : null),
  },
];

/** The answer in a sentence: whether there is fibre, and what there is. */
function respuesta({ nombre, numeros: n }: Lugar): string {
  const conexiones = `Tiene ${cuenta(n[0])} ${n[0] === 1 ? "conexión fija" : "conexiones fijas"}`;
  if (n[1] === 0) {
    const otras = [
      ["el cablemódem", n[2]],
      ["el satélite", n[3]],
      ["la conexión inalámbrica", n[4]],
      ["el ADSL", n[5]],
    ] as const;
    const [mayor, cuantas] = otras.reduce((a, b) => (b[1] > a[1] ? b : a));
    return `En ${nombre} ninguna empresa declaró conexiones de fibra óptica. ${conexiones}${cuantas > 0 ? ` y la tecnología más usada es ${mayor}` : ""}.`;
  }
  return `En ${nombre} hay fibra óptica: es el ${pct(parte(n, 1))} de las conexiones. ${conexiones}.`;
}

export function Buscador({
  referencias,
}: {
  /** `Numeros` of every jurisdiction, and of the country under «pais». */
  referencias: Record<string, Numeros>;
}) {
  const [lugares, setLugares] = useState<Lugar[] | null>(null);
  const [fallo, setFallo] = useState(false);
  const [elegido, setElegido] = useState<Lugar | null>(null);
  const pedido = useRef(false);

  const cargar = () => {
    if (pedido.current) return;
    pedido.current = true;
    setFallo(false);
    import("@/content/investigaciones/data/internet-localidades.json").then(
      (m) => setLugares(preparar(m.default as unknown as Fila[])),
      () => {
        pedido.current = false;
        setFallo(true);
      },
    );
  };

  const provincia = elegido && jurisdiccion(elegido.provincia);
  const columnas: { nombre: string; numeros: Numeros }[] = [
    ...(elegido ? [{ nombre: elegido.nombre, numeros: elegido.numeros }] : []),
    // The City is both the town and the jurisdiction.
    ...(provincia && provincia.id !== "caba"
      ? [
          {
            nombre: provincia.corto ?? provincia.nombre,
            numeros: referencias[provincia.id],
          },
        ]
      : []),
    { nombre: "Todo el país", numeros: referencias.pais },
  ];
  const tabla: DataColumn<(typeof MEDIDAS)[number]>[] = [
    {
      header: "Parte de las conexiones",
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
      cell: (m: (typeof MEDIDAS)[number]) => pct(m.de(c.numeros)),
    })),
  ];

  return (
    <div>
      <BuscadorLugares
        etiqueta="Localidad, partido o departamento"
        ejemplo="Por ejemplo, Tandil"
        datosDe="los datos de ENACOM"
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
