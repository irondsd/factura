"use client";

import dynamic from "next/dynamic";

// Lazy boundary: only a page that draws this downloads it. See
// `content-system/components/boundaries.test.ts`.

export type { FilaTermica } from "./TermicaClienteImpl";

export const HogaresTermica = dynamic(() =>
  import("./TermicaClienteImpl").then((mod) => mod.HogaresTermica),
);
export const CentralesTermicas = dynamic(() =>
  import("./TermicaClienteImpl").then((mod) => mod.CentralesTermicas),
);
