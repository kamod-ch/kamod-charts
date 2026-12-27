import type { ChartDatasetAggregation } from "../data/aggregate";
import type { ChartDatasetTransform } from "../data/dataset";
import type { ChartTimeBucket, ChartRollingMetric } from "../data/time-analytics";

export type ChartSpecScale = "point" | "band" | "linear" | "time";
export type ChartSpecCartesianType = "line" | "area" | "bar" | "scatter";

export interface ChartSpecLayout {
  width?: number;
  height?: number;
  initialWidth?: number;
  responsive?: boolean;
}

export interface ChartSpecInteraction {
  tooltip?: boolean;
  zoom?: boolean;
}

interface ChartSpecBase {
  version: 1;
  dataset?: string;
  transforms?: readonly ChartDatasetTransform[];
  /** Applied after source transforms and before aggregation. */
  timeBucket?: ChartTimeBucket;
  /** Applied after source transformations, before result transformations. */
  aggregate?: ChartDatasetAggregation;
  resultTransforms?: readonly ChartDatasetTransform[];
  /** Trailing window on the final ordered rows, after result transforms. */
  rolling?: ChartRollingMetric;
  title?: string;
  description?: string;
  layout?: ChartSpecLayout;
  interaction?: ChartSpecInteraction;
  showLegend?: boolean;
}

export interface ChartSpecSeries {
  id: string;
  field: string;
  label?: string;
  /** Hex color or a semantic var(--chart-N) token. */
  color?: string;
}

export interface CartesianChartSpec extends ChartSpecBase {
  type: ChartSpecCartesianType;
  x: { field: string; scale: ChartSpecScale };
  series: readonly ChartSpecSeries[];
  showGrid?: boolean;
}

export interface CircularChartSpec extends ChartSpecBase {
  type: "pie" | "donut";
  labelField: string;
  valueField: string;
  colors?: readonly string[];
}

export type ChartSpec = CartesianChartSpec | CircularChartSpec;

export interface ChartSpecIssue {
  path: string;
  message: string;
}

export type ChartSpecResult =
  | { ok: true; spec: ChartSpec }
  | { ok: false; issues: readonly ChartSpecIssue[] };
