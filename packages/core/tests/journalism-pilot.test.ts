import { describe, expect, it } from "vitest";
import { parseChartSpec } from "../src/spec/validate";
import { prepareChartSpecData } from "../src/spec/prepare";
import { parseDashboardSpec } from "../src/dashboard/validate";
import { prepareDashboardData } from "../src/dashboard/prepare";
import {
  createDashboardFilterController,
  resolveDashboardFilterSelection,
} from "../src/dashboard/filters";
import { evaluateChartCompleteness } from "../src/data/completeness";
import chartV1 from "./fixtures/chart.v1.json";
import dashboardV1 from "./fixtures/dashboard.v1.json";
import rows from "./fixtures/journalism-rows.json";

describe("journalism fixtures", () => {
  it("keeps v1 lineage, ranking source indices, and incomplete sums", () => {
    const spec = parseChartSpec(chartV1);
    const dash = parseDashboardSpec(dashboardV1);
    expect(spec.ok).toBe(true);
    expect(dash.ok).toBe(true);
    if (!spec.ok || !dash.ok) {
      return;
    }
    const prepared = prepareChartSpecData(rows, spec.spec);
    expect(
      prepared.rows.map((row) => [
        (row as { year: number }).year,
        (row as { total: number }).total,
        (row as { valid: number }).valid,
        (row as { expected: number }).expected,
      ]),
    ).toEqual([
      [2024, 100, 3, 3],
      [2025, 80, 2, 3],
      [2026, 160, 3, 3],
    ]);
    expect(prepared.sourceIndices).toEqual([
      [0, 1, 2],
      [3, 4, 5],
      [6, 7, 8],
    ]);

    const control = createDashboardFilterController(dash.spec.filters ?? []);
    const panels = () => {
      const result = prepareDashboardData(
        dash.spec,
        { charging: rows },
        undefined,
        control.getSnapshot().filters,
      );
      expect(result.ok).toBe(true);
      if (!result.ok) {
        throw new Error(result.message);
      }
      return result.panels;
    };
    const [ranking, trend] = panels();
    expect(ranking?.sourceIndices).toEqual([[6], [7], [8]]);
    if (!trend) {
      throw new Error("Missing trend panel");
    }
    const completeness = evaluateChartCompleteness(trend.rows, {
      periodField: "year",
      valueField: "total",
      validField: "valid",
      expectedField: "expected",
      keyField: "canton",
      expectedKeys: ["ZH", "BE", "TI"],
      sourceRows: rows,
      sourceIndices: trend.sourceIndices,
    });
    expect(completeness.map((row) => row.value)).toEqual([100, null, 160]);

    for (const [index, canton, values] of [
      [0, "ZH", [60, 75, 90]],
      [1, "BE", [40, null, 60]],
      [2, "TI", [0, 5, 10]],
    ] as const) {
      const filter = dash.spec.filters?.[0];
      if (!filter || !ranking) {
        throw new Error("Missing ranking filter");
      }
      const criteria = resolveDashboardFilterSelection(filter, ranking, rows, index);
      expect(criteria).toEqual({ type: "eq", value: canton });
      control.setFilter("region", criteria);
      const filtered = panels()[1]!;
      expect(filtered.sourceIndices).toEqual([[index], [index + 3], [index + 6]]);
      const filteredCompleteness = evaluateChartCompleteness(filtered.rows, {
        periodField: "year",
        valueField: "total",
        validField: "valid",
        expectedField: "expected",
        keyField: "canton",
        expectedKeys: [canton],
        sourceRows: rows,
        sourceIndices: filtered.sourceIndices,
      });
      expect(filteredCompleteness.map((row) => row.value)).toEqual(values);
      control.clear();
    }
  });
});
