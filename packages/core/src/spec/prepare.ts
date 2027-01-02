import { aggregateChartDataset } from "../data/aggregate";
import { transformChartDataset } from "../data/dataset";
import { bucketChartDataset, rollingChartDataset } from "../data/time-analytics";
import type { ChartSpec } from "./types";

export interface PreparedChartDataset {
  readonly rows: readonly object[];
  /** Original input indices associated with each final row, including aggregates after sorting/limiting. */
  readonly sourceIndices: readonly (readonly number[])[];
  /** Rolling starts in final row order. Lineage refers to the endpoint row, not every overlapping window. */
  readonly rollingWindowStarts?: readonly number[];
}

/** Pre-transform → UTC bucket → aggregate → post-transform → rolling. Input is a validated ChartSpec. */
export const prepareChartSpecData = (
  data: readonly object[],
  spec: ChartSpec,
): PreparedChartDataset => {
  const source = transformChartDataset(data, spec.transforms);
  const bucketed = spec.timeBucket ? bucketChartDataset(source.rows, spec.timeBucket) : undefined;
  let rows: readonly object[] = bucketed?.rows ?? source.rows;
  const inputIndices = bucketed
    ? bucketed.sourceIndices.map((i) => source.sourceIndices[i]!)
    : source.sourceIndices;
  let lineage: readonly (readonly number[])[];
  if (spec.aggregate) {
    const aggregate = aggregateChartDataset(rows, spec.aggregate, inputIndices);
    const post = transformChartDataset(aggregate.rows, spec.resultTransforms);
    rows = post.rows;
    lineage = post.sourceIndices.map((i) => aggregate.sourceIndices[i]!);
  } else {
    lineage = inputIndices.map((i) => [i]);
  }
  if (spec.rolling) {
    const rolling = rollingChartDataset(rows, spec.rolling);
    return {
      rows: rolling.rows,
      sourceIndices: lineage,
      rollingWindowStarts: rolling.windowStarts,
    };
  }
  return { rows, sourceIndices: lineage };
};
