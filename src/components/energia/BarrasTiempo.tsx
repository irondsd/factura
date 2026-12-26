"use client";

import { useState } from "react";
import { cn } from "@/lib/cn";

// Columns over time, one row per series, all rows on one scale and one cursor.
//
// Rows and not a stack: what these figures have to show is *when a plant was
// stopped*, and in a stack a plant that stops only makes its neighbours slide
// down. In its own row it is a gap.
//
// Plain elements instead of a chart library: there is nothing here but heights,
// it is drawn on the server at once, and it costs the page no recharts. The
// figures are in the table under every use of it, so the plot is one stop for
// the keyboard and says the period under the cursor.

export type FilaBarras = {
  id: string;
  nombre?: string;
  /** One per period, on the scale of `tope`. */
  valores: readonly number[];
  /** The same values, already written. */
  textos: readonly string[];
};

export function BarrasTiempo({
  filas,
  periodos,
  marcas,
  tope,
  topeTexto,
  color,
  etiqueta,
  alto,
}: {
  filas: readonly FilaBarras[];
  /** The name of each period, for the reading above the plot. */
  periodos: readonly string[];
  /** Ticks under the plot: which column, and what to write. */
  marcas: readonly { indice: number; texto: string }[];
  tope: number;
  topeTexto: string;
  color: string;
  etiqueta: string;
  /** Pixels of a column at `tope`. */
  alto: number;
}) {
  const ultimo = periodos.length - 1;
  const [indice, setIndice] = useState(ultimo);

  const alMover = (e: React.PointerEvent<HTMLDivElement>) => {
    const caja = e.currentTarget.getBoundingClientRect();
    const i = Math.floor(
      ((e.clientX - caja.left) / caja.width) * periodos.length,
    );
    setIndice(Math.min(ultimo, Math.max(0, i)));
  };

  return (
    <div>
      <p className="m-0 font-prose text-[13px] text-ink first-letter:uppercase">
        {periodos[indice]}
      </p>
      <div
        role="slider"
        tabIndex={0}
        aria-label={etiqueta}
        aria-valuemin={0}
        aria-valuemax={ultimo}
        aria-valuenow={indice}
        aria-valuetext={`${periodos[indice]}: ${filas
          .map((f) => [f.nombre, f.textos[indice]].filter(Boolean).join(" "))
          .join(", ")}`}
        onPointerMove={alMover}
        onPointerDown={alMover}
        onPointerLeave={(e) => {
          if (e.pointerType === "mouse") setIndice(ultimo);
        }}
        onKeyDown={(e) => {
          const destino: Record<string, number> = {
            ArrowLeft: indice - 1,
            ArrowDown: indice - 1,
            ArrowRight: indice + 1,
            ArrowUp: indice + 1,
            Home: 0,
            End: ultimo,
          };
          if (!(e.key in destino)) return;
          e.preventDefault();
          setIndice(Math.min(ultimo, Math.max(0, destino[e.key])));
        }}
        className="mt-1 cursor-crosshair touch-pan-y outline-offset-4"
      >
        {filas.map((fila, n) => (
          <div key={fila.id} className={cn(n > 0 && "mt-4")}>
            <p className="m-0 flex items-baseline justify-between gap-3 font-prose text-[13px] text-ink">
              <span className="font-medium">{fila.nombre}</span>
              <span className="font-mono tabular-nums">
                {fila.textos[indice]}
              </span>
            </p>
            <div
              className="relative mt-1 flex items-end border-b border-line"
              style={{ height: alto }}
            >
              {/* The scale, once: every row has the same one. */}
              {n === 0 && (
                <span className="pointer-events-none absolute inset-x-0 top-0 border-t border-line text-right font-mono text-[10.5px] leading-[1.3] text-muted">
                  {topeTexto}
                </span>
              )}
              {fila.valores.map((valor, i) => (
                <span
                  key={i}
                  className={cn(
                    "flex h-full min-w-0 flex-1 items-end justify-center px-px",
                    i === indice && "bg-paper-tint",
                  )}
                >
                  <span
                    className="block w-full max-w-6 rounded-t-[2px]"
                    style={{
                      height: `${(valor / tope) * 100}%`,
                      background: color,
                      opacity: i === indice ? 1 : 0.72,
                    }}
                  />
                </span>
              ))}
            </div>
          </div>
        ))}
        <div
          aria-hidden
          className="relative mt-1.5 h-4 font-mono text-[10.5px] text-muted"
        >
          {marcas.map(({ indice: i, texto }) => (
            <span
              key={i}
              className={cn(
                "absolute",
                // The ends stay inside the plot; the rest centre on their bar.
                i === ultimo ? "right-0" : i > 0 && "-translate-x-1/2",
              )}
              style={
                i === ultimo
                  ? undefined
                  : {
                      left: `${((i + (i === 0 ? 0 : 0.5)) / periodos.length) * 100}%`,
                    }
              }
            >
              {texto}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}
