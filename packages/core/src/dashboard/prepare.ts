import {
  compileDashboardFilter,
  normalizeDashboardFilters,
  type DashboardActiveFilter,
} from "./filters";
import { prepareChartSpecData, type PreparedChartDataset } from "../spec/prepare";
import type { DashboardDatasets, DashboardLimits, DashboardPanel, DashboardSpec } from "./types";

const defaults: Required<DashboardLimits> = {
  maxRowsPerPanel: 100_000,
  maxTotalRows: 250_000,
  maxChartValues: 250_000,
  maxWorkUnits: 4_000_000,
};
export interface PreparedDashboardPanel extends PreparedChartDataset {
  readonly panel: DashboardPanel;
}
export type PreparedDashboardResult =
  | { ok: true; panels: readonly PreparedDashboardPanel[] }
  | { ok: false; message: string };

const resolveLimits = (limits?: DashboardLimits) => {
  const result = { ...defaults, ...limits };
  for (const value of Object.values(result))
    if (!Number.isSafeInteger(value) || value <= 0)
      throw new RangeError("Invalid dashboard resource limits");
  return result;
};

/** All dataset access and budget checks are host-controlled. Validation of references precedes any transformation. */
export const prepareDashboardData = (
  spec: DashboardSpec,
  datasets: DashboardDatasets,
  limits?: DashboardLimits,
  filters: readonly DashboardActiveFilter[] = [],
): PreparedDashboardResult => {
  try {
    const budget = resolveLimits(limits);
    const definitions = spec.filters ?? [];
    const active = normalizeDashboardFilters(
      filters,
      definitions.map((d) => d.id),
    );
    const rulesByPanel = new Map<
      string,
      { field: string; criteria: DashboardActiveFilter["criteria"] }[]
    >();
    for (const { id, criteria } of active) {
      for (const target of definitions.find((d) => d.id === id)!.targets) {
        const rules = rulesByPanel.get(target.panel) ?? [];
        rules.push({ field: target.field, criteria });
        rulesByPanel.set(target.panel, rules);
      }
    }
    let totalRows = 0;
    let work = 0;
    const checkedDatasets = new Set<readonly object[]>();
    for (const panel of spec.panels) {
      const key = panel.chart.dataset;
      const data = Object.hasOwn(datasets, key) ? datasets[key] : undefined;
      if (!Array.isArray(data)) throw new Error(`Dataset not available: ${key}`);
      if (data.length > budget.maxRowsPerPanel) throw new Error("Dashboard row budget exceeded");
      totalRows += data.length;
      if (totalRows > budget.maxTotalRows) throw new Error("Dashboard total row budget exceeded");
      const chart = panel.chart;
      // Count repeated use and configured transform/metric work, including sort's approximate log cost.
      const transformCost = [...(chart.transforms ?? []), ...(chart.resultTransforms ?? [])].reduce(
        (sum, t) =>
          sum + (t.type === "sort" ? Math.max(1, Math.ceil(Math.log2(data.length || 1))) : 1),
        0,
      );
      work +=
        Math.max(1, data.length) *
        (1 +
          transformCost +
          (rulesByPanel.get(panel.id)?.length ?? 0) +
          (chart.aggregate?.metrics.length ?? 0) +
          (chart.aggregate?.groupBy.length ?? 0) +
          Number(!!chart.timeBucket) +
          Number(!!chart.rolling) +
          ("series" in chart ? chart.series.length : 1));
      if (work > budget.maxWorkUnits) throw new Error("Dashboard transform work budget exceeded");
      if (!checkedDatasets.has(data)) {
        for (const row of data)
          if (!row || typeof row !== "object" || Array.isArray(row))
            throw new Error("Dataset rows must be objects");
        checkedDatasets.add(data);
      }
    }
    let chartValues = 0;
    const panels: PreparedDashboardPanel[] = [];
    // Local to this call: no stale results across immutable dataset replacements or host requests.
    const preparedByDataset = new Map<readonly object[], Map<string, PreparedChartDataset>>();
    for (const panel of spec.panels) {
      const { chart } = panel;
      const data = datasets[chart.dataset]!;
      // Only the validated declarative data pipeline participates; presentation and group settings
      // never affect preparation. Different property orders may miss a reuse opportunity, not change results.
      const rules = rulesByPanel.get(panel.id) ?? [];
      const key = JSON.stringify([
        rules,
        chart.transforms ?? [],
        chart.timeBucket ?? null,
        chart.aggregate ?? null,
        chart.resultTransforms ?? [],
        chart.rolling ?? null,
      ]);
      let pipelines = preparedByDataset.get(data);
      if (!pipelines) {
        pipelines = new Map();
        preparedByDataset.set(data, pipelines);
      }
      let prepared = pipelines.get(key);
      if (!prepared) {
        if (rules.length) {
          const predicates = rules.map((r) => compileDashboardFilter(r.field, r.criteria));
          const sourceIndices: number[] = [];
          const rows = data.filter((row, index) => {
            if (!predicates.every((match) => match(row))) return false;
            sourceIndices.push(index);
            return true;
          });
          const result = prepareChartSpecData(rows, chart);
          prepared = {
            ...result,
            sourceIndices: result.sourceIndices.map((indices) =>
              indices.map((i) => sourceIndices[i]!),
            ),
          };
        } else prepared = prepareChartSpecData(data, chart);
        pipelines.set(key, prepared);
      }
      // Budgets count each panel even on a cache hit. Prepared rows and lineage are readonly.
      chartValues +=
        prepared.rows.length * ("series" in panel.chart ? panel.chart.series.length : 1);
      if (chartValues > budget.maxChartValues)
        throw new Error("Dashboard chart value budget exceeded");
      panels.push({ panel, ...prepared });
    }
    return { ok: true, panels };
  } catch (cause) {
    return {
      ok: false,
      message: cause instanceof Error ? cause.message : "Dashboard preparation failed",
    };
  }
};
