export type CsvExportScope = "all" | "visible" | "series";

export type CsvExportOrder = "input" | "x-ascending";

export type CsvCellValue = string | number | Date | null | undefined;

export interface CsvColumn<TDatum> {
  /** Stable column id (header row). */
  key: string;
  header: string;
  unit?: string;
  value: (row: TDatum, rowIndex: number) => CsvCellValue;
}

export interface ChartCsvWindow<TDatum> {
  /** Inclusive lower bound. Dates are compared by `getTime()`. */
  min: number;
  /** Inclusive upper bound. */
  max: number;
  readX: (row: TDatum, rowIndex: number) => number | Date | null | undefined;
}

export interface SerializeChartDataCsvOptions<TDatum> {
  data: readonly TDatum[];
  columns: readonly CsvColumn<TDatum>[];
  /**
   * `all` keeps every row that passes `xWindow`.
   * `visible` also applies `visibleRowFilter`.
   * `series` keeps those rows and writes only `selectedSeriesKeys`.
   * Default: `all`.
   */
  scope?: CsvExportScope;
  visibleRowFilter?: (row: TDatum, rowIndex: number) => boolean;
  /** Drops rows outside the inclusive numeric window. Independent of downsampling. */
  xWindow?: ChartCsvWindow<TDatum>;
  /** Used when `order` is `x-ascending` and `xWindow` is omitted. */
  readX?: (row: TDatum, rowIndex: number) => number | Date | null | undefined;
  /** Column keys to omit. Remaining columns keep their relative order. */
  hiddenSeriesKeys?: readonly string[];
  /** When set, only these columns are written, in this order. */
  selectedSeriesKeys?: readonly string[];
  /**
   * IANA zone recorded in the manifest. Date cells stay UTC ISO-8601 when `isoDates` is true.
   * Default manifest zone: `UTC`.
   */
  timeZone?: string;
  /** `input` preserves source order. `x-ascending` sorts a copy. Default: `input`. */
  order?: CsvExportOrder;
  /** Prepend `#` comment lines describing scope, bounds, order, hidden series, zone, and nulls. */
  includeManifest?: boolean;
  /** Default: `,` */
  delimiter?: string /**
   * Neutralize spreadsheet formula injection for untrusted string cells by prefixing
   * values that start with `=`, `+`, `-`, `@`, tab, or carriage return.
   * Default: `true`.
   */;
  neutralizeFormulaInjection?: boolean;
  /** ISO-8601 for `Date` values. Default: `true`. */
  isoDates?: boolean;
}

const FORMULA_PREFIX = /^[=+\-@\t\r]/;

export const neutralizeCsvFormulaCell = (value: string): string => {
  if (FORMULA_PREFIX.test(value)) {
    return `'${value}`;
  }
  return value;
};

const escapeCsvField = (raw: string, delimiter: string): string => {
  const needsQuotes =
    raw.includes('"') || raw.includes("\n") || raw.includes("\r") || raw.includes(delimiter);
  if (!needsQuotes) {
    return raw;
  }
  return `"${raw.replace(/"/g, '""')}"`;
};

const formatCsvCell = (
  value: CsvCellValue,
  options: { isoDates: boolean; neutralizeFormulaInjection: boolean },
): string => {
  if (value == null) {
    return "";
  }
  if (value instanceof Date) {
    if (Number.isNaN(value.getTime())) {
      return "";
    }
    return options.isoDates ? value.toISOString() : String(value);
  }
  if (typeof value === "number") {
    if (!Number.isFinite(value)) {
      return "";
    }
    return String(value);
  }
  const stringValue = String(value);
  return options.neutralizeFormulaInjection ? neutralizeCsvFormulaCell(stringValue) : stringValue;
};

const headerLabel = (column: CsvColumn<unknown>): string =>
  column.unit ? `${column.header} (${column.unit})` : column.header;

const readWindowNumber = (value: number | Date | null | undefined): number | null => {
  if (value instanceof Date) {
    const time = value.getTime();
    return Number.isFinite(time) ? time : null;
  }
  return typeof value === "number" && Number.isFinite(value) ? value : null;
};

const selectColumns = <TDatum>(
  columns: readonly CsvColumn<TDatum>[],
  options: SerializeChartDataCsvOptions<TDatum>,
): CsvColumn<TDatum>[] => {
  let selected = [...columns];
  if (options.scope === "series" || options.selectedSeriesKeys) {
    const keys = options.selectedSeriesKeys ?? [];
    selected = keys.flatMap((key) => {
      const column = selected.find((item) => item.key === key);
      return column ? [column] : [];
    });
  }
  if (options.hiddenSeriesKeys?.length) {
    const hidden = new Set(options.hiddenSeriesKeys);
    selected = selected.filter((column) => !hidden.has(column.key));
  }
  return selected;
};

