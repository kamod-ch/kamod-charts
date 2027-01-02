import { describe, expect, it } from "vitest";
import { render as renderToString } from "preact-render-to-string";
import { bucketChartDataset, readChartTimestamp, rollingChartDataset } from "../src/data";
import { ChartRenderer, parseChartSpec, prepareChartSpecData, type ChartSpec } from "../src/spec";

describe("time analytics", () => {
  it("accepts explicit timestamps but rejects ambiguous or invalid dates", () => {
    expect(readChartTimestamp("2024-02-29")).toBe(Date.UTC(2024, 1, 29));
    expect(readChartTimestamp("1970-01-01T01:00:00+01:00")).toBe(0);
    expect(readChartTimestamp(new Date(0))).toBe(0);
    for (const value of [
      "2025-02-29",
      "2024-04-31",
      "2024-01-01T12:00:00",
      "2024-01-01T24:00Z",
      "2024-01-01T12:00+01:60",
      1.5,
      Infinity,
      new Date(NaN),
    ])
      expect(readChartTimestamp(value)).toBeNull();
  });
  it("uses UTC floor with a custom origin, preserves lineage and skips invalid timestamps", () => {
    const rows = [{ t: -1 }, { t: 5 }, { t: 15 }, { t: "bad" }];
    const result = bucketChartDataset(rows, {
      field: "t",
      as: "bucket",
      intervalMs: 10,
      originMs: 5,
      invalid: "skip",
    });
    expect(result.rows.map((r) => r.bucket)).toEqual([-5, 5, 15]);
    expect(result.sourceIndices).toEqual([0, 1, 2]);
    expect(result.skippedIndices).toEqual([3]);
    expect(rows[0]).toEqual({ t: -1 });
    expect(() => bucketChartDataset(rows, { field: "t", as: "bucket", intervalMs: 10 })).toThrow(
      "timestamp",
    );
    expect(() => bucketChartDataset(rows, { field: "t", as: "__proto__", intervalMs: 10 })).toThrow(
      "safe",
    );
    expect(() =>
      bucketChartDataset([{ t: 1, bucket: 0 }], { field: "t", as: "bucket", intervalMs: 10 }),
    ).toThrow("exists");
  });
  it("uses finite observations, minPeriods and causal duration boundaries", () => {
    const rows = [
      { t: 0, v: 2 },
      { t: 5, v: 4 },
      { t: 10, v: null },
      { t: 10, v: 8 },
      { t: 20, v: 10 },
    ];
    const result = rollingChartDataset(rows, {
      field: "v",
      as: "avg",
      op: "mean",
      window: { type: "time", field: "t", durationMs: 10 },
      minPeriods: 2,
    });
    expect(result.rows.map((r) => r.avg)).toEqual([null, 3, null, 6, null]);
    expect(result.windowStarts).toEqual([0, 0, 1, 1, 4]);
    expect(() =>
      rollingChartDataset([...rows].reverse(), {
        field: "v",
        as: "avg",
        op: "mean",
        window: { type: "time", field: "t", durationMs: 10 },
      }),
    ).toThrow("ascending");
    expect(
      rollingChartDataset([{ v: 1 }, { v: "2" }, { v: 3 }], {
        field: "v",
        as: "n",
        op: "count-valid",
        window: { type: "rows", size: 2 },
      }).rows.map((r) => r.n),
    ).toEqual([1, 1, 1]);
  });
  it("retains small observations when a much larger sample leaves the window", () => {
    const data = [{ v: 1e16 }, { v: 1 }, { v: 1 }];
    const result = rollingChartDataset(data, {
      field: "v",
      as: "sum",
      op: "sum",
      window: { type: "rows", size: 2 },
    });
    expect(result.rows[2]?.sum).toBe(2);
  });
  it("avoids overflow for means and recovers after a large sum", () => {
    const data = [{ v: Number.MAX_VALUE }, { v: Number.MAX_VALUE }, { v: 0 }, { v: 0 }];
    const metric = { field: "v", as: "r", window: { type: "rows", size: 2 } } as const;
    expect(rollingChartDataset(data, { ...metric, op: "mean" }).rows.map((r) => r.r)).toEqual([
      Number.MAX_VALUE,
      Number.MAX_VALUE,
      Number.MAX_VALUE / 2,
      0,
    ]);
    expect(rollingChartDataset(data, { ...metric, op: "sum" }).rows.map((r) => r.r)).toEqual([
      Number.MAX_VALUE,
      null,
      Number.MAX_VALUE,
      0,
    ]);
  });
});

const spec = {
  version: 1,
  type: "line",
  title: "Windowed values",
  x: { field: "bucket", scale: "time" },
  series: [{ id: "mean", field: "rollingMean" }],
  transforms: [{ type: "filter", field: "v", operator: "gt", value: 0 }],
  timeBucket: { field: "t", as: "bucket", intervalMs: 1000 },
  aggregate: { groupBy: ["bucket"], metrics: [{ op: "sum", field: "v", as: "total" }] },
  resultTransforms: [{ type: "sort", field: "bucket", direction: "asc" }],
  rolling: { field: "total", as: "rollingMean", op: "mean", window: { type: "rows", size: 2 } },
} satisfies ChartSpec;

describe("time analytics chart spec", () => {
  it("executes the fixed pipeline and retains original indices after aggregation and sorting", () => {
    const rows = [
      { t: 2100, v: 8 },
      { t: 100, v: 2 },
      { t: 1200, v: -1 },
      { t: 800, v: 4 },
    ];
    expect(parseChartSpec(spec).ok).toBe(true);
    expect(prepareChartSpecData(rows, spec)).toEqual({
      rows: [
        { bucket: 0, total: 6, rollingMean: 6 },
        { bucket: 2000, total: 8, rollingMean: 7 },
      ],
      sourceIndices: [[1, 3], [0]],
      rollingWindowStarts: [0, 0],
    });
    expect(renderToString(<ChartRenderer spec={spec} data={rows} />)).toContain(
      "data-kamod-chart-surface",
    );
  });
  it("rejects invalid config and aggregate field references", () => {
    expect(parseChartSpec({ ...spec, timeBucket: { ...spec.timeBucket, intervalMs: 0 } }).ok).toBe(
      false,
    );
    expect(parseChartSpec({ ...spec, rolling: { ...spec.rolling, field: "unknown" } }).ok).toBe(
      false,
    );
    expect(parseChartSpec({ ...spec, rolling: { ...spec.rolling, minPeriods: 3 } }).ok).toBe(false);
  });
});
