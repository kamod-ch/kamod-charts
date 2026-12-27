import { readChartField } from "./dataset";

const MAX_DATE = 8_640_000_000_000_000;
const iso =
  /^(\d{4})-(\d{2})-(\d{2})(?:T(\d{2}):(\d{2})(?::(\d{2})(?:\.\d{1,3})?)?(?:Z|[+-](\d{2}):(\d{2})))?$/;
const epoch = (value: number) => Number.isSafeInteger(value) && Math.abs(value) <= MAX_DATE;

/** Strict UTC/offset ISO dates, Date objects or integer epoch milliseconds; no local-time inference. */
export const readChartTimestamp = (value: unknown): number | null => {
  if (value instanceof Date) value = value.getTime();
  if (typeof value === "number") return epoch(value) ? value : null;
  if (typeof value !== "string") return null;
  const m = iso.exec(value);
  if (!m) return null;
  const year = Number(m[1]);
  const month = Number(m[2]);
  const day = Number(m[3]);
  const leap = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
  const days = [31, leap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  if (
    month < 1 ||
    month > 12 ||
    day < 1 ||
    day > days[month - 1]! ||
    Number(m[4] ?? 0) > 23 ||
    Number(m[5] ?? 0) > 59 ||
    Number(m[6] ?? 0) > 59 ||
    Number(m[7] ?? 0) > 23 ||
    Number(m[8] ?? 0) > 59
  )
    return null;
  const result = Date.parse(value);
  return epoch(result) ? result : null;
};

export interface ChartTimeBucket {
  field: string;
  as: string;
  /** Fixed UTC interval in milliseconds (not a calendar month or local day). */
  intervalMs: number;
  originMs?: number;
  invalid?: "error" | "skip";
}

export type ChartRollingWindow =
  | { type: "rows"; size: number }
  | { type: "time"; field: string; durationMs: number };

export interface ChartRollingMetric {
  field: string;
  as: string;
  op: "sum" | "mean" | "count-valid";
  window: ChartRollingWindow;
  /** Minimum finite numeric observations, default 1. */
  minPeriods?: number;
}
export interface ChartTimeAnalyticsIssue {
  path: string;
  message: string;
}

const record = (value: unknown): value is Record<string, unknown> => {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const proto: unknown = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
};
const field = (value: unknown): value is string =>
  typeof value === "string" && value.length <= 256 && value.trim().length > 0;
const output = (value: unknown): value is string =>
  field(value) && !["__proto__", "prototype", "constructor"].includes(value);
const positiveInteger = (v: unknown): v is number =>
  typeof v === "number" && Number.isSafeInteger(v) && v > 0;

const validate = (input: unknown, kind: "bucket" | "rolling"): ChartTimeAnalyticsIssue[] => {
  const issues: ChartTimeAnalyticsIssue[] = [];
  const issue = (path: string, message: string) => issues.push({ path, message });
  if (!record(input)) return [{ path: "$", message: "Expected configuration object" }];
  const allowed =
    kind === "bucket"
      ? ["field", "as", "intervalMs", "originMs", "invalid"]
      : ["field", "as", "op", "window", "minPeriods"];
  for (const key of Object.keys(input))
    if (!allowed.includes(key)) issue(`$.${key}`, "Unsupported field");
  if (!field(input.field)) issue("$.field", "Expected input field");
  if (!output(input.as)) issue("$.as", "Expected safe output field");
  if (input.as === input.field) issue("$.as", "Output field must differ from input");
  if (kind === "bucket") {
    if (!positiveInteger(input.intervalMs)) issue("$.intervalMs", "Expected positive safe integer");
    if (
      Object.hasOwn(input, "originMs") &&
      (typeof input.originMs !== "number" || !epoch(input.originMs))
    )
      issue("$.originMs", "Expected valid epoch milliseconds");
    if (Object.hasOwn(input, "invalid") && input.invalid !== "error" && input.invalid !== "skip")
      issue("$.invalid", "Expected error or skip");
  } else {
    if (!["sum", "mean", "count-valid"].includes(input.op as string))
      issue("$.op", "Unsupported rolling operation");
    if (Object.hasOwn(input, "minPeriods") && !positiveInteger(input.minPeriods))
      issue("$.minPeriods", "Expected positive safe integer");
    const w = input.window;
    if (!record(w)) issue("$.window", "Expected window object");
    else if (w.type === "rows" || w.type === "time") {
      const keys = w.type === "rows" ? ["type", "size"] : ["type", "field", "durationMs"];
      for (const key of Object.keys(w))
        if (!keys.includes(key)) issue(`$.window.${key}`, "Unsupported field");
      if (w.type === "rows") {
        if (!positiveInteger(w.size)) issue("$.window.size", "Expected positive safe integer");
        else if (typeof input.minPeriods === "number" && input.minPeriods > w.size)
          issue("$.minPeriods", "Cannot exceed row window size");
      } else {
        if (!field(w.field)) issue("$.window.field", "Expected timestamp field");
        if (!positiveInteger(w.durationMs))
          issue("$.window.durationMs", "Expected positive safe integer");
      }
    } else issue("$.window.type", "Expected rows or time");
  }
  return issues;
};

export const validateChartTimeBucket = (input: unknown) => validate(input, "bucket");
export const validateChartRollingMetric = (input: unknown) => validate(input, "rolling");
const assertValid = (issues: readonly ChartTimeAnalyticsIssue[]) => {
  if (issues.length) throw new TypeError(issues.map((i) => `${i.path}: ${i.message}`).join("; "));
};

export interface ChartBucketedDataset {
  readonly rows: readonly Readonly<Record<string, unknown>>[];
  readonly sourceIndices: readonly number[];
  readonly skippedIndices: readonly number[];
}

/** Adds a bucket-start epoch field to each valid row, preserving input order. No fabricated buckets. */
export const bucketChartDataset = <TDatum extends object>(
  data: readonly TDatum[],
  options: ChartTimeBucket,
): ChartBucketedDataset => {
  assertValid(validateChartTimeBucket(options));
  const rows: Record<string, unknown>[] = [];
  const sourceIndices: number[] = [];
  const skippedIndices: number[] = [];
  const origin = BigInt(options.originMs ?? 0);
  const interval = BigInt(options.intervalMs);
  for (const [index, row] of data.entries()) {
    if (Object.hasOwn(row, options.as))
      throw new TypeError("Time bucket output field already exists");
    const t = readChartTimestamp(readChartField(row, options.field));
    if (t == null) {
      if (options.invalid !== "skip") throw new RangeError("Invalid time bucket timestamp");
      skippedIndices.push(index);
      continue;
    }
    const delta = BigInt(t) - origin;
    let quotient = delta / interval;
    if (delta < 0n && delta % interval !== 0n) quotient -= 1n;
    const start = Number(origin + quotient * interval);
    if (!epoch(start)) throw new RangeError("Time bucket start exceeds supported date range");
    rows.push({ ...row, [options.as]: start });
    sourceIndices.push(index);
  }
  return { rows, sourceIndices, skippedIndices };
};

export interface ChartRollingDataset {
  readonly rows: readonly Readonly<Record<string, unknown>>[];
  /** Start row of the trailing window for each output row; inclusive end is its own index. */
  readonly windowStarts: readonly number[];
}

/** Row windows or chronological duration windows (t-duration, t]; no implicit sort or future samples. */
export const rollingChartDataset = <TDatum extends object>(
  data: readonly TDatum[],
  options: ChartRollingMetric,
): ChartRollingDataset => {
  assertValid(validateChartRollingMetric(options));
  const values: (number | null)[] = [];
  const timestamps: number[] = [];
  let maxAbs = 0;
  const w = options.window;
  for (const row of data) {
    if (Object.hasOwn(row, options.as)) throw new TypeError("Rolling output field already exists");
    const raw = readChartField(row, options.field);
    const value = typeof raw === "number" && Number.isFinite(raw) ? raw : null;
    values.push(value);
    if (value != null) maxAbs = Math.max(maxAbs, Math.abs(value));
    if (w.type === "time") {
      const time = readChartTimestamp(readChartField(row, w.field));
      if (time == null || (timestamps.length && time < timestamps.at(-1)!))
        throw new RangeError("Time rolling requires valid timestamps in ascending order");
      timestamps.push(time);
    }
  }
  // Avoid intermediate overflow from summing extreme finite values. Normal data keeps native scale.
  const scale = maxAbs > Number.MAX_VALUE / Math.max(1, data.length) ? maxAbs : 1;
  let sum = 0;
  let correction = 0;
  let count = 0;
  let start = 0;
  const rows: Record<string, unknown>[] = [];
  const windowStarts: number[] = [];
  const add = (v: number | null, sign: number) => {
    if (v != null) {
      // Compensated addition also handles removal from the sliding window.
      const delta = sign * (v / scale);
      const next = sum + delta;
      correction += Math.abs(sum) >= Math.abs(delta) ? sum - next + delta : delta - next + sum;
      sum = next;
      count += sign;
    }
  };
  for (const [i, row] of data.entries()) {
    if (w.type === "rows") {
      const endOfEviction = Math.max(0, i - w.size + 1);
      while (start < endOfEviction) add(values[start++]!, -1);
    } else {
      while (start < i && timestamps[i]! - timestamps[start]! >= w.durationMs)
        add(values[start++]!, -1);
    }
    if (!count) {
      sum = 0;
      correction = 0;
    }
    add(values[i]!, 1);
    const value =
      count < (options.minPeriods ?? 1)
        ? null
        : options.op === "count-valid"
          ? count
          : options.op === "mean"
            ? ((sum + correction) / count) * scale
            : (sum + correction) * scale;
    rows.push({ ...row, [options.as]: value != null && Number.isFinite(value) ? value : null });
    windowStarts.push(start);
  }
  return { rows, windowStarts };
};
