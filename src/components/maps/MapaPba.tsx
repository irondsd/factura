"use client";

import dynamic from "next/dynamic";

// Lazy boundary: the map and its 40 KB of partido outlines load only on a page
// that draws it. See `content-system/components/boundaries.test.ts`.

export type { AmbaGeo, MapDimension, MapRegion, MapView } from "./MapaPbaImpl";

export const MapaAmba = dynamic(() =>
  import("./MapaPbaImpl").then((mod) => mod.MapaAmba),
);
