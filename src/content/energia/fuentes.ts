// The six sources the atlas sorts every plant and every MWh into.
//
// CAMMESA's own technology codes are finer (four kinds of thermal machine, two
// of hydro, two of bio). They are folded here, once, and both importers go
// through these maps — a code they do not know stops the import rather than
// landing in an "other" bucket nobody checks.
//
// Shared by client, server and scripts, so: no imports, no `server-only`.

/** Fixed order: stacking order, legend order and colour order everywhere. */
export const FUENTES = [
  "termica",
  "hidro",
  "eolica",
  "nuclear",
  "solar",
  "bio",
] as const;

export type Fuente = (typeof FUENTES)[number];

export const isFuente = (value: string): value is Fuente =>
  (FUENTES as readonly string[]).includes(value);

/** `TECNOLOGIA` in «Generación Local Mensual», and the same codes in the plant
 * registry's `tecnologia` (which can list several, comma separated, always of
 * one source). */
export const FUENTE_POR_CODIGO: Record<string, Fuente> = {
  CC: "termica",
  TG: "termica",
  TV: "termica",
  DI: "termica",
  "HI>50": "hidro",
  "HI<50": "hidro",
  HI: "hidro",
  EOL: "eolica",
  NUC: "nuclear",
  SOL: "solar",
  BIOG: "bio",
  BIOM: "bio",
};

/** `TECNOLOGIA` in «Potencia Instalada», which spells them out. */
export const FUENTE_POR_NOMBRE: Record<string, Fuente> = {
  "Ciclos Combinados": "termica",
  "Turbina a gas": "termica",
  Turbovapor: "termica",
  "Motor Diesel": "termica",
  Hidráulica: "hidro",
  "Hidráulica renovable": "hidro",
  Eólica: "eolica",
  Nuclear: "nuclear",
  Solar: "solar",
  Biogas: "bio",
  Biomasa: "bio",
};

/** The four kinds of machine behind «termica», which the thermal page and the
 * filter on its map tell apart. */
export const TERMICAS = ["cc", "tg", "tv", "di"] as const;
export type Termica = (typeof TERMICAS)[number];

/** The same machines by CAMMESA's code, by the name its capacity sheet uses. */
export const TERMICA_POR_CODIGO: Record<string, Termica> = {
  CC: "cc",
  TG: "tg",
  TV: "tv",
  DI: "di",
};
export const TERMICA_POR_NOMBRE: Record<string, Termica> = {
  "Ciclos Combinados": "cc",
  "Turbina a gas": "tg",
  Turbovapor: "tv",
  "Motor Diesel": "di",
};

/** The colours live in globals.css (`--energia-*`), validated as a categorical
 * set against the card surface; this is the one place that names them. */
export const fuenteColor = (fuente: Fuente): string =>
  `var(--energia-${fuente})`;
