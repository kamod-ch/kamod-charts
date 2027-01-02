import { evaluateChartCompleteness, type ChartCompletenessRow } from "../data/completeness";
import { prepareChartSpecData, type PreparedChartDataset } from "../spec/prepare";
import type { EditorialSpec } from "./spec-types";

export interface PreparedEditorialDataset extends PreparedChartDataset {
  readonly displayRows: readonly object[];
  readonly completeness: readonly ChartCompletenessRow[] | null;
}

/** Apply completeness to already prepared rows. Does not aggregate again. */
export const applyEditorialCompleteness = (
  prepared: PreparedChartDataset,
  spec: EditorialSpec,
  sourceRows: readonly object[],
  options: { expectedKeys?: readonly (string | number)[] } = {},
): PreparedEditorialDataset => {
  if (!spec.completeness) {
    return { ...prepared, displayRows: prepared.rows, completeness: null };
  }
  const completeness = evaluateChartCompleteness(prepared.rows, {
    ...spec.completeness,
    expectedKeys: options.expectedKeys ?? spec.completeness.expectedKeys,
    sourceRows,
    sourceIndices: prepared.sourceIndices,
  });
  const valueField = spec.completeness.valueField;
  const displayRows = prepared.rows.map((row, index) => ({
    ...(row as Record<string, unknown>),
    [valueField]: completeness[index]?.value ?? null,
  }));
  return { ...prepared, displayRows, completeness };
};

export const prepareEditorialSpecData = (
  data: readonly object[],
  spec: EditorialSpec,
  options: { expectedKeys?: readonly (string | number)[] } = {},
): PreparedEditorialDataset =>
  applyEditorialCompleteness(prepareChartSpecData(data, spec.chart), spec, data, options);
