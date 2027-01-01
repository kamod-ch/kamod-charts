import { readChartField, type ChartDataScalar } from "./dataset";

export type ChartCompletenessStatus = "complete" | "incomplete" | "empty";

export interface ChartCompletenessOptions {
  periodField: string;
  valueField: string;
  validField: string;
  expectedField: string;
  /** Optional unique key used to detect missing rows and duplicates. */
  keyField?: string;
  /** Expected unique keys for a complete period. Restrict this set when a filter is active. */
  expectedKeys?: readonly ChartDataScalar[];
  sourceRows?: readonly object[];
  sourceIndices?: readonly (readonly number[])[];
}

export interface ChartCompletenessRow {
  readonly period: ChartDataScalar;
  /** Display value. `null` when the period is incomplete or empty. */
  readonly value: number | null;
  /** Mathematical partial sum from the existing aggregation. Unchanged when incomplete. */
  readonly partial: number | null;
  readonly valid: number;
  readonly expected: number;
  readonly status: ChartCompletenessStatus;
  readonly message: string | null;
  readonly sourceIndices: readonly number[];
}

const asFinite = (value: unknown): number | null =>
  typeof value === "number" && Number.isFinite(value) ? value : null;

const asCount = (value: unknown): number => {
  const numeric = asFinite(value);
  return numeric == null ? 0 : numeric;
};

const keyId = (value: unknown): string => JSON.stringify(value ?? null);

/**
 * Editorial completeness for already prepared aggregate rows.
 * Does not aggregate again and does not mutate input rows or lineage.
 * Call this on rows after aggregate and before rolling or smoothing.
 */
export const evaluateChartCompleteness = (
  rows: readonly object[],
  options: ChartCompletenessOptions,
): readonly ChartCompletenessRow[] => {
  const expectedKeySet =
    options.expectedKeys && options.expectedKeys.length > 0
      ? new Set(options.expectedKeys.map((key) => keyId(key)))
      : null;

  return rows.map((row, rowIndex) => {
    const period = (readChartField(row, options.periodField) ?? null) as ChartDataScalar;
    const partial = asFinite(readChartField(row, options.valueField));
    const valid = asCount(readChartField(row, options.validField));
    const reported = asCount(readChartField(row, options.expectedField));
    const lineage = options.sourceIndices?.[rowIndex] ?? [];
    const sourceRows = options.sourceRows;

    let uniqueKeys = 0;
    let duplicateKeys = false;
    let missingExpectedKey = false;

    if (options.keyField && sourceRows && lineage.length > 0) {
      const seen = new Set<string>();
      for (const sourceIndex of lineage) {
        const source = sourceRows[sourceIndex];
        if (!source) {
          continue;
        }
        const id = keyId(readChartField(source, options.keyField));
        if (seen.has(id)) {
          duplicateKeys = true;
        }
        seen.add(id);
      }
      uniqueKeys = seen.size;
      if (expectedKeySet) {
        for (const expected of expectedKeySet) {
          if (!seen.has(expected)) {
            missingExpectedKey = true;
            break;
          }
        }
      }
    }

    const expected = expectedKeySet ? expectedKeySet.size : reported;
    const coverage = options.keyField && sourceRows ? uniqueKeys : valid;
    const empty = expected === 0 && valid === 0 && lineage.length === 0;
    const complete =
      !empty &&
      !duplicateKeys &&
      !missingExpectedKey &&
      valid === expected &&
      coverage === expected &&
      partial != null;

    const status: ChartCompletenessStatus = empty ? "empty" : complete ? "complete" : "incomplete";
    const reportedCount = options.keyField && sourceRows ? Math.min(valid, uniqueKeys) : valid;
    const message =
      status === "complete"
        ? null
        : status === "empty"
          ? "Keine Meldungen"
          : `${reportedCount} von ${expected} Meldungen`;

    return {
      period,
      value: status === "complete" ? partial : null,
      partial,
      valid,
      expected,
      status,
      message,
      sourceIndices: lineage,
    };
  });
};
