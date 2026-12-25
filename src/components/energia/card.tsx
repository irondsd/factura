import { readFile } from "node:fs/promises";
import path from "node:path";
import { ImageResponse } from "next/og";
import {
  claseDe,
  CORTES_GWH,
  ULTIMO_INDICE,
  valorProvincia,
} from "@/content/energia/atlas";
import { CENTRALES } from "@/content/energia/centrales";
import geo from "@/content/energia/data/argentina-geo.json";
import type { Fuente } from "@/content/energia/fuentes";
import { PROVINCIA_IDS, type ProvinciaId } from "@/content/energia/provincias";
import { valoresAtlas } from "@/content/energia/textos";
import type { Locale } from "@/i18n/config";
import { getDictionary } from "@/i18n/dictionaries";

// The atlas's social card: the headline, the mix, and the map itself.
//
// Copied from globals.css, like the palette in `components/section/card.tsx`
// and for the same reason: satori resolves no CSS variables.
const SEQ = ["#f3eddd", "#e4d9c2", "#cfc1a5", "#b2a287", "#8f8069", "#665a48"];
const TINTA: Record<Fuente, string> = {
  termica: "#b5432a",
  hidro: "#2b6cb0",
  eolica: "#2a9d8f",
  nuclear: "#7b4bab",
  solar: "#d99a00",
  bio: "#6b8e23",
};

function mapaSvg(): string {
  const { minLon, maxLat, kx, ky } = geo.projection;
  const formas = geo.provincias as Record<ProvinciaId, string>;
  const provincias = PROVINCIA_IDS.map((id) => {
    const valor = valorProvincia(id, "demanda", ULTIMO_INDICE);
    const relleno =
      valor === null ? "#e2ddd0" : SEQ[claseDe(valor, CORTES_GWH)];
    return `<path d="${formas[id]}" fill="${relleno}" stroke="#fdfbf4" stroke-width="7"/>`;
  }).join("");
  const centrales = CENTRALES.filter((c) => (c.mw ?? 0) >= 20)
    .sort((a, b) => (b.mw ?? 0) - (a.mw ?? 0))
    .map((c) => {
      const x = (c.en[0] - minLon) * kx;
      const y = (maxLat - c.en[1]) * ky;
      return `<circle cx="${x.toFixed(0)}" cy="${y.toFixed(0)}" r="${(14 + Math.sqrt(c.mw ?? 0) * 1.5).toFixed(0)}" fill="${TINTA[c.fuente]}" stroke="#fdfbf4" stroke-width="5"/>`;
    })
    .join("");
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-60 -40 2120 4343">${provincias}${centrales}</svg>`;
}

export async function atlasCard(locale: Locale): Promise<Response> {
  const fuente = (archivo: string) =>
    readFile(path.join(process.cwd(), "src/assets/fonts", archivo));
  const [fraunces, plexMono, t] = await Promise.all([
    fuente("Fraunces-SemiBold.ttf"),
    fuente("IBMPlexMono-Medium.ttf"),
    getDictionary(locale),
  ]);
  const v = valoresAtlas(locale);
  const f = t.atlas.fuentes;
  const mapa = `data:image/svg+xml;base64,${Buffer.from(mapaSvg()).toString("base64")}`;

  return new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        justifyContent: "space-between",
        backgroundColor: "#f4efe3",
        color: "#211d16",
        padding: "56px 84px 56px 72px",
        fontFamily: "Fraunces",
      }}
    >
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          width: 740,
        }}
      >
        <div style={{ fontFamily: "Plex", fontSize: 25, color: "#a73412" }}>
          {t.atlas.page.eyebrow}
        </div>
        <div style={{ display: "flex", flexDirection: "column" }}>
          <div
            style={{ fontSize: 64, lineHeight: 1.1, letterSpacing: "-0.025em" }}
          >
            {t.atlas.page.title}
          </div>
          <div
            style={{
              marginTop: 34,
              display: "flex",
              fontFamily: "Plex",
              fontSize: 23,
              color: "#62594c",
            }}
          >
            {`${f.termica} ${v.termica} · ${f.hidro} ${v.hidro} · ${f.eolica} ${v.eolica}`}
          </div>
        </div>
        <div style={{ display: "flex", fontSize: 38 }}>
          Factura<span style={{ color: "#d9480f" }}>.</span>
        </div>
      </div>
      {/* eslint-disable-next-line @next/next/no-img-element, jsx-a11y/alt-text */}
      <img src={mapa} width={253} height={518} />
    </div>,
    {
      width: 1200,
      height: 630,
      fonts: [
        { name: "Fraunces", data: fraunces, weight: 600, style: "normal" },
        { name: "Plex", data: plexMono, weight: 500, style: "normal" },
      ],
    },
  );
}
