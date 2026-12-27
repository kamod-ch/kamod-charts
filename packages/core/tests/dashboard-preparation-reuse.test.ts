import { describe, expect, it } from "vitest";
import { prepareDashboardData, type DashboardSpec } from "../src/dashboard";
import { prepareChartSpecData } from "../src/spec";

const data = [
  { t: 0, v: 2 },
  { t: 1, v: 4 },
  { t: 10, v: 6 },
];
const chart = {
  version: 1,
  type: "line",
  dataset: "rows",
  title: "Values",
  x: { field: "bucket", scale: "time" },
  series: [{ id: "value", field: "sum" }],
  timeBucket: { field: "t", as: "bucket", intervalMs: 10 },
  aggregate: { groupBy: ["bucket"], metrics: [{ op: "sum", field: "v", as: "sum" }] },
} as const;
const spec = {
  version: 1,
  title: "Shared analytics",
  panels: [
    { id: "a", chart },
    { id: "b", chart: { ...chart, type: "area", title: "Other" } },
    { id: "c", chart: { ...chart, dataset: "alias" } },
    { id: "d", chart: { ...chart, timeBucket: { ...chart.timeBucket, intervalMs: 20 } } },
  ],
} satisfies DashboardSpec;

describe("dashboard preparation reuse", () => {
  it("shares immutable rows and lineage for identical pipelines and source identity", () => {
    const result = prepareDashboardData(spec, { rows: data, alias: data });
    expect(result.ok).toBe(true);
    if (!result.ok) throw new Error(result.message);
    const [a, b, alias, different] = result.panels;
    expect(a?.rows).toBe(b?.rows);
    expect(a?.sourceIndices).toBe(alias?.sourceIndices);
    expect(a?.rows).toEqual(prepareChartSpecData(data, chart).rows);
    expect(different?.rows).not.toBe(a?.rows);
    expect(different?.rows).toEqual([{ bucket: 0, sum: 12 }]);
  });

  it("does not reuse across distinct arrays or calls", () => {
    const result = prepareDashboardData(spec, { rows: data, alias: [...data] });
    if (!result.ok) throw new Error(result.message);
    expect(result.panels[0]?.rows).not.toBe(result.panels[2]?.rows);
    const next = prepareDashboardData(spec, { rows: [{ t: 0, v: 20 }], alias: data });
    if (!next.ok) throw new Error(next.message);
    expect(next.panels[0]?.rows).toEqual([{ bucket: 0, sum: 20 }]);
  });

  it("keeps logical per-panel budgets even when physical preparation is shared", () => {
    const shared = { rows: data, alias: data };
    for (const limits of [{ maxTotalRows: 11 }, { maxChartValues: 6 }, { maxWorkUnits: 40 }])
      expect(prepareDashboardData(spec, shared, limits).ok).toBe(false);
  });
});
