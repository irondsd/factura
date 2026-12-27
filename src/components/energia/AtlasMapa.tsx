import { DataFigure } from "@/components/figures/DataFigure";
import { CAMMESA_URL, ULTIMO_MES } from "@/content/energia/atlas";
import { CENTRALES, REGISTRO_URL } from "@/content/energia/centrales";
import type { Fuente } from "@/content/energia/fuentes";
import type { Locale } from "@/i18n/config";
import { getI18n } from "@/i18n/server";
import { Enlazada } from "./Enlazada";
import { mesLargo } from "./formato";
import { type FuenteConCapa, MapaAtlas } from "./MapaAtlas";

/** The atlas map with its source line: the front page's centrepiece, and
 * `<AtlasMapa fuente="nuclear" />` in the body of any page under it, opened on
 * that page's own source. */
export async function AtlasMapa({
  fuente,
  locale = "es",
}: {
  fuente?: Fuente;
  locale?: Locale;
}) {
  const { t } = await getI18n(locale);
  return (
    <DataFigure
      className="my-6"
      caption={
        <>
          <FuenteDatos locale={locale} /> {t.atlas.page.mapGeo}
        </>
      }
    >
      <MapaAtlas
        centrales={CENTRALES}
        copy={{ fuentes: t.atlas.fuentes, map: t.atlas.map }}
        locale={locale}
        fuente={fuente}
        capaFuente={
          fuente && fuente in t.atlas.map.sourceLayers
            ? (fuente as FuenteConCapa)
            : undefined
        }
      />
    </DataFigure>
  );
}

/** «Fuente: elaboración de Factura…», the line every figure of the atlas
 * carries, with both originals linked. */
export async function FuenteDatos({ locale }: { locale: Locale }) {
  const { t } = await getI18n(locale);
  const p = t.atlas.page;
  return (
    <Enlazada
      texto={p.source}
      partes={{
        cammesa: { texto: p.sourceCammesa, href: CAMMESA_URL },
        registro: { texto: p.sourceRegistry, href: REGISTRO_URL },
        hasta: { texto: mesLargo(ULTIMO_MES, locale) },
      }}
    />
  );
}
