import type { Metadata } from "next";
import { AtlasCta } from "@/components/energia/AtlasCta";
import { SectionIndex } from "@/components/section/SectionIndex";
import { estadisticas } from "@/content/sections";
import { sectionIndexMetadata } from "@/i18n/metadata";
import { spanishIndexParams } from "@/i18n/routing";

// Spanish-only: prerender /es alone, never an English 404 (see
// `spanishIndexParams`).
export const dynamicParams = false;
export const generateStaticParams = spanishIndexParams;

// The /estadisticas index. Everything structural — the breadcrumb, the row
// list, the CollectionPage markup — is `<SectionIndex />`, shared with
// /investigaciones. What is here is the copy, which is the only part of an index
// that is the section's own.

const TITLE = "Estadísticas de precios y servicios en Argentina";
const DESCRIPTION =
  "Datos oficiales sobre lo que cuesta mantener un hogar en Argentina: inflación de vivienda, agua, luz y gas por región, en series mensuales actualizadas.";
const INTRO =
  "Series de datos públicos sobre los precios del hogar, ordenadas y graficadas para que se puedan leer de un vistazo. Cada página cita su fuente y se actualiza cuando el organismo publica el dato nuevo.";

export function generateMetadata(): Metadata {
  return sectionIndexMetadata({
    id: estadisticas.id,
    title: TITLE,
    description: DESCRIPTION,
  });
}

export default function EstadisticasIndexPage() {
  return (
    <SectionIndex
      section={estadisticas}
      title={TITLE}
      description={DESCRIPTION}
      intro={INTRO}
      insightsTitle="Datos clave de las estadísticas de Argentina | 2026"
      closing={{
        // The pitch this section earns: every page above is somebody else's
        // series, and the account turns your own bills into one.
        title: "La misma cuenta, con tus números",
        body: (
          <>
            Cada página de aquí arriba mide un promedio: de un país, de una
            región, de un barrio. Factura hace lo mismo con lo que pagas tú —
            subes el PDF de tus boletas de luz, gas y agua y se arma tu serie
            mes a mes, en pesos y en dólares, para poner al lado de estas.
          </>
        ),
      }}
    >
      <AtlasCta locale="es" placement="statistics" className="mt-10" />
    </SectionIndex>
  );
}
