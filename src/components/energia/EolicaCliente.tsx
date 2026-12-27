"use client";

import dynamic from "next/dynamic";

// Lazy boundary: only a page that draws this downloads it. See
// `content-system/components/boundaries.test.ts`.

export type { FilaParque } from "./EolicaClienteImpl";

export const HogaresEolica = dynamic(() =>
  import("./EolicaClienteImpl").then((mod) => mod.HogaresEolica),
);
export const ParquesEolicos = dynamic(() =>
  import("./EolicaClienteImpl").then((mod) => mod.ParquesEolicos),
);
