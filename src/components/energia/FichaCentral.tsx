"use client";

import { X } from "lucide-react";
import { useEffect, useRef } from "react";
import type { Central } from "@/content/energia/centrales";
import { fuenteColor } from "@/content/energia/fuentes";
import {
  ESTADO_CONSULTADO,
  OPERADOR_NUCLEAR,
  nuclearPorCodigo,
} from "@/content/energia/nucleares";
import { PROVINCIAS } from "@/content/energia/provincias";
import { type Locale, interpolate } from "@/i18n/config";
import { cn } from "@/lib/cn";
import { diaLargo, gwh, mw } from "./formato";
import type { CopiaAtlas } from "./MapaAtlas";

/** The card of one power plant, over the bottom of the map. */
export function FichaCentral({
  central,
  vecinas,
  copy,
  locale,
  onCentral,
  onClose,
}: {
  central: Central;
  /** Every plant drawn on the same site, this one included: at any zoom their
   * dots are one dot, so the card is where a reader tells them apart. */
  vecinas: readonly Central[];
  copy: CopiaAtlas;
  locale: Locale;
  onCentral: (id: string) => void;
  onClose: () => void;
}) {
  const t = copy.map.plant;
  const nuclear = nuclearPorCodigo(central.id);
  const { parque, hidro, termica } = central;
  const cerrar = useRef<HTMLButtonElement>(null);
  // Opened from the list by keyboard, the focus belongs in the card. Opened
  // with a finger or a mouse it stays put, so the page does not scroll.
  useEffect(() => {
    if (document.activeElement?.matches(":focus-visible")) {
      cerrar.current?.focus({ preventScroll: true });
    }
  }, []);

  const notas = [
    // Not the figure most sources give for these dams, so the card says both.
    hidro?.total !== undefined &&
      interpolate(t.shared, { potencia: mw(hidro.total, locale) }),
    central.aislada && t.isolated,
    central.registro && !central.aislada && t.registry,
    central.aproximada && t.approximate,
  ].filter((nota): nota is string => Boolean(nota));

  return (
    <section
      aria-label={central.nombre}
      onKeyDown={(e) => {
        if (e.key === "Escape") onClose();
      }}
      className="absolute inset-x-2 bottom-2 z-20 rounded-md border border-line bg-card p-3.5 pr-12 shadow-[0_4px_16px_rgba(0,0,0,0.12)] sm:inset-x-auto sm:left-3 sm:bottom-3 sm:w-[310px]"
    >
      <button
        ref={cerrar}
        type="button"
        onClick={onClose}
        aria-label={t.close}
        className="absolute top-1.5 right-1.5 inline-flex size-9 items-center justify-center rounded-md text-muted hover:bg-paper-tint hover:text-ink"
      >
        <X size={17} aria-hidden />
      </button>
      {vecinas.length > 1 && (
        <div
          role="group"
          aria-label={t.sameSite}
          className="mb-3 flex flex-wrap gap-1.5"
        >
          {vecinas.map((vecina) => (
            <button
              key={vecina.id}
              type="button"
              aria-pressed={vecina.id === central.id}
              onClick={() => onCentral(vecina.id)}
              className={cn(
                "min-h-8 rounded-md border px-2.5 py-1 text-left font-prose text-xs transition-colors pointer-coarse:min-h-10",
                vecina.id === central.id
                  ? "border-ink/40 bg-paper-tint font-medium text-ink"
                  : "border-line bg-card text-muted hover:border-accent",
              )}
            >
              {vecina.nombre}
            </button>
          ))}
        </div>
      )}
      <p className="m-0 flex items-center gap-1.5 font-prose text-xs text-muted">
        <span
          aria-hidden
          className="size-2.5 rounded-full"
          style={{ background: fuenteColor(central.fuente) }}
        />
        {copy.fuentes[central.fuente]} · {PROVINCIAS[central.provincia].corto}
      </p>
      <h4 className="m-0 mt-1 font-display text-lg leading-tight font-medium text-ink">
        {central.nombre}
      </h4>
      <dl className="m-0 mt-2.5 grid grid-cols-2 gap-3">
        <Dato
          nombre={t.capacity}
          valor={central.mw === null ? t.unknown : mw(central.mw, locale)}
        />
        <Dato
          nombre={t.generation}
          valor={
            central.mwh12 === undefined
              ? t.notMeasured
              : gwh(central.mwh12, locale)
          }
        />
        {parque && (
          <>
            {parque.mw !== undefined && (
              <Dato
                nombre={t.farm}
                valor={interpolate(t.farmTotal, {
                  parque: parque.nombre,
                  potencia: mw(parque.mw, locale),
                })}
                ancho
              />
            )}
            {parque.empresa && (
              <Dato nombre={t.company} valor={parque.empresa} letra />
            )}
            <Dato nombre={t.since} valor={String(parque.desde)} />
          </>
        )}
        {hidro?.rio && <Dato nombre={t.river} valor={hidro.rio} letra />}
        {hidro?.empresa && (
          <Dato nombre={t.company} valor={hidro.empresa} letra />
        )}
        {termica && (
          <Dato
            nombre={t.technology}
            valor={lista(
              termica.tecnologias.map((id) => copy.map.technology[id]),
            )}
            ancho
          />
        )}
        {termica && termica.combustibles.length > 0 && (
          <Dato
            nombre={t.fuel}
            valor={lista(termica.combustibles.map((id) => copy.map.fuels[id]))}
            ancho
          />
        )}
        {nuclear && (
          <>
            <Dato nombre={t.operator} valor={OPERADOR_NUCLEAR} ancho />
            <Dato
              nombre={t.state}
              valor={interpolate(t.stateAsOf, {
                estado: t.states[nuclear.estado],
                fecha: diaLargo(ESTADO_CONSULTADO, locale),
              })}
              ancho
            />
          </>
        )}
      </dl>
      {notas.map((nota) => (
        <p
          key={nota}
          className="m-0 mt-2.5 font-prose text-xs leading-[1.5] text-muted"
        >
          {nota}
        </p>
      ))}
    </section>
  );
}

/** «Gas natural, gasoil»: the names are labels, so only the first keeps its
 * capital. */
const lista = (nombres: readonly string[]): string =>
  nombres
    .map((nombre, i) =>
      i === 0 ? nombre : nombre.charAt(0).toLowerCase() + nombre.slice(1),
    )
    .join(", ");

function Dato({
  nombre,
  valor,
  ancho = false,
  letra = ancho,
}: {
  nombre: string;
  valor: string;
  /** The whole width, for more words than half of it holds. */
  ancho?: boolean;
  /** Words rather than a figure: in the text face. */
  letra?: boolean;
}) {
  return (
    <div className={cn(ancho && "col-span-2")}>
      <dt className="font-prose text-xs text-muted">{nombre}</dt>
      <dd
        className={cn(
          "m-0 mt-0.5 text-ink",
          letra ? "font-prose text-[13px]" : "font-mono text-[13.5px]",
        )}
      >
        {valor}
      </dd>
    </div>
  );
}
