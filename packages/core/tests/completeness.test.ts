import { describe, expect, it } from "vitest";
import { evaluateChartCompleteness } from "../src/data/completeness";
import { prepareChartSpecData } from "../src/spec/prepare";
import { parseChartSpec } from "../src/spec/validate";
import { rollingChartDataset } from "../src/data/time-analytics";
import { parseDashboardSpec } from "../src/dashboard/validate";
import { prepareDashboardData } from "../src/dashboard/prepare";
import rows from "./fixtures/charging-points.json";

const specInput = {
  version: 1,
  type: "line",
  dataset: "charging",
  title: "Charging points",
  x: { field: "year", scale: "linear" },
  aggregate: {
    groupBy: ["year"],
    metrics: [
      { op: "sum", field: "points", as: "total" },
      { op: "count-valid", field: "points", as: "valid" },
      { op: "count", as: "expected" },
    ],
  },
  resultTransforms: [{ type: "sort", field: "year", direction: "asc" }],
  series: [{ id: "total", field: "total" }],
};

const evaluate = (
  source: readonly object[],
  expectedKeys: readonly string[] = ["ZH", "BE", "TI"],
) => {
  const parsed = parseChartSpec(specInput);
  if (!parsed.ok) {
    throw new Error(parsed.issues.map((issue) => issue.message).join("; "));
  }
  const prepared = prepareChartSpecData(source, parsed.spec);
  return {
    prepared,
    completeness: evaluateChartCompleteness(prepared.rows, {
      periodField: "year",
      valueField: "total",
      validField: "valid",
      expectedField: "expected",
      keyField: "canton",
      expectedKeys,
      sourceRows: source,
      sourceIndices: prepared.sourceIndices,
    }),
  };
};

