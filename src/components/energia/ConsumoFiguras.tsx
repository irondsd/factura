import { Cifras } from "@/components/figures/Cifras";
import { DataFigure } from "@/components/figures/DataFigure";
import { MapaArgentina } from "@/components/maps/MapaArgentina";
import { escala, vistaProvincias } from "@/components/sociedad/tabla";
import { CAMMESA_URL } from "@/content/energia/atlas";
import {
  ANUARIO_URL,
  CONSUMO,
  CONSUMO_ANIO,
  CONSUMO_PAIS,
  CONSUMO_RECIENTE,
  ESTACION,
  ESTACION_ANIOS,
  REFERENCIA_PAIS,
  REFERENCIAS,
} from "@/content/energia/consumo";
import { CalculadoraConsumo, EstacionConsumo } from "./ConsumoCliente";
import { numero } from "./formato";

// The figures of /energia/consumo-por-provincia. Which source each number comes
// from, and why there are two: the header of `content/energia/consumo.ts`.

const kwh = (v: number) => `${numero(v, "es")}\u00a0kWh`;

function Enlace({ href, children }: { href: string; children: string }) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className="text-accent-text underline decoration-dotted underline-offset-[3px] hover:decoration-solid"
    >
      {children}
    </a>
  );
}

const Anuario = () => (
  <Enlace href={ANUARIO_URL}>{`Secretaría de Energía, ${CONSUMO_ANIO}`}</Enlace>
);

/** <ConsumoCifras />: the country's average and the two newer ones. */
export function ConsumoCifras() {
  const { edenor, caba } = CONSUMO_RECIENTE;
  return (
    <Cifras
      datos={[
        {
          titulo: `Todo el país, ${CONSUMO_ANIO}`,
          valor: kwh(CONSUMO_PAIS),
          detalle:
            "Por casa y por mes. Es el último dato oficial que cubre todas las provincias.",
        },
        {
          titulo: `Zona de Edenor, ${edenor.anio}`,
          valor: kwh(edenor.kwhMes),
          detalle: `Norte y oeste del Gran Buenos Aires y norte de la Ciudad. En ${edenor.antes.anio} eran ${kwh(edenor.antes.kwhMes)}.`,
        },
        {
          titulo: `Ciudad de Buenos Aires, ${caba.anio}`,
          valor: kwh(caba.kwhMes),
          detalle: "Por casa y por mes, con los datos del instituto porteño.",
        },
      ]}
      fuente={
        <>
          Consumo facturado a hogares, dividido por la cantidad de usuarios
          residenciales. Cálculo de Factura con datos de <Anuario />,{" "}
          <Enlace href={edenor.url}>Edenor</Enlace> e{" "}
          <Enlace href={caba.url}>IDECBA</Enlace>.
        </>
      }
    />
  );
}

/** <ConsumoCalculadora />: a bill against the average home of its province. */
export function ConsumoCalculadora() {
  return (
    <CalculadoraConsumo
      referencias={REFERENCIAS}
      pais={REFERENCIA_PAIS}
      anio={CONSUMO_ANIO}
      nota={
        <>
          Promedio por casa: <Anuario />. Ajuste por mes: demanda residencial de{" "}
          <Enlace href={CAMMESA_URL}>CAMMESA</Enlace>, {ESTACION_ANIOS}. Cálculo
          de Factura.
        </>
      }
    />
  );
}

/** <ConsumoMapa />: the 24 jurisdictions, map and ranking. */
export function ConsumoMapa() {
  const clases = escala([210, 240, 270, 300, 350], " kWh");
  return (
    <DataFigure
      note={
        <>
          Fuente: cálculo de Factura con datos de <Anuario />. El promedio del
          país incluye las estimaciones oficiales de Corrientes y Formosa.
        </>
      }
    >
      <MapaArgentina
        title="Consumo de luz por casa y por mes"
        dimensions={[]}
        initial={{}}
        views={{
          "": vistaProvincias(CONSUMO, {
            valor: (p) => p.kwhMes,
            escribir: kwh,
            columna: "Por mes",
            pais: kwh(CONSUMO_PAIS),
            note: "Corrientes y Formosa van sin dato porque sus distribuidoras no informaron ese año.",
            clases,
          }),
        }}
        breaks={clases.breaks!}
        legend={clases.legend!}
        noDataLabel="Sin dato"
        dataDate={`Datos de ${CONSUMO_ANIO}`}
        columns={{ region: "Jurisdicción", value: "Por mes" }}
        ariaLabel="Mapa de la Argentina con el consumo de luz por casa en cada provincia. La tabla de abajo tiene los mismos números."
      />
    </DataFigure>
  );
}

/** <ConsumoEstacional />: two provinces, month by month. */
export function ConsumoEstacional() {
  return (
    <DataFigure
      note={
        <>
          Cada mes contra el mes promedio de la misma provincia, de{" "}
          {ESTACION_ANIOS}. Fuente: cálculo de Factura con la demanda
          residencial de <Enlace href={CAMMESA_URL}>CAMMESA</Enlace>, que junta
          la Ciudad con la provincia de Buenos Aires y no incluye Tierra del
          Fuego.
        </>
      }
    >
      <EstacionConsumo
        titulo="Cuánto cambia el consumo según el mes"
        provincias={ESTACION}
        inicial={["chaco", "chubut"]}
      />
    </DataFigure>
  );
}
