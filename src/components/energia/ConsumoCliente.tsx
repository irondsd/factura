"use client";

import dynamic from "next/dynamic";

// Lazy boundary: only a page that draws one of these downloads it. See
// `content-system/components/boundaries.test.ts`.

export const CalculadoraConsumo = dynamic(() =>
  import("./ConsumoCalculadoraImpl").then((mod) => mod.CalculadoraConsumo),
);
export const EstacionConsumo = dynamic(() =>
  import("./ConsumoEstacionalImpl").then((mod) => mod.EstacionConsumo),
);
