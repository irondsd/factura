"use client";

import { useId } from "react";
import {
  DEMANDA,
  GENERACION,
  GENERACION_FUENTE,
  MESES,
  ULTIMO_INDICE,
  ULTIMO_MES,
  demandaProvincia,
  doceMeses,
  generacionProvincia,
  generacionProvinciaFuente,
} from "@/content/energia/atlas";
import type { Central } from "@/content/energia/centrales";
import { FUENTES, fuenteColor } from "@/content/energia/fuentes";
import {
  PROVINCIA_IDS,
  PROVINCIAS,
  nombreProvincia,
  SIN_DATOS,
  type ProvinciaId,
} from "@/content/energia/provincias";
import { type Locale, interpolate } from "@/i18n/config";
import { gwh, mesCorto, mesLargo, mw, numero, pct } from "./formato";
import type { CopiaAtlas } from "./MapaAtlas";

const POBLACION = PROVINCIA_IDS.filter((id) => id !== SIN_DATOS).reduce(
  (s, id) => s + PROVINCIAS[id].poblacion,
  0,
);

/** The five largest, counting a wind farm built in stages as one plant. The
 * entry opens its largest stage. */
function mayores(centrales: readonly Central[]) {
  const vistos = new Set<string>();
  return centrales
    .flatMap((c) => {
      if (c.mw === null) return [];
      if (!c.parque) return [{ ...c, mw: c.mw }];
      if (vistos.has(c.parque.id)) return [];
      vistos.add(c.parque.id);
      return [{ ...c, nombre: c.parque.nombre, mw: c.parque.mw ?? c.mw }];
    })
    .sort((a, b) => b.mw - a.mw)
    .slice(0, 5);
}

/** What the map says about one province, or about the country when none is
 * selected. */
