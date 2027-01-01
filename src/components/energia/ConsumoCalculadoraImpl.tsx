"use client";

import { type ReactNode, useState } from "react";
import { Button } from "@/components/ui";
import { SegmentedControl } from "@/components/ui/SegmentedControl";
import {
  type Cubre,
  diferencia,
  esperado,
  MARGEN,
  MESES_ANIO,
  periodo,
  type Referencia,
} from "@/content/energia/consumo-calculo";
import { cn } from "@/lib/cn";
import { trackConsumo } from "./analytics";
import { CAMPO_EN_FRASE } from "./campoEnFrase";
import { numero } from "./formato";

// <ConsumoCalculadora />: a bill's kWh, its month and its province in, how far
// it is from an average home out.
//
// The average moves with the month, because the question a reader brings is «is
// this bill high?», and a January bill held against a yearly average says
// «high» to almost every home in the north.
//
// The first render is the same on server and client (no clock, no storage), so
// the static page carries a worked example.

const EJEMPLO = { kwh: "350", lugar: "buenos-aires", mes: 0 };

const entero = (v: number) => numero(v, "es");

export function CalculadoraConsumo({
  referencias,
  pais,
  anio,
  nota,
}: {
  referencias: readonly Referencia[];
  pais: Referencia;
  /** The year of the averages. */
  anio: number;
  nota: ReactNode;
}) {
  const [texto, setTexto] = useState(EJEMPLO.kwh);
  const [lugar, setLugar] = useState<string>(EJEMPLO.lugar);
  const [mes, setMes] = useState(EJEMPLO.mes);
  const [cubre, setCubre] = useState<Cubre>(1);

  const kwh = Number(texto.replace(/\D/g, ""));
  const elegida = referencias.find((r) => r.id === lugar) ?? pais;
  // Where nobody reported an average, the country's stands in.
  const base = elegida.kwhMes === null ? pais : elegida;
  const de = (r: Referencia) => esperado(r.kwhMes ?? 0, r.indice, mes, cubre);
  const promedio = de(base);
  const dif = Math.round(diferencia(kwh, promedio));
  const veces = kwh / promedio;
  const cuando = periodo(mes, cubre);

  const barras = [
    { id: "casa", nombre: "Tu factura", kwh, propia: true },
    { id: base.id, nombre: base.nombre, kwh: promedio, propia: false },
    ...(base === pais
      ? []
      : [{ id: "pais", nombre: pais.nombre, kwh: de(pais), propia: false }]),
  ];
  const mayor = Math.max(...barras.map((b) => b.kwh));

  return (
    <figure className="fd-card my-7 overflow-hidden">
      <div className="px-4 pt-5 pb-6 sm:px-7 sm:pt-6">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2 font-display text-[22px] leading-tight tracking-[-0.02em] sm:text-[27px]">
          <span>Consumí</span>
          <span className="inline-flex items-center gap-2">
            <input
              aria-label="Consumo de la factura, en kWh"
              inputMode="numeric"
              autoComplete="off"
              value={texto}
              onChange={(e) => {
                const digitos = e.target.value.replace(/\D/g, "").slice(0, 5);
                setTexto(digitos ? entero(Number(digitos)) : "");
              }}
              className={cn(
                CAMPO_EN_FRASE,
                "max-w-[8ch] min-w-[2.6ch] text-center",
              )}
            />
            <span>kWh</span>
          </span>
          <span className="inline-flex max-w-full min-w-0 items-center gap-2 sm:gap-3">
            <span>en</span>
            <select
              aria-label={cubre === 2 ? "Meses de consumo" : "Mes de consumo"}
              value={mes}
              onChange={(e) => {
                setMes(Number(e.target.value));
                trackConsumo("month", String(Number(e.target.value) + 1));
              }}
              className={cn(
                CAMPO_EN_FRASE,
                "fd-select max-w-full cursor-pointer pl-1",
              )}
            >
              {MESES_ANIO.map((_, i) => (
                <option key={i} value={i}>
                  {periodo(i, cubre)}
                </option>
              ))}
            </select>
          </span>
          <span className="inline-flex max-w-full min-w-0 items-center gap-2 sm:gap-3">
            <span>en</span>
            <select
              aria-label="Provincia"
              value={lugar}
              onChange={(e) => {
                setLugar(e.target.value);
                trackConsumo("place", e.target.value);
              }}
              className={cn(
                CAMPO_EN_FRASE,
                // The longest name has to fit a phone whole.
                "fd-select max-w-full cursor-pointer pl-1 text-[18px] sm:text-[27px]",
              )}
            >
              {referencias.map(({ id, nombre }) => (
                <option key={id} value={id}>
                  {nombre}
                </option>
              ))}
            </select>
          </span>
        </div>

        <div className="mt-5 flex flex-wrap items-center gap-x-3 gap-y-2">
          <span className="font-prose text-[13px] text-muted">
            La factura cubre
          </span>
          <SegmentedControl<Cubre>
            label="Meses que cubre la factura"
            size={36}
            value={cubre}
            onChange={(valor) => {
              setCubre(valor);
              trackConsumo("covers", String(valor));
            }}
            options={[
              { value: 1, label: "Un mes" },
              { value: 2, label: "Dos meses" },
            ]}
          />
        </div>
        <p className="m-0 mt-3 font-prose text-[13px] leading-[1.6] text-muted">
          Guiate por el período de consumo que figura en la factura, no por el
          vencimiento.
        </p>
      </div>

      <div
        aria-live="polite"
        className="border-t border-line bg-paper-tint px-4 py-6 sm:px-7"
      >
        {kwh > 0 ? (
          <>
            <p className="m-0 font-display text-[30px] leading-[1.1] font-medium tracking-[-0.03em] text-ink sm:text-[40px]">
              {Math.abs(dif) < MARGEN
                ? "En el promedio"
                : veces >= 2
                  ? `${veces.toLocaleString("es-AR", { maximumFractionDigits: 1 })} veces el promedio`
                  : `${entero(Math.abs(dif))}\u00a0% ${dif < 0 ? "menos" : "más"} que el promedio`}
            </p>
            <p className="m-0 mt-2.5 max-w-[62ch] font-prose text-[14px] leading-[1.6] text-ink/90">
              {elegida.kwhMes === null &&
                `La distribuidora de ${elegida.nombre} no informó sus datos en ${anio}, así que la comparación es con todo el país. `}
              {base.indice
                ? `En ${anio}, una casa promedio ${base.en} usaba unos ${entero(promedio)} kWh en ${cuando}.`
                : `En ${anio}, una casa promedio ${base.en} usaba unos ${entero(promedio)} kWh en ${cubre === 2 ? "dos meses" : "un mes"}. No hay datos para ajustarlo a la época del año.`}
            </p>
            <ul className="m-0 mt-5 grid list-none gap-3 p-0">
              {barras.map((b) => (
                <li key={b.id}>
                  <span className="flex items-baseline justify-between gap-3 font-prose text-[13px]">
                    <span className={b.propia ? "font-semibold" : "text-muted"}>
                      {b.nombre}
                    </span>
                    <span
                      className={cn(
                        "font-mono text-xs whitespace-nowrap tabular-nums",
                        b.propia ? "font-semibold text-ink" : "text-muted",
                      )}
                    >
                      {entero(b.kwh)} kWh
                    </span>
                  </span>
                  <span
                    aria-hidden
                    className={cn(
                      "mt-1 block h-3 rounded-[3px]",
                      b.propia ? "bg-accent" : "bg-[var(--energia-seq-4)]",
                    )}
                    style={{ width: `${Math.max(1, (b.kwh / mayor) * 100)}%` }}
                  />
                </li>
              ))}
            </ul>
          </>
        ) : (
          <p className="m-0 font-prose text-[15px] leading-[1.6] text-muted">
            Ingresá los kWh que figuran en la factura.
          </p>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 border-t border-line px-4 py-5 sm:px-7">
        <p className="m-0 max-w-[46ch] font-prose text-[13.5px] leading-[1.6] text-muted">
          Factura toma los kWh de tus boletas de luz en PDF y guarda el consumo
          de cada mes.
        </p>
        <Button
          href="/probar"
          variant="solid"
          size="lg"
          onClick={() => trackConsumo("cta", "probar")}
        >
          Probar con una factura
        </Button>
      </div>

      <figcaption className="border-t border-line px-4 py-3.5 font-prose text-xs leading-[1.6] text-muted sm:px-7">
        {nota}
      </figcaption>
    </figure>
  );
}
