import { CAMMESA_EMISION_URL, EMISIONES } from "@/content/energia/emision";
import { mesLargo } from "./formato";

/** «Fuente: …», the line every figure of the CO₂ page carries. Shared by the
 * calculator, which is client code, so it reads only `emision.ts`. */
export function FuenteEmision() {
  return (
    <>
      Fuente: elaboración de Factura sobre la base del factor de emisión de{" "}
      <a
        href={CAMMESA_EMISION_URL}
        target="_blank"
        rel="noopener noreferrer"
        className="text-accent-text underline decoration-dotted underline-offset-[3px] hover:decoration-solid"
      >
        CAMMESA
      </a>
      , datos hasta {mesLargo(EMISIONES[EMISIONES.length - 1].mes, "es")}.
    </>
  );
}
