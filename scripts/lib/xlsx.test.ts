import { describe, expect, it } from "vitest";
import { columnIndex, readSheet } from "./xlsx";

/** A workbook with one sheet, stored rather than deflated: the reader walks the
 * central directory and never looks at the checksum. */
function workbook(sheetData: string): Buffer {
  const name = Buffer.from("xl/worksheets/sheet1.xml");
  const body = Buffer.from(
    `<worksheet><sheetData>${sheetData}</sheetData></worksheet>`,
  );
  const local = Buffer.alloc(30);
  local.writeUInt32LE(0x04034b50, 0);
  local.writeUInt16LE(name.length, 26);
  const central = Buffer.alloc(46);
  central.writeUInt32LE(0x02014b50, 0);
  central.writeUInt32LE(body.length, 20);
  central.writeUInt16LE(name.length, 28);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(1, 10);
  end.writeUInt32LE(local.length + name.length + body.length, 16);
  return Buffer.concat([local, name, body, central, name, end]);
}

describe("readSheet", () => {
  it("does not let an empty styled cell swallow the next one's value", () => {
    const grid = readSheet(
      workbook(
        '<row r="1"><c r="A1" s="9"/><c r="B1" s="2"><v>7</v></c><c r="D1"><v>9</v></c></row>',
      ),
    );
    expect(grid).toEqual([[null, 7, null, 9]]);
  });

  it("does not count empty styled cells after the last value as columns", () => {
    const grid = readSheet(
      workbook(
        '<row r="1"><c r="A1"><v>1</v></c><c r="B1"><v>2</v></c><c r="C1" s="9"/><c r="Z1" s="9"/></row><row r="2"><c r="A2"><v>3</v></c></row>',
      ),
    );
    expect(grid).toEqual([
      [1, 2],
      [3, null],
    ]);
  });
});

it("counts columns past Z", () => {
  expect([columnIndex("A1"), columnIndex("Z9"), columnIndex("BK7")]).toEqual([
    0, 25, 62,
  ]);
});