export function Perfil({
  provincia,
  mes,
  centrales,
  copy,
  locale,
  onCentral,
  onVolver,
}: {
  provincia: ProvinciaId | null;
  mes: number;
  /** Largest first. */
  centrales: readonly Central[];
  copy: CopiaAtlas;
  locale: Locale;
  onCentral: (id: string) => void;
  onVolver: () => void;
}) {
  const t = copy.map.profile;
  const demanda = provincia ? demandaProvincia(provincia) : DEMANDA;
  const generacion = provincia ? generacionProvincia(provincia) : GENERACION;
  const total = doceMeses(generacion);
  const mezcla = FUENTES.map((fuente) => ({
    fuente,
    mwh: doceMeses(
      provincia
        ? generacionProvinciaFuente(provincia, fuente)
        : GENERACION_FUENTE[fuente],
    ),
  }))
    .filter((fila) => fila.mwh > 0)
    .sort((a, b) => b.mwh - a.mwh);
  const grandes = mayores(
    centrales.filter((c) => !provincia || c.provincia === provincia),
  );
  const habitantes = provincia ? PROVINCIAS[provincia].poblacion : POBLACION;

  return (
    <section
      aria-live="polite"
      className="rounded-md border border-line bg-card p-4"
    >
      <h3 className="m-0 font-display text-xl leading-tight font-medium text-ink">
        {provincia ? nombreProvincia(provincia, locale) : "Argentina"}
      </h3>
      <p className="m-0 mt-1 font-prose text-xs text-muted">
        {mesLargo(MESES[mes], locale)}
      </p>

      {provincia === SIN_DATOS ? (
        <p className="m-0 mt-4 font-prose text-[13px] leading-[1.6] text-muted">
          {copy.map.noDataLong}
        </p>
      ) : (
        <>
          <dl className="m-0 mt-4 grid grid-cols-3 gap-2">
            <Cifra nombre={t.demand} valor={gwh(demanda[mes], locale)} />
            <Cifra nombre={t.generation} valor={gwh(generacion[mes], locale)} />
            <Cifra
              nombre={t.ratio}
              valor={pct((generacion[mes] / demanda[mes]) * 100, locale)}
            />
          </dl>

          <Titulo>{t.trend}</Titulo>
          <Tendencia
            demanda={demanda}
            generacion={generacion}
            mes={mes}
            nombres={[t.demand, t.generation]}
            locale={locale}
          />

          <Titulo>
            {interpolate(t.mix, { mes: mesCorto(ULTIMO_MES, locale) })}
          </Titulo>
          {mezcla.length === 0 ? (
            <p className="m-0 font-prose text-[13px] text-muted">{t.nothing}</p>
          ) : (
            <ul className="m-0 list-none space-y-1.5 p-0">
              {mezcla.map(({ fuente, mwh }) => {
                const parte = (mwh / total) * 100;
                return (
                  <li
                    key={fuente}
                    className="grid grid-cols-[108px_minmax(0,1fr)_46px] items-center gap-2 font-prose text-xs text-ink"
                  >
                    <span>{copy.fuentes[fuente]}</span>
                    <span className="block h-2">
                      <span
                        className="block h-full min-w-[2px] rounded-r-[3px]"
                        style={{
                          width: `${parte}%`,
                          background: fuenteColor(fuente),
                        }}
                      />
                    </span>
                    <span className="text-right font-mono text-muted">
                      {parte < 0.1 ? "<" : ""}
                      {pct(Math.max(parte, 0.1), locale, parte < 10 ? 1 : 0)}
                    </span>
                  </li>
                );
              })}
            </ul>
          )}

          <Titulo>{t.perPerson}</Titulo>
          <p className="m-0 font-mono text-[15px] text-ink">
            {numero((doceMeses(demanda) * 1000) / 12 / habitantes, locale)} kWh
          </p>
          <p className="m-0 mt-1 font-prose text-xs leading-[1.5] text-muted">
            {t.perPersonNote}
            {provincia === "buenos-aires" && ` ${t.caba}`}
          </p>
        </>
      )}

      {grandes.length > 0 && (
        <>
          <Titulo>{t.biggest}</Titulo>
          <ul className="m-0 -mx-1.5 list-none p-0">
            {grandes.map((c) => (
              <li key={c.id}>
                <button
                  type="button"
                  onClick={() => onCentral(c.id)}
                  className="flex w-full items-center gap-2 rounded-md px-1.5 py-1 text-left font-prose text-[13px] text-ink transition-colors hover:bg-paper-tint pointer-coarse:py-2"
                >
                  <span
                    aria-hidden
                    className="size-2 shrink-0 rounded-full"
                    style={{ background: fuenteColor(c.fuente) }}
                  />
                  <span className="min-w-0 flex-1 truncate">{c.nombre}</span>
                  <span className="shrink-0 font-mono text-xs text-muted">
                    {mw(c.mw, locale)}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </>
      )}

      {provincia ? (
        <button
          type="button"
          onClick={onVolver}
          className="mt-4 rounded-md border border-line px-3 py-1.5 font-prose text-xs text-ink transition-colors hover:border-accent hover:text-accent-text pointer-coarse:py-2.5"
        >
          {t.back}
        </button>
      ) : (
        <p className="m-0 mt-4 font-prose text-xs text-muted">{t.pick}</p>
      )}
    </section>
  );
}

function Titulo({ children }: { children: React.ReactNode }) {
  return (
    <h4 className="m-0 mt-5 mb-2 font-prose text-xs font-medium text-muted">
      {children}
    </h4>
  );
}

function Cifra({ nombre, valor }: { nombre: string; valor: string }) {
  return (
    <div className="flex flex-col justify-between">
      <dt className="font-prose text-[11.5px] leading-tight text-muted">
        {nombre}
      </dt>
      <dd className="m-0 mt-1 font-mono text-[13.5px] text-ink">{valor}</dd>
    </div>
  );
}

const ANCHO = 286;
const ALTO = 72;

/** Both series over the whole period on one scale, with the month the map is
 * showing marked. Demand is a line and generation an area, so the pair is told
 * apart without colour. */
function Tendencia({
  demanda,
  generacion,
  mes,
  nombres,
  locale,
}: {
  demanda: readonly number[];
  generacion: readonly number[];
  mes: number;
  nombres: [string, string];
  locale: Locale;
}) {
  const id = useId();
  const tope = Math.max(...demanda, ...generacion) || 1;
  const x = (i: number) => (i / ULTIMO_INDICE) * ANCHO;
  const y = (v: number) => ALTO - 1 - (v / tope) * (ALTO - 6);
  const trazo = (serie: readonly number[]) =>
    serie
      .map((v, i) => `${i ? "L" : "M"}${x(i).toFixed(1)} ${y(v).toFixed(1)}`)
      .join("");
  return (
    <>
      <svg
        viewBox={`0 0 ${ANCHO} ${ALTO}`}
        className="block w-full overflow-visible"
        role="img"
        aria-labelledby={id}
      >
        <title id={id}>
          {`${nombres.join(", ")}: ${mesCorto(MESES[0], locale)} – ${mesCorto(ULTIMO_MES, locale)}`}
        </title>
        <path
          d={`${trazo(generacion)}L${ANCHO} ${ALTO - 1}L0 ${ALTO - 1}Z`}
          fill="var(--energia-seq-3)"
          opacity={0.75}
        />
        <path
          d={trazo(demanda)}
          fill="none"
          stroke="var(--ink)"
          strokeWidth={1.6}
          strokeLinejoin="round"
        />
        <line
          x1={x(mes)}
          x2={x(mes)}
          y1={0}
          y2={ALTO - 1}
          stroke="var(--accent)"
          strokeWidth={1}
        />
        <circle cx={x(mes)} cy={y(demanda[mes])} r={3} fill="var(--accent)" />
        <line
          x1={0}
          x2={ANCHO}
          y1={ALTO - 1}
          y2={ALTO - 1}
          stroke="var(--line)"
        />
      </svg>
      <p className="m-0 mt-1.5 flex gap-4 font-prose text-[11.5px] text-muted">
        <span className="flex items-center gap-1.5">
          <span aria-hidden className="h-[2px] w-3.5 bg-ink" />
          {nombres[0]}
        </span>
        <span className="flex items-center gap-1.5">
          <span aria-hidden className="h-2.5 w-3.5 bg-[var(--energia-seq-3)]" />
          {nombres[1]}
        </span>
      </p>
    </>
  );
}
