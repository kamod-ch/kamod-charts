export interface ComparisonInput {
  key: string;
  name: string;
  start: number | null;
  end: number | null;
}

export type ComparisonSort = "input" | "name" | "delta-desc" | "delta-asc" | "end-desc";

export type ComparisonStatus = "complete" | "incomplete";

export interface ComparisonRow {
  readonly key: string;
  readonly name: string;
  readonly start: number | null;
  readonly end: number | null;
  /** Absolute change. `null` when either side is missing. */
  readonly delta: number | null;
  /**
   * Relative change `(end - start) / start`.
   * `null` when a value is missing or the start is 0.
   */
  readonly relative: number | null;
  readonly status: ComparisonStatus;
  readonly missingLabel: string | null;
}

export interface ComparisonDomain {
  readonly min: number;
  readonly max: number;
}

export interface ComparisonPeriodRow {
  readonly period: string | number;
  readonly key: string;
  readonly name: string;
  readonly value: number | null;
}

const finite = (value: number | null | undefined): number | null =>
  typeof value === "number" && Number.isFinite(value) ? value : null;

const compareRows = (
  left: ComparisonRow,
  right: ComparisonRow,
  sort: ComparisonSort,
  originalIndex: Map<string, number>,
): number => {
  if (sort === "name") {
    return left.name.localeCompare(right.name) || left.key.localeCompare(right.key);
  }
  if (sort === "input") {
    return (originalIndex.get(left.key) ?? 0) - (originalIndex.get(right.key) ?? 0);
  }
  const leftMissing = left.status !== "complete";
  const rightMissing = right.status !== "complete";
  if (leftMissing !== rightMissing) {
    return leftMissing ? 1 : -1;
  }
  if (sort === "end-desc" && left.end != null && right.end != null && left.end !== right.end) {
    return right.end - left.end;
  }
  if (
    (sort === "delta-desc" || sort === "delta-asc") &&
    left.delta != null &&
    right.delta != null &&
    left.delta !== right.delta
  ) {
    return sort === "delta-asc" ? left.delta - right.delta : right.delta - left.delta;
  }
  return (originalIndex.get(left.key) ?? 0) - (originalIndex.get(right.key) ?? 0);
};

/** Pure before/after rows. Does not invent missing values or a relative change from 0. */
export const prepareComparisonRows = (
  input: readonly ComparisonInput[],
  sort: ComparisonSort = "input",
): readonly ComparisonRow[] => {
  const originalIndex = new Map(input.map((row, index) => [row.key, index]));
  const rows = input.map((row) => {
    const start = finite(row.start);
    const end = finite(row.end);
    const complete = start != null && end != null;
    return {
      key: row.key,
      name: row.name,
      start,
      end,
      delta: complete ? end - start : null,
      relative: complete && start !== 0 ? (end - start) / start : null,
      status: complete ? ("complete" as const) : ("incomplete" as const),
      missingLabel: complete ? null : "unvollständig",
    };
  });
  return [...rows].sort((left, right) => compareRows(left, right, sort, originalIndex));
};

/** Pivot long period rows into start/end pairs. Missing periods stay `null`. */
export const comparisonFromPeriodRows = (
  rows: readonly ComparisonPeriodRow[],
  startPeriod: string | number,
  endPeriod: string | number,
): readonly ComparisonInput[] => {
  const order: string[] = [];
  const byKey = new Map<string, ComparisonInput>();
  for (const row of rows) {
    const current = byKey.get(row.key) ?? {
      key: row.key,
      name: row.name,
      start: null,
      end: null,
    };
    if (!byKey.has(row.key)) {
      order.push(row.key);
      byKey.set(row.key, current);
    }
    if (row.period === startPeriod) {
      current.start = finite(row.value);
    }
    if (row.period === endPeriod) {
      current.end = finite(row.value);
    }
    current.name = row.name;
  }
  return order.flatMap((key) => {
    const row = byKey.get(key);
    return row ? [row] : [];
  });
};

/** Shared numeric domain for start and end. Includes 0 so a measured zero stays visible. */
export const comparisonDomain = (rows: readonly ComparisonRow[]): ComparisonDomain => {
  const values = rows.flatMap((row) =>
    [row.start, row.end].filter((value): value is number => value != null),
  );
  if (values.length === 0) {
    return { min: 0, max: 1 };
  }
  const min = Math.min(0, ...values);
  const max = Math.max(0, ...values);
  if (min === max) {
    return { min, max: min + 1 };
  }
  const pad = (max - min) * 0.08;
  return { min: min - (min < 0 ? pad : 0), max: max + pad };
};

export const formatComparisonDelta = (delta: number | null): string => {
  if (delta == null) {
    return "";
  }
  return delta > 0 ? `+${delta}` : String(delta);
};

export const formatComparisonRelative = (row: ComparisonRow): string => {
  if (row.status !== "complete") {
    return "";
  }
  if (row.start === 0 || row.relative == null) {
    return "nicht definiert";
  }
  const percent = row.relative * 100;
  const rounded = Math.round(percent * 10) / 10;
  return `${rounded > 0 ? "+" : ""}${rounded}%`;
};
