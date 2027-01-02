export type ChartDataScalar = string | number | boolean | null;
export type ChartFilterOperator = "eq" | "ne" | "gt" | "gte" | "lt" | "lte";

export type ChartDatasetTransform =
  | { type: "filter"; field: string; operator: ChartFilterOperator; value: ChartDataScalar }
  | { type: "filter"; field: string; operator: "is-null" | "not-null" }
  | { type: "sort"; field: string; direction: "asc" | "desc" }
  | { type: "limit"; count: number; offset?: number };

export interface ChartDatasetView<TDatum> {
  readonly rows: readonly TDatum[];
  /** Index into the original dataset, not into an intermediate transform. */
  readonly sourceIndices: readonly number[];
}

/** Literal, own-property lookup. Field names are not expressions or paths. */
export const readChartField = (row: object, field: string): unknown =>
  Object.hasOwn(row, field) ? (row as Record<string, unknown>)[field] : undefined;

const missing = (value: unknown) =>
  value == null ||
  (typeof value === "number" && !Number.isFinite(value)) ||
  (value instanceof Date && !Number.isFinite(value.getTime()));

const sortable = (value: unknown): string | number | boolean | null => {
  if (missing(value)) return null;
  if (value instanceof Date) return value.getTime();
  return typeof value === "number" || typeof value === "string" || typeof value === "boolean"
    ? value
    : null;
};

// Deterministic cross-type order: numbers, strings, booleans; missing values last.
const rank = (value: string | number | boolean) =>
  typeof value === "number" ? 0 : typeof value === "string" ? 1 : 2;
const compare = (a: string | number | boolean, b: string | number | boolean) => {
  if (typeof a !== typeof b) return rank(a) - rank(b);
  return a === b ? 0 : a < b ? -1 : 1;
};

const matches = (raw: unknown, transform: Extract<ChartDatasetTransform, { type: "filter" }>) => {
  const { operator } = transform;
  if (operator === "is-null") return missing(raw);
  if (operator === "not-null") return !missing(raw);
  if (!("value" in transform)) return false;
  const { value } = transform;
  if (operator === "eq") return raw === value;
  if (operator === "ne") return !missing(raw) && raw !== value;
  // Ordered comparisons are strict, with no coercion between types or missing values.
  const candidate = sortable(raw);
  if (
    candidate == null ||
    value == null ||
    typeof candidate !== typeof value ||
    typeof value === "boolean"
  )
    return false;
  const order = compare(candidate, value);
  switch (operator) {
    case "gt":
      return order > 0;
    case "gte":
      return order >= 0;
    case "lt":
      return order < 0;
    case "lte":
      return order <= 0;
  }
};

/** Pure and stable data preparation; no mutation, expression evaluation or implicit numeric coercion. */
export const transformChartDataset = <TDatum extends object>(
  data: readonly TDatum[],
  transforms: readonly ChartDatasetTransform[] = [],
): ChartDatasetView<TDatum> => {
  let indices = data.map((_, index) => index);
  for (const transform of transforms) {
    switch (transform.type) {
      case "filter":
        indices = indices.filter((index) =>
          matches(readChartField(data[index]!, transform.field), transform),
        );
        break;
      case "sort": {
        const direction = transform.direction === "desc" ? -1 : 1;
        // Project once per row; preserve the ordering of equal items from previous transforms.
        indices = indices
          .map((sourceIndex, order) => ({
            sourceIndex,
            order,
            value: sortable(readChartField(data[sourceIndex]!, transform.field)),
          }))
          .sort((a, b) => {
            if (a.value == null || b.value == null)
              return (a.value == null ? 1 : 0) - (b.value == null ? 1 : 0) || a.order - b.order;
            return compare(a.value, b.value) * direction || a.order - b.order;
          })
          .map((item) => item.sourceIndex);
        break;
      }
      case "limit": {
        const offset = transform.offset ?? 0;
        if (
          !Number.isSafeInteger(offset) ||
          offset < 0 ||
          !Number.isSafeInteger(transform.count) ||
          transform.count < 0
        )
          throw new RangeError("Dataset limit and offset must be non-negative safe integers");
        indices = indices.slice(offset, offset + transform.count);
        break;
      }
    }
  }
  return {
    rows: transforms.length === 0 ? data : indices.map((index) => data[index]!),
    sourceIndices: indices,
  };
};
