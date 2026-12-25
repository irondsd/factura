"use client";

import Link from "next/link";
import type { ComponentProps } from "react";
import { trackEnlace } from "./analytics";

/** A link between atlas pages, counted. */
export function EnlaceAtlas({
  destino,
  lugar,
  ...props
}: ComponentProps<typeof Link> & {
  /** The page's id in `content/energia/paginas`. */
  destino: string;
  lugar: "nav" | "card" | "list" | "cta" | "table";
}) {
  return <Link {...props} onClick={() => trackEnlace(destino, lugar)} />;
}
