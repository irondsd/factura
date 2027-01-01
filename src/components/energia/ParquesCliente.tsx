"use client";

import dynamic from "next/dynamic";

// Lazy boundary: only a page that draws this downloads it. See
// `content-system/components/boundaries.test.ts`.

export type { FilaParque, NombreParque } from "./ParquesClienteImpl";

export const HogaresParques = dynamic(() =>
  import("./ParquesClienteImpl").then((mod) => mod.HogaresParques),
);
export const TablaParques = dynamic(() =>
  import("./ParquesClienteImpl").then((mod) => mod.TablaParques),
);
