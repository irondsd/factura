import type { CSSProperties } from "react";
import { INICIO_12, MEZCLA, ULTIMO_MES } from "@/content/energia/atlas";
import {
  CTA_MAP_VIEWBOX,
  CTA_PLANTS,
  CTA_PROVINCES,
  CTA_TOP_RESIDENTIAL,
} from "@/content/energia/cta-map";
import { PAGINAS } from "@/content/energia/paginas";
import type { Locale } from "@/i18n/config";
import { localizedHref } from "@/i18n/routing";
import { getI18n } from "@/i18n/server";
import { AtlasCtaLink } from "./AtlasCtaLink";
import { paginasPublicadas } from "./AtlasNav";
import { mesCorto, pct } from "./formato";
import styles from "./atlas-cta.module.css";

const CONSUMPTION_SLUG = PAGINAS.find(({ id }) => id === "consumo")!.slug;

type Props = {
  className?: string;
} & (
  | { placement: "homepage" | "statistics"; locale: Locale }
  | { placement: "guide" | "provider" }
);

export async function AtlasCta(props: Props) {
  const { placement, className } = props;
  const large = "locale" in props;
  const locale = large ? props.locale : "es";
  const [{ t }, published] = await Promise.all([
    getI18n(locale),
    large ? undefined : paginasPublicadas(),
  ]);
  const copy = large ? t.atlas.cta.large : t.atlas.cta.medium;
  const href = published?.has(CONSUMPTION_SLUG)
    ? `/energia/${CONSUMPTION_SLUG}`
    : localizedHref("/energia", locale);

  return (
    <AtlasCtaLink
      href={href}
      size={large ? "large" : "medium"}
      placement={placement}
      className={className}
    >
      <div className={styles.copy}>
        <h2>{copy.title}</h2>
        <p>{copy.body}</p>
        <span className={styles.action}>
          {large || published?.has(CONSUMPTION_SLUG)
            ? copy.action
            : t.atlas.cta.large.action}{" "}
          <span aria-hidden="true">→</span>
        </span>
      </div>
      <svg aria-hidden="true" viewBox={CTA_MAP_VIEWBOX} className={styles.map}>
        {CTA_PROVINCES.map(({ id, path }) => (
          <path
            key={id}
            d={path}
            fill={!large && CTA_TOP_RESIDENTIAL.has(id) ? "#f3a86b" : "#33514f"}
            stroke="#95aaa0"
            strokeWidth="0.55"
            strokeLinejoin="round"
          />
        ))}
        {large &&
          CTA_PLANTS.map(({ source, plants }, index) => (
            <g
              key={source}
              data-atlas-source={source}
              data-color={source}
              style={{ "--sequence": index } as CSSProperties}
            >
              {plants.map(({ id, x, y, radius }) => (
                <circle key={id} cx={x} cy={y} r={radius} fill="currentColor" />
              ))}
            </g>
          ))}
      </svg>
      {large && (
        <div className={styles.mix}>
          <p className={styles.mixTitle}>{t.atlas.cta.mix}</p>
          <p className={styles.period}>
            {mesCorto(INICIO_12, locale)} – {mesCorto(ULTIMO_MES, locale)}
          </p>
          <div className={styles.stack} aria-hidden="true">
            {MEZCLA.map(({ fuente, pct: share }) => (
              <span
                key={fuente}
                data-color={fuente}
                style={{ flexGrow: share }}
              />
            ))}
          </div>
          <ul className={styles.legend}>
            {MEZCLA.map(({ fuente, pct: share }) => (
              <li key={fuente} data-atlas-legend={fuente}>
                <span
                  className={styles.key}
                  data-color={fuente}
                  aria-hidden="true"
                />
                <span>{t.atlas.fuentes[fuente]}</span>
                <span>{pct(share, locale, 1)}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
      {!large && (
        <span className="sr-only">{t.atlas.cta.medium.mapDescription}</span>
      )}
    </AtlasCtaLink>
  );
}
