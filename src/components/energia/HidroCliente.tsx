"use client";

import dynamic from "next/dynamic";

// Lazy boundary: only a page that draws this downloads it. See
// `content-system/components/boundaries.test.ts`.

export type { FilaCentral } from "./HidroClienteImpl";

export const HogaresHidro = dynamic(() =>
  import("./HidroClienteImpl").then((mod) => mod.HogaresHidro),
);
export const CentralesHidro = dynamic(() =>
  import("./HidroClienteImpl").then((mod) => mod.CentralesHidro),
);
