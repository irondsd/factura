"use client";

import { useState } from "react";
import { SegmentedControl } from "@/components/ui/SegmentedControl";
import {
  NUCLEARES,
  NUCLEAR_MESES,
  NUCLEAR_MWH12,
  type NuclearId,
} from "@/content/energia/nucleares";
import { trackHogares } from "./analytics";
import { CalculadoraHogares } from "./CalculadoraHogares";
import { mesLargo } from "./formato";
import { FuenteNuclear } from "./FuenteNuclear";

// <NuclearHogares />: a year of a nuclear plant's generation, in homes.

type Opcion = NuclearId | "todas";

const PERIODO = `${mesLargo(NUCLEAR_MESES[NUCLEAR_MESES.length - 12], "es")} a ${mesLargo(NUCLEAR_MESES[NUCLEAR_MESES.length - 1], "es")}`;

export function NuclearHogares() {
  const [opcion, setOpcion] = useState<Opcion>("todas");
  const central = NUCLEARES.find((c) => c.id === opcion);

  return (
    <CalculadoraHogares
      titulo="Central"
      control={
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
      }
      mwh12={central ? central.mwh12 : NUCLEAR_MWH12}
      generaron={`${central ? `generó ${central.nombre}` : "generaron las tres"} de ${PERIODO}`}
      sinGenerar={`${central?.nombre} no generó electricidad de ${PERIODO}, así que no hay equivalencia para calcular.`}
      nota={<FuenteNuclear />}
    />
  );
}
