"use client";

import type { ProvinciaId } from "@/content/energia/provincias";

// The province chosen on the map, for whatever else on the page wants to follow
// it. The two are separate tags in an article's body, so no component is above
// both. Nothing is stored: a listener hears the next choice, and a page left
// behind takes its listeners with it.

type Oyente = (provincia: ProvinciaId | null) => void;
const oyentes = new Set<Oyente>();

export const avisarProvincia: Oyente = (provincia) =>
  oyentes.forEach((oyente) => oyente(provincia));

/** Returns the way to stop listening, as an effect wants it. */
export function alElegirProvincia(oyente: Oyente): () => void {
  oyentes.add(oyente);
  return () => {
    oyentes.delete(oyente);
  };
}
