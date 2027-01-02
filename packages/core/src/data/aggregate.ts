import { readChartField, type ChartDataScalar } from "./dataset";

export type ChartAggregateOperation = "sum" | "mean" | "min" | "max" | "count-valid";
export type ChartAggregateMetric =
  | { op: "count"; as: string }
  | { op: ChartAggregateOperation; field: string; as: string };

export interface ChartDatasetAggregation {
  /** Empty groupBy produces one global group, even for zero input rows. */
  groupBy: readonly string[];
  metrics: readonly ChartAggregateMetric[];
}

export interface ChartAggregatedDataset {
  readonly rows: readonly Readonly<Record<string, ChartDataScalar>>[];
  /** All original row indices for each aggregate, in input order. */
  readonly sourceIndices: readonly (readonly number[])[];
}

export interface ChartAggregationIssue {
  path: string;
  message: string;
}

const isRecord = (value: unknown): value is Record<string, unknown> => {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const proto: unknown = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
};
const fieldName = (value: unknown): value is string =>
  typeof value === "string" && value.length <= 256 && value.trim().length > 0;
const outputName = (value: unknown): value is string =>
  fieldName(value) && !["__proto__", "constructor", "prototype"].includes(value);
const operations = ["sum", "mean", "min", "max", "count-valid"];

/** Shared validator for direct callers and the untrusted JSON chart spec. */
export const validateChartAggregation = (input: unknown): readonly ChartAggregationIssue[] => {
  const issues: ChartAggregationIssue[] = [];
  const issue = (path: string, message: string) => issues.push({ path, message });
  if (!isRecord(input)) return [{ path: "$", message: "Expected aggregation object" }];
  for (const key of Object.keys(input))
    if (key !== "groupBy" && key !== "metrics") issue(`$.${key}`, "Unsupported field");
  const names = new Set<string>();
  const register = (value: unknown, path: string) => {
    if (!outputName(value)) issue(path, "Expected a nonempty safe output field");
    else if (names.has(value)) issue(path, "Duplicate output field");
    else names.add(value);
  };
  if (!Array.isArray(input.groupBy) || input.groupBy.length > 16)
    issue("$.groupBy", "Expected 0–16 grouping fields");
  else Array.from(input.groupBy).forEach((name, index) => register(name, `$.groupBy[${index}]`));
  if (!Array.isArray(input.metrics) || input.metrics.length < 1 || input.metrics.length > 64)
    issue("$.metrics", "Expected 1–64 metrics");
  else
    Array.from(input.metrics).forEach((metric, index) => {
      const path = `$.metrics[${index}]`;
      if (!isRecord(metric)) {
        issue(path, "Expected a metric object");
        return;
      }
      const count = metric.op === "count";
      const allowed = count ? ["op", "as"] : ["op", "field", "as"];
      for (const key of Object.keys(metric))
        if (!allowed.includes(key)) issue(`${path}.${key}`, "Unsupported field");
      if (!count && !operations.includes(metric.op as string))
        issue(`${path}.op`, "Unsupported metric");
      if (!count && !fieldName(metric.field)) issue(`${path}.field`, "Expected input field");
      register(metric.as, `${path}.as`);
    });
  return issues;
};

const groupValue = (value: unknown): ChartDataScalar => {
  if (value == null) return null;
  if (typeof value === "number") return Number.isFinite(value) ? value : null;
  if (typeof value === "string" || typeof value === "boolean") return value;
  if (value instanceof Date) return Number.isFinite(value.getTime()) ? value.toISOString() : null;
  throw new TypeError("Grouping requires scalar values or valid Date values");
};

interface MetricState {
  count: number;
  sum: number;
  mean: number;
  min: number;
  max: number;
}
const metricState = (): MetricState => ({
  count: 0,
  sum: 0,
  mean: 0,
  min: Infinity,
  max: -Infinity,
});
interface GroupState {
  keys: ChartDataScalar[];
  metrics: MetricState[];
  indices: number[];
}

/** Deterministic grouping, finite-number aggregation and explicit many-to-one lineage.
 * No mutation of input rows. Date grouping keys become ISO strings; missing keys become null.
 */
export const aggregateChartDataset = <TDatum extends object>(
  data: readonly TDatum[],
  aggregation: ChartDatasetAggregation,
  sourceIndices?: readonly number[],
): ChartAggregatedDataset => {
  const issues = validateChartAggregation(aggregation);
  if (issues.length)
    throw new TypeError(issues.map(({ path, message }) => `${path}: ${message}`).join("; "));
  if (
    sourceIndices &&
    (sourceIndices.length !== data.length ||
      Array.from(sourceIndices).some((index) => !Number.isSafeInteger(index) || index < 0))
  )
    throw new RangeError("Source indices must match input rows");
  const groups = new Map<string, GroupState>();
  const makeGroup = (keys: ChartDataScalar[]): GroupState => ({
    keys,
    metrics: aggregation.metrics.map(metricState),
    indices: [],
  });
  if (!aggregation.groupBy.length) groups.set("[]", makeGroup([]));
  for (const [index, row] of data.entries()) {
    const keys = aggregation.groupBy.map((field) => groupValue(readChartField(row, field)));
    const id = JSON.stringify(keys);
    let group = groups.get(id);
    if (!group) {
      group = makeGroup(keys);
      groups.set(id, group);
    }
    group.indices.push(sourceIndices?.[index] ?? index);
    aggregation.metrics.forEach((metric, i) => {
      if (metric.op === "count") return;
      const v = readChartField(row, metric.field);
      if (typeof v !== "number" || !Number.isFinite(v)) return;
      const state = group.metrics[i]!;
      state.count += 1;
      state.sum += v;
      state.mean = state.mean * ((state.count - 1) / state.count) + v / state.count;
      state.min = Math.min(state.min, v);
      state.max = Math.max(state.max, v);
    });
  }
  const rows: Record<string, ChartDataScalar>[] = [];
  const lineage: number[][] = [];
  for (const group of groups.values()) {
    const entries: [string, ChartDataScalar][] = aggregation.groupBy.map((field, i) => [
      field,
      group.keys[i]!,
    ]);
    aggregation.metrics.forEach((metric, i) => {
      const state = group.metrics[i]!;
      const value =
        metric.op === "count"
          ? group.indices.length
          : metric.op === "count-valid"
            ? state.count
            : state.count === 0
              ? null
              : state[metric.op];
      entries.push([metric.as, value != null && Number.isFinite(value) ? value : null]);
    });
    rows.push(Object.fromEntries(entries));
    lineage.push(group.indices);
  }
  return { rows, sourceIndices: lineage };
};
