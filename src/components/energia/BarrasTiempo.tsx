"use client";

import dynamic from "next/dynamic";

// Lazy boundary: only a page that draws this downloads it. See
// `content-system/components/boundaries.test.ts`.

export type { FilaBarras } from "./BarrasTiempoImpl";

export const BarrasTiempo = dynamic(() =>
  import("./BarrasTiempoImpl").then((mod) => mod.BarrasTiempo),
);
