"use client";

import dynamic from "next/dynamic";

// Lazy boundary: see `content-system/components/boundaries.test.ts`. The
// departments are a second step: they load when the reader goes to the box.

export const BuscadorEscuela = dynamic(() =>
  import("./BuscadorEscuelaImpl").then((mod) => mod.BuscadorEscuela),
);
