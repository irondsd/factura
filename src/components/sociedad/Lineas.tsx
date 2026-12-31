"use client";

import dynamic from "next/dynamic";

// Lazy boundary: recharts loads only on a page that draws one of these. See
// `content-system/components/boundaries.test.ts`.

export const IdhChart = dynamic(() =>
  import("./LineasImpl").then((mod) => mod.IdhChart),
);
export const EscuelaChart = dynamic(() =>
  import("./LineasImpl").then((mod) => mod.EscuelaChart),
);
