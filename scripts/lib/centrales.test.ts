import { describe, expect, it } from "vitest";
import {
  AGREGADAS,
  buildCentrales,
  completar,
  nombreCentral,
  parseCsv,
} from "./centrales";

const HEADER =
  "nombre,central,tecnologia,provincia,potencia_instalada_mw,sistema,geojson";
const row = ({
  nombre = "P.E. LOMA LARGA",
  central = "LARGEO",
  tecnologia = "EOL",
  provincia = "CORDOBA",
  mw = "50",
  sistema = "SADI",
  en = [-64.2, -31.4],
} = {}) =>
  `${nombre},${central},"${tecnologia}",${provincia},${mw},${sistema},"{""type"":""Point"",""coordinates"":[${en.join(",")}]}"`;
const csv = (...rows: string[]) => [HEADER, ...rows].join("\r\n");

describe("parseCsv", () => {
  it("keeps commas, quotes and line breaks inside a quoted field", () => {
    expect(parseCsv('a,b\r\n"x, ""y""\nz",2\r\n')).toEqual([
      { a: 'x, "y"\nz', b: "2" },
    ]);
  });
});

describe("nombreCentral", () => {
  it("drops the kind of plant and the auction, and stops shouting", () => {
    expect(nombreCentral("P.E. CAÑADON LEON", "")).toBe("Cañadón León");
    expect(nombreCentral("PARQUE SOLAR LOS TILOS MATER", "")).toBe("Los Tilos");
  });

  it("prefers the table when the code is known", () => {
    expect(nombreCentral("ENSE. BARRAGAN", "EBAR")).toBe("Ensenada Barragán");
  });

  it("leaves acronyms and roman numerals alone", () => {
    expect(nombreCentral("YPF RIO SECO III", "")).toBe("YPF Río Seco III");
  });
});

describe("buildCentrales", () => {
  it("reads a plant", () => {
    expect(buildCentrales(csv(row()))).toEqual([
      {
        codigo: "LARGEO",
        nombre: "Loma Larga",
        fuente: "eolica",
        provincia: "cordoba",
        en: [-64.2, -31.4],
        mw: 50,
      },
    ]);
  });

  it("keeps the kinds of machine of a thermal plant, in one order", () => {
    const [plant] = buildCentrales(csv(row({ tecnologia: "TG,CC" })));
    expect(plant).toMatchObject({
      fuente: "termica",
      tecnologias: ["cc", "tg"],
    });
  });

  it("says so when the capacity is blank or the plant is off the grid", () => {
    const [plant] = buildCentrales(
      csv(row({ mw: "", central: "", sistema: "AISLADO" })),
    );
    expect(plant).toMatchObject({ codigo: null, mw: null, aislada: true });
  });

  it("refuses what it cannot place", () => {
    expect(() => buildCentrales(csv(row(), row()))).toThrow(/repeated/);
    expect(() => buildCentrales(csv(row({ tecnologia: "XX" })))).toThrow(
      /technology/,
    );
    expect(() => buildCentrales(csv(row({ tecnologia: "EOL,FV" })))).toThrow(
      /technology/,
    );
    expect(() => buildCentrales(csv(row({ provincia: "NARNIA" })))).toThrow(
      /province/,
    );
    expect(() => buildCentrales(csv(row({ en: [-31.4, -64.2] })))).toThrow(
      /outside Argentina/,
    );
  });

  it("moves a plant the registry has in the wrong place", () => {
    const [plant] = buildCentrales(csv(row({ central: "OLAVEO" })));
    expect(plant.en).not.toEqual([-64.2, -31.4]);
  });
});

describe("completar", () => {
  it("adds the plants the registry lacks, until it lists them", () => {
    const [plant] = buildCentrales(csv(row()));
    expect(completar([plant]).centrales).toHaveLength(AGREGADAS.length + 1);
    expect(completar([plant]).sobran).toEqual([]);

    const suya = { ...plant, codigo: AGREGADAS[0].codigo };
    const { centrales, sobran } = completar([suya]);
    expect(sobran).toEqual([AGREGADAS[0].codigo]);
    expect(centrales.filter((c) => c.codigo === suya.codigo)).toEqual([suya]);
  });
});
