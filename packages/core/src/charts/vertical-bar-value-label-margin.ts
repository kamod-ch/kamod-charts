import { defaultChartMargin, normalizeMargin } from "../core/chart-layout";
import { normalizeAccessor } from "../core";
import type { ChartMargin } from "../core/types";
import { resolveBarValueLabelOptions } from "./bar-value-label";
import type { BarSeriesConfig, BarValueLabelOptions } from "./types";

const VALUE_LABEL_TOP_GUTTER = 18;
const VALUE_LABEL_BOTTOM_GUTTER = 30;

const readNumericValue = (value: unknown): number | null => {
  if (typeof value === "number" && Number.isFinite(value)) {
    return value;
  }
  if (typeof value === "string" && value.trim() !== "") {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : null;
  }
  return null;
};

const usesOutsideValueLabels = <TDatum>(
  chartValueLabels: boolean | BarValueLabelOptions<TDatum> | undefined,
  seriesValueLabels: boolean | BarValueLabelOptions<TDatum> | undefined,
): boolean => {
  const options = resolveBarValueLabelOptions(chartValueLabels, seriesValueLabels);
  if (options === false) {
    return false;
  }
  const position = options.position ?? "auto";
  return position === "auto" || position === "outside";
};

export const resolveVerticalBarValueLabelSides = <TDatum>({
  data,
  series,
  valueLabels,
}: {
  data: readonly TDatum[];
  series: readonly BarSeriesConfig<TDatum>[];
  valueLabels?: boolean | BarValueLabelOptions<TDatum>;
}): { positive: boolean; negative: boolean } => {
  let positive = false;
  let negative = false;

  for (const entry of series) {
    if (!usesOutsideValueLabels(valueLabels, entry.valueLabels)) {
      continue;
    }
    const readY = normalizeAccessor(entry.key);
    for (let index = 0; index < data.length; index += 1) {
      const value = readNumericValue(readY(data[index]!, index));
      if (value == null) {
        continue;
      }
      if (value >= 0) {
        positive = true;
      } else {
        negative = true;
      }
      if (positive && negative) {
        return { positive, negative };
      }
    }
  }

  return { positive, negative };
};

export const resolveVerticalBarValueLabelMargin = ({
  margin,
  outsidePositive,
  outsideNegative,
}: {
  margin?: Partial<ChartMargin>;
  outsidePositive: boolean;
  outsideNegative: boolean;
}): ChartMargin => {
  const normalized = normalizeMargin(margin);
  return {
    ...normalized,
    top:
      outsidePositive && margin?.top == null
        ? Math.max(normalized.top, defaultChartMargin.top + VALUE_LABEL_TOP_GUTTER)
        : normalized.top,
    bottom:
      outsideNegative && margin?.bottom == null
        ? Math.max(normalized.bottom, defaultChartMargin.bottom + VALUE_LABEL_BOTTOM_GUTTER)
        : normalized.bottom,
  };
};
