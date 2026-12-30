import "server-only";
import {
  jurisdiccion,
  jurisdicciones,
  type JurisdiccionId,
} from "@/content/shared/jurisdicciones";
import censo from "./censo-internet.json";
import datos from "./internet.json";

// What the internet pages know, over the files of `scripts/fetch-internet.ts`
// and `scripts/fetch-censo-internet.ts`.
//
// ── Three sources that must not be added together ─────────────────────────
// ENACOM counts the connections companies declare, homes and offices alike.
// The census counts homes, on one night of 2022. INDEC counts connections too,
// from its own survey, and gets a different total than ENACOM. A figure draws
// from one of them, or says which column is whose.

/** [connections, fibra, cable, satélite, inalámbrico, ADSL, otros, with a
 * stated speed, of 100 Mbps or more] */
export type Accesos = readonly number[];
/** [homes, with internet at home, only on the phone, with neither] */
export type Hogares = readonly number[];

export const PERIODO = datos.periodo;
export const PERIODO_ANTES = datos.periodoAntes;
export const ACTUALIZADO = datos.fetched;
export const LOCALIDADES = datos.localidades;
export const CIUDADES = datos.ciudades as (string | number)[][];
export const CIUDADES_SIN_FIBRA = datos.ciudadesSinFibra as (
  | string
  | number
)[][];

const TRIMESTRES = ["primer", "segundo", "tercer", "cuarto"];
/** "2026Q2" → "segundo trimestre de 2026" */
export const trimestre = (periodo: string): string =>
  `${TRIMESTRES[Number(periodo.slice(5)) - 1]} trimestre de ${periodo.slice(0, 4)}`;

const parte = (a: number, de: number): number => (100 * a) / de;

/** Below this many connections with a stated speed, one more company's answer
 * turns the percentage around. */
const MINIMO_VELOCIDAD = 100;

export type Medidas = {
  accesos: number;
  fibra: number;
  cable: number;
  satelite: number;
  /** Of the connections with a stated speed, satellite aside. */
  rapidas: number | null;
};

export const medidas = (a: Accesos): Medidas => ({
  accesos: a[0],
  fibra: parte(a[1], a[0]),
  cable: parte(a[2], a[0]),
  satelite: parte(a[3], a[0]),
  rapidas: a[7] >= MINIMO_VELOCIDAD ? parte(a[8], a[7]) : null,
});

const sumar = (filas: readonly (readonly number[])[]): number[] =>
  filas.reduce<number[]>((s, f) => f.map((v, i) => v + (s[i] ?? 0)), []);

const porJurisdiccion = datos.jurisdicciones as Record<
  JurisdiccionId,
  {
    accesos: number[];
    cadaCienHogares: number;
    contratada: number;
    fibraAntes: number;
  }
>;

export const PROVINCIAS = jurisdicciones.map((j) => {
  const d = porJurisdiccion[j.id];
  const [mbps, pruebas] = (
    datos.medido.jurisdicciones as unknown as Record<string, [number, number]>
  )[j.id];
  return {
    ...j,
    nombreCorto: j.corto ?? j.nombre,
    ...medidas(d.accesos),
    cadaCien: d.cadaCienHogares,
    fibraAntes: d.fibraAntes,
    contratada: d.contratada,
    medida: mbps,
    pruebas,
  };
});

export const ACCESOS_PAIS = sumar(
  jurisdicciones.map((j) => porJurisdiccion[j.id].accesos),
);
export const PAIS = medidas(ACCESOS_PAIS);

/** For the search: every jurisdiction's row and the country's, as they are. */
export const FILAS_REFERENCIA: Record<string, Accesos> = {
  pais: ACCESOS_PAIS,
  ...Object.fromEntries(
    jurisdicciones.map((j) => [j.id, porJurisdiccion[j.id].accesos]),
  ),
};

export const MEDICION = datos.medido.meses;

/** The whole country by technology since 2014. Satellite has no column of its
 * own in this series: it is inside «otros». */
export const SERIE = (datos.serie as [string, ...number[]][]).map(
  ([periodo, fibra, cable, adsl, inalambrico, otros]) => ({
    periodo,
    fibra,
    cable,
    adsl,
    otros: inalambrico + otros,
    total: fibra + cable + adsl + inalambrico + otros,
  }),
);

// ── The departments ───────────────────────────────────────────────────────

const accesosDepartamento = datos.departamentos as Record<string, number[]>;
const hogaresDepartamento = censo.departamentos as Record<string, number[]>;

const redondo = (v: number | null): number | null =>
  v === null ? null : Number(v.toFixed(1));

/** For the map: [fibra, 100 Mbps or more, satélite, connections]. The City is
 * one, `02`: nobody publishes its comunas. */
