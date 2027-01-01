import type { DataAccessor } from "../core";
import { normalizeAccessor } from "../core";
import { estimateTickLabelWidth } from "../axes/tick-collision";
import type { ChartXViewportDomain } from "./x-viewport";
import { getSeriesId } from "./series-identity";
import type { LineSeriesConfig } from "./types";

export type EndLabelStaleMode = "period" | "hide-value";

export interface EndLabelOptions {
  showValue?: boolean;
  formatValue?: (value: number, seriesId: string) => string;
  /** Default `period`. */
  stale?: EndLabelStaleMode;
}

export type EndLabelMode = "off" | "labels" | "list";

export interface EndLabelPoint<TDatum> {
  seriesId: string;
  seriesIndex: number;
  name: string;
  color: string;
  datum: TDatum;
  index: number;
  xValue: string | number | Date;
  yValue: number;
  stale: boolean;
  periodLabel: string;
}

export interface EndLabelItem extends EndLabelPoint<unknown> {
  text: string;
  x: number;
  y: number;
  labelX: number;
  labelY: number;
  width: number;
}

export interface EndLabelPlan {
  mode: EndLabelMode;
  reservedRight: number;
  items: readonly EndLabelPoint<unknown>[];
}

const LIST_WIDTH = 480;
const MIN_PLOT_WIDTH = 180;
const LABEL_GAP = 8;
const LABEL_LINE = 14;
const CHAR_PAD = 16;

const isFiniteNumber = (value: unknown): value is number =>
  typeof value === "number" && Number.isFinite(value);

export const resolveEndLabelOptions = (
  value: boolean | EndLabelOptions | undefined,
): EndLabelOptions | null => {
  if (!value) {
    return null;
  }
  return value === true ? {} : value;
};

const xAsNumber = (value: string | number | Date | null | undefined): number | null => {
  if (value instanceof Date) {
    const time = value.getTime();
    return Number.isFinite(time) ? time : null;
  }
  return isFiniteNumber(value) ? value : null;
};

const formatPeriod = (value: string | number | Date): string => {
  if (value instanceof Date) {
    return Number.isFinite(value.getTime()) ? value.toISOString().slice(0, 10) : "";
  }
  return String(value);
};

const inWindow = (
  xValue: string | number | Date | null | undefined,
  xDomain: ChartXViewportDomain | undefined,
): boolean => {
  if (!xDomain) {
    return true;
  }
  const numeric = xAsNumber(xValue);
  if (numeric == null) {
    return true;
  }
  const min = xAsNumber(xDomain[0]);
  const max = xAsNumber(xDomain[1]);
  if (min == null || max == null) {
    return true;
  }
  return numeric >= min && numeric <= max;
};

export const findLastVisibleOriginalPoint = <TDatum>(
  data: readonly TDatum[],
  xKey: DataAccessor<TDatum, string | number | Date | null | undefined> | undefined,
  yKey: DataAccessor<TDatum, number | null | undefined>,
  xDomain?: ChartXViewportDomain,
): { datum: TDatum; index: number; xValue: string | number | Date; yValue: number } | null => {
  const readX = normalizeAccessor(xKey ?? ((_datum: TDatum, index: number) => index));
  const readY = normalizeAccessor(yKey);
  let best: {
    datum: TDatum;
    index: number;
    xValue: string | number | Date;
    yValue: number;
    order: number;
  } | null = null;

  for (let index = 0; index < data.length; index += 1) {
    const datum = data[index]!;
    const rawX = readX(datum, index);
    const yValue = readY(datum, index);
    if (!isFiniteNumber(yValue) || rawX == null) {
      continue;
    }
    const xValue =
      rawX instanceof Date || typeof rawX === "number" || typeof rawX === "string" ? rawX : null;
    if (xValue == null || !inWindow(xValue, xDomain)) {
      continue;
    }
    const numeric = xAsNumber(xValue);
    const order = numeric ?? index;
    if (!best || order > best.order || (order === best.order && index > best.index)) {
      best = { datum, index, xValue, yValue, order };
    }
  }

  return best
    ? { datum: best.datum, index: best.index, xValue: best.xValue, yValue: best.yValue }
    : null;
};

