"use client";

import dynamic from "next/dynamic";

// Lazy boundary: only a page that draws this downloads it. See
// `content-system/components/boundaries.test.ts`.
const Impl = dynamic(() =>
  import("./HuellaCalculadoraImpl").then((mod) => mod.HuellaCalculadora),
);

export function HuellaCalculadora() {
  return <Impl />;
}
