import { describe, expect, it } from "vitest";
import {
  departamentoDe,
  indiceDepartamentos,
  leerComparador,
  leerCsv,
  lugares,
  nombrePropio,
  totalDe,
} from "./internet";

const indice = indiceDepartamentos({
  "06217": "Chascomús",
  "06466": "Lezama",
  "38021": "Dr. Manuel Belgrano",
  "82133": "9 de Julio",
});

const tec = (
  provincia: string,
  partido: string,
  localidad: string,
  tecnologia: string,
  accesos: number,
) => ({
  provincia,
  partido,
  localidad,
  tecnologia,
  accesos: String(accesos),
  link_indec: "0",
});
const vel = (
  provincia: string,
  partido: string,
  localidad: string,
  velocidad: number,
  accesos: number,
) => ({
  provincia,
  partido,
  localidad,
  velocidad: String(velocidad),
  accesos: String(accesos),
});

describe("the places of ENACOM's town files", () => {
  it("keeps apart towns that share the useless link_indec 0", () => {
    const ls = lugares(
      [
        tec("SANTA FE", "9 de Julio", "Tostado", "ADSL", 25),
        tec("BUENOS AIRES", "OTROS", "OTROS", "FIBRA OPTICA", 900),
      ],
      [],
      indice,
    );
    expect(ls).toHaveLength(2);
    expect(ls[0]).toMatchObject({ departamento: "82133", tec: { fibra: 0 } });
    expect(ls[1]).toMatchObject({ departamento: null, localidad: null });
  });

  it("makes the City one place, since only satellite comes by barrio", () => {
    const ls = lugares(
      [
        tec("CABA", "CABA", "Ciudad Autónoma de Buenos Aires", "Cablemodem", 90),
        tec("CABA", "Comuna 14", "Palermo", "Satelital", 10),
      ],
      [],
      indice,
    ); // prettier-ignore
    expect(ls).toHaveLength(1);
    expect(totalDe(ls[0].tec)).toBe(100);
  });

  it("leaves satellite's made-up speed and the unstated ones out", () => {
    const fila = ["SANTA FE", "9 de Julio", "Tostado"] as const;
    const [l] = lugares(
      [tec(...fila, "FIBRA OPTICA", 60)],
      [
        vel(...fila, 226.5, 500),
        vel(...fila, 0, 40),
        vel(...fila, 99.9, 20),
        vel(...fila, 100, 40),
      ],
      indice,
    );
    expect([l.conVelocidad, l.rapidas]).toEqual([60, 40]);
  });

  it("finds a department by ENACOM's spelling of it", () => {
    expect(departamentoDe(indice, "38", "Doctor Manuel Belgrano")).toBe(
      "38021",
    );
    const [lezama] = lugares(
      [
        tec(
          "BUENOS AIRES",
          "Chascomús",
          "Manuel J. Cobo (Est. Lezama)",
          "ADSL",
          1,
        ),
      ],
      [],
      indice,
    );
    expect(lezama.departamento).toBe("06466");
    expect(() =>
      lugares([tec("SANTA FE", "Narnia", "Cair", "ADSL", 1)], [], indice),
    ).toThrow(/no department/);
  });

  it("writes the names as they are written", () => {
    expect(nombrePropio("San Pedro (Est. San Pedro de Jujuy)")).toBe(
      "San Pedro",
    );
    expect(nombrePropio("KILOMETRO 11 (GUAYMALLEN)")).toBe(
      "Kilometro 11 (Guaymallen)",
    );
    expect(nombrePropio("Virrey Del Pino")).toBe("Virrey del Pino");
    expect(nombrePropio("Villa La Angostura")).toBe("Villa La Angostura");
  });
});

describe("the files themselves", () => {
  it("refuses a row whose columns do not match", () => {
    expect(leerCsv("﻿a,b\r\n1,2\r\n")).toEqual([{ a: "1", b: "2" }]);
    expect(() => leerCsv("a,b\n1,2,3")).toThrow(/expected 2 columns/);
  });

  it("reads each plan once, under its lowest tab", () => {
    const tarjeta = `<div class='card'><div class='card-header'>Movistar</div>
      <div class='label-tooltip' title='x'>Abono nominal</div><div class='value'>$ 92.899</div>
      <div class='label-tooltip' title='x'>Abono promocional</div><div class='value'>$ 38.000,50</div>
      <div class='label-tooltip' title='x'>Plan</div><div class='value'>Fibra + Telefon&#237;a</div>
      <div class='label-tooltip' title='x'>Meses de Promoci&oacute;n</div><div class='value'>N/D</div></div>`;
    const planes = leerComparador(
      `<button data-bs-target="#mil" type="button">1000 Megas</button>
       <button data-bs-target="#dos-mil" type="button">2000 Megas</button>
       <div class="tab-pane fade" id="mil">${tarjeta}</div>
       <div class="tab-pane fade" id="dos-mil">${tarjeta}</div>`,
    );
    expect(planes).toEqual([
      {
        velocidad: "1000 Megas",
        empresa: "Movistar",
        plan: "Fibra + Telefonía",
        lista: 92899,
        promo: 38000.5,
        meses: null,
      },
    ]);
  });
});
