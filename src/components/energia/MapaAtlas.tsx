"use client";

import dynamic from "next/dynamic";

// Lazy boundary: only a page that draws this downloads it. See
// `content-system/components/boundaries.test.ts`.

export type { CopiaAtlas, FuenteConCapa, FuenteMapa } from "./MapaAtlasImpl";

export const MapaAtlas = dynamic(() =>
  import("./MapaAtlasImpl").then((mod) => mod.MapaAtlas),
);
