"use client";

import dynamic from "next/dynamic";

// Lazy boundary: the map and its 173 KB of department outlines load only on a
// page that draws it. See `content-system/components/boundaries.test.ts`.

export type {
  DatosDepartamentos,
  MedidaDepartamento,
} from "./MapaDepartamentosImpl";

export const MapaDepartamentos = dynamic(() =>
  import("./MapaDepartamentosImpl").then((mod) => mod.MapaDepartamentos),
);
