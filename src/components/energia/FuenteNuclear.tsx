import { NUCLEAR_MESES, NUCLEAR_URL } from "@/content/energia/nucleares";
import { mesLargo } from "./formato";

/** «Fuente: …», the line every figure of the nuclear page carries. Shared by
 * the calculator, which is client code. */
export function FuenteNuclear() {
  return (
    <>
      Fuente: elaboración de Factura sobre la base de{" "}
      <a
        href={NUCLEAR_URL}
        target="_blank"
        rel="noopener noreferrer"
        className="text-accent-text underline decoration-dotted underline-offset-[3px] hover:decoration-solid"
      >
        CAMMESA
      </a>
      , datos hasta {mesLargo(NUCLEAR_MESES[NUCLEAR_MESES.length - 1], "es")}.
    </>
  );
}
