"use client";

import dynamic from "next/dynamic";

// Lazy boundary: the map and its 187 KB of partido outlines load only on a page
// that draws it. See `content-system/components/boundaries.test.ts`.

export type {
  MapDimension,
  MapRegion,
  MapView,
  PbaGeo,
} from "./MapaProvinciaImpl";

export const MapaProvincia = dynamic(() =>
  import("./MapaProvinciaImpl").then((mod) => mod.MapaProvincia),
);
