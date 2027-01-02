import { describe, expect, it } from "vitest";
import { neutralizeCsvFormulaCell, serializeChartDataCsv } from "../src/export/csv";

const parseCsvLine = (line: string): string[] => {
  const fields: string[] = [];
  let current = "";
  let inQuotes = false;
  for (let index = 0; index < line.length; index += 1) {
    const char = line[index]!;
    if (inQuotes) {
      if (char === '"') {
        if (line[index + 1] === '"') {
          current += '"';
          index += 1;
        } else {
          inQuotes = false;
        }
      } else {
        current += char;
      }
      continue;
    }
    if (char === '"') {
      inQuotes = true;
      continue;
    }
    if (char === ",") {
      fields.push(current);
      current = "";
      continue;
    }
    current += char;
  }
  fields.push(current);
  return fields;
};

describe("serializeChartDataCsv", () => {
  it("quotes delimiters, quotes, and newlines without turning null into zero", () => {
    const csv = serializeChartDataCsv({
      data: [
        { name: 'Say "hi"', note: "a,b", gap: null, value: 3 },
        { name: "line\nbreak", note: "=SUM(1)", gap: undefined, value: Number.NaN },
      ],
      columns: [
        { key: "name", header: "Name", value: (row) => row.name },
        { key: "note", header: "Note", value: (row) => row.note },
        { key: "gap", header: "Gap", value: (row) => row.gap },
        { key: "value", header: "Value", unit: "ms", value: (row) => row.value },
      ],
    });

    expect(csv).toContain("Name,Note,Gap,Value (ms)");
    const row1 = parseCsvLine(csv.split("\n")[1]!);
    expect(row1).toEqual(['Say "hi"', "a,b", "", "3"]);
    expect(csv).toContain('"line\nbreak"');
    expect(csv).toContain("'=SUM(1)");
    expect(csv).not.toContain(",0\n");
  });

  it("supports visible scope with stable column order and unicode", () => {
    const csv = serializeChartDataCsv({
      scope: "visible",
      visibleRowFilter: (row) => row.keep,
      data: [
        { keep: true, label: "café ☕" },
        { keep: false, label: "hidden" },
      ],
      columns: [{ key: "label", header: "Label", value: (row) => row.label }],
    });
    expect(csv).toBe("Label\ncafé ☕\n");
  });

  it("roundtrips neutralized formula cells", () => {
    expect(neutralizeCsvFormulaCell("=1+1")).toBe("'=1+1");
    expect(neutralizeCsvFormulaCell("safe")).toBe("safe");
  });

  it("roundtrips umlauts, quotes, newlines, negative numbers, and formula text", () => {
    const csv = serializeChartDataCsv({
      data: [{ label: 'Größe "Zürich"\nZeile', value: -12, note: "=HYPERLINK(1)" }],
      columns: [
        { key: "label", header: "Label", value: (row) => row.label },
        { key: "value", header: "Value", value: (row) => row.value },
        { key: "note", header: "Note", value: (row) => row.note },
      ],
    });
    const lines = csv.trimEnd().split("\n");
    const joined = lines.slice(1).join("\n");
    const fields = parseCsvLine(joined.includes("\n") ? joined : lines[1]!);
    expect(fields[0]).toBe('Größe "Zürich"\nZeile');
    expect(fields[1]).toBe("-12");
    expect(fields[1]?.startsWith("'")).toBe(false);
    expect(fields[2]).toBe("'=HYPERLINK(1)");
  });

  it("keeps a visible window [100,200] from including 300 and can limit columns to one series", () => {
    const source = [
      { x: 100, a: 1, b: 9 },
      { x: 300, a: 2, b: 8 },
      { x: 200, a: 3, b: 7 },
    ];
    const csv = serializeChartDataCsv({
      data: source,
      scope: "series",
      includeManifest: true,
      timeZone: "Europe/Zurich",
      order: "x-ascending",
      xWindow: { min: 100, max: 200, readX: (row) => row.x },
      selectedSeriesKeys: ["x", "a"],
      hiddenSeriesKeys: ["b"],
      columns: [
        { key: "x", header: "X", value: (row) => row.x },
        { key: "a", header: "A", value: (row) => row.a },
        { key: "b", header: "B", value: (row) => row.b },
      ],
    });
    expect(csv).toContain("# window-start 100");
    expect(csv).toContain("# window-end 200");
    expect(csv).toContain("# timezone Europe/Zurich");
    expect(csv).toContain("# hidden b");
    expect(csv).not.toContain("\n300,");
    expect(csv).not.toContain(",B");
    const body = csv.split("\n").filter((line) => line.length > 0 && !line.startsWith("#"));
    expect(body[1]).toBe("100,1");
    expect(body[2]).toBe("200,3");
    expect(source.map((row) => row.x)).toEqual([100, 300, 200]);
  });
});
