"use client";

import { useState } from "react";
import { SegmentedControl } from "@/components/ui/SegmentedControl";
import {
  NUCLEARES,
  NUCLEAR_MESES,
  NUCLEAR_MWH12,
  type NuclearId,
  hogaresEquivalentes,
} from "@/content/energia/nucleares";
import { cn } from "@/lib/cn";
import { trackHogares } from "./analytics";
import { gwh, mesLargo, numero } from "./formato";
import { FuenteNuclear } from "./FuenteNuclear";

// <NuclearHogares />: a year of a plant's generation, counted in homes like the
// reader's. The first render is the same on server and client and carries a
// worked example. 231 kWh is that example, the one the CO₂ calculator opens
// with, and not an average: the label says so, because the field is where it
// becomes the reader's own number.

const EJEMPLO_KWH = "231";
type Opcion = NuclearId | "todas";

const PERIODO = `${mesLargo(NUCLEAR_MESES[NUCLEAR_MESES.length - 12], "es")} a ${mesLargo(NUCLEAR_MESES[NUCLEAR_MESES.length - 1], "es")}`;

/** Millions with one decimal; under a million, to the thousand. More digits
 * would claim a precision an equivalence does not have. */
function casas(v: number): [string, string] {
  if (v >= 1e6) {
    const millones = numero(v / 1e6, "es", 1);
    return [
      millones,
      millones === "1,0" ? "millón de casas" : "millones de casas",
    ];
  }
  return [numero(v >= 1000 ? Math.round(v / 1000) * 1000 : v, "es"), "casas"];
}

export function NuclearHogares() {
  const [opcion, setOpcion] = useState<Opcion>("todas");
  const [texto, setTexto] = useState(EJEMPLO_KWH);

  const kwh = Number(texto.replace(/\D/g, ""));
  const central = NUCLEARES.find((c) => c.id === opcion);
  const mwh12 = central ? central.mwh12 : NUCLEAR_MWH12;
  const [cifra, unidad] = casas(hogaresEquivalentes(mwh12, kwh));

  return (
    <figure className="fd-card my-7 overflow-hidden">
      <div className="px-4 pt-5 pb-6 sm:px-7 sm:pt-6">
        <p className="m-0 mb-2 font-prose text-[13px] text-muted">Central</p>
        <SegmentedControl<Opcion>
          label="Central"
          size={36}
          value={opcion}
          onChange={(valor) => {
            if (valor === opcion) return;
            setOpcion(valor);
            trackHogares(valor);
          }}
          options={[
            { value: "todas", label: "Las tres" },
            ...NUCLEARES.map((c) => ({ value: c.id, label: c.nombre })),
          ]}
        />
        <label className="mt-5 flex flex-wrap items-center gap-x-2.5 gap-y-1 font-display text-[20px] leading-tight tracking-[-0.02em] sm:text-[24px]">
          <span>Una casa que usa</span>
          <span className="inline-flex items-center gap-2">
            <input
              aria-label="Consumo de una casa, en kWh por mes"
              inputMode="numeric"
              autoComplete="off"
              value={texto}
              onChange={(e) => {
                const digitos = e.target.value.replace(/\D/g, "").slice(0, 5);
                setTexto(digitos ? numero(Number(digitos), "es") : "");
              }}
              className="field-sizing-content h-11 max-w-[7ch] min-w-[2.6ch] rounded-none border-0 border-b-2 border-accent bg-transparent text-center font-display text-accent-text focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-accent-text"
            />
            <span>kWh por mes</span>
          </span>
        </label>
        <p className="m-0 mt-3 font-prose text-[13px] leading-[1.6] text-muted">
          231 kWh es un ejemplo. Cambialo por el consumo mensual de tu factura;
          si cubre dos meses, dividilo por dos.
        </p>
      </div>

      <div
        aria-live="polite"
        className="border-t border-line bg-paper-tint px-4 py-6 sm:px-7"
      >
        {kwh === 0 ? (
          <p className="m-0 font-prose text-[15px] leading-[1.6] text-muted">
            Ingresá los kWh que usa una casa por mes.
          </p>
        ) : mwh12 === 0 ? (
          <p className="m-0 font-prose text-[15px] leading-[1.6] text-ink">
            {central?.nombre} no generó electricidad de {PERIODO}, así que no
            hay equivalencia para calcular.
          </p>
        ) : (
          <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-4">
            <p className="m-0 flex flex-wrap items-baseline gap-x-2.5">
              <strong
                className={cn(
                  "font-display leading-[0.95] font-medium tracking-[-0.045em] text-ink sm:text-[72px]",
                  cifra.length > 6 ? "text-[44px]" : "text-[60px]",
                )}
              >
                {cifra}
              </strong>
              <span className="font-display text-[22px] text-ink">
                {unidad}
              </span>
            </p>
            <div className="max-w-[34ch] font-prose text-[14px] leading-[1.6] text-ink/90">
              <p className="m-0">
                usan en un año lo que{" "}
                {central ? `generó ${central.nombre}` : "generaron las tres"} de{" "}
                {PERIODO}.
              </p>
              <p className="m-0 mt-1 font-mono text-xs text-muted">
                {gwh(mwh12, "es")} ÷ ({texto} kWh × 12)
              </p>
            </div>
          </div>
        )}
      </div>

      <figcaption className="border-t border-line px-4 py-3.5 font-prose text-xs leading-[1.6] text-muted sm:px-7">
        Es una equivalencia: la electricidad de todas las centrales va a la
        misma red. No descuenta lo que se pierde en las redes. <FuenteNuclear />
      </figcaption>
    </figure>
  );
}
