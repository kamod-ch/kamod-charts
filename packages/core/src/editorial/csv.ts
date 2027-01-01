import { serializeChartDataCsv, type CsvColumn } from "../export/csv";
import type { EditorialCsvOptions } from "./types";

const toCsvColumns = <TDatum>(
  columns: EditorialCsvOptions<TDatum>["columns"],
): CsvColumn<TDatum>[] =>
  columns.map((column) => ({
    key: column.key,
    header: column.header,
    unit: column.unit,
    value: column.value,
  }));

export const serializeEditorialCsv = <TDatum>(options: EditorialCsvOptions<TDatum>): string => {
  const source = options.includeSourceFields === true;
  const columns = source && options.sourceColumns ? options.sourceColumns : options.columns;
  const published = options.publishedKeys;
  const selected =
    !source && published && published.length > 0 ? published : options.selectedSeriesKeys;

  const completeness = options.completeness;
  const data = completeness ? completeness.map((row) => row as unknown as TDatum) : options.data;

  const csvColumns: CsvColumn<TDatum>[] = completeness
    ? [
        {
          key: "period",
          header: "period",
          value: (row) => (row as unknown as { period: string | number | null }).period,
        },
        {
          key: "value",
          header: "value",
          value: (row) => (row as unknown as { value: number | null }).value,
        },
        {
          key: "status",
          header: "status",
          value: (row) => (row as unknown as { status: string }).status,
        },
        {
          key: "valid",
          header: "valid",
          value: (row) => (row as unknown as { valid: number }).valid,
        },
        {
          key: "expected",
          header: "expected",
          value: (row) => (row as unknown as { expected: number }).expected,
        },
        {
          key: "partial",
          header: "partial",
          value: (row) => (row as unknown as { partial: number | null }).partial,
        },
      ]
    : toCsvColumns(columns);

  return serializeChartDataCsv({
    data,
    columns: csvColumns,
    scope: options.visibleRowFilter ? "visible" : selected ? "series" : "all",
    visibleRowFilter: options.visibleRowFilter,
    hiddenSeriesKeys: source ? undefined : options.hiddenSeriesKeys,
    selectedSeriesKeys: completeness ? undefined : selected,
    xWindow: options.xWindow,
    order: options.order,
    includeManifest: true,
  });
};
