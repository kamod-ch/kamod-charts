import { describe, expect, it } from "vitest";
import { readChartField, transformChartDataset } from "../src/data";

const rows = [
  { name: "A", value: 5 },
  { name: "B", value: null },
  { name: "C", value: 5 },
  { name: "D", value: 10 },
  { name: "E", value: 0 },
];

describe("chart dataset transformations", () => {
  it("preserves source indices and stable ordering through filter, sort, limit", () => {
    const view = transformChartDataset(rows, [
      { type: "filter", field: "value", operator: "gte", value: 5 },
      { type: "sort", field: "value", direction: "desc" },
      { type: "limit", count: 2 },
    ]);
    expect(view.sourceIndices).toEqual([3, 0]);
    expect(view.rows).toEqual([rows[3], rows[0]]);
    expect(rows.map((row) => row.name)).toEqual(["A", "B", "C", "D", "E"]);
  });
  it("does not coerce numeric strings; keeps missing values last for both directions", () => {
    const data = [{ v: "9" }, { v: null }, { v: 2 }, { v: NaN }, { v: 5 }];
    expect(
      transformChartDataset(data, [{ type: "filter", field: "v", operator: "gt", value: 1 }])
        .sourceIndices,
    ).toEqual([2, 4]);
    expect(
      transformChartDataset(data, [{ type: "filter", field: "v", operator: "is-null" }])
        .sourceIndices,
    ).toEqual([1, 3]);
    expect(
      transformChartDataset(data, [{ type: "sort", field: "v", direction: "asc" }]).sourceIndices,
    ).toEqual([2, 4, 0, 1, 3]);
    expect(
      transformChartDataset(data, [{ type: "sort", field: "v", direction: "desc" }]).sourceIndices,
    ).toEqual([0, 4, 2, 1, 3]);
  });
  it("supports literal property names, not inherited data or path evaluation", () => {
    const row = Object.assign(Object.create({ inherited: 99 }), { "x.y": 3, x: { y: 4 } });
    expect(readChartField(row, "x.y")).toBe(3);
    expect(readChartField(row, "inherited")).toBeUndefined();
    expect(readChartField(row, "x.y.z")).toBeUndefined();
  });
  it("reuses data with no transforms and rejects invalid limits", () => {
    expect(transformChartDataset(rows).rows).toBe(rows);
    expect(transformChartDataset(rows, [{ type: "limit", count: 0 }]).rows).toEqual([]);
    expect(() => transformChartDataset(rows, [{ type: "limit", count: -1 }])).toThrow(RangeError);
  });
});
