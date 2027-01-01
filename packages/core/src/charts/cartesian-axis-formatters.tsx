import { useMemo } from "preact/hooks";
import type { TickFormatter, TickValue } from "../axes";
import type { ChartCartesianScaleKind } from "../core";
import {
  chartFormatIsActive,
  createChartDateFormatter,
  createChartNumberFormatter,
  formatChartAxisValue,
} from "../formatting/chart-format";
import { useChartFormat } from "../formatting/chart-format-context";
import type { ChartFormatOptions } from "./types";

export const useCartesianAxisFormatters = (
  format?: ChartFormatOptions,
  xScale?: ChartCartesianScaleKind,
) => {
  const resolved = useChartFormat(format);
  const numberFormatter = useMemo(
    () => createChartNumberFormatter(resolved),
    [resolved.locale, resolved.number, resolved.timeZone],
  );
  const dateFormatter = useMemo(
    () => createChartDateFormatter(resolved),
    [resolved.locale, resolved.timeZone],
  );

  const yTickFormatter = useMemo<TickFormatter>(
    () => (value) => formatChartAxisValue(value, { format: resolved, axis: "y" }),
    [resolved],
  );

  const xTickFormatter = useMemo<TickFormatter<TickValue>>(
    () => (value) => formatChartAxisValue(value, { format: resolved, axis: "x", xScale }),
    [resolved, xScale],
  );

  return { xTickFormatter, yTickFormatter, numberFormatter, dateFormatter };
};

export const useCartesianIntlAxisTicks = (
  format?: ChartFormatOptions,
  xScale?: ChartCartesianScaleKind,
) => {
  const resolved = useChartFormat(format);
  const { xTickFormatter, yTickFormatter } = useCartesianAxisFormatters(format, xScale);
  const enabled = chartFormatIsActive(format) || chartFormatIsActive(resolved);
  return {
    xTickFormatter: enabled ? xTickFormatter : undefined,
    yTickFormatter: enabled ? yTickFormatter : undefined,
  };
};
