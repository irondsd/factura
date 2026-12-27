"use client";

import dynamic from "next/dynamic";

// Lazy boundary: the map and its 72 KB of barrio outlines load only on a page
// that draws it. See `content-system/components/boundaries.test.ts`.

export type { CabaGeo, MapDimension, MapRegion, MapView } from "./MapaCabaImpl";

export const MapaCaba = dynamic(() =>
  import("./MapaCabaImpl").then((mod) => mod.MapaCaba),
);
