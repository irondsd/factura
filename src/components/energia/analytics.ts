"use client";

import posthog from "posthog-js";
import type { Capa } from "@/content/energia/atlas";
import type { Fuente, Termica } from "@/content/energia/fuentes";
import type { ProvinciaId } from "@/content/energia/provincias";

// What readers do with the atlas, in one place. Every value is one of ours — a
// province, a source, a plant, a page — and nothing here describes the reader.

export const trackProvincia = (
  provincia: ProvinciaId,
  via: "map" | "select" | "table",
) => posthog.capture("atlas_province_selected", { province: provincia, via });

export const trackCapa = (capa: Capa) =>
  posthog.capture("atlas_layer_changed", { control: "layer", value: capa });

export const trackFuente = (fuente: Fuente | "todas" | "ninguna") =>
  posthog.capture("atlas_layer_changed", { control: "source", value: fuente });

/** The large or small dams, on the hydro page: its map or its table. */
export const trackTamano = (
  tamano: "todas" | "grandes" | "chicas",
  control: "size_map" | "size_table",
) => posthog.capture("atlas_layer_changed", { control, value: tamano });

/** The kind of machine, on the thermal page: its map or its table. */
export const trackTecnologia = (
  tecnologia: Termica | "todas",
  control: "technology_map" | "technology_table",
) => posthog.capture("atlas_layer_changed", { control, value: tecnologia });

export const trackCentral = (
  central: { id: string; fuente: Fuente },
  via: "map" | "list",
) =>
  posthog.capture("atlas_plant_opened", {
    plant: central.id,
    source: central.fuente,
    via,
  });

export const trackPlay = () => posthog.capture("atlas_timeline_played");

/** The CO₂ calculator: which control was used and to what of ours. Never the
 * kWh: that is the reader's bill. */
export const trackHuella = (
  control: "month" | "covers" | "window" | "cta",
  value: string,
) => posthog.capture("atlas_carbon_calculator_used", { control, value });

/** The consumption calculator. Like the one above: the control and what of ours
 * it was set to, never the kWh. */
export const trackConsumo = (
  control: "place" | "month" | "covers" | "compare" | "cta",
  value: string,
) => posthog.capture("atlas_consumption_calculator_used", { control, value });

/** The homes calculator of the pages about one source: which plant, never the
 * kWh. */
export const trackHogares = (central: string) =>
  posthog.capture("atlas_homes_calculator_used", { plant: central });

export const trackEnlace = (destino: string, lugar: string) =>
  posthog.capture("atlas_page_link_clicked", {
    destination: destino,
    placement: lugar,
  });
