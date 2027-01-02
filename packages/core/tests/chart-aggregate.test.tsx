import { describe, expect, it } from "vitest";
import { render as renderToString } from "preact-render-to-string";
import {
  aggregateChartDataset,
  transformChartDataset,
  type ChartDatasetAggregation,
} from "../src/data";
import { ChartRenderer, parseChartSpec, CHART_SPEC_JSON_SCHEMA, type ChartSpec } from "../src/spec";

const rows = [
  { region: "B", amount: 3 },
  { region: "A", amount: 12 },
  { region: "B", amount: null },
  { region: "B", amount: 7 },
  { region: "A", amount: "9" },
  { region: null, amount: NaN },
];
const aggregation = {
  groupBy: ["region"],
  metrics: [
    { op: "count", as: "orders" },
    { op: "count-valid", field: "amount", as: "valid" },
    { op: "sum", field: "amount", as: "total" },
    { op: "mean", field: "amount", as: "avg" },
    { op: "min", field: "amount", as: "min" },
    { op: "max", field: "amount", as: "max" },
  ],
} satisfies ChartDatasetAggregation;
describe("dataset aggregation", () => {
  it("groups in source order, ignores nonfinite metrics and preserves many-to-one lineage", () => {
    const result = aggregateChartDataset(rows, aggregation);
    expect(result.rows).toEqual([
      { region: "B", orders: 3, valid: 2, total: 10, avg: 5, min: 3, max: 7 },
      { region: "A", orders: 2, valid: 1, total: 12, avg: 12, min: 12, max: 12 },
      { region: null, orders: 1, valid: 0, total: null, avg: null, min: null, max: null },
    ]);
    expect(result.sourceIndices).toEqual([[0, 2, 3], [1, 4], [5]]);
    const filtered = transformChartDataset(rows, [
      { type: "filter", field: "amount", operator: "gt", value: 0 },
    ]);
    expect(
      aggregateChartDataset(filtered.rows, aggregation, filtered.sourceIndices).sourceIndices,
    ).toEqual([[0, 3], [1]]);
    expect(rows[2]?.amount).toBeNull();
  });
  it("handles multi-key values without delimiter collisions and canonicalizes dates", () => {
    const data = [
      { a: "x|y", b: "z" },
      { a: "x", b: "y|z" },
      { a: new Date(0), b: null },
      { a: new Date(0).toISOString(), b: undefined },
    ];
    const result = aggregateChartDataset(data, {
      groupBy: ["a", "b"],
      metrics: [{ op: "count", as: "count" }],
    });
    expect(result.sourceIndices).toEqual([[0], [1], [2, 3]]);
    expect(result.rows[2]).toEqual({ a: new Date(0).toISOString(), b: null, count: 2 });
  });
  it("has explicit empty global aggregate semantics and rejects unsafe or conflicting names", () => {
    expect(aggregateChartDataset([], { ...aggregation, groupBy: [] }).rows).toEqual([
      { orders: 0, valid: 0, total: null, avg: null, min: null, max: null },
    ]);
    expect(aggregateChartDataset([], aggregation).rows).toEqual([]);
    expect(() =>
      aggregateChartDataset(rows, { ...aggregation, metrics: [{ op: "count", as: "region" }] }),
    ).toThrow("Duplicate");
    expect(() =>
      aggregateChartDataset(rows, { ...aggregation, metrics: [{ op: "count", as: "__proto__" }] }),
    ).toThrow("safe");
    expect(() => aggregateChartDataset(rows, aggregation, [1])).toThrow("Source indices");
    expect(() => aggregateChartDataset([{ region: {} }], aggregation)).toThrow("scalar");
  });
});

const spec = {
  version: 1,
  type: "bar",
  title: "Revenue by region",
  x: { field: "region", scale: "band" },
  series: [{ id: "total", field: "total" }],
  transforms: [{ type: "filter", field: "amount", operator: "gt", value: 0 }],
  aggregate: aggregation,
  resultTransforms: [
    { type: "sort", field: "total", direction: "desc" },
    { type: "limit", count: 1 },
  ],
} satisfies ChartSpec;
describe("aggregated JSON chart spec", () => {
  it("validates and renders a filtered/grouped/sorted top result", () => {
    expect(parseChartSpec(JSON.parse(JSON.stringify(spec))).ok).toBe(true);
    expect(CHART_SPEC_JSON_SCHEMA.dependentRequired.resultTransforms).toEqual(["aggregate"]);
    const html = renderToString(<ChartRenderer spec={spec} data={rows} />);
    expect(html).toContain("data-kamod-chart-surface");
    expect(html).toContain(">A<");
    expect(html).not.toContain(">B<");
    expect(html).not.toContain("data-kamod-chart-spec-error");
  });
  it("rejects invalid dependency, unknown output field and malformed aggregation", () => {
    const { aggregate: _, ...without } = spec;
    expect(parseChartSpec(without)).toMatchObject({
      ok: false,
      issues: [{ path: "$.resultTransforms" }],
    });
    expect(parseChartSpec({ ...spec, series: [{ id: "x", field: "missing" }] })).toMatchObject({
      ok: false,
      issues: [{ path: "$.series[0].field" }],
    });
    expect(
      parseChartSpec({ ...spec, aggregate: { groupBy: [], metrics: [{ op: "sum", as: "x" }] } }),
    ).toMatchObject({ ok: false });
  });
  it("renders unsupported grouping values as an accessible data error", () => {
    const input = { ...spec, transforms: [] };
    const html = renderToString(<ChartRenderer spec={input} data={[{ region: {}, amount: 2 }]} />);
    expect(html).toContain('role="alert"');
    expect(html).toContain("scalar");
  });
});
