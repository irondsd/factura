"use client";

import {
  Mapa,
  type MapDimension,
  type MapRegion,
  type MapView,
} from "@/components/maps/Mapa";
import geo from "@/content/shared/jurisdicciones-geo.json";

// `Mapa` bound to the 24 jurisdictions: the provinces and, apart, the City of
// Buenos Aires.
//
// Drawn from the outlines of `build-departamentos-geo.ts`, not from the energy
// atlas's: that file folds the City into the province. Here the City is a
// jurisdiction of its own, smaller than a pixel at this scale, so it is drawn
// twice: in its place and enlarged in a box over the sea.

export type { MapDimension, MapRegion, MapView };

const PATHS = { jurisdicciones: geo.jurisdicciones };

export function MapaArgentina(
  props: Omit<Parameters<typeof Mapa>[0], "paths" | "viewBox" | "guide">,
) {
  return (
    <Mapa {...props} paths={PATHS} viewBox={geo.viewBox} guide={geo.guia} />
  );
}