describe("editorial sum completeness", () => {
  it("keeps the partial 2025 sum internal and marks 2 of 3 reports", () => {
    const snapshot = JSON.stringify(rows);
    const { prepared, completeness } = evaluate(rows);
    expect(prepared.rows.map((row) => (row as { total: number }).total)).toEqual([100, 80, 160]);
    expect(completeness.map((row) => row.value)).toEqual([100, null, 160]);
    expect(completeness[1]?.partial).toBe(80);
    expect(completeness[1]?.message).toBe("2 von 3 Meldungen");
    expect(completeness[1]?.status).toBe("incomplete");
    expect(prepared.sourceIndices).toEqual([
      [0, 1, 2],
      [3, 4, 5],
      [6, 7, 8],
    ]);
    expect(JSON.stringify(rows)).toBe(snapshot);
  });

  it("filters Bern and Ticino without changing zeros", () => {
    const bern = rows.filter((row) => row.canton === "BE");
    const ticino = rows.filter((row) => row.canton === "TI");
    expect(evaluate(bern, ["BE"]).completeness.map((row) => row.value)).toEqual([40, null, 60]);
    expect(evaluate(ticino, ["TI"]).completeness.map((row) => row.value)).toEqual([0, 5, 10]);
  });

  it("stays incomplete when the Bern 2025 row is removed entirely", () => {
    const withoutBern = rows.filter((row) => !(row.year === 2025 && row.canton === "BE"));
    const { completeness } = evaluate(withoutBern);
    expect(completeness[1]?.status).toBe("incomplete");
    expect(completeness[1]?.value).toBeNull();
    expect(completeness[1]?.partial).toBe(80);
  });

  it("does not let duplicate keys raise coverage", () => {
    const duplicated = [...rows, { year: 2025, canton: "ZH", points: 75 }];
    const { completeness } = evaluate(duplicated);
    expect(completeness[1]?.status).toBe("incomplete");
    expect(completeness[1]?.value).toBeNull();
  });

  it("checks completeness before rolling and keeps original indices", () => {
    const { prepared, completeness } = evaluate(rows);
    const rolled = rollingChartDataset(prepared.rows, {
      field: "total",
      as: "smooth",
      op: "mean",
      window: { type: "rows", size: 2 },
    });
    expect(completeness.map((row) => row.value)).toEqual([100, null, 160]);
    expect(rolled.windowStarts).toEqual([0, 0, 1]);
    expect(prepared.sourceIndices[1]).toEqual([3, 4, 5]);
  });

  it("handles empty periods, sorting, limits, reset and null totals", () => {
    const empty = evaluateChartCompleteness([], {
      periodField: "year",
      valueField: "total",
      validField: "valid",
      expectedField: "expected",
    });
    expect(empty).toEqual([]);

    const parsed = parseChartSpec({
      ...specInput,
      resultTransforms: [
        { type: "sort", field: "year", direction: "desc" },
        { type: "limit", count: 2 },
      ],
    });
    if (!parsed.ok) {
      throw new Error("expected valid spec");
    }
    const prepared = prepareChartSpecData(rows, parsed.spec);
    const completeness = evaluateChartCompleteness(prepared.rows, {
      periodField: "year",
      valueField: "total",
      validField: "valid",
      expectedField: "expected",
      keyField: "canton",
      expectedKeys: ["ZH", "BE", "TI"],
      sourceRows: rows,
      sourceIndices: prepared.sourceIndices,
    });
    expect(completeness.map((row) => row.period)).toEqual([2026, 2025]);
    expect(completeness[1]?.value).toBeNull();

    const reset = evaluate(rows);
    expect(reset.completeness.map((row) => row.value)).toEqual([100, null, 160]);

    const emptyPeriod = evaluateChartCompleteness(
      [{ year: 2025, total: null, valid: 0, expected: 0 }],
      {
        periodField: "year",
        valueField: "total",
        validField: "valid",
        expectedField: "expected",
      },
    );
    expect(emptyPeriod[0]?.status).toBe("empty");
    expect(emptyPeriod[0]?.value).toBeNull();
    expect(emptyPeriod[0]?.message).toBe("Keine Meldungen");
  });

  it("keeps rolling lineage on the endpoint and evaluates dashboard filters", () => {
    const parsed = parseChartSpec({
      ...specInput,
      rolling: { field: "total", as: "smooth", op: "mean", window: { type: "rows", size: 2 } },
    });
    if (!parsed.ok) {
      throw new Error("expected valid rolling spec");
    }
    const prepared = prepareChartSpecData(rows, parsed.spec);
    expect(prepared.rollingWindowStarts).toEqual([0, 0, 1]);
    expect(prepared.sourceIndices[1]).toEqual([3, 4, 5]);
    const completeness = evaluateChartCompleteness(prepared.rows, {
      periodField: "year",
      valueField: "total",
      validField: "valid",
      expectedField: "expected",
      keyField: "canton",
      expectedKeys: ["ZH", "BE", "TI"],
      sourceRows: rows,
      sourceIndices: prepared.sourceIndices,
    });
    expect(completeness.map((row) => row.value)).toEqual([100, null, 160]);
    expect((prepared.rows[1] as { total: number }).total).toBe(80);

    const dashboard = parseDashboardSpec({
      version: 1,
      title: "Charging",
      filters: [
        {
          id: "region",
          label: "Canton",
          source: { panel: "ranking", field: "canton" },
          targets: [{ panel: "trend", field: "canton" }],
        },
      ],
      panels: [
        {
          id: "ranking",
          chart: {
            version: 1,
            type: "bar",
            dataset: "charging",
            title: "Ranking",
            x: { field: "canton", scale: "band" },
            series: [{ id: "points", field: "points" }],
          },
        },
        { id: "trend", chart: specInput },
      ],
    });
    if (!dashboard.ok) {
      throw new Error(dashboard.issues.map((issue) => issue.message).join("; "));
    }
    const filtered = prepareDashboardData(dashboard.spec, { charging: rows }, undefined, [
      { id: "region", criteria: { type: "eq", value: "BE" } },
    ]);
    if (!filtered.ok) {
      throw new Error(filtered.message);
    }
    const panel = filtered.panels.find((entry) => entry.panel.id === "trend")!;
    const bern = evaluateChartCompleteness(panel.rows, {
      periodField: "year",
      valueField: "total",
      validField: "valid",
      expectedField: "expected",
      keyField: "canton",
      expectedKeys: ["BE"],
      sourceRows: rows,
      sourceIndices: panel.sourceIndices,
    });
    expect(bern.map((row) => row.value)).toEqual([40, null, 60]);
    expect(panel.sourceIndices[1]).toEqual([4]);
  });
});