const manifestLines = <TDatum>(
  options: SerializeChartDataCsvOptions<TDatum>,
  scope: CsvExportScope,
  order: CsvExportOrder,
): string[] => {
  if (!options.includeManifest) {
    return [];
  }
  const hidden = options.hiddenSeriesKeys?.length ? options.hiddenSeriesKeys.join(" ") : "none";
  const selected = options.selectedSeriesKeys?.length
    ? options.selectedSeriesKeys.join(" ")
    : "all";
  return [
    "# kamod-charts csv",
    `# scope ${scope}`,
    `# order ${order}`,
    `# window-start ${options.xWindow ? options.xWindow.min : "none"}`,
    `# window-end ${options.xWindow ? options.xWindow.max : "none"}`,
    `# timezone ${options.timeZone ?? "UTC"}`,
    `# hidden ${hidden}`,
    `# selected ${selected}`,
    "# nulls empty",
    "# negatives numeric",
    "# downsampling display-only",
  ];
};

/** Serializes chart **source** rows to CSV (not geometry or downsampled paths). */
export const serializeChartDataCsv = <TDatum>(
  options: SerializeChartDataCsvOptions<TDatum>,
): string => {
  const delimiter = options.delimiter ?? ",";
  const scope = options.scope ?? "all";
  const order = options.order ?? "input";
  const isoDates = options.isoDates ?? true;
  const neutralizeFormulaInjection = options.neutralizeFormulaInjection ?? true;
  const readX = options.xWindow?.readX ?? options.readX;

  const held: Array<{ row: TDatum; sourceIndex: number }> = [];
  options.data.forEach((row, sourceIndex) => {
    if (
      scope === "visible" &&
      options.visibleRowFilter &&
      !options.visibleRowFilter(row, sourceIndex)
    ) {
      return;
    }
    if (options.xWindow && readX) {
      const x = readWindowNumber(readX(row, sourceIndex));
      if (x == null || x < options.xWindow.min || x > options.xWindow.max) {
        return;
      }
    }
    held.push({ row, sourceIndex });
  });

  if (order === "x-ascending" && readX) {
    held.sort((left, right) => {
      const leftX = readWindowNumber(readX(left.row, left.sourceIndex)) ?? 0;
      const rightX = readWindowNumber(readX(right.row, right.sourceIndex)) ?? 0;
      return leftX - rightX || left.sourceIndex - right.sourceIndex;
    });
  }

  const columns = selectColumns(options.columns, options);
  const formatOptions = { isoDates, neutralizeFormulaInjection };
  const lines = manifestLines(options, scope, order);
  lines.push(
    columns
      .map((column) => escapeCsvField(headerLabel(column as CsvColumn<unknown>), delimiter))
      .join(delimiter),
  );

  for (let rowIndex = 0; rowIndex < held.length; rowIndex += 1) {
    const row = held[rowIndex]!.row;
    const fields = columns.map((column) => {
      const cell = formatCsvCell(column.value(row, rowIndex), formatOptions);
      return escapeCsvField(cell, delimiter);
    });
    lines.push(fields.join(delimiter));
  }

  return `${lines.join("\n")}\n`;
};

export const downloadChartDataCsv = (
  csv: string,
  filename: string,
  options: { revokeDelayMs?: number } = {},
): void => {
  if (typeof globalThis.document === "undefined") {
    throw new Error("[kamod-charts] downloadChartDataCsv requires a browser environment.");
  }
  if (typeof globalThis.URL?.createObjectURL !== "function") {
    throw new Error("[kamod-charts] downloadChartDataCsv requires URL.createObjectURL.");
  }

  const trimmed = filename.trim() || "chart-data.csv";
  const safe = trimmed.replace(/\.csv$/i, "").replace(/[^a-zA-Z0-9._-]+/g, "-");
  const downloadName = `${safe || "chart-data"}.csv`;

  const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
  const objectUrl = globalThis.URL.createObjectURL(blob);
  const anchor = globalThis.document.createElement("a");
  anchor.href = objectUrl;
  anchor.download = downloadName;
  anchor.rel = "noopener";
  anchor.style.display = "none";
  globalThis.document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();

  const revokeDelayMs = options.revokeDelayMs ?? 60_000;
  globalThis.setTimeout(() => {
    globalThis.URL.revokeObjectURL(objectUrl);
  }, revokeDelayMs);
};
