import {
  EOLICA_FETCHED,
  EOLICA_POTENCIA_ANUAL,
  EOLICOS,
} from "@/content/energia/eolicos";
import {
  CifrasParques,
  HogaresDeParques,
  MensualParques,
  PotenciaParques,
  ProvinciasParques,
  TablaDeParques,
  type TipoParque,
} from "./ParquesFiguras";

// The figures of /energia/parques-eolicos.

const TIPO: TipoParque = {
  fuente: "eolica",
  nombre: { uno: "parque eólico", varios: "parques eólicos" },
  ella: "eólica",
  el: "eólico",
  parques: EOLICOS,
  potenciaAnual: EOLICA_POTENCIA_ANUAL,
  fetched: EOLICA_FETCHED,
  origenes:
    "las propias empresas, la Secretaría de Energía y Global Energy Monitor",
};

export const EolicaCifras = () => <CifrasParques tipo={TIPO} />;
export const EolicaProvincias = () => <ProvinciasParques tipo={TIPO} />;
export const EolicaMensual = () => <MensualParques tipo={TIPO} />;
export const EolicaPotencia = () => <PotenciaParques tipo={TIPO} />;
export const EolicaHogares = () => <HogaresDeParques tipo={TIPO} />;
export const EolicaTabla = () => <TablaDeParques tipo={TIPO} />;
