"use client";

import dynamic from "next/dynamic";

// Lazy boundary: recharts loads only on a page that draws one of these. See
// `content-system/components/boundaries.test.ts`.

export type { FilaPrecio, FilaTecnologia } from "./LineasImpl";

export const TecnologiasChart = dynamic(() =>
  import("./LineasImpl").then((mod) => mod.TecnologiasChart),
);
export const PrecioChart = dynamic(() =>
  import("./LineasImpl").then((mod) => mod.PrecioChart),
);
