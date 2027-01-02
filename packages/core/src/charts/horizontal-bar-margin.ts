import { estimateTickLabelWidth } from "../axes/tick-collision";
import { defaultChartMargin, normalizeMargin } from "../core/chart-layout";
import type { ChartMargin, ChartSize } from "../core/types";

const CATEGORY_CHAR_WIDTH = 9.5;
const TICK_GUTTER = 18;
const MIN_AUTO_MARGIN = 48;

const minPlotWidth = (chartWidth: number): number => Math.max(128, Math.round(chartWidth * 0.46));

export const estimateCategoryLabelWidth = (label: string): number =>
  Math.max(estimateTickLabelWidth(label), label.length * CATEGORY_CHAR_WIDTH);

export const resolveHorizontalBarMargin = ({
  size,
  margin,
  labels,
}: {
  size: ChartSize;
  margin?: Partial<ChartMargin>;
  labels: readonly string[];
}): ChartMargin => {
  const normalized = normalizeMargin(margin);
  if (margin?.left != null) {
    return normalized;
  }

  const widest = labels.reduce((max, label) => Math.max(max, estimateCategoryLabelWidth(label)), 0);
  let left = Math.max(defaultChartMargin.left, Math.ceil(widest + TICK_GUTTER));
  const overflow = left + normalized.right + minPlotWidth(size.width) - size.width;
  if (overflow > 0 && size.width > 0) {
    left -= Math.min(Math.max(0, left - MIN_AUTO_MARGIN), overflow);
  }

  return { ...normalized, left };
};
