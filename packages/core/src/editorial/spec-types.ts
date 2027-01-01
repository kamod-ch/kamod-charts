import type { ChartFormatOptions } from "../charts/types";
import type { ChartCallout } from "../charts/callouts";
import type { EndLabelOptions } from "../charts/end-labels";
import type { ChartSpec, ChartSpecIssue } from "../spec/types";
import type { EditorialMetadata } from "./types";

export interface EditorialCompletenessSpec {
  periodField: string;
  valueField: string;
  validField: string;
  expectedField: string;
  keyField?: string;
  expectedKeys?: readonly (string | number)[];
}

export interface EditorialSpec {
  version: 1;
  chart: ChartSpec;
  meta: EditorialMetadata;
  /** Host snapshot id. Independent of `chart.dataset`. */
  snapshot?: string;
  format?: ChartFormatOptions;
  completeness?: EditorialCompletenessSpec;
  endLabels?: boolean | EndLabelOptions;
  callouts?: readonly ChartCallout<object>[];
}

export type EditorialSpecResult =
  | { ok: true; spec: EditorialSpec }
  | { ok: false; issues: readonly ChartSpecIssue[] };
