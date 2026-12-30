import type { ReactNode } from "react";
import { DataFigure } from "@/components/figures/DataFigure";

export type Cifra = { titulo: string; valor: string; detalle: ReactNode };

/** Three figures across the top of a page, as text. */
export function Cifras({
  datos,
  fuente,
}: {
  datos: readonly Cifra[];
  fuente: ReactNode;
}) {
  return (
    <DataFigure caption={fuente}>
      <dl className="m-0 grid grid-cols-1 gap-y-4 sm:grid-cols-3">
        {datos.map(({ titulo, valor, detalle }) => (
          <div
            key={titulo}
            className="border-line not-first:border-t not-first:pt-4 sm:not-first:border-t-0 sm:not-first:border-l sm:not-first:pt-0 sm:not-first:pl-4 sm:not-last:pr-4"
          >
            <dt className="font-prose text-xs font-medium text-muted">
              {titulo}
            </dt>
            <dd className="m-0 mt-1.5">
              <span className="font-display text-[32px] leading-none font-medium tracking-[-0.03em] whitespace-nowrap text-ink">
                {valor}
              </span>
              <span className="mt-1.5 block font-prose text-xs leading-[1.5] text-muted">
                {detalle}
              </span>
            </dd>
          </div>
        ))}
      </dl>
    </DataFigure>
  );
}
