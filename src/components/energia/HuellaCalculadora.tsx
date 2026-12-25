"use client";

import { useState } from "react";
import { Button } from "@/components/ui";
import { SegmentedControl } from "@/components/ui/SegmentedControl";
import {
  type Cubre,
  EMISIONES,
  FACTOR_MAX,
  ULTIMO_EMISION,
  VENTANAS,
  type Ventana,
  extremos,
  factorDe,
  kgCO2,
  mismoMes,
  ventanaDe,
} from "@/content/energia/emision";
import { cn } from "@/lib/cn";
import { trackHuella } from "./analytics";
import { mesLargo, numero } from "./formato";
import { FuenteEmision } from "./FuenteEmision";

// <HuellaCalculadora />: a bill's kWh and month in, kilograms of CO₂ out.
//
// The chart under the result is not a picture of the answer, it is the second
// way in: every bar is the same bill in another month, and pressing one picks
// that month. That is the whole point of the page (the grid gets cleaner and
// dirtier through the year), so the comparison is always on screen.
//
// Everything it knows is `emision.ts`; a new month in the data is a new option
// and a new bar with no change here. Bar heights come from the factor alone,
// against the highest month of the whole series: typing other kWh moves the
// numbers and never the shape, and a year can be compared with another by eye.
//
// The first render is the same on server and client (no clock, no storage), so
// the static page carries a worked example.

const EJEMPLO_KWH = "231";
/** Pixels of the tallest bar in the series. */
const ALTO = 180;

const uno = (v: number) => numero(v, "es", 1);
/** A decimal while it means something; none on a bill of thousands of kWh. */
const kilos = (v: number) => numero(v, "es", v >= 1000 ? 0 : 1);
const largo = (i: number) => mesLargo(EMISIONES[i].mes, "es");
const nombre = (i: number) => largo(i).split(" ")[0];

/** "noviembre de 2026", "octubre y noviembre de 2026", "diciembre de 2025 y
 * enero de 2026". */
function periodo(i: number, cubre: Cubre): string {
  if (cubre === 1 || i === 0) return largo(i);
  const mismoAnio =
    EMISIONES[i].mes.slice(0, 4) === EMISIONES[i - 1].mes.slice(0, 4);
  return `${mismoAnio ? nombre(i - 1) : largo(i - 1)} y ${largo(i)}`;
}

const ANIOS = [
  ...new Set(EMISIONES.map(({ mes }) => mes.slice(0, 4))),
].reverse();

/** The two fields sit inside a sentence, so they drop the box and keep the
 * underline: enough to say «this can be changed» at the size of a headline. */
const CAMPO =
  "h-12 min-w-0 rounded-none border-0 border-b-2 border-accent bg-transparent font-display text-accent-text field-sizing-content focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-accent-text";

