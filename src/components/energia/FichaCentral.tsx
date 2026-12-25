"use client";

import { X } from "lucide-react";
import { useEffect, useRef } from "react";
import type { Central } from "@/content/energia/centrales";
import { fuenteColor } from "@/content/energia/fuentes";
import { PROVINCIAS } from "@/content/energia/provincias";
import type { Locale } from "@/i18n/config";
import { gwh, mw } from "./formato";
import type { CopiaAtlas } from "./MapaAtlas";

/** Shared with Paraguay and with Uruguay. CAMMESA counts Argentina's half of
 * each, which is not the figure most sources give for them. */
const BINACIONALES = new Set(["YACYHI", "SGDEHIAR"]);

/** The card of one power plant, over the bottom of the map. */
export function FichaCentral({
  central,
  copy,
  locale,
  onClose,
}: {
  central: Central;
  copy: CopiaAtlas;
  locale: Locale;
  onClose: () => void;
}) {
  const t = copy.map.plant;
  const cerrar = useRef<HTMLButtonElement>(null);
  // Opened from the list by keyboard, the focus belongs in the card. Opened
  // with a finger or a mouse it stays put, so the page does not scroll.
  useEffect(() => {
    if (document.activeElement?.matches(":focus-visible")) {
      cerrar.current?.focus({ preventScroll: true });
    }
  }, []);

  const notas = [
    BINACIONALES.has(central.id) && t.shared,
    central.aislada && t.isolated,
    central.registro && !central.aislada && t.registry,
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
          valor={central.mwh12 ? gwh(central.mwh12, locale) : t.notMeasured}
        />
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

function Dato({ nombre, valor }: { nombre: string; valor: string }) {
  return (
    <div>
      <dt className="font-prose text-xs text-muted">{nombre}</dt>
      <dd className="m-0 mt-0.5 font-mono text-[13.5px] text-ink">{valor}</dd>
    </div>
  );
}