export const MAPA_ACCESOS: Record<string, (number | null)[]> =
  Object.fromEntries(
    Object.entries({
      ...accesosDepartamento,
      "02": porJurisdiccion.caba.accesos,
    }).map(([id, a]) => {
      const m = medidas(a);
      return [id, [redondo(m.fibra), redondo(m.rapidas), redondo(m.satelite), m.accesos]]; // prettier-ignore
    }),
  );

export const hogares = (h: Hogares) => ({
  hogares: h[0],
  enCasa: parte(h[1], h[0]),
  soloCelular: parte(h[2], h[0]),
  sinInternet: parte(h[3], h[0]),
});

/** For the map: [only on the phone, with neither, with internet at home, homes]. */
export const MAPA_HOGARES: Record<string, (number | null)[]> =
  Object.fromEntries(
    Object.entries(hogaresDepartamento).map(([id, fila]) => {
      const h = hogares(fila);
      return [id, [redondo(h.soloCelular), redondo(h.sinInternet), redondo(h.enCasa), h.hogares]]; // prettier-ignore
    }),
  );

const hogaresJurisdiccion = censo.jurisdicciones as Record<
  JurisdiccionId,
  number[]
>;
export const HOGARES_PROVINCIAS = jurisdicciones.map((j) => ({
  ...j,
  nombreCorto: j.corto ?? j.nombre,
  ...hogares(hogaresJurisdiccion[j.id]),
}));
export const HOGARES_CUENTA = sumar(Object.values(hogaresJurisdiccion));
export const HOGARES_PAIS = hogares(HOGARES_CUENTA);

/** The departments of 1.000 homes or more: under that, thirty homes move the
 * percentage by three points. */
export const MINIMO_HOGARES = 1000;
export const DEPARTAMENTOS_HOGARES = Object.entries(hogaresDepartamento)
  .filter(([, h]) => h[0] >= MINIMO_HOGARES)
  .map(([id, h]) => ({ id, ...hogares(h) }));

export const DEPARTAMENTOS_TOTAL = Object.keys(hogaresDepartamento).length;
export const DEPARTAMENTOS_MENOS_DE_LA_MITAD = Object.values(
  hogaresDepartamento,
).filter((h) => h[1] < h[0] / 2).length;

// ── The census against ENACOM ─────────────────────────────────────────────

export const TRAMOS = [
  { desde: 0, hasta: 10, nombre: "Menos del 10 %" },
  { desde: 10, hasta: 20, nombre: "Del 10 % al 20 %" },
  { desde: 20, hasta: 35, nombre: "Del 20 % al 35 %" },
  { desde: 35, hasta: 101, nombre: "35 % o más" },
] as const;

/** The departments grouped by how many homes depended on the phone in 2022,
 * and the fixed connections each group has today. Added up, not averaged, so a
 * department of 300 homes does not weigh as much as La Matanza. The City goes
 * in whole, since ENACOM does not split it. */
export const CRUCE = (() => {
  const lugares = [
    ...Object.entries(accesosDepartamento).map(([id, a]) => ({
      a,
      h: hogaresDepartamento[id],
    })),
    { a: porJurisdiccion.caba.accesos, h: hogaresJurisdiccion.caba },
  ].filter((l) => l.h);
  return TRAMOS.map((t) => {
    const dentro = lugares.filter(({ h }) => {
      const p = parte(h[2], h[0]);
      return p >= t.desde && p < t.hasta;
    });
    const a = sumar(dentro.map((l) => l.a));
    const h = sumar(dentro.map((l) => l.h));
    return {
      ...t,
      departamentos: dentro.length,
      hogares: h[0],
      cadaCien: parte(a[0], h[0]),
      ...medidas(a),
    };
  });
})();

// ── INDEC: fixed and mobile connections ───────────────────────────────────

/** INDEC keeps the City inside the province. */
export const BA_Y_CABA = "buenos-aires-y-caba";
export const INDEC_DESDE = datos.indec.desde;
export const INDEC_HASTA = datos.indec.hasta;
export const ACCESOS_INDEC = Object.entries(
  datos.indec.accesos as unknown as Record<string, number[]>,
).map(([id, [movilAntes, movil, fijoAntes, fijo]]) => ({
  id,
  nombre:
    id === "pais"
      ? "Total del país"
      : id === BA_Y_CABA
        ? "Buenos Aires y CABA"
        : jurisdiccion(id as JurisdiccionId).nombre,
  movil,
  fijo,
  cambioMovil: parte(movil - movilAntes, movilAntes),
  cambioFijo: parte(fijo - fijoAntes, fijoAntes),
}));
