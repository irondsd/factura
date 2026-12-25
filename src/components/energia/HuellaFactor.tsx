import {
  EMISIONES,
  EMISION_FETCHED,
  FACTOR_12,
  ULTIMO_EMISION,
} from "@/content/energia/emision";
import { diaLargo, mesLargo, numero } from "./formato";

/** <HuellaFactor />: the answer to «cuántos gramos de CO₂ por kWh», as text,
 * at the top of the page and dated. */
export function HuellaFactor() {
  const actual = EMISIONES[ULTIMO_EMISION];
  const haceUnAnio = EMISIONES[ULTIMO_EMISION - 12];
  const cambio = (actual.factor / haceUnAnio.factor - 1) * 100;
  const datos = [
    {
      titulo: mesLargo(actual.mes, "es"),
      valor: numero(actual.factor, "es", 0),
      detalle: "g de CO₂ por kWh, el último mes publicado",
      principal: true,
    },
    {
      titulo: "últimos 12 meses",
      valor: numero(FACTOR_12, "es", 0),
      detalle: "g de CO₂ por kWh, en promedio",
    },
    {
      titulo: "contra un año antes",
      valor: `${cambio < 0 ? "−" : "+"}${numero(Math.abs(cambio), "es", 0)}\u00a0%`,
      detalle: `${numero(haceUnAnio.factor, "es", 0)} g en ${mesLargo(haceUnAnio.mes, "es")}`,
    },
  ];
  return (
    <figure className="my-7">
      <dl className="m-0 grid grid-cols-1 gap-px overflow-hidden rounded-panel border border-line bg-line sm:grid-cols-3">
        {datos.map(({ titulo, valor, detalle, principal }) => (
          <div key={titulo} className="bg-card px-4 py-3.5">
            <dt className="font-prose text-xs font-medium text-muted first-letter:uppercase">
              {titulo}
            </dt>
            <dd className="m-0 mt-1.5">
              <span
                className={`font-display text-[34px] leading-none font-medium tracking-[-0.03em] ${principal ? "text-accent-text" : "text-ink"}`}
              >
                {valor}
              </span>
              <span className="mt-1.5 block font-prose text-xs leading-[1.5] text-muted">
                {detalle}
              </span>
            </dd>
          </div>
        ))}
      </dl>
      <figcaption className="mt-2.5 font-prose text-xs text-muted">
        Datos de CAMMESA, actualizados el{" "}
        <time dateTime={EMISION_FETCHED}>
          {diaLargo(EMISION_FETCHED, "es")}
        </time>
        .
      </figcaption>
    </figure>
  );
}
