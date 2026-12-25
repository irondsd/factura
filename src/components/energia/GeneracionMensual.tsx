"use client";

import dynamic from "next/dynamic";
import { useState } from "react";
import { FUENTES, type Fuente, fuenteColor } from "@/content/energia/fuentes";
import type { Dictionary, Locale } from "@/i18n/config";
import { cn } from "@/lib/cn";

// The chart is loaded after the page: recharts is heavy, it is drawn well below
// the fold, and the same figures are in the table under it from the start.
const Grafico = dynamic(() => import("./GeneracionMensualImpl"), {
  ssr: false,
  loading: () => <div className="size-full animate-pulse bg-paper-tint/60" />,
});

const alto = "h-[300px] sm:h-[380px]";

/** Monthly generation, stacked by source, with the sources a reader wants. */
export function GeneracionMensual({
  copy,
  fuentes,
  locale,
}: {
  copy: Dictionary["atlas"]["page"]["chart"];
  fuentes: Dictionary["atlas"]["fuentes"];
  locale: Locale;
}) {
  const [activas, setActivas] = useState<readonly Fuente[]>(FUENTES);
  const todas = activas.length === FUENTES.length;

  // With everything on, pressing a source means «only this one», which is what
  // a reader wants nine times out of ten; from there each press adds or removes.
  const alternar = (fuente: Fuente) =>
    setActivas((antes) => {
      if (antes.length === FUENTES.length) return [fuente];
      const ahora = antes.includes(fuente)
        ? antes.filter((f) => f !== fuente)
        : FUENTES.filter((f) => f === fuente || antes.includes(f));
      return ahora.length === 0 ? FUENTES : ahora;
    });

  const chip = (activa: boolean) =>
    cn(
      "inline-flex h-8 items-center gap-1.5 rounded-md border px-2.5 font-prose text-xs whitespace-nowrap transition-colors",
      activa
        ? "border-ink/40 bg-paper-tint font-medium text-ink"
        : "border-line bg-card text-muted hover:border-accent",
    );

  return (
    <>
      <div
        role="group"
        aria-label={copy.sources}
        className="mb-4 flex flex-wrap gap-1.5"
      >
        <button
          type="button"
          aria-pressed={todas}
          onClick={() => setActivas(FUENTES)}
          className={chip(todas)}
        >
          {copy.all}
        </button>
        {FUENTES.map((fuente) => {
          const activa = !todas && activas.includes(fuente);
          return (
            <button
              key={fuente}
              type="button"
              aria-pressed={activa}
              onClick={() => alternar(fuente)}
              className={chip(activa)}
            >
              <span
                aria-hidden
                className="size-2.5 rounded-full"
                style={{ background: fuenteColor(fuente) }}
              />
              {fuentes[fuente]}
            </button>
          );
        })}
      </div>
      <p className="m-0 mb-1 font-prose text-xs text-muted">{copy.units}</p>
      <div className={alto} role="img" aria-label={copy.label}>
        <Grafico
          activas={activas}
          fuentes={fuentes}
          total={copy.total}
          locale={locale}
        />
      </div>
    </>
  );
}
