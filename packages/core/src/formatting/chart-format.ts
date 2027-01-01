import type { ChartCartesianScaleKind } from "../core";
import type { ChartAxisFormatOptions, ChartFormatKind, ChartFormatOptions } from "../charts/types";

export type ResolvedChartFormatKind = Exclude<ChartFormatKind, "auto">;

const styleHasSymbol = (style: Intl.NumberFormatOptions["style"] | undefined): boolean =>
  style === "percent" || style === "currency" || style === "unit";

export const mergeChartFormatOptions = (
  inherited?: ChartFormatOptions | null,
  override?: ChartFormatOptions,
): ChartFormatOptions => ({
  locale: override?.locale ?? inherited?.locale,
  timeZone: override?.timeZone ?? inherited?.timeZone,
  number: override?.number ?? inherited?.number,
  x: override?.x || inherited?.x ? { ...inherited?.x, ...override?.x } : undefined,
  y: override?.y || inherited?.y ? { ...inherited?.y, ...override?.y } : undefined,
});

export const chartFormatIsActive = (format?: ChartFormatOptions): boolean =>
  format?.locale != null ||
  format?.timeZone != null ||
  format?.number != null ||
  format?.x != null ||
  format?.y != null;

export const createChartNumberFormatter = (format?: ChartFormatOptions) =>
  new Intl.NumberFormat(format?.locale, format?.number ?? { maximumFractionDigits: 2 });

export const createChartYearFormatter = (format?: ChartFormatOptions) =>
  new Intl.NumberFormat(format?.locale, { useGrouping: false, maximumFractionDigits: 0 });

export const createChartDateFormatter = (format?: ChartFormatOptions) =>
  new Intl.DateTimeFormat(format?.locale, {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: format?.timeZone,
  });

export const resolveChartFormatKind = (
  kind: ChartFormatKind | undefined,
  axis: "x" | "y",
  value: unknown,
  xScale?: ChartCartesianScaleKind,
): ResolvedChartFormatKind => {
  if (kind && kind !== "auto") {
    return kind;
  }
  if (value instanceof Date) {
    return "date";
  }
  if (axis === "x" && xScale === "time") {
    return "date";
  }
  return "number";
};

const appendUnit = (
  formatted: string,
  axisFormat: ChartAxisFormatOptions | undefined,
  numberStyle: Intl.NumberFormatOptions["style"] | undefined,
): string => {
  if (!axisFormat?.unit || styleHasSymbol(numberStyle) || formatted.includes(axisFormat.unit)) {
    return formatted;
  }
  return `${formatted} ${axisFormat.unit}`;
};

const asDate = (value: unknown): Date | null => {
  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? null : value;
  }
  if (typeof value === "number" && Number.isFinite(value)) {
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? null : date;
  }
  return null;
};

const isWholeYear = (value: number): boolean => Number.isInteger(value);

/** Shared semantic formatter for axes, tooltips, live regions, and default labels. */
export const formatChartAxisValue = (
  value: unknown,
  options: {
    format?: ChartFormatOptions;
    axis: "x" | "y";
    xScale?: ChartCartesianScaleKind;
  },
): string => {
  if (value == null) {
    return "";
  }

  const axisFormat = options.axis === "x" ? options.format?.x : options.format?.y;
  const kind = resolveChartFormatKind(axisFormat?.kind, options.axis, value, options.xScale);

  if (kind === "year") {
    if (typeof value !== "number" || !Number.isFinite(value) || !isWholeYear(value)) {
      return "";
    }
    return appendUnit(
      createChartYearFormatter(options.format).format(value),
      axisFormat,
      options.format?.number?.style,
    );
  }

  if (kind === "date") {
    const date = asDate(value);
    return date ? createChartDateFormatter(options.format).format(date) : "";
  }

  if (typeof value === "number" && Number.isFinite(value)) {
    return appendUnit(
      createChartNumberFormatter(options.format).format(value),
      axisFormat,
      options.format?.number?.style,
    );
  }

  if (value instanceof Date) {
    return Number.isNaN(value.getTime())
      ? ""
      : createChartDateFormatter(options.format).format(value);
  }

  return String(value);
};
