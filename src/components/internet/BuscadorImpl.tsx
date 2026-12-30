"use client";

import { useId, useRef, useState } from "react";
import { type DataColumn, DataTable } from "@/components/figures/DataTable";
import { Input } from "@/components/ui";
import {
  jurisdiccion,
  type JurisdiccionId,
} from "@/content/shared/jurisdicciones";
import { cn } from "@/lib/cn";
import { cuenta, pct } from "./formato";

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

type Lugar = {
  id: string;
  nombre: string;
  donde: string;
  provincia: JurisdiccionId;
  numeros: Numeros;
  /** The name and the rest, without accents or capitals. */
  busca: string;
};

const EN_LISTA = 8;

/** What people call the City besides its name. */
const CIUDAD = new Set(["caba", "capital federal", "capital"]);

const sinAcentos = (t: string) =>
  t.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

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
      busca: sinAcentos(
        `${nombre} ${donde} ${provincia === "caba" ? "caba capital federal" : ""}`,
      ),
    };
  });
}

/** Names that start with what was typed, then names with a word that does,
 * then the rest. The rows come biggest first and stay so within each group. */
function buscar(lugares: Lugar[], texto: string): Lugar[] {
  const t = sinAcentos(texto).trim();
  if (t.length < 2) return [];
  const palabras = t.split(/\s+/);
  const rango = (l: Lugar) => {
    const nombre = sinAcentos(l.nombre);
    if (nombre === t || (l.provincia === "caba" && CIUDAD.has(t))) return 0;
    if (nombre.startsWith(t)) return 1;
    return nombre.includes(` ${t}`) ? 2 : 3;
  };
  return lugares
    .filter((l) => palabras.every((p) => l.busca.includes(p)))
    .map((l) => [rango(l), l] as const)
    .sort(([a], [b]) => a - b)
    .slice(0, EN_LISTA)
    .map(([, l]) => l);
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
  const id = useId();
  const [lugares, setLugares] = useState<Lugar[] | null>(null);
  const [fallo, setFallo] = useState(false);
  const [texto, setTexto] = useState("");
  const [abierto, setAbierto] = useState(false);
  const [activo, setActivo] = useState(0);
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

  const resultados = lugares ? buscar(lugares, texto) : [];
  const listo = texto.trim().length >= 2;
  const mostrar = abierto && listo && resultados.length > 0;

  const elegir = (l: Lugar) => {
    setElegido(l);
    setTexto(l.nombre);
    setAbierto(false);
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
      <div className="relative max-w-[420px]">
        <Input
          type="text"
          role="combobox"
          aria-label="Localidad, partido o departamento"
          aria-expanded={mostrar}
          aria-controls={`${id}-lista`}
          aria-autocomplete="list"
          aria-activedescendant={
            mostrar ? `${id}-${resultados[activo]?.id}` : undefined
          }
          autoComplete="off"
          placeholder="Por ejemplo, Tandil"
          value={texto}
          onFocus={(e) => {
            cargar();
            if (elegido) e.target.select();
          }}
          onChange={(e) => {
            cargar();
            setTexto(e.target.value);
            setActivo(0);
            setAbierto(true);
          }}
          onBlur={() => setAbierto(false)}
          onKeyDown={(e) => {
            if (e.key === "Escape") setAbierto(false);
            if (!resultados.length) return;
            if (e.key === "ArrowDown" || e.key === "ArrowUp") {
              e.preventDefault();
              setAbierto(true);
              const paso = e.key === "ArrowDown" ? 1 : -1;
              if (mostrar) {
                setActivo(
                  (a) => (a + paso + resultados.length) % resultados.length,
                );
              }
            }
            if (e.key === "Enter" && mostrar) {
              e.preventDefault();
              elegir(resultados[activo]);
            }
          }}
        />
        <ul
          id={`${id}-lista`}
          role="listbox"
          aria-label="Lugares"
          hidden={!mostrar}
          className="absolute inset-x-0 top-full z-20 m-0 mt-1 list-none overflow-hidden rounded-md border border-line bg-card p-0 shadow-pop"
        >
          {resultados.map((l, i) => (
            <li
              key={l.id}
              id={`${id}-${l.id}`}
              role="option"
              aria-selected={i === activo}
              // Before the blur that would close the list under the pointer.
              onMouseDown={(e) => e.preventDefault()}
              onMouseEnter={() => setActivo(i)}
              onClick={() => elegir(l)}
              className={cn(
                "cursor-pointer px-3 py-2 font-prose text-sm leading-snug",
                i === activo && "bg-paper",
              )}
            >
              <span className="text-ink">{l.nombre}</span>{" "}
              <span className="text-xs text-muted">{l.donde}</span>
            </li>
          ))}
        </ul>
      </div>

      <div aria-live="polite" className="mt-3 font-prose text-sm text-ink">
        {fallo
          ? "No se pudo cargar la lista de localidades. Probá de nuevo."
          : lugares && listo && abierto && resultados.length === 0
            ? `No hay ningún lugar con «${texto.trim()}» en los datos de ENACOM.`
            : elegido
              ? respuesta(elegido)
              : null}
      </div>
      {elegido && (
        <p className="m-0 mt-1 font-prose text-xs text-muted">
          {elegido.donde}
        </p>
      )}

      <div className="mt-3 overflow-x-auto">
        <DataTable rows={MEDIDAS} rowKey={(m) => m.nombre} columns={tabla} />
      </div>
    </div>
  );
}
