"use client";

import dynamic from "next/dynamic";

// Loaded after the page, like the atlas's other chart: recharts is heavy and
// every month is in the table under it from the start.
const Grafico = dynamic(() => import("./HuellaMensualImpl"), {
  ssr: false,
  loading: () => <div className="size-full animate-pulse bg-paper-tint/60" />,
});

export function HuellaMensualGrafico({ etiqueta }: { etiqueta: string }) {
  return (
    <div className="h-[260px] sm:h-[320px]" role="img" aria-label={etiqueta}>
      <Grafico />
    </div>
  );
}
