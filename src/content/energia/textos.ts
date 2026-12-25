import "server-only";
import {
  diaLargo,
  mesLargo,
  mw,
  numero,
  pct,
  twh,
} from "@/components/energia/formato";
import type { Locale } from "@/i18n/config";
import {
  ATLAS_FETCHED,
  DEMANDA,
  DEMANDA_TIPO,
  EXPORTACION,
  GENERACION,
  IMPORTACION,
  INICIO_12,
  POTENCIA_TOTAL,
  RENOVABLE_CON_HIDRO_PCT,
  RENOVABLE_LEY_PCT,
  TABLA_PROVINCIAS,
  ULTIMO_MES,
  doceMeses,
  pctAnual,
  pctFuente,
} from "./atlas";
import { COBERTURA } from "./centrales";
import { nombreProvincia } from "./provincias";

/** Every value the atlas's prose can name. The dictionary writes `{termica}`
 * and never a number, so a monthly import moves the sentence with the data —
 * including which province comes first, which is why the rankings are here as
 * names and not in the text. */
export function valoresAtlas(locale: Locale): Record<string, string> {
  const demanda = doceMeses(DEMANDA);
  const p = (v: number) => pct(v, locale);
  const porBalance = [...TABLA_PROVINCIAS].sort(
    (a, b) => b.balance - a.balance,
  );
  const [mayor] = TABLA_PROVINCIAS;
  const primera = porBalance[0];
  const ultima = porBalance[porBalance.length - 1];
  const conector = locale === "en" ? "to" : "a";
  return {
    periodo: `${mesLargo(INICIO_12, locale)} ${conector} ${mesLargo(ULTIMO_MES, locale)}`,
    hasta: mesLargo(ULTIMO_MES, locale),
    importado: diaLargo(ATLAS_FETCHED, locale),
    demanda: twh(demanda, locale),
    generacion: twh(doceMeses(GENERACION), locale),
    importacion: twh(doceMeses(IMPORTACION), locale),
    exportacion: twh(doceMeses(EXPORTACION), locale),
    termica: p(pctFuente("termica")),
    hidro: p(pctFuente("hidro")),
    eolica: p(pctFuente("eolica")),
    nuclear: p(pctFuente("nuclear")),
    solar: p(pctFuente("solar")),
    bio: p(pctFuente("bio")),
    termicaN: numero(pctFuente("termica"), locale),
    hidroN: numero(pctFuente("hidro"), locale),
    eolicaN: numero(pctFuente("eolica"), locale),
    eolica2023: p(pctAnual("eolica", "2023")),
    solar2023: p(pctAnual("solar", "2023")),
    renovableLey: p(RENOVABLE_LEY_PCT),
    renovableConHidro: p(RENOVABLE_CON_HIDRO_PCT),
    residencial: p((doceMeses(DEMANDA_TIPO.residencial) / demanda) * 100),
    demandaMayor: nombreProvincia(mayor.id, locale),
    demandaMayorPct: p((mayor.demanda / demanda) * 100),
    balanceMayor: nombreProvincia(primera.id, locale),
    balanceMayorPct: p(primera.balance),
    balanceMenor: nombreProvincia(ultima.id, locale),
    balanceMenorPct: p(ultima.balance),
    potencia: mw(POTENCIA_TOTAL, locale),
    centrales: numero(COBERTURA.total, locale),
    sinPotencia: numero(COBERTURA.sinPotencia, locale),
    sinUbicacion: numero(COBERTURA.sinUbicacion, locale),
    sinUbicacionMw: mw(Math.round(COBERTURA.sinUbicacionMw), locale),
  };
}