export const collectEndLabelPoints = <TDatum>(options: {
  data: readonly TDatum[];
  xKey?: DataAccessor<TDatum, string | number | Date | null | undefined>;
  series: readonly LineSeriesConfig<TDatum>[];
  hiddenSeriesIds?: readonly string[];
  xDomain?: ChartXViewportDomain;
}): EndLabelPoint<TDatum>[] => {
  const hidden = new Set(options.hiddenSeriesIds ?? []);
  const points: EndLabelPoint<TDatum>[] = [];

  options.series.forEach((entry, seriesIndex) => {
    const seriesId = getSeriesId(entry, seriesIndex);
    if (entry.hidden || hidden.has(seriesId)) {
      return;
    }
    const last = findLastVisibleOriginalPoint(
      options.data,
      options.xKey,
      entry.key,
      options.xDomain,
    );
    if (!last) {
      return;
    }
    points.push({
      seriesId,
      seriesIndex,
      name: entry.label ?? seriesId,
      color: entry.color ?? `var(--chart-${(seriesIndex % 4) + 1})`,
      datum: last.datum,
      index: last.index,
      xValue: last.xValue,
      yValue: last.yValue,
      stale: false,
      periodLabel: formatPeriod(last.xValue),
    });
  });

  const latest = points.reduce((max, point) => {
    const numeric = xAsNumber(point.xValue);
    return numeric == null ? max : Math.max(max, numeric);
  }, Number.NEGATIVE_INFINITY);

  return points.map((point) => {
    const numeric = xAsNumber(point.xValue);
    const stale = Number.isFinite(latest) && numeric != null && numeric < latest;
    return { ...point, stale };
  });
};

export const formatEndLabelText = (
  point: EndLabelPoint<unknown>,
  options: EndLabelOptions,
): string => {
  const showValue = options.showValue !== false;
  if (!showValue) {
    return point.name;
  }
  if (point.stale && (options.stale ?? "period") === "hide-value") {
    return point.name;
  }
  const valueText = options.formatValue
    ? options.formatValue(point.yValue, point.seriesId)
    : String(point.yValue);
  if (point.stale) {
    return `${point.name} ${valueText} (${point.periodLabel})`;
  }
  return `${point.name} ${valueText}`;
};

export const estimateEndLabelWidth = (text: string): number =>
  estimateTickLabelWidth(text) + CHAR_PAD;

export const planEndLabels = (options: {
  enabled: boolean;
  chartWidth: number;
  chartHeight: number;
  marginRight: number;
  marginLeft: number;
  points: readonly EndLabelPoint<unknown>[];
  labelOptions: EndLabelOptions;
}): EndLabelPlan => {
  if (!options.enabled || options.points.length === 0) {
    return { mode: "off", reservedRight: 0, items: options.points };
  }

  const texts = options.points.map((point) => formatEndLabelText(point, options.labelOptions));
  const widest = texts.reduce((max, text) => Math.max(max, estimateEndLabelWidth(text)), 72);
  const reservedRight = Math.ceil(widest + LABEL_GAP);
  const remainingPlot = options.chartWidth - options.marginLeft - reservedRight;
  const tooNarrow =
    options.chartWidth < LIST_WIDTH || remainingPlot < MIN_PLOT_WIDTH || options.chartHeight < 80;

  if (tooNarrow) {
    return { mode: "list", reservedRight: 0, items: options.points };
  }

  return { mode: "labels", reservedRight, items: options.points };
};

export const layoutEndLabels = (options: {
  points: readonly EndLabelPoint<unknown>[];
  labelOptions: EndLabelOptions;
  plotWidth: number;
  plotHeight: number;
  project: (point: EndLabelPoint<unknown>) => { x: number; y: number } | null;
}): EndLabelItem[] => {
  const placed = options.points
    .map((point) => {
      const projected = options.project(point);
      if (!projected) {
        return null;
      }
      const text = formatEndLabelText(point, options.labelOptions);
      return {
        ...point,
        text,
        x: projected.x,
        y: projected.y,
        labelX: options.plotWidth + LABEL_GAP,
        labelY: projected.y,
        width: estimateEndLabelWidth(text),
      } satisfies EndLabelItem;
    })
    .filter((item): item is EndLabelItem => item != null)
    .sort((left, right) => left.y - right.y || left.seriesIndex - right.seriesIndex);

  for (let index = 1; index < placed.length; index += 1) {
    const previous = placed[index - 1]!;
    const current = placed[index]!;
    const minY = previous.labelY + LABEL_LINE;
    if (current.labelY < minY) {
      current.labelY = minY;
    }
  }

  const overflow =
    placed.length > 0 ? placed[placed.length - 1]!.labelY - (options.plotHeight - 2) : 0;
  if (overflow > 0) {
    for (const item of placed) {
      item.labelY -= overflow;
    }
    for (let index = placed.length - 2; index >= 0; index -= 1) {
      const next = placed[index + 1]!;
      const current = placed[index]!;
      const maxY = next.labelY - LABEL_LINE;
      if (current.labelY > maxY) {
        current.labelY = maxY;
      }
    }
  }

  for (const item of placed) {
    item.labelY = Math.min(Math.max(item.labelY, 8), Math.max(8, options.plotHeight - 2));
  }

  return placed;
};
