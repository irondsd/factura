import "server-only";
import {
  jurisdicciones,
  type JurisdiccionId,
} from "@/content/shared/jurisdicciones";
import datos from "./idh-pnud.json";

// UNDP Argentina's index by province and department. Its rights are reserved:
// the header of `scripts/fetch-idh-pnud.ts` says what to delete if permission
// to use it is refused.
//
// ── Not the world index ───────────────────────────────────────────────────
// It is built from other indicators and by another average, so the country's
// value here (0,749 in 2024) is lower than in the world ranking, and a province
// cannot be set beside a country. The department index is a third method: only
// departments can be compared with it.

export const ANIOS = datos.anios;
export const ULTIMO = ANIOS[ANIOS.length - 1];
/** «El IDH Provincial», «El mapa provincial del desarrollo humano». The data files have no row for the country. */
export const PAIS = 0.749;

const historia = datos.historia as Record<JurisdiccionId, (number | null)[]>;
const detalle = datos.detalle as unknown as Record<
  JurisdiccionId,
  [number, number, number, number]
>;

export const PROVINCIAS = jurisdicciones
  .map((j) => {
    const [idh, salud, educacion, vida] = detalle[j.id];
    return {
      id: j.id,
      nombre: j.nombre,
      nombreCorto: j.corto ?? j.nombre,
      historia: historia[j.id],
      idh,
      salud,
      educacion,
      vida,
    };
  })
  .sort((a, b) => b.idh - a.idh);
export type ProvinciaPnud = (typeof PROVINCIAS)[number];

/** [index, health, education, standard of living, people], 2022. */
export const DEPARTAMENTOS = datos.departamentos as Record<
  string,
  (number | null)[]
>;
