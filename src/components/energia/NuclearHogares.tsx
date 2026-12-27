"use client";

import dynamic from "next/dynamic";

// Lazy boundary: only a page that draws this downloads it. See
// `content-system/components/boundaries.test.ts`.
const Impl = dynamic(() =>
  import("./NuclearHogaresImpl").then((mod) => mod.NuclearHogares),
);

export function NuclearHogares() {
  return <Impl />;
}
