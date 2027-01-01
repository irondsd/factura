import { DataFigure } from "@/components/figures/DataFigure";
import { type DataColumn, DataTable } from "@/components/figures/DataTable";
import { DISTRIBUIDA } from "@/content/energia/generacion-distribuida";
import {
  SOLAR_FETCHED,
  SOLAR_POTENCIA_ANUAL,
  SOLARES,
} from "@/content/energia/solares";
import { mesLargo, mw, numero, pct } from "./formato";
import {
  TARJETA,
  CifrasParques,
  HogaresDeParques,
  MensualParques,
  PotenciaParques,
  ProvinciasParques,
  TablaDeParques,
  type TipoParque,
} from "./ParquesFiguras";

// The figures of /energia/parques-solares.

const TIPO: TipoParque = {
  fuente: "solar",
  nombre: { uno: "parque solar", varios: "parques solares" },
  ella: "solar",
  el: "solar",
  parques: SOLARES,
  potenciaAnual: SOLAR_POTENCIA_ANUAL,
  fetched: SOLAR_FETCHED,
  origenes: "las propias empresas, la prensa y la Secretaría de Energía",
};

export const SolarCifras = () => <CifrasParques tipo={TIPO} />;
export const SolarProvincias = () => <ProvinciasParques tipo={TIPO} />;
export const SolarMensual = () => <MensualParques tipo={TIPO} />;
export const SolarPotencia = () => <PotenciaParques tipo={TIPO} />;
export const SolarHogares = () => <HogaresDeParques tipo={TIPO} />;
export const SolarTabla = () => <TablaDeParques tipo={TIPO} />;

type Jurisdiccion = (typeof DISTRIBUIDA.jurisdicciones)[number];

const DISTRIBUIDA_COLUMNAS: DataColumn<Jurisdiccion>[] = [
  {
    header: "Provincia",
    rowHeader: true,
    cellClassName: "pr-3 text-left font-semibold",
    cell: (j) => j.nombre,
  },
  {
    header: "Usuarios-generadores",
    numeric: true,
    cell: (j) => numero(j.usuarios, "es"),
  },
  {
    header: "Potencia",
    numeric: true,
    headClassName: "pl-3",
    cellClassName: "pl-3 whitespace-nowrap",
    cell: (j) => mw(j.kw / 1000, "es"),
  },
  {
    header: "Parte del total",
    numeric: true,
    headClassName: "pl-3",
    cellClassName: "pl-3 whitespace-nowrap",
    cell: (j) => pct((j.kw / DISTRIBUIDA.total.kw) * 100, "es", 1),
  },
];

/** <SolarDistribuida />: who generates at home or at work, by province. Not
 * CAMMESA's, and in none of the figures above it. */
export function SolarDistribuida() {
  const { total, jurisdicciones, period, reportsUrl } = DISTRIBUIDA;
  return (
    <DataFigure
      className={TARJETA}
      header={{
        title: `${numero(total.usuarios, "es")} usuarios-generadores, ${mw(total.kw / 1000, "es")}`,
        subtitle: `Hogares, comercios, industrias y organismos conectados con la Ley 27.424, a ${mesLargo(period, "es")}`,
      }}
      note={
        <>
          Incluye todas las fuentes renovables, no solo paneles solares. Las
          provincias que no figuran no tienen distribuidoras inscriptas en la
          plataforma nacional. Fuente:{" "}
          <a
            href={reportsUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="text-accent-text underline decoration-dotted underline-offset-[3px] hover:decoration-solid"
          >
            Secretaría de Energía
          </a>
          , reporte de {mesLargo(period, "es")}.
        </>
      }
    >
      <div className="overflow-x-auto">
        <DataTable
          className="min-w-[460px]"
          rows={jurisdicciones}
          rowKey={(j) => j.nombre}
          columns={DISTRIBUIDA_COLUMNAS}
        />
      </div>
    </DataFigure>
  );
}