export function HuellaCalculadora() {
  const [texto, setTexto] = useState(EJEMPLO_KWH);
  const [mes, setMes] = useState(ULTIMO_EMISION);
  const [cubre, setCubre] = useState<Cubre>(1);
  const [ventana, setVentana] = useState<Ventana>(VENTANAS[0]);

  const kwh = Number(texto.replace(/\D/g, ""));
  const factor = factorDe(mes, cubre);
  const kg = kgCO2(kwh, factor);
  const { min, max } = extremos(ventana);
  const diferencia = (factor / EMISIONES[max].factor - 1) * 100;

  // A two-month bill needs a month before its last one.
  const elegir = (i: number, via: "select" | "chart") => {
    const valido = Math.max(cubre - 1, i);
    setMes(valido);
    if (!ventana.meses.includes(valido)) setVentana(ventanaDe(valido));
    trackHuella("month", via);
  };
  const cambiarCubre = (valor: Cubre) => {
    if (valor === cubre) return;
    setCubre(valor);
    if (valor === 2 && mes === 0) setMes(1);
    trackHuella("covers", String(valor));
  };
  const cambiarVentana = (id: string) => {
    const nueva = VENTANAS.find((v) => v.id === id);
    if (!nueva || nueva === ventana) return;
    setVentana(nueva);
    if (!nueva.meses.includes(mes)) {
      setMes(Math.max(cubre - 1, mismoMes(mes, nueva)));
    }
    trackHuella("window", id);
  };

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
                const digitos = e.target.value.replace(/\D/g, "").slice(0, 6);
                setTexto(digitos ? numero(Number(digitos), "es") : "");
              }}
              className={cn(CAMPO, "max-w-[8ch] min-w-[2.6ch] text-center")}
            />
            <span>kWh</span>
          </span>
          <span className="inline-flex max-w-full min-w-0 items-center gap-2 sm:gap-3">
            <span>en</span>
            <select
              aria-label={
                cubre === 2
                  ? "Meses de consumo"
                  : "Mes de consumo de la factura"
              }
              value={mes}
              onChange={(e) => elegir(Number(e.target.value), "select")}
              className={cn(
                CAMPO,
                "fd-select max-w-full cursor-pointer pl-1",
                cubre === 2 && "text-[18px] sm:text-[25px]",
              )}
            >
              {ANIOS.map((anio) => (
                <optgroup key={anio} label={anio}>
                  {EMISIONES.map((fila, i) => ({ fila, i }))
                    .filter(
                      ({ fila, i }) =>
                        fila.mes.startsWith(anio) && i >= cubre - 1,
                    )
                    .reverse()
                    .map(({ i }) => (
                      <option key={i} value={i}>
                        {periodo(i, cubre)}
                      </option>
                    ))}
                </optgroup>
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
            onChange={cambiarCubre}
            options={[
              { value: 1, label: "Un mes" },
              { value: 2, label: "Dos meses" },
            ]}
          />
        </div>
        <p className="m-0 mt-3 font-prose text-[13px] leading-[1.6] text-muted">
          {cubre === 2
            ? "Repartimos los kWh en partes iguales entre los dos meses. Guiate por el período de consumo, no por el vencimiento."
            : "Guiate por el período de consumo que figura en la factura, no por el vencimiento."}
        </p>
      </div>

      <div
        aria-live="polite"
        className="border-t border-line bg-paper-tint px-4 py-6 sm:px-7"
      >
        {kwh > 0 ? (
          <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-4">
            <p className="m-0 flex items-baseline gap-2.5 whitespace-nowrap">
              <strong
                className={cn(
                  "font-display leading-[0.9] font-medium tracking-[-0.045em] text-ink sm:text-[84px]",
                  kg >= 1000 ? "text-[46px]" : "text-[68px]",
                )}
              >
                {kilos(kg)}
              </strong>
              <span className="font-display text-[22px] text-ink">
                kg de CO₂
              </span>
            </p>
            <div className="max-w-[34ch] font-prose text-[14px] leading-[1.6] text-ink/90">
              <p className="m-0">
                {Math.abs(diferencia) < 0.5
                  ? `${largo(max)[0].toUpperCase()}${largo(max).slice(1)} fue el mes con más CO₂ por kWh del período.`
                  : `${numero(Math.abs(diferencia), "es")}\u00a0% ${diferencia < 0 ? "menos" : "más"} que la misma factura en ${largo(max)}, el mes con más CO₂.`}
              </p>
              <p className="m-0 mt-1 font-mono text-xs text-muted">
                {texto} kWh × {uno(factor)} g ÷ 1.000
              </p>
            </div>
          </div>
        ) : (
          <p className="m-0 font-prose text-[15px] leading-[1.6] text-muted">
            Ingresá los kWh que figuran en la factura.
          </p>
        )}
      </div>

      <div className="border-t border-line px-4 pt-5 pb-5 sm:px-7">
        <div className="mb-1 flex flex-wrap items-center justify-between gap-3">
          <h3 className="m-0 font-prose text-sm font-medium text-ink">
            La misma factura en cada mes{" "}
            <span className="font-normal text-muted">(kg de CO₂)</span>
          </h3>
          <SegmentedControl
            label="Meses que muestra el gráfico"
            size={34}
            value={ventana.id}
            onChange={cambiarVentana}
            options={VENTANAS.map(({ id }) => ({
              value: id,
              label: id === "ultimos" ? "Últimos 12" : id,
              ariaLabel: id === "ultimos" ? "Últimos 12 meses" : undefined,
            }))}
          />
        </div>
        <div
          role="group"
          aria-label="La misma factura en cada mes"
          className="flex gap-1 sm:gap-2"
        >
          {ventana.meses.map((i, posicion) => (
            <Barra
              key={i}
              i={i}
              kwh={kwh}
              elegido={i === mes || (cubre === 2 && i === mes - 1)}
              extremo={i === min ? "mín" : i === max ? "máx" : null}
              anio={posicion === 0 || EMISIONES[i].mes.endsWith("-01")}
              onClick={() => elegir(i, "chart")}
            />
          ))}
        </div>
        <p className="m-0 mt-2 font-prose text-[13px] leading-[1.6] text-muted">
          Tocá un mes para calcular la factura con su factor.
        </p>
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
          onClick={() => trackHuella("cta", "probar")}
        >
          Probar con una factura
        </Button>
      </div>

      <figcaption className="border-t border-line px-4 py-3.5 font-prose text-xs leading-[1.6] text-muted sm:px-7">
        <FuenteEmision /> No incluye las pérdidas de la red de distribución.
      </figcaption>
    </figure>
  );
}

/** One month of the same bill. */
function Barra({
  i,
  kwh,
  elegido,
  extremo,
  anio,
  onClick,
}: {
  i: number;
  kwh: number;
  elegido: boolean;
  extremo: "mín" | "máx" | null;
  /** Print the year under this one. */
  anio: boolean;
  onClick: () => void;
}) {
  const { mes, factor } = EMISIONES[i];
  const kg = kgCO2(kwh, factor);
  return (
    <button
      type="button"
      aria-pressed={elegido}
      aria-label={`${largo(i)}: ${kilos(kg)} kg de CO₂, ${uno(factor)} g por kWh${extremo ? `, ${extremo === "mín" ? "el mínimo" : "el máximo"}` : ""}`}
      title={`${largo(i)}: ${uno(factor)} g de CO₂ por kWh`}
      onClick={onClick}
      className="group flex min-w-0 flex-1 cursor-pointer flex-col items-stretch rounded-sm border-0 bg-transparent p-0"
    >
      <span className="flex flex-col justify-end" style={{ height: ALTO + 40 }}>
        <span
          className={cn(
            "mb-1 text-center font-prose text-[11px] leading-tight",
            elegido ? "font-medium text-accent-text" : "text-muted",
          )}
        >
          {extremo && <span className="block">{extremo}</span>}
          {/* Twelve numbers do not fit across a phone: there, the result
              above says the chosen one and the bars say the rest. */}
          {kwh > 0 && (
            <span
              className={cn(
                "font-mono tabular-nums max-sm:hidden",
                kwh * FACTOR_MAX >= 1e7 && "hidden",
              )}
            >
              {numero(kg, "es", kwh * FACTOR_MAX >= 1e5 ? 0 : 1)}
            </span>
          )}
        </span>
        <span
          className={cn(
            "block rounded-t-[4px] transition-colors",
            elegido
              ? "bg-accent"
              : "bg-[var(--energia-seq-3)] group-hover:bg-[var(--energia-seq-4)]",
          )}
          style={{ height: Math.round((factor / FACTOR_MAX) * ALTO) }}
        />
      </span>
      <span
        className={cn(
          "border-t border-line pt-1.5 text-center font-prose text-[11px] sm:text-xs",
          elegido ? "font-medium text-accent-text" : "text-muted",
        )}
      >
        {nombre(i).slice(0, 3)}
        <span className="block font-mono text-[10px] font-normal text-muted">
          {anio ? mes.slice(0, 4) : "\u00a0"}
        </span>
      </span>
    </button>
  );
}
