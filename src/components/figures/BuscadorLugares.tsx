"use client";

import { useId, useState } from "react";
import { Input } from "@/components/ui";
import type { JurisdiccionId } from "@/content/shared/jurisdicciones";
import { cn } from "@/lib/cn";

// A text box over a list of places, and the message under it. What the chosen
// place shows is the figure's; this only finds it.
//
// Reached from an `Impl` file, never from a server component.

export type LugarBuscable = {
  id: string;
  nombre: string;
  /** Which one it is, where two share a name: «Todo el partido, Buenos Aires». */
  donde: string;
  provincia: JurisdiccionId;
  /** From `textoDeBusqueda`. */
  busca: string;
};

const EN_LISTA = 8;

/** What people call the City besides its name. */
const CIUDAD = new Set(["caba", "capital federal", "capital"]);

const sinAcentos = (t: string) =>
  t.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

/** The name and the rest, without accents or capitals. */
export const textoDeBusqueda = (
  nombre: string,
  donde: string,
  provincia: JurisdiccionId,
) =>
  sinAcentos(
    `${nombre} ${donde} ${provincia === "caba" ? "caba capital federal" : ""}`,
  );

/** Names that start with what was typed, then names with a word that does,
 * then the rest, each group in the order of the list. */
function buscar<L extends LugarBuscable>(lugares: L[], texto: string): L[] {
  const t = sinAcentos(texto).trim();
  if (t.length < 2) return [];
  const palabras = t.split(/\s+/);
  const rango = (l: L) => {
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

export function BuscadorLugares<L extends LugarBuscable>({
  etiqueta,
  ejemplo,
  datosDe,
  lugares,
  fallo,
  elegido,
  respuesta,
  onAbrir,
  onElegir,
}: {
  /** What can be typed, for a screen reader. */
  etiqueta: string;
  ejemplo: string;
  /** Whose list it is, for when nothing matches: «los datos de ENACOM». */
  datosDe: string;
  /** `null` until they load. */
  lugares: L[] | null;
  /** They could not be loaded. */
  fallo: boolean;
  elegido: L | null;
  /** The answer in a sentence, for the chosen place. */
  respuesta: string | null;
  /** The reader is at the box: time to load the list. May be called again. */
  onAbrir: () => void;
  onElegir: (l: L) => void;
}) {
  const id = useId();
  const [texto, setTexto] = useState("");
  const [abierto, setAbierto] = useState(false);
  const [activo, setActivo] = useState(0);

  const resultados = lugares ? buscar(lugares, texto) : [];
  const listo = texto.trim().length >= 2;
  const mostrar = abierto && listo && resultados.length > 0;

  const elegir = (l: L) => {
    onElegir(l);
    setTexto(l.nombre);
    setAbierto(false);
  };

  return (
    <>
      <div className="relative max-w-[420px]">
        <Input
          type="text"
          role="combobox"
          aria-label={etiqueta}
          aria-expanded={mostrar}
          aria-controls={`${id}-lista`}
          aria-autocomplete="list"
          aria-activedescendant={
            mostrar ? `${id}-${resultados[activo]?.id}` : undefined
          }
          autoComplete="off"
          placeholder={ejemplo}
          value={texto}
          onFocus={(e) => {
            onAbrir();
            if (elegido) e.target.select();
          }}
          onChange={(e) => {
            onAbrir();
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
          ? "No se pudo cargar la lista de lugares. Probá de nuevo."
          : lugares && listo && abierto && resultados.length === 0
            ? `No hay ningún lugar con «${texto.trim()}» en ${datosDe}.`
            : respuesta}
      </div>
      {elegido && (
        <p className="m-0 mt-1 font-prose text-xs text-muted">
          {elegido.donde}
        </p>
      )}
    </>
  );
}
