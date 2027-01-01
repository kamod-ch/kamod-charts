import type { ComponentChildren } from "preact";
import type { DataTableColumn } from "../accessibility/data-table";
import type { ChartCompletenessRow } from "../data/completeness";
import type { EditorialLabels } from "./labels";

export type EditorialStatus = "draft" | "publication";

export interface EditorialSource {
  label: string;
  href: string;
}

export interface EditorialTable<TDatum> {
  data: readonly TDatum[];
  columns: readonly DataTableColumn<TDatum>[];
  caption?: string;
}

export interface EditorialCsvColumn<TDatum> {
  key: string;
  header: string;
  unit?: string;
  value: (row: TDatum, rowIndex: number) => string | number | Date | null | undefined;
}

export interface EditorialCsvOptions<TDatum> {
  data: readonly TDatum[];
  columns: readonly EditorialCsvColumn<TDatum>[];
  /** When set, only these published field keys are written. */
  publishedKeys?: readonly string[];
  visibleRowFilter?: (row: TDatum, rowIndex: number) => boolean;
  hiddenSeriesKeys?: readonly string[];
  selectedSeriesKeys?: readonly string[];
  xWindow?: {
    min: number;
    max: number;
    readX: (row: TDatum, rowIndex: number) => number | Date | null | undefined;
  };
  order?: "input" | "x-ascending";
  completeness?: readonly ChartCompletenessRow[];
  /** Explicit source export. Default displayed/published fields only. */
  includeSourceFields?: boolean;
  sourceColumns?: readonly EditorialCsvColumn<TDatum>[];
}

export interface EditorialMetadata {
  title?: string;
  subtitle?: string;
  unit?: string;
  takeaway?: string;
  sources?: readonly EditorialSource[];
  dataStand?: string;
  credit?: string;
  methodology?: string;
  correction?: string;
  filterNote?: string;
  status?: EditorialStatus;
}

export interface EditorialChartProps<TDatum = Record<string, unknown>> extends EditorialMetadata {
  id?: string;
  children: ComponentChildren;
  table?: EditorialTable<TDatum>;
  labels?: Partial<EditorialLabels>;
  csv?: EditorialCsvOptions<TDatum>;
  sourceCsv?: EditorialCsvOptions<TDatum>;
  exportFilename?: string;
  class?: string;
}

export interface EditorialReadiness {
  ready: boolean;
  missing: readonly string[];
}
