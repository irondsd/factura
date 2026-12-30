"use client";

import dynamic from "next/dynamic";

// Lazy boundary: the outlines of the 24 jurisdictions load only on a page that
// draws them. See `content-system/components/boundaries.test.ts`.

export type { MapDimension, MapRegion, MapView } from "./MapaArgentinaImpl";

export const MapaArgentina = dynamic(() =>
  import("./MapaArgentinaImpl").then((mod) => mod.MapaArgentina),
);
