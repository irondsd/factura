"use client";

import dynamic from "next/dynamic";

// Lazy boundary: see `content-system/components/boundaries.test.ts`. The four
// thousand towns are a second step: they load when the reader goes to the box.

export const Buscador = dynamic(() =>
  import("./BuscadorImpl").then((mod) => mod.Buscador),
);
