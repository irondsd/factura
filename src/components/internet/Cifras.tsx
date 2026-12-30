import type { ReactNode } from "react";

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
    <figure className="my-7">
      <dl className="m-0 grid grid-cols-1 gap-px overflow-hidden rounded-panel border border-line bg-line sm:grid-cols-3">
        {datos.map(({ titulo, valor, detalle }) => (
          <div key={titulo} className="bg-card px-4 py-3.5">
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
      <figcaption className="mt-2.5 font-prose text-xs text-muted">
        {fuente}
      </figcaption>
    </figure>
  );
}
